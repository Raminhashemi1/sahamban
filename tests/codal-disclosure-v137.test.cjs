'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const codal=require('../codal-disclosure-v137.js');
const row=(extra={})=>({Symbol:'ونوين',Title:'صورت وضعیت مالی نمونه',TracingNo:'۱۲۳۴۵',
 PublishDateTime:'۱۴۰۵/۰۸/۱۳ ۱۰:۳۰:۰۰',Url:'/Reports/Decision.aspx?LetterSerial=12345',...extra});
const body=(rows=[row()])=>({Total:rows.length,Page:1,Letters:rows});
test('exact Persian and Arabic symbol match yields metadata only',()=>{
 const r=codal.review(body(),'ونوین');
 assert.equal(r.status,'SEARCH_METADATA_VALIDATED');
 assert.equal(r.items.length,1);
 assert.equal(r.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(r.tradingSignalsEnabled,false);
 assert.equal(r.items[0].tracingNo,'12345');
});
test('wrong symbol cannot be accepted',()=>{
 const r=codal.review(body([row({Symbol:'فولاد'})]),'ونوین');
 assert.equal(r.items.length,0);assert.equal(r.status,'UNVERIFIED_NO_VALID_LETTERS');
});
test('duplicate tracing number cannot be counted twice',()=>{
 const r=codal.review(body([row(),row({Title:'duplicate'})]),'ونوین');
 assert.equal(r.items.length,1);assert.equal(r.rejected,1);
});
test('invalid date, missing title and bad tracing are rejected',()=>{
 const r=codal.review(body([row({PublishDateTime:'۱۴۰۵/۱۳/۰۱'}),row({Title:' '}),
 row({TracingNo:'0'}),row({TracingNo:'5e2'})]),'ونوین');
 assert.equal(r.items.length,0);assert.equal(r.rejected,4);
});
test('invalid response schemas fail closed',()=>{
 for(const b of [null,{}, {Letters:[],Total:-1,Page:1},{Letters:[row()],Total:0,Page:1},
 {Letters:[],Total:0,Page:0},{Letters:Array.from({length:101},()=>row()),Total:101,Page:1}]){
  assert.equal(codal.review(b,'ونوین').status,'UNVERIFIED_SEARCH_SCHEMA');
 }
});
test('empty search is not evidence of absence',()=>assert.equal(codal.review(body([]),'ونوین').status,'UNVERIFIED_EMPTY_SEARCH'));
test('only allowlisted original Codal URLs are used',()=>{
 assert.match(codal.reportUrl('/Reports/Decision.aspx?LetterSerial=12345'),/^https:\/\/www\.codal\.ir\//);
 for(const x of ['https://codal.ir.fake.test/Reports/A.aspx?x=1','http://codal.ir/Reports/A.aspx?x=1','javascript:alert(1)',
  '//codal.ir/Reports/A.aspx?x=1','https://codal.ir/other?x=1','https://user@codal.ir/Reports/A.aspx?x=1']){
  assert.equal(codal.reportUrl(x),null);
 }
});
test('valid row with unsafe URL has no clickable link',()=>{
 const r=codal.review(body([row({Url:'https://evil.test/Reports/A.aspx?x=1'})]),'ونوین');
 assert.equal(r.items.length,1);assert.equal(r.items[0].originalUrl,null);
});
test('search never transmits portfolio and returns only metadata',async()=>{
 let called=0;
 const fetchImpl=async(url,options)=>{
  called++;assert.match(url,/^https:\/\/search\.codal\.ir\/api\/search\/v2\/q\?/);
  assert.match(decodeURIComponent(url),/Symbol=ونوین/);
  assert.equal(options.method,'GET');assert.equal(options.cache,'no-store');
  assert.equal(options.body,undefined);
  return {ok:true,status:200,headers:{get:()=> 'application/json'},json:async()=>body()};
 };
 const r=await codal.search('ونوین',{fetchImpl});
 assert.equal(called,1);assert.equal(r.status,'SEARCH_METADATA_VALIDATED');
 assert.equal(r.financialEvidence,'INSUFFICIENT_EVIDENCE');
});
test('HTTP and content-type errors never produce acceptance',async()=>{
 for(const response of [
  {status:429,ok:false,headers:{get:()=>''}},
  {status:503,ok:false,headers:{get:()=>''}},
  {status:200,ok:true,headers:{get:()=> 'text/html'}}
 ])await assert.rejects(codal.search('ونوین',{fetchImpl:async()=>response}));
});
test('invalid symbol is rejected before any fetch',async()=>{
 let called=false;
 await assert.rejects(codal.search(' ',{fetchImpl:async()=>{called=true;}}),/INVALID_SYMBOL/);
 assert.equal(called,false);
});
test('browser script parses and UI is wired to PWA precache',()=>{
 const js=fs.readFileSync('codal-disclosure-v137.js','utf8');
 const html=fs.readFileSync('index.html','utf8');
 const sw=fs.readFileSync('sw.js','utf8');
 new vm.Script(js);
 for(const id of ['codalEvidenceV137','codalEvidenceSymbolV137','codalEvidenceRunV137','codalEvidenceStatusV137','codalEvidenceResultsV137'])assert.ok(html.includes('id="'+id+'"'));
 assert.ok(html.includes('./codal-disclosure-v137.js?v=137.3'));
 assert.ok(sw.includes('./codal-disclosure-v137.js?v=137.3'));
 assert.doesNotMatch(js,/localStorage|sessionStorage|sahamban-broker-holdings|dispatchEvent\(/);
});

const exchangeRow=(extra={})=>({symbol:'ونوين',title:'اطلاعات و صورت‌های مالی میان‌دوره‌ای',tracingNo:'1646290',mainTableRowID:782795,publishDateTime_Gregorian:'2026-12-06T22:41:34',publishDateTime_DEven:20261206,...extra});
test('exchange metadata is unique per tracing even if multiple attachments exist',()=>{
 const r=codal.reviewExchange({preparedData:[exchangeRow({attachmentID:693628,fileName:'"گزارش.pdf"',fileExtension:'pdf'}),exchangeRow({attachmentID:693629,fileName:'"نسخه.pdf"',fileExtension:'pdf'})]},'ونوین');
 assert.equal(r.status,'EXCHANGE_INDEX_METADATA_DISCOVERED_UNVERIFIED');assert.equal(r.items.length,1);assert.equal(r.duplicates,0);assert.deepEqual(r.items[0].attachments.map(a=>a.id),[693628,693629]);
 assert.equal(r.items[0].originalUrl,null);assert.equal(r.financialEvidence,'INSUFFICIENT_EVIDENCE');assert.equal(r.originalReportVerified,false);assert.equal(r.tradingSignalsEnabled,false);
});
test('exchange rejects conflicting identities, wrong symbol, invalid dates and imprecise tracing',()=>{
 const r=codal.reviewExchange({preparedData:[exchangeRow(),exchangeRow({title:'conflict'}),exchangeRow({tracingNo:'99',symbol:'فولاد'}),exchangeRow({tracingNo:'98',publishDateTime_Gregorian:'2026-02-31T12:00:00',publishDateTime_DEven:20260231}),exchangeRow({tracingNo:1646290}),exchangeRow({tracingNo:'97',publishDateTime_DEven:20261207})]},'ونوین');
 assert.equal(r.items.length,0);assert.equal(r.conflicts,1);
});
test('explicit exchange search uses the bounded Worker proxy and exact instrument identity',async()=>{
 const calls=[];const reply=b=>new Response(JSON.stringify(b),{headers:{'content-type':'application/json'}});
 const r=await codal.searchExchange('ونوین',{fetchImpl:async(url,opt)=>{
  const u=new URL(url);calls.push({u,opt});
  assert.equal(u.origin,'https://sahamban-pro-pilot.rhashemi284.workers.dev');
  assert.equal(u.pathname,'/api/v1/public/tsetmc');
  assert.equal(opt.method,'GET');assert.equal(opt.credentials,'omit');assert.equal(opt.redirect,'error');assert.equal(opt.body,undefined);
  if(u.searchParams.get('resource')==='instrument-search')return reply({instrumentSearch:[{lVal18AFC:'ونوين',insCode:'47302318535715632'},{lVal18AFC:'ونوینح',insCode:'123456789'}]});
  assert.equal(u.searchParams.get('resource'),'disclosure-index');
  assert.equal(u.searchParams.get('instrumentId'),'47302318535715632');
  return reply({preparedData:[exchangeRow()]});
 }});
 assert.equal(calls.length,2);assert.equal(r.items.length,1);assert.equal(r.instrumentCode,'47302318535715632');
 assert.equal(r.items[0].instrumentCode,'47302318535715632');
});
test('exchange metadata fails closed when Worker resource is unavailable and never bypasses the Worker',async()=>{
 const calls=[];const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}});
 await assert.rejects(codal.searchExchange('ونوین',{fetchImpl:async(url)=>{
  const u=new URL(url);calls.push(url);
  assert.equal(u.origin,'https://sahamban-pro-pilot.rhashemi284.workers.dev');
  if(u.searchParams.get('resource')==='instrument-search')return reply({instrumentSearch:[{lVal18AFC:'ونوین',insCode:'47302318535715632'}]});
  return reply({error:'INVALID_QUERY'},400);
 }}),/EXCHANGE_HTTP_400/);
 assert.equal(calls.length,2);
 assert.ok(calls.every(url=>url.startsWith('https://sahamban-pro-pilot.rhashemi284.workers.dev/')));
});
test('exchange metadata does not bypass Worker rate limits or network failures',async()=>{
 let calls=0;
 await assert.rejects(codal.searchExchange('ونوین',{fetchImpl:async()=>{calls++;return new Response('{\"error\":\"RATE_LIMITED\"}',{status:429,headers:{'content-type':'application/json'}});}}),/EXCHANGE_RATE_LIMIT_429/);
 assert.equal(calls,1);
 calls=0;
 await assert.rejects(codal.searchExchange('ونوین',{fetchImpl:async()=>{calls++;throw new TypeError('network failure');}}),/network failure/);
 assert.equal(calls,1);
});
test('exchange fails closed on ambiguous or numeric identity without further request',async()=>{
 for(const codes of [['123456789','987654321'],[47302318535715632]]){
 let n=0;const r=await codal.searchExchange('ونوین',{fetchImpl:async()=>{n++;return new Response(JSON.stringify({instrumentSearch:codes.map(insCode=>({lVal18AFC:'ونوین',insCode}))}),{headers:{'content-type':'application/json'}});}});
 assert.equal(n,1);assert.equal(r.items.length,0);
 }
});
test('exchange enforces streamed UTF-8 bytes and rejects invalid symbols',async()=>{
 await assert.rejects(codal.searchExchange('ونوین',{fetchImpl:async()=>new Response('آ'.repeat(600000),{headers:{'content-type':'application/json'}})}),/EXCHANGE_RESPONSE_SIZE/);
 await assert.rejects(codal.searchExchange('فولاد/../x',{fetchImpl:async()=>{throw Error('must not fetch');}}),/INVALID_SYMBOL/);
});

test('conflicting duplicate attachment IDs are rejected rather than silently selected',()=>{
 const r=codal.reviewExchange({preparedData:[
  exchangeRow({attachmentID:693628,fileName:'گزارش-الف.pdf',fileExtension:'pdf'}),
  exchangeRow({attachmentID:693628,fileName:'گزارش-ب.pdf',fileExtension:'pdf'})
 ]},'ونوین');
 assert.equal(r.items.length,0);assert.equal(r.conflicts,1);
});
test('unsafe or unsupported attachment metadata is not exposed as downloadable',()=>{
 const r=codal.reviewExchange({preparedData:[
  exchangeRow({attachmentID:693628,fileName:'../private.pdf',fileExtension:'pdf'})
 ]},'ونوین');
 assert.equal(r.items.length,1);assert.equal(r.items[0].attachments.length,0);assert.equal(r.attachmentRejected,1);
});
