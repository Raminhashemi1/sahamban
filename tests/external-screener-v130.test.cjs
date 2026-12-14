'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
globalThis.SahambanTechnicalV50=require('../technical-indicators-v50.js');
globalThis.SahambanDecisionV129=require('../decision-support-v129.js');
const api=require('../external-screener-v130.js');
// TEST-ONLY verifier for isolated synthetic fixtures; not real-market attestation.
function screenWithSyntheticBasis(raw,options={}){return api.screen(raw,{...options,verifyHistoryPriceBasis:()=>true});}
const today='20261103';
const history=Array.from({length:100},(_,i)=>{const d=new Date(Date.UTC(2026,10,3));d.setUTCDate(d.getUTCDate()-(99-i));return {dEven:Number(d.toISOString().slice(0,10).replaceAll('-','')),pClosing:1000+i*2+Math.sin(i)*14};});
const search=(symbol,code='123456789012')=>({instrumentSearch:[{lVal18AFC:symbol,insCode:code}]});
function stub({ambiguous=false,short=false,stale=false}={}){
 const calls=[];
 const fetcher=async url=>{
  calls.push(url);
  const isSearch=url.includes('GetInstrumentSearch');
  const sym=decodeURIComponent(url.split('/').at(-1));
  const body=isSearch?(ambiguous?{instrumentSearch:[{lVal18AFC:sym,insCode:'123456789012'},{lVal18AFC:sym,insCode:'999999999999'}]}:search(sym)):{closingPriceDaily:(short?history.slice(-12):history).map(x=>stale?{...x,dEven:Number(String(x.dEven).replace(/^2026/, '2025'))}:x)};
  return {ok:true,headers:{get:()=> 'application/json'},json:async()=>body};
 };
 return {fetcher,calls};
}
test('symbols are trimmed, normalized and limited without contacting the market',()=>{
 assert.deepEqual(api.parseNames('فولاد، شستا').map(x=>x.symbol),['فولاد','شستا']);
 assert.throws(()=>api.parseNames('شستا،شستا'),/تکراری/);
 assert.throws(()=>api.parseNames(Array(9).fill('نماد').map((x,i)=>x+i).join(',')),/۸/);
 assert.throws(()=>api.parseNames(''),/۱ تا ۸/);
});
test('unique exact identity required, no arbitrary duplicate selection',()=>{
 assert.deepEqual(api.parseExactIdentity(search('فولاد'),'فولاد'),{insCode:'123456789012',symbol:'فولاد'});
 assert.throws(()=>api.parseExactIdentity({instrumentSearch:[{lVal18AFC:'فولاد',insCode:'123456789012'},{lVal18AFC:'فولاد',insCode:'987654321987'}]},'فولاد'),/چند شناسه/);
});
test('historical-only screening returns bounded result and never touches local holdings',async()=>{
 const {fetcher,calls}=stub();
 const result=await screenWithSyntheticBasis('فولاد،شستا',{fetcher,today});
 assert.equal(result.length,2);
 assert.ok(result.every(r=>r.ok));
 assert.ok(result.every(r=>r.report.score>=0&&r.report.score<=100));
 assert.equal(calls.length,4);assert.ok(calls.every(x=>x.startsWith('https://cdn.tsetmc.com/api/')));
 assert.equal(globalThis.localStorage,undefined);
});
test('ambiguous symbols, short and stale histories produce explicit exclusions',async()=>{
 for(const [opts,pattern] of [[{ambiguous:true},/چند شناسه/],[{short:true},/۶۰/],[{stale:true},/قدیمی/]]){
  const {fetcher}=stub(opts),out=await screenWithSyntheticBasis('فولاد',{fetcher,today});
  assert.equal(out[0].ok,false);assert.match(out[0].error,pattern);
 }
});
test('historical duplicate dates are rejected before scoring',()=>{
 const data={closingPriceDaily:history.map(x=>({...x}))};data.closingPriceDaily[5].dEven=data.closingPriceDaily[4].dEven;
 assert.throws(()=>api.parseHistory(data,{symbol:'فولاد',insCode:'123456789012'}),/تکراری/);
});

test('TSETMC parser labels basis unknown and production screening fails closed without verifier',async()=>{
 const quote=api.parseHistory({closingPriceDaily:history},{symbol:'فولاد',insCode:'123456789012'});
 assert.equal(quote.historyPriceBasis,'UNKNOWN_NOT_ATTESTED');
 assert.equal(quote.historyPriceBasisEvidence.status,'NOT_ESTABLISHED');
 const {fetcher}=stub(),out=await api.screen('فولاد',{fetcher,today});
 assert.equal(out[0].ok,false);assert.equal(out[0].code,'DATA_BASIS_UNVERIFIED');assert.match(out[0].error,/مبنای قیمت/);
});


// Rebased integration regressions; positive fixtures use a test-only verifier.
test('eight-symbol boundary is accepted, results stay independent, concurrency is bounded, and progress completes',async()=>{
 const names=Array.from({length:8},(_,i)=>'نماد'+(i+1)),calls=[];
 let active=0,maxActive=0;const progress=[];
 const fetcher=async url=>{
  active++;maxActive=Math.max(maxActive,active);
  await new Promise(resolve=>setImmediate(resolve));
  active--;
  calls.push(url);
  if(url.includes('GetInstrumentSearch')){
   const symbol=decodeURIComponent(url.split('/').at(-1));
   const index=names.indexOf(symbol);
   return {ok:true,headers:{get:()=> 'application/json'},json:async()=>search(symbol,String(123456780000+index))};
  }
  return {ok:true,headers:{get:()=> 'application/json'},json:async()=>({closingPriceDaily:history})};
 };
 const out=await screenWithSyntheticBasis(names.join('،'),{fetcher,today,onProgress:(done,total)=>progress.push([done,total])});
 assert.equal(out.length,8);
 assert.ok(out.every((x,i)=>x.ok&&x.symbol===names[i]));
 assert.equal(calls.length,16);
 assert.ok(maxActive<=2,'market requests must remain bounded to two workers');
 assert.deepEqual(progress.map(x=>x[0]).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8]);
 assert.ok(progress.every(x=>x[1]===8));
});

