'use strict';
// Diagnostic only: fixed public ticker, no account, portfolio, trading, credentials or writes outside local CI evidence.
const fs=require('node:fs');
const API='https://cdn.tsetmc.com/api';
const symbol='وملل';
const norm=s=>String(s??'').replace(/[\u200c\u200e\u200f\uFEFF\s]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
const codes=['22899016679275800','24644999329120295','11982429911960831'];
const validCode=x=>typeof x==='string'&&/^\d{8,25}$/.test(x);
const dateNumber=s=>{s=String(s??'');if(!/^\d{8}$/.test(s))return NaN;const d=new Date(Date.UTC(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8)));return d.getUTCFullYear()===+s.slice(0,4)&&d.getUTCMonth()+1===+s.slice(4,6)&&d.getUTCDate()===+s.slice(6,8)?d.getTime()/86400000:NaN;};
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).filter(x=>x.type!=='literal').reduce((a,x)=>(a[x.type]=x.value,a),{});
const now=today.year+today.month+today.day;
async function get(path){
 const response=await fetch(API+path,{method:'GET',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json','user-agent':'Mozilla/5.0'}});
 if(!response.ok)throw Error('HTTP '+response.status);
 if(!/json/i.test(response.headers.get('content-type')||''))throw Error('response not JSON');
 const reader=response.body.getReader(),parts=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>4*1024*1024){await reader.cancel();throw Error('response exceeds 4 MiB');}parts.push(Buffer.from(value));}}finally{reader.releaseLock();}
 return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
