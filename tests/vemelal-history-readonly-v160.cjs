'use strict';
// v160: fresh read-only identity/history diagnostic. Never joins distinct InsCodes or ISINs.
// No portfolio, credentials, local storage, trading, alerts, recommendations or production writes.
const fs=require('node:fs');
const API='https://cdn.tsetmc.com/api';
const SYMBOL='وملل';
const KNOWN_CODES=['22899016679275800','24644999329120295','11982429911960831'];
const norm=s=>String(s??'').replace(/[\u200c\u200e\u200f\uFEFF\s]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
const validCode=x=>typeof x==='string'&&/^[0-9]{8,25}$/.test(x);
const dayNumber=s=>{
 s=String(s??'');if(!/^[0-9]{8}$/.test(s))return NaN;
 const y=+s.slice(0,4),m=+s.slice(4,6),d=+s.slice(6,8),dt=new Date(Date.UTC(y,m-1,d));
 return dt.getUTCFullYear()===y&&dt.getUTCMonth()+1===m&&dt.getUTCDate()===d?dt.getTime()/86400000:NaN;
};
const tehranDate=()=>{
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).filter(x=>x.type!=='literal').reduce((a,x)=>(a[x.type]=x.value,a),{});
 return p.year+p.month+p.day;
};
async function get(path){
 const r=await fetch(API+path,{method:'GET',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json','user-agent':'Mozilla/5.0'}});
 if(!r.ok)throw Error('HTTP '+r.status);
 if(!/json/i.test(r.headers.get('content-type')||''))throw Error('response not JSON');
 const reader=r.body.getReader(),parts=[];let total=0;
 try{while(true){const x=await reader.read();if(x.done)break;total+=x.value.byteLength;if(total>4*1024*1024){await reader.cancel();throw Error('response exceeds 4 MiB');}parts.push(Buffer.from(x.value));}}
 finally{reader.releaseLock();}
 return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
async function capture(path){try{return {data:await get(path)}}catch(e){return {error:String(e.message||e),code:e.cause?.code||e.code||null};}}
function stats(rows,code,today){
 if(!Array.isArray(rows))return {error:'history schema invalid'};
 const valid=rows.filter(x=>Number.isFinite(dayNumber(x?.dEven))&&Number.isFinite(Number(x?.pClosing))&&Number(x.pClosing)>0);
 const dates=valid.map(x=>String(x.dEven)).sort(),unique=[...new Set(dates)];
 const activity=valid.map(x=>{
  const count=x.zTotTran===null||x.zTotTran===undefined||x.zTotTran===''?null:Number(x.zTotTran);
  const volume=x.qTotTran5J===null||x.qTotTran5J===undefined||x.qTotTran5J===''?null:Number(x.qTotTran5J);
  return {date:String(x.dEven),status:Number.isSafeInteger(count)&&count>0&&Number.isSafeInteger(volume)&&volume>0?'TRADED':
   Number.isSafeInteger(count)&&count===0&&Number.isSafeInteger(volume)&&volume===0?'NO_TRADE':'UNKNOWN'};
 });
 const traded=activity.filter(x=>x.status==='TRADED').map(x=>x.date).sort();
 const tail=unique.slice(-60),gaps=tail.slice(1).map((x,i)=>dayNumber(x)-dayNumber(tail[i]));
 const last=valid.slice().sort((a,b)=>String(a.dEven).localeCompare(String(b.dEven))).at(-1);
 const age=last?dayNumber(today)-dayNumber(last.dEven):null;
 return {
  rawRows:rows.length,validRows:valid.length,uniqueDates:unique.length,duplicateDateCount:dates.length-unique.length,
  firstDate:unique[0]||null,lastDate:unique.at(-1)||null,lastClose:last?Number(last.pClosing):null,ageDays:age,
  tradedRows:traded.length,noTradeRows:activity.filter(x=>x.status==='NO_TRADE').length,
  unknownActivityRows:activity.filter(x=>x.status==='UNKNOWN').length,
  firstTradeDate:traded[0]||null,lastTradeDate:traded.at(-1)||null,
  last60LargestCalendarGapDays:gaps.length?Math.max(...gaps):null,
  decisionHistoryCountAndAgeGate:traded.length>=60&&unique.length===dates.length&&age!==null&&age>=0&&age<=7,
  wrongInsCodeRows:rows.filter(x=>x?.insCode!=null&&String(x.insCode)!==code).length
 };
}
(async()=>{
 const today=tehranDate();
 const report={checkedAt:new Date().toISOString(),tehranDate:today,symbol:SYMBOL,source:API,
  scope:'read-only diagnostic; CI success means probe executed, not verified or investment-ready',
  policy:{automaticCrossInsCodeJoin:false,automaticCrossIsinJoin:false,tradingSignalsEnabled:false,portfolioWrites:false},
  search:null,candidates:[],crosswalk:[],transitionEvidence:[],status:'DIAGNOSTIC_ONLY'};
 const sr=await capture('/Instrument/GetInstrumentSearch/'+encodeURIComponent(SYMBOL));
 const found=sr.data?.instrumentSearch;
 const exact=Array.isArray(found)?found.filter(x=>norm(x.lVal18AFC)===norm(SYMBOL)&&validCode(String(x.insCode??''))):[];
 const seen=new Set(),candidates=[];
 for(const x of exact){
  const code=String(x.insCode);if(seen.has(code))continue;seen.add(code);
  candidates.push({code,searchName:x.lVal30??null,searchSymbol:x.lVal18AFC??null,searchFlow:x.flow??null,searchYVal:x.yVal??null,searchIsin:x.cIsin??null});
 }
 for(const code of KNOWN_CODES)if(!seen.has(code)){seen.add(code);candidates.push({code,searchOnlyKnownHistoricalCandidate:true});}
 report.search=Array.isArray(found)?{status:'OK',rawCount:found.length,exactCandidateCount:exact.length,exactCandidates:candidates.filter(x=>!x.searchOnlyKnownHistoricalCandidate).map(x=>({insCode:x.code,name:x.searchName,flow:x.searchFlow,yVal:x.searchYVal,isin:x.searchIsin}))}:{status:'UNVERIFIED',error:sr.error||'invalid search schema'};
 for(const candidate of candidates.slice(0,20)){
  const code=candidate.code;
  const [info,identity,history,quote]=await Promise.all([
   capture('/Instrument/GetInstrumentInfo/'+code),
   capture('/Instrument/GetInstrumentIdentity/'+code),
   capture('/ClosingPrice/GetClosingPriceDailyList/'+code+'/0'),
   capture('/ClosingPrice/GetClosingPriceInfo/'+code)
  ]);
  const meta=info.data?.instrumentInfo??info.data??{};
  const ident=identity.data?.instrumentIdentity??identity.data??{};
  const q=quote.data?.closingPriceInfo;
  const rows=history.data?.closingPriceDaily;
  const h=history.data?stats(rows,code,today):{error:history.error,code:history.code};
  const identitySymbol=meta.lVal18AFC??ident.lVal18AFC??candidate.searchSymbol??null;
  const isin=meta.cIsin??ident.cIsin??candidate.searchIsin??null;
  const quoteDate=String(q?.dEven??q?.date??'');
  const quoteClose=Number(q?.pClosing);
  const quoteValid=!!q&&dayNumber(quoteDate)===dayNumber(quoteDate)&&Number.isFinite(quoteClose)&&quoteClose>0;
  const latestMatches=quoteValid&&h.lastDate===quoteDate&&h.lastClose===quoteClose;
  report.candidates.push({
   insCode:code,identity:{
    codeExact:String(meta.insCode??ident.insCode??'')===code,
    name:meta.lVal30??ident.lVal30??candidate.searchName??null,
    symbol:identitySymbol,exactSymbol:norm(identitySymbol)===norm(SYMBOL),
    isin,flow:meta.flow??ident.flow??candidate.searchFlow??null,
    yVal:meta.yVal??ident.yVal??candidate.searchYVal??null,
    marketCode:meta.cComVal??ident.cComVal??null,
    marketName:meta.lComVal??ident.lComVal??null
   },
   history:h,
   quote:q?{date:quoteDate,closing:quoteClose,last:Number(q.pDrCotVal),latestHistoryMatches:latestMatches}:{error:quote.error||'invalid quote schema',code:quote.code||null},
   technicalDisposition:h.decisionHistoryCountAndAgeGate&&latestMatches?'HISTORY_GATE_PASS_PENDING_INDEPENDENT_SOURCE_AND_ADJUSTMENT_REVIEW':'BLOCKED_INSUFFICIENT_OR_STALE_HISTORY'
  });
 }
 const current=report.candidates.filter(x=>x.identity.exactSymbol&&x.quote.latestHistoryMatches);
 for(const a of current)for(const b of report.candidates){
  if(a.insCode===b.insCode)continue;
  report.crosswalk.push({currentInsCode:a.insCode,otherInsCode:b.insCode,
   sameIsin:!!a.identity.isin&&!!b.identity.isin&&a.identity.isin===b.identity.isin,
   currentIsin:a.identity.isin,otherIsin:b.identity.isin,
   historyJoinAllowed:false,
   reason:'Different instrument codes are never concatenated automatically; ISIN and official transfer/corporate-action evidence must be reconciled first.'});
 }
 for(const code of KNOWN_CODES.slice(0,2)){
  const [adjust,shares]=await Promise.all([
   capture('/ClosingPrice/GetPriceAdjustList/'+code),
   capture('/Instrument/GetInstrumentShareChange/'+code)
  ]);
  const summarize=(r,key)=>{
   if(!r.data)return {error:r.error,code:r.code};
   const arr=r.data[key];
   if(!Array.isArray(arr))return {schemaUnverified:true,keys:Object.keys(r.data)};
   return {count:arr.length,nearCurrent:arr.filter(x=>{const d=String(x.dEven??x.date??'');return d>='20260801'&&d<=today;}).slice(0,40),sample:arr.slice(0,3)};
  };
  report.transitionEvidence.push({insCode:code,priceAdjustments:summarize(adjust,'priceAdjust'),shareChanges:summarize(shares,'instrumentShareChange')});
 }
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync('test-artifacts/vemelal-history-v160.json',JSON.stringify(report,null,2)+'\n');
 console.log('VEMELAL_DIAGNOSTIC_V160 '+JSON.stringify(report));
})().catch(e=>{console.error('VEMELAL_DIAGNOSTIC_ERROR '+String(e.message||e));process.exitCode=1;});