test('one invalid or insufficient symbol does not suppress valid results from the same batch',async()=>{
 const fetcher=async url=>{
  if(url.includes('GetInstrumentSearch')){
   const symbol=decodeURIComponent(url.split('/').at(-1));
   if(symbol==='ناموجود')return {ok:true,headers:{get:()=> 'application/json'},json:async()=>({instrumentSearch:[]})};
   return {ok:true,headers:{get:()=> 'application/json'},json:async()=>search(symbol,symbol==='کوتاه'?'123456789014':'123456789013')};
  }
  const short=url.includes('123456789014');
  return {ok:true,headers:{get:()=> 'application/json'},json:async()=>({closingPriceDaily:short?history.slice(-12):history})};
 };
 const out=await screenWithSyntheticBasis('فولاد،ناموجود،کوتاه',{fetcher,today});
 assert.deepEqual(out.map(x=>x.ok),[true,false,false]);
 assert.equal(out[0].report.symbol,'فولاد');
 assert.match(out[1].error,/شناسه دقیق/);
 assert.match(out[2].error,/۶۰/);
 assert.equal(out[1].report,undefined);
 assert.equal(out[2].report,undefined);
});

test('HTTP, content-type, malformed JSON, network and abort failures fail closed per symbol',async()=>{
 const failures=[
  ['HTTP',async()=>({ok:false,status:503,headers:{get:()=> 'application/json'},json:async()=>({})}),/منبع اطلاعات بازار موقتاً پاسخ‌گو نیست/],
  ['rate limit',async()=>({ok:false,status:429,headers:{get:()=> 'application/json'},json:async()=>({})}),/تعداد درخواست‌ها بیش از حد مجاز است/],
  ['content type',async()=>({ok:true,status:200,headers:{get:()=> 'text/html'},json:async()=>({})}),/JSON معتبر نیست/],
  ['malformed JSON',async()=>({ok:true,status:200,headers:{get:()=> 'application/json'},json:async()=>{throw new SyntaxError('invalid JSON');}}),/پاسخ دریافتی از منبع بازار قابل خواندن نیست/],
  ['network',async()=>{throw new Error('network unavailable');},/ارتباط با منبع اطلاعات بازار برقرار نشد/],
  ['Chrome fetch',async()=>{throw new TypeError('Failed to fetch');},/ارتباط با منبع اطلاعات بازار برقرار نشد/],
  ['Firefox fetch',async()=>{throw new TypeError('NetworkError when attempting to fetch resource.');},/ارتباط با منبع اطلاعات بازار برقرار نشد/],
  ['Safari fetch',async()=>{throw new TypeError('Load failed');},/ارتباط با منبع اطلاعات بازار برقرار نشد/],
  ['timeout abort',async()=>{const e=new Error('aborted');e.name='AbortError';throw e;},/زمان دریافت اطلاعات بازار به پایان رسید/]
 ];
 for(const [label,failedResponse,pattern] of failures){
  const fetcher=async url=>{
   if(url.includes('GetInstrumentSearch'))return {ok:true,headers:{get:()=> 'application/json'},json:async()=>search('فولاد')};
   return failedResponse();
  };
  const out=await screenWithSyntheticBasis('فولاد',{fetcher,today});
  assert.equal(out.length,1,label);
  assert.equal(out[0].ok,false,label);
  assert.match(out[0].error,pattern,label);
  assert.equal(out[0].report,undefined,label);
 }
});

test('progress reports completion for mixed successful and failed symbols',async()=>{
 const progress=[];
 const fetcher=async url=>{
  if(url.includes('GetInstrumentSearch')){
   const symbol=decodeURIComponent(url.split('/').at(-1));
   return {ok:true,headers:{get:()=> 'application/json'},json:async()=>symbol==='گم‌شده'?{instrumentSearch:[]}:search(symbol)};
  }
  return {ok:true,headers:{get:()=> 'application/json'},json:async()=>({closingPriceDaily:history})};
 };
 const out=await screenWithSyntheticBasis('فولاد،گم‌شده،شستا',{fetcher,today,onProgress:(done,total)=>progress.push([done,total])});
 assert.deepEqual(out.map(x=>x.ok),[true,false,true]);
 assert.equal(progress.length,3);
 assert.deepEqual(progress.map(x=>x[0]).sort((a,b)=>a-b),[1,2,3]);
 assert.ok(progress.every(x=>x[1]===3));
});

test('external screener UI forwards only the app-owned history-basis verifier',()=>{
 const fs=require('node:fs'),ui=fs.readFileSync('external-screener-ui-v130.js','utf8');
 assert.match(ui,/SahambanDiscoveryV130\.screen\(input\.value,\{today:dateTehran\(\),verifyHistoryPriceBasis:window\.SahambanHistoryPriceBasisVerifier,onProgress:/);
});
