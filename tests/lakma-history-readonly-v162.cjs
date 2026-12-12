'use strict';
// Diagnostic only: fixed public ticker, no account, portfolio, trading, credentials or writes outside local CI evidence.
const fs=require('node:fs');
const API='https://cdn.tsetmc.com/api';
const symbol='لکما';
const norm=s=>String(s??'').replace(/[\u200c\u200e\u200f\uFEFF\s]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');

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
 const integer=v=>(typeof v==='number'||(typeof v==='string'&&v.trim()!==''))&&Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):null;
 const clean=rows.filter(x=>Number.isFinite(dateNumber(x?.dEven))&&Number.isFinite(Number(x?.pClosing))&&Number(x.pClosing)>0).map(x=>{
  const count=integer(x.zTotTran),volume=integer(x.qTotTran5J);
  return {date:String(x.dEven),close:Number(x.pClosing),count,volume,activity:count>0&&volume>0?'TRADED':count===0&&volume===0?'NO_TRADE':'UNKNOWN'};
 }).sort((a,b)=>a.date.localeCompare(b.date));
 const tail=clean.slice(-250),trades=tail.filter(x=>x.activity==='TRADED'),last=tail.at(-1),lastTrade=trades.at(-1);
 const age=lastTrade?dateNumber(now)-dateNumber(lastTrade.date):null;
 return {rawRows:rows.length,validRows:clean.length,uniqueDates:new Set(clean.map(x=>x.date)).size,reportedRowCodeConflicts:rows.filter(x=>x?.insCode!=null&&(!validCode(x.insCode)||x.insCode!==code)).length,
  lastRaw:last||null,lastActualTradeAll:clean.filter(x=>x.activity==='TRADED').at(-1)||null,appWindow:{rows:tail.length,tradedRows:trades.length,nonTradingRows:tail.filter(x=>x.activity==='NO_TRADE').length,unknownRows:tail.filter(x=>x.activity==='UNKNOWN').length,lastTrade:lastTrade||null,ageDays:age,decisionCountPass:trades.length>=60,decisionFreshnessPass:age!==null&&age>=0&&age<=7,tail:tail.slice(-15)}};
}
(async()=>{
 const report={checkedAt:new Date().toISOString(),symbol,tehranDate:now,source:API,scope:'public read-only diagnostic; no price adjustment attestation or trade recommendation',candidates:[]};
 const search=await capture('/Instrument/GetInstrumentSearch/'+encodeURIComponent(symbol));
 const rows=search.data?.instrumentSearch;
 const exact=Array.isArray(rows)?rows.filter(x=>norm(x.lVal18AFC)===norm(symbol)):[];
 report.search=Array.isArray(rows)?{exact:exact.map(x=>({insCode:String(x.insCode??''),codeExact:validCode(x.insCode),name:x.lVal30??null,flow:x.flow??null,yVal:x.yVal??null}))}:{error:search.error||'invalid search schema',code:search.code||null};
 const codes=[...new Set(exact.filter(x=>validCode(x.insCode)).map(x=>x.insCode))];
 if(codes.length>10){report.search.error='too many exact identities; not selecting any';}
 else for(const code of codes){
  const [identity,history,quote]=await Promise.all([capture('/Instrument/GetInstrumentInfo/'+code),capture('/ClosingPrice/GetClosingPriceDailyList/'+code+'/0'),capture('/ClosingPrice/GetClosingPriceInfo/'+code)]);
  const id=identity.data?.instrumentInfo??identity.data,q=quote.data?.closingPriceInfo;
  report.candidates.push({code,identity:id?{insCode:String(id.insCode??''),codeExact:validCode(id.insCode)&&id.insCode===code,name:id.lVal30??null,symbol:id.lVal18AFC??null,exactSymbol:norm(id.lVal18AFC)===norm(symbol),flow:id.flow??null,yVal:id.yVal??null,cIsin:id.cIsin??null,lastDate:id.lastDate??null}:{error:identity.error||'invalid identity schema'},history:history.data?historyStats(history.data.closingPriceDaily,code):{error:history.error,code:history.code},quote:q?{date:String(q.dEven??''),closing:Number(q.pClosing),last:Number(q.pDrCotVal),count:q.zTotTran??null,volume:q.qTotTran5J??null}:{error:quote.error||'invalid quote schema'}});
 }
 report.status='DIAGNOSTIC_ONLY';fs.mkdirSync('test-artifacts',{recursive:true});fs.writeFileSync('test-artifacts/lakma-history-v162.json',JSON.stringify(report,null,2)+'\n');console.log('LAKMA_DIAGNOSTIC '+JSON.stringify(report));
})().catch(e=>{console.error('DIAGNOSTIC_ERROR '+String(e.message||e));process.exitCode=1;});