async function capture(path){try{return {data:await get(path)}}catch(e){return {error:String(e.message||e),code:e.cause?.code||e.code||null}}}
function historyStats(rows,code){
 if(!Array.isArray(rows))return {error:'history schema invalid'};
 const clean=rows.filter(x=>Number.isFinite(dateNumber(x?.dEven))&&Number.isFinite(Number(x?.pClosing))&&Number(x.pClosing)>0).map(x=>({date:String(x.dEven),close:Number(x.pClosing)})).sort((a,b)=>a.date.localeCompare(b.date));
 const countField=v=>v!==null&&v!==undefined&&v!==''&&Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):null;
 const classified=rows.filter(x=>Number.isFinite(dateNumber(x?.dEven))&&Number.isFinite(Number(x?.pClosing))&&Number(x.pClosing)>0).map(x=>{
  const count=countField(x.zTotTran),volume=countField(x.qTotTran5J);
  return {date:String(x.dEven),status:count>0&&volume>0?'TRADED':count===0&&volume===0?'NO_TRADE':'UNKNOWN'};
 });
 const tradeActivity={tradedRows:classified.filter(x=>x.status==='TRADED').length,nonTradingRows:classified.filter(x=>x.status==='NO_TRADE').length,unknownRows:classified.filter(x=>x.status==='UNKNOWN').length,nonTradingDates:classified.filter(x=>x.status==='NO_TRADE').map(x=>x.date).sort().slice(-60),firstTradeDate:classified.filter(x=>x.status==='TRADED').map(x=>x.date).sort()[0]||null,lastTradeDate:classified.filter(x=>x.status==='TRADED').map(x=>x.date).sort().at(-1)||null};
 const last=clean.at(-1),first=clean[0],unique=new Set(clean.map(x=>x.date)).size,tail=clean.slice(-60);
 const gaps=tail.slice(1).map((x,i)=>dateNumber(x.date)-dateNumber(tail[i].date));
 const age=last?dateNumber(now)-dateNumber(last.date):null;
 return {rawRows:rows.length,validRows:clean.length,tradeActivity,uniqueDates:unique,firstDate:first?.date||null,lastDate:last?.date||null,lastClose:last?.close||null,ageDays:age,last60LargestGapDays:gaps.length?Math.max(...gaps):null,decisionHistoryCountAndAgeGate:clean.length>=60&&unique===clean.length&&age>=0&&age<=7,reportedRowCodeConflicts:rows.filter(x=>x?.insCode!=null&&(!validCode(x.insCode)||x.insCode!==code)).length};
}
(async()=>{
 const report={checkedAt:new Date().toISOString(),symbol,tehranDate:now,source:API,scope:'public read-only diagnostic; count/age is not proof of price adjustment, continuity or investment suitability',candidates:[]};
 const search=await capture('/Instrument/GetInstrumentSearch/'+encodeURIComponent(symbol));
 const rows=search.data?.instrumentSearch;
 report.search=Array.isArray(rows)?{exact:rows.filter(x=>norm(x.lVal18AFC)===norm(symbol)).map(x=>({insCode:String(x.insCode??''),codeExact:validCode(x.insCode),name:x.lVal30??null,flow:x.flow??null,yVal:x.yVal??null,cIsin:x.cIsin??null}))}:{error:search.error||'invalid search schema',code:search.code||null};
 for(const code of codes){
  const [identity,history,quote]=await Promise.all([capture('/Instrument/GetInstrumentInfo/'+code),capture('/ClosingPrice/GetClosingPriceDailyList/'+code+'/0'),capture('/ClosingPrice/GetClosingPriceInfo/'+code)]);
  const id=identity.data?.instrumentInfo??identity.data, q=quote.data?.closingPriceInfo;
  const h=history.data?historyStats(history.data.closingPriceDaily,code):{error:history.error,code:history.code};
  report.candidates.push({code,identity:id?{insCode:String(id.insCode??''),codeExact:validCode(id.insCode)&&id.insCode===code,name:id.lVal30??null,symbol:id.lVal18AFC??null,exactSymbol:norm(id.lVal18AFC)===norm(symbol),flow:id.flow??null,yVal:id.yVal??null,cIsin:id.cIsin??null,lastDate:id.lastDate??null}:{error:identity.error||'invalid identity schema',code:identity.code||null},history:h,quote:q?{date:String(q.dEven??''),closing:Number(q.pClosing),last:Number(q.pDrCotVal),latestHistoryMatchesQuote:!!h.lastDate&&h.lastDate===String(q.dEven??'')&&h.lastClose===Number(q.pClosing)}:{error:quote.error||'invalid quote schema',code:quote.code||null}});
 }
 // Second-stage audit of the October market transfer; never infer a splice factor.
 report.transitionEvidence=[];
 for(const code of codes.slice(0,2)){
  const [history,adjust,shares]=await Promise.all([capture('/ClosingPrice/GetClosingPriceDailyList/'+code+'/0'),capture('/ClosingPrice/GetPriceAdjustList/'+code),capture('/Instrument/GetInstrumentShareChange/'+code)]);
  const rows=history.data?.closingPriceDaily;
  const boundary=Array.isArray(rows)?rows.filter(x=>String(x.dEven)>='20261020'&&String(x.dEven)<='20261103').map(x=>Object.fromEntries(['dEven','insCode','pClosing','pYesterday','pDrCotVal','priceFirst','priceMin','priceMax','zTotTran','qTotTran5J'].filter(k=>Object.hasOwn(x,k)).map(k=>[k,x[k]]))):null;
  const describe=(result,key)=>{
   if(!result.data)return {error:result.error,code:result.code};
   const a=result.data[key];if(!Array.isArray(a))return {schemaUnverified:true,keys:Object.keys(result.data)};
   return {count:a.length,nearTransfer:a.filter(x=>{const d=String(x.dEven??x.date??x.recDate??'');return d>='20260901'&&d<='20261209';}).slice(0,30),sample:a.slice(0,2)};
  };
  report.transitionEvidence.push({code,boundary,historyError:history.error??null,adjustments:describe(adjust,'priceAdjust'),shareChanges:describe(shares,'instrumentShareChange')});
 }
 report.status='DIAGNOSTIC_ONLY';
 fs.mkdirSync('test-artifacts',{recursive:true});fs.writeFileSync('test-artifacts/vemelal-history-v159.json',JSON.stringify(report,null,2)+'\n');
 console.log('VEMELAL_DIAGNOSTIC '+JSON.stringify(report));
})().catch(error=>{console.error('DIAGNOSTIC_ERROR '+String(error.message||error));process.exitCode=1;});
