'use strict';

// Read-only, bounded diagnostic of two public market-data paths outside the TSETMC CDN:
// the official TSE web gateway and Agah Research. No login, key, proxy, order or account access.
const fs=require('node:fs');
const pathModule=require('node:path');
const TZ='Asia/Tehran';
const SYMBOL='فولاد';
const ISIN='IRO1FOLD0001';
const MAX_MS=12000;

function normalize(value){
 return String(value??'').replace(/[\s\u200c\u200e\u200f\ufeff]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک');
}
function isIsoDate(value){
 const text=String(value??'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(text))return false;
 const date=new Date(text+'T00:00:00.000Z');
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===text;
}
function normalizeAgahHistoryRows(data){
 if(!Array.isArray(data))return {rows:[],invalidDateRowCount:0,duplicateDateCount:0};
 const rows=[],seen=new Set();let invalidDateRowCount=0,duplicateDateCount=0;
 for(const item of data){
  if(!item||typeof item!=='object'||!isIsoDate(item.dateOnly)){invalidDateRowCount++;continue;}
  const date=String(item.dateOnly);
  if(seen.has(date))duplicateDateCount++;
  seen.add(date);rows.push(item);
 }
 rows.sort((a,b)=>String(a.dateOnly).localeCompare(String(b.dateOnly)));
 return {rows,invalidDateRowCount,duplicateDateCount};
}
function parseAgahCandle(value){
 const match=/^([01]\d|2[0-3]):([0-5]\d)\|(\d+(?:\.\d+)?)$/.exec(String(value??''));
 if(!match)return null;
 const closePriceRial=Number(match[3]);
 if(!Number.isFinite(closePriceRial)||closePriceRial<=0)return null;
 return {time:match[1]+':'+match[2],closePriceRial};
}
function summarizeCandleRows(value){
 if(!Array.isArray(value))return {count:0,first:null,last:null,lastCandle:null,lastTimeFields:{}};
 const compact=row=>{
  if(Array.isArray(row))return row.slice(0,24).map(v=>
   v===null||['string','number','boolean'].includes(typeof v)?v:
   Array.isArray(v)?{type:'array',length:v.length}:{type:'object',keys:Object.keys(v).slice(0,8)});
  if(!row||typeof row!=='object')return row??null;
  return Object.fromEntries(Object.entries(row).slice(0,30).map(([k,v])=>[k,
   v===null||['string','number','boolean'].includes(typeof v)?v:
   Array.isArray(v)?{type:'array',length:v.length}:{type:'object',keys:Object.keys(v).slice(0,8)}
  ]));
 };
 const last=value.at(-1);
 const lastTimeFields=last&&typeof last==='object'&&!Array.isArray(last)
  ?Object.fromEntries(Object.entries(last).filter(([k,v])=>/time|date|hour|minute|timestamp|epoch/i.test(k)&&
   (v===null||['string','number','boolean'].includes(typeof v))).slice(0,16))
  :{};
 return {count:value.length,first:compact(value[0]),last:compact(last),
  lastCandle:parseAgahCandle(last),lastTimeFields};
}
function persianDate(iso){
 const date=new Date(iso+'T00:00:00.000Z');
 if(!Number.isFinite(date.getTime()))return null;
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{
  year:'numeric',month:'2-digit',day:'2-digit',timeZone:'UTC'
 }).formatToParts(date).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
 return p.year+'/'+p.month+'/'+p.day;
}
async function request(name,url,headers={}){
 const started=Date.now(),controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),MAX_MS);
 try{
  const response=await fetch(url,{method:'GET',cache:'no-store',redirect:'error',signal:controller.signal,
   headers:{Accept:'application/json, text/plain, */*','Accept-Language':'fa-IR,fa;q=0.9,en;q=0.5',
    'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',...headers}});
  const contentType=response.headers.get('content-type')||'';
  const raw=await response.text();
  let body=null,parseError=null;
  try{body=JSON.parse(raw);}catch(e){parseError=e.name||'JSON_PARSE_ERROR';}
  return {name,url,status:response.status,ok:response.ok,contentType,elapsedMs:Date.now()-started,
   bytes:Buffer.byteLength(raw),body,parseError};
 }catch(error){
  return {name,url,status:null,ok:false,contentType:'',elapsedMs:Date.now()-started,
   errorName:error?.name||'Error',errorCode:error?.cause?.code||error?.code||null};
 }finally{clearTimeout(timer);}
}
function shortResult(result){
 return {name:result.name,status:result.status,ok:result.ok,contentType:result.contentType,
  elapsedMs:result.elapsedMs,bytes:result.bytes,errorName:result.errorName||null,errorCode:result.errorCode||null,
  parseError:result.parseError||null};
}
async function main(){
 const report={checkedAt:new Date().toISOString(),timezone:TZ,symbol:SYMBOL,isin:ISIN,
  sources:{tseGateway:{status:'NOT_RUN'},agahResearch:{status:'NOT_RUN'}},acceptance:{module11:'UNVERIFIED',module16:'UNVERIFIED'}};

 // TSE gateway: one market-watch request and one market-date request; no guessed endpoints.
 const gwBase='https://webgw.tse.ir';
 const gwHeaders={'Referer':'https://www.tse.ir/'};
 const [watch,marketDate]=await Promise.all([
  request('tse-gateway-market-watch',gwBase+'/InstrumentProvider/api/v1/MarketWatch/MarketWatchCash/fa',gwHeaders),
  request('tse-gateway-market-date',gwBase+'/api/v1/PublicData/MarketDate/fa',gwHeaders)
 ]);
 const watchItems=Array.isArray(watch.body?.Items)?watch.body.Items:[];
 const gwRows=watchItems.filter(x=>normalize(x?.instrumentName)===normalize(SYMBOL));
 report.sources.tseGateway={
  requests:[shortResult(watch),shortResult(marketDate)],
  marketWatchRows:watchItems.length,
  exactSymbolRows:gwRows.length,
  exactSymbol:gwRows.slice(0,2).map(x=>({
   symbol:x.instrumentName||null,company:x.companyNamePersian||null,
   instrumentId:x.instrumentId||null,lastPrice:x.lastPrice??null,closingPrice:x.closingPrice??null,
   lastPriceChangePercent:x.lastPriceChangePercent??null,closingPriceChangePercent:x.closingPriceChangePercent??null,
   tradeVolume:x.tradeVolume??null,tradeValue:x.tradeValue??null,tradeCount:x.tradeCount??null,
   timeFields:Object.fromEntries(Object.entries(x).filter(([k])=>/time|date|even|hour/i.test(k)).slice(0,12))
  })),
  marketDateShape:Array.isArray(marketDate.body)?marketDate.body.slice(0,3):
   marketDate.body&&typeof marketDate.body==='object'?Object.keys(marketDate.body).slice(0,20):null
 };
 report.sources.tseGateway.status=gwRows.length?'SYMBOL_FOUND':watch.ok?'SYMBOL_NOT_FOUND':'UNVERIFIED_NETWORK_OR_HTTP';

 // Agah Research: public read-only stock card and daily history, with modest request count.
 const agahBase='https://research.agah.com/backend';
 const agahHeaders={'Referer':'https://research.agah.com/','Origin':'https://research.agah.com'};
 const [baseInfo,history]=await Promise.all([
  request('agah-stock-base-info',agahBase+'/stockDetails/baseInfo?isin='+encodeURIComponent(ISIN),agahHeaders),
  request('agah-stock-trade-history',agahBase+'/stockDetails/tradeHistorical?isin='+encodeURIComponent(ISIN),agahHeaders)
 ]);
 const top=baseInfo.body?.data?.topInfo||{};
  const historyData=history.body?.data;
  const rows=Array.isArray(historyData)?historyData:[];
  const normalizedHistory=normalizeAgahHistoryRows(historyData);
  const ordered=normalizedHistory.rows;
  const invalidDateRowCount=normalizedHistory.invalidDateRowCount;
  const duplicateDateCount=normalizedHistory.duplicateDateCount;
 const firstHistoryRow=rows[0]??null;
 const historyDataShape={
  bodyKeys:history.body&&typeof history.body==='object'?Object.keys(history.body).slice(0,20):[],
  dataType:Array.isArray(historyData)?'array':historyData===null?'null':typeof historyData,
  dataLength:rows.length,
   invalidDateRowCount,duplicateDateCount,
  dataKeys:historyData&&typeof historyData==='object'&&!Array.isArray(historyData)?Object.keys(historyData).slice(0,30):[],
  firstItemType:firstHistoryRow===null?'null':Array.isArray(firstHistoryRow)?'array':typeof firstHistoryRow,
  sampleRowKeys:firstHistoryRow&&typeof firstHistoryRow==='object'&&!Array.isArray(firstHistoryRow)?Object.keys(firstHistoryRow).slice(0,40):[],
  firstItemSample:firstHistoryRow&&typeof firstHistoryRow==='object'&&!Array.isArray(firstHistoryRow)
   ?Object.fromEntries(Object.entries(firstHistoryRow).slice(0,25).map(([k,v])=>[k,Array.isArray(v)?{type:'array',length:v.length}:v&&typeof v==='object'?{type:'object',keys:Object.keys(v).slice(0,8)}:v]))
   :Array.isArray(firstHistoryRow)?firstHistoryRow.slice(0,10):firstHistoryRow
 };
 const latest=ordered.at(-1)||null;
  const historicalTargetRows=ordered.filter(x=>x.dateOnly==='2026-12-15'); // 1405/09/24
  const historicalTarget=historicalTargetRows.length===1?historicalTargetRows[0]:null;
 const historicalClose=Number(historicalTarget?.closePrice);
 // Hard-coded previously recorded baseline only; this script does not reread the original workbook.
 const expectedCloseRial=5950;
 const quoteDate=String(top.lastTradeDateTime||'').slice(0,10);
 const quoteTime=String(top.lastTradeDateTime||'').slice(11,19);
 const quoteClose=Number(top.closingPriceToday);
  const quoteDateRows=ordered.filter(x=>x.dateOnly===quoteDate);
  const latestSameDate=Boolean(latest&&quoteDate&&latest.dateOnly===quoteDate&&quoteDateRows.length===1);
 const quoteHistoryCloseMatch=latestSameDate&&Number.isFinite(quoteClose)&&Number(latest.closePrice)===quoteClose;
 const latestCandles=summarizeCandleRows(latest?.todayCandles);
 const lastCandleMatchesLastPrice=Boolean(latestCandles.lastCandle&&Number(latest?.lastPrice)===latestCandles.lastCandle.closePriceRial);
 report.sources.agahResearch={
  requests:[shortResult(baseInfo),shortResult(history)],
  symbolIdentity:{baseInfoIsSuccess:baseInfo.body?.isSuccess===true,
   isin:top.instrumentIsin||baseInfo.body?.data?.instrumentIsin||null,symbol:top.symbol||baseInfo.body?.data?.symbol||null},
  quote:{lastPrice:top.lastPrice??null,closingPriceToday:top.closingPriceToday??null,
   lastTradeDateTime:top.lastTradeDateTime||null,parsedDate:quoteDate||null,parsedTime:quoteTime||null,
   lastTradeTimeVerified:Boolean(quoteTime&&quoteTime!=='00:00:00'),
   serverNow:top.now||null,unit:'RIAL'},
  history:{...historyDataShape,isSuccess:history.body?.isSuccess??null,statusCode:history.body?.statusCode??null,
   errorMessageLength:typeof history.body?.errorMessage==='string'?history.body.errorMessage.length:null,
   errorMessageSample:typeof history.body?.errorMessage==='string'?history.body.errorMessage.slice(0,180):null,
   rowCount:ordered.length,firstDate:ordered[0]?.dateOnly||null,lastDate:latest?.dateOnly||null,
   latest:{date:latest?.dateOnly||null,lastPrice:latest?.lastPrice??null,closePrice:latest?.closePrice??null,
    quantity:latest?.quantity??null,tradedCapital:latest?.tradedCapital??null,tradedCount:latest?.tradedCount??null,
    intradayCandles:latestCandles,lastCandleMatchesLastPrice},
   latestMatchesQuoteDate:latestSameDate,closingPriceMatchesLatestHistory:quoteHistoryCloseMatch,
   workbookCrosscheck1405_09_24:historicalTarget?{
    date:historicalTarget.dateOnly,closePriceRial:historicalClose,expectedTsedbCloseRial:expectedCloseRial,
    baselineType:'HARDCODED_PRIOR_RECORDED_TSEDB_VALUE',baselineIsHardCoded:true,originalWorkbookReRead:false,
    exactMatch:Number.isFinite(historicalClose)&&historicalClose===expectedCloseRial
   }:null}
 };
  const agahOk=baseInfo.ok&&history.ok&&top.instrumentIsin===ISIN&&ordered.length>0&&invalidDateRowCount===0&&duplicateDateCount===0;
 report.sources.agahResearch.status=agahOk?'READ_ONLY_DATA_RECEIVED':
  [baseInfo,history].some(x=>x.status===null)?'UNVERIFIED_NETWORK_TIMEOUT':
  [baseInfo,history].some(x=>x.status&&!x.ok)?'UNVERIFIED_HTTP_ERROR':'UNVERIFIED_RESPONSE_SCHEMA';
 report.acceptance.module11=agahOk&&latestSameDate&&quoteHistoryCloseMatch?'BROKER_QUOTE_HISTORY_RECONCILED_BUT_TRADE_TIME_UNVERIFIED':'UNVERIFIED';
  report.acceptance.module16=agahOk&&historicalTarget&&Number.isFinite(historicalClose)&&historicalClose===expectedCloseRial?
  'SECONDARY_BROKER_NUMERIC_MATCH_1405_09_24_ORIGIN_STILL_UNVERIFIED':'UNVERIFIED';

 const outDir=pathModule.join(process.cwd(),'artifacts');
 fs.mkdirSync(outDir,{recursive:true});
  fs.writeFileSync(pathModule.join(outDir,'live-broker-market-connectivity.json'),JSON.stringify(report,null,2)+'\n');
 console.log('LIVE_BROKER_MARKET_DIAGNOSTIC: '+JSON.stringify(report));
 console.log('NOTE: A successful HTTP/CI diagnostic is not itself live-data acceptance or proof of independent upstream origin.');
}
if(require.main===module){
 main().catch(error=>{
  console.error('LIVE_BROKER_MARKET_DIAGNOSTIC_FATAL: '+(error?.name||'Error'));
  process.exitCode=1;
 });
}
module.exports={normalize,isIsoDate,normalizeAgahHistoryRows,parseAgahCandle,summarizeCandleRows};