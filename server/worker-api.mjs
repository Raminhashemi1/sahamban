import {createPilotPendingOrder,findPilotPendingOrder} from './pilot-orders-api.mjs';
import {createPrepaidOrder,findPrepaidPendingOrder} from './prepaid-orders-api.mjs';
import {prepaidAccountOverview} from './prepaid-account-overview.mjs';
/*
 * Sahamban Pro — Cloudflare Workers API prototype, NO production deployment.
 * Read-only public TSETMC/CODAL data proxy, entitlement lookup and optional
 * private-pilot pending-order records. NO checkout, payment verification,
 * enrollment, login or banking.
 * Environment: SAHAMBAN_DB (private D1 binding), AUTH_HMAC_SECRET (secret),
 * PWA_ORIGIN (exact origin, e.g. https://raminhashemi1.github.io).
 * The short-lived HMAC token is for a controlled private pilot, not a
 * substitute for a full user login/identity service for commercial launch.
 */
const TOKEN_ISSUER='sahamban-pilot',TOKEN_AUDIENCE='sahamban-api';
const SUBJECT=/^[A-Za-z0-9][A-Za-z0-9._:@|/-]{0,255}$/;
const TOKEN_ID=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const QUERY=`SELECT u.id AS user_id, u.status AS account_status,
 CASE WHEN pe.paid_until IS NOT NULL AND (le.paid_until IS NULL OR pe.paid_until>le.paid_until) THEN pe.paid_until ELSE le.paid_until END AS paid_until,
 COALESCE(le.suspended,0) AS suspended,COALESCE(le.auto_renew_cancelled,0) AS auto_renew_cancelled
 FROM sahamban_users u
 LEFT JOIN subscription_entitlements le ON le.user_id=u.id
 LEFT JOIN prepaid_subscription_entitlements pe ON pe.user_id=u.id
 WHERE u.auth_subject=? LIMIT 1`;
const encoder=new TextEncoder();
const CODAL_SYMBOL=/^[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFFA-Za-z0-9‌‍]{1,20}$/u;
const CODAL_NETWORK_CODES=new Map([
 ['ENOTFOUND','DNS'],['EAI_AGAIN','DNS'],['ENODATA','DNS'],
 ['UND_ERR_CONNECT_TIMEOUT','CONNECT_TIMEOUT'],['ETIMEDOUT','CONNECT_TIMEOUT'],
 ['ECONNREFUSED','CONNECT_REFUSED'],['ENETUNREACH','NETWORK_UNREACHABLE'],['EHOSTUNREACH','NETWORK_UNREACHABLE'],
 ['ECONNRESET','CONNECTION_RESET'],['UND_ERR_SOCKET','CONNECTION_RESET'],
 ['UND_ERR_HEADERS_TIMEOUT','HTTP_TIMEOUT'],['UND_ERR_BODY_TIMEOUT','HTTP_TIMEOUT'],
 ['ERR_TLS_CERT_ALTNAME_INVALID','TLS'],['CERT_HAS_EXPIRED','TLS'],['DEPTH_ZERO_SELF_SIGNED_CERT','TLS'],
 ['UNABLE_TO_VERIFY_LEAF_SIGNATURE','TLS'],['SELF_SIGNED_CERT_IN_CHAIN','TLS'],['UNABLE_TO_GET_ISSUER_CERT_LOCALLY','TLS'],['ERR_SSL_WRONG_VERSION_NUMBER','TLS']
]);
function codalNetworkCategory(error){
 const visited=new Set();let found=null;
 function visit(e,depth=0){
  if(!e||typeof e!=='object'||depth>4||visited.has(e)||found)return;
  visited.add(e);
  if(CODAL_NETWORK_CODES.has(e.code)){found=CODAL_NETWORK_CODES.get(e.code);return;}
  visit(e.cause,depth+1);
  if(Array.isArray(e.errors))for(const nested of e.errors.slice(0,8))visit(nested,depth+1);
 }
 visit(error);return found;
}
function codalNormalizeSymbol(value){
 return String(value??'').replace(/[\s\u200c\u200e\u200f\ufeff]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toUpperCase();
}
function codalGregorianToJalali(value){
 const digits=String(value??'').replace(/[^0-9]/g,'').slice(0,8);
 if(!/^\d{8}$/.test(digits))return '';
 const year=Number(digits.slice(0,4)),month=Number(digits.slice(4,6)),day=Number(digits.slice(6,8));
 const date=new Date(Date.UTC(year,month-1,day));
 if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)return '';
 try{
  const formatter=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{
   year:'numeric',month:'2-digit',day:'2-digit',timeZone:'UTC'
  });
  const parts=Object.fromEntries(formatter.formatToParts(date).map(part=>[part.type,part.value]));
  if(!/^14\d{2}$/.test(parts.year||'')&&!/^13\d{2}$/.test(parts.year||''))return '';
  return parts.year+'/'+String(parts.month).padStart(2,'0')+'/'+String(parts.day).padStart(2,'0');
 }catch(_){return '';}
}
function tsetmcDateWithinDays(value,maxAgeDays=7,now=Date.now()){
 const digits=String(value??'');
 if(!/^\d{8}$/.test(digits))return false;
 const year=Number(digits.slice(0,4)),month=Number(digits.slice(4,6)),day=Number(digits.slice(6,8));
 const timestamp=Date.UTC(year,month-1,day),date=new Date(timestamp);
 if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)return false;
 const age=now-timestamp;
 return age>=-86400000&&age<=maxAgeDays*86400000;
}
async function resolveTsetmcInstrumentId(candidates,fetchImpl=fetch){
 const unique=[...new Map(candidates.map(item=>[String(item?.insCode??''),item])).values()]
  .filter(item=>TSETMC_INSTRUMENT_ID(String(item?.insCode??'')));
 if(unique.length===1)return {instrumentId:String(unique[0].insCode),resolution:'EXACT_SYMBOL_UNIQUE_ID'};
 if(!unique.length)return null;
 // Duplicate ticker names are common in the exchange instrument master. Only
 // consider candidates marked current by TSETMC, then corroborate with a
 // recent active quote and a matching daily-history row for the same insCode.
 const currentCandidates=unique.filter(item=>Number(item?.lastDate)===1);
 if(!currentCandidates.length)return null;
 const checks=await Promise.all(currentCandidates.map(async item=>{
  const instrumentId=String(item.insCode);
  const [price,history]=await Promise.all([
   proxyTsetmcRequest('closing-price',{instrumentId},fetchImpl),
   proxyTsetmcRequest('daily-history',{instrumentId},fetchImpl)
  ]);
  const info=price.body?.closingPriceInfo||{};
  const finalDate=String(info.finalLastDate??'');
  const historyRows=Array.isArray(history.body?.closingPriceDaily)?history.body.closingPriceDaily:[];
  const matchedRows=historyRows.filter(row=>String(row?.insCode??'')===instrumentId&&
   String(row?.dEven??'')===finalDate);
  const matchedRow=matchedRows.length===1?matchedRows[0]:null;
  const positiveFinite=value=>Number.isFinite(Number(value))&&Number(value)>0;
  const quoteCode=String(info.insCode??'');
  // TSETMC currently emits the placeholder '0' in closingPriceInfo.insCode for
  // some instruments; the daily-history row remains the authoritative ID check.
  const quoteIdentityValid=!quoteCode||quoteCode==='0'||quoteCode===instrumentId;
  const quoteValid=price.status===200&&quoteIdentityValid&&info.last===true&&
   String(info.instrumentState?.cEtavalTitle??'')==='مجاز'&&
   positiveFinite(info.pClosing)&&positiveFinite(info.zTotTran)&&
   positiveFinite(info.qTotTran5J)&&positiveFinite(info.qTotCap)&&
   tsetmcDateWithinDays(finalDate,7);
  const historyValid=history.status===200&&!!matchedRow&&positiveFinite(matchedRow.pClosing)&&
   Number(matchedRow.pClosing)===Number(info.pClosing)&&
   positiveFinite(matchedRow.zTotTran)&&positiveFinite(matchedRow.qTotTran5J)&&positiveFinite(matchedRow.qTotCap);
  return {instrumentId,valid:quoteValid&&historyValid};
 }));
 const valid=checks.filter(item=>item.valid);
 return valid.length===1?{instrumentId:valid[0].instrumentId,resolution:'UNIQUE_RECENT_ACTIVE_QUOTE_AND_HISTORY'}:null;
}
async function proxyCodalSearch(symbol,fetchImpl=fetch){
 if(typeof symbol!=='string'||!CODAL_SYMBOL.test(symbol)||/[\s\u0000-\u001F\u007F]/u.test(symbol))return {status:400,body:{error:'INVALID_SYMBOL'}};
 // search.codal.ir is geo-restricted from the global Worker egress. Use the
 // TSETMC Codal mirror for issuer-scoped disclosure metadata; never claim it
 // is a direct CODAL response or authenticated original-document evidence.
 const instrument=await proxyTsetmcRequest('instrument-search',{symbol},fetchImpl);
 if(instrument.status!==200)return instrument;
 if(!Array.isArray(instrument.body?.instrumentSearch))
  return {status:502,body:{error:'UPSTREAM_INSTRUMENT_SCHEMA_INVALID'}};
 const candidates=instrument.body.instrumentSearch
  .filter(item=>codalNormalizeSymbol(item?.lVal18AFC||item?.lVal18)===codalNormalizeSymbol(symbol)&&
   TSETMC_INSTRUMENT_ID(String(item?.insCode??'')));
 if(!candidates.length){
  return {status:200,body:{
   contentType:'application/json; charset=utf-8',
   raw:JSON.stringify({Total:0,Page:1,Letters:[]}),
   source:'TSETMC_CODAL_MIRROR',directCodal:false,originVerified:false
  }};
 }
 const resolved=await resolveTsetmcInstrumentId(candidates,fetchImpl);
 if(!resolved)return {status:409,body:{error:'AMBIGUOUS_INSTRUMENT_ID'}};
 const instrumentId=resolved.instrumentId;
 const prepared=await proxyTsetmcRequest('codal-prepared-data',{instrumentId,top:50},fetchImpl);
 if(prepared.status!==200)return prepared;
 if(!Array.isArray(prepared.body?.preparedData)||prepared.body.preparedData.length>50)
  return {status:502,body:{error:'UPSTREAM_CODAL_SCHEMA_INVALID'}};
 const rows=prepared.body.preparedData;
 const letters=rows.filter(row=>codalNormalizeSymbol(row?.symbol)===codalNormalizeSymbol(symbol)).map(row=>{
  const published=codalGregorianToJalali(row?.publishDateTime_DEven??row?.publishDateTime_Gregorian);
  return {
   Symbol:String(row?.symbol??''),
   Title:String(row?.title??''),
   TracingNo:String(row?.tracingNo??''),
   PublishDateTime:published,
   SentDateTime:published,
   HasExcel:Number(row?.hasExcelReport)===1,
   HasPdf:Number(row?.hasPDFReport)>0,
   Url:'',
   ExcelUrl:'',
   TsetmcMainTableRowID:row?.mainTableRowID??null,
   TsetmcAttachmentID:row?.attachmentID??null
  };
 });
 const sourcePath='/api/Codal/GetPreparedDataByInsCode/50/'+instrumentId;
 return {status:200,body:{
  contentType:'application/json; charset=utf-8',
  raw:JSON.stringify({Total:letters.length,Page:1,Letters:letters}),
  source:'TSETMC_CODAL_MIRROR',sourceUrl:'https://cdn.tsetmc.com'+sourcePath,
  directCodal:false,originVerified:false,instrumentId,instrumentResolution:resolved.resolution
 }};
}
function codalAsciiDigits(value){
 return String(value??'').replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776))
  .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
}
const TSETMC_INSTRUMENT_ID=id=>typeof id==='string'&&id.length>=8&&id.length<=25&&/^[0-9]+$/.test(id);
async function readBoundedUpstreamText(response,maxBytes){
 const reader=response.body?.getReader();
 if(!reader)return '';
 const decoder=new TextDecoder();
 let bytes=0,text='';
 try{
  while(true){
   const chunk=await reader.read();
   if(chunk.done)break;
   bytes+=chunk.value?.byteLength||0;
   if(bytes>maxBytes){
    await reader.cancel().catch(()=>{});
    return null;
   }
   text+=decoder.decode(chunk.value,{stream:true});
  }
  return text+decoder.decode();
 }finally{try{reader.releaseLock();}catch(_){}}
}
async function proxyTsetmcRequest(resource,params,fetchImpl=fetch){
 let path;
 if(resource==='instrument-search'&&params&&typeof params.symbol==='string'&&CODAL_SYMBOL.test(params.symbol)){
  path='/api/Instrument/GetInstrumentSearch/'+encodeURIComponent(params.symbol);
 }else if(resource==='closing-price'&&params&&TSETMC_INSTRUMENT_ID(params.instrumentId)){
  path='/api/ClosingPrice/GetClosingPriceInfo/'+params.instrumentId;
 }else if(resource==='daily-history'&&params&&TSETMC_INSTRUMENT_ID(params.instrumentId)){
  path='/api/ClosingPrice/GetClosingPriceDailyList/'+params.instrumentId+'/0';
 }else if(resource==='codal-prepared-data'&&params&&TSETMC_INSTRUMENT_ID(params.instrumentId)&&
     Number.isSafeInteger(params.top)&&params.top>=1&&params.top<=50){
  path='/api/Codal/GetPreparedDataByInsCode/'+params.top+'/'+params.instrumentId;
 }else if(resource==='codal-attachments-by-tracing'&&params&&typeof params.tracingNo==='string'&&
     /^\d{1,20}$/.test(params.tracingNo)&&BigInt(params.tracingNo)>0n){
  path='/api/Codal/GetFileAttachmentByTracingNo/'+params.tracingNo;
 }else if(resource==='codal-attachments-by-row'&&params&&typeof params.mainTableRowID==='string'&&
     /^\d{1,20}$/.test(params.mainTableRowID)&&BigInt(params.mainTableRowID)>0n){
  path='/api/Codal/GetFileAttachmentByMainTableRowId/'+params.mainTableRowID;
 }else return {status:400,body:{error:'INVALID_TSETMC_REQUEST'}};
 // Fixed, reviewed public mirrors only; never accept a caller-supplied host or URL.
 const upstreams=['https://cdn.tsetmc.com','https://cdn10.tsetmc.com'];
 for(let attempt=0;attempt<upstreams.length;attempt++){
  const endpoint=new URL(path,upstreams[attempt]);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7000);
  try{
   const upstream=await fetchImpl(endpoint.toString(),{
    method:'GET',cache:'no-store',redirect:'error',signal:controller.signal,
    headers:{
     Accept:'application/json',
     'Accept-Language':'fa-IR,fa;q=0.9,en;q=0.8',
     'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
     Referer:'https://www.tsetmc.com/'
    }
   });
   if(upstream.status===429)return {status:429,body:{error:'UPSTREAM_RATE_LIMIT'}};
   if(upstream.status!==200){
    // Do not route around an explicit upstream rate limit or access denial.
    // Retry the fixed mirror only for transient server-side failures.
    if(attempt===0&&[502,503,504].includes(upstream.status))continue;
    return {status:502,body:{error:'UPSTREAM_HTTP_ERROR',upstreamStatus:upstream.status,attempts:attempt+1}};
   }
   const contentType=upstream.headers.get('content-type')||'';
   if(!/json/i.test(contentType))return {status:502,body:{error:'UPSTREAM_CONTENT_TYPE_UNVERIFIED'}};
   const length=Number(upstream.headers.get('content-length')||0);
   if(length>2097152)return {status:502,body:{error:'UPSTREAM_RESPONSE_TOO_LARGE'}};
   const raw=await readBoundedUpstreamText(upstream,2097152);
   if(raw===null)return {status:502,body:{error:'UPSTREAM_RESPONSE_TOO_LARGE'}};
   if(!raw)return {status:502,body:{error:'UPSTREAM_RESPONSE_INVALID_SIZE'}};
   let body;
   try{body=JSON.parse(raw);}catch(_){return {status:502,body:{error:'UPSTREAM_INVALID_JSON'}};}
   return {status:200,body};
  }catch(error){
   if(attempt===0&&(error?.name==='AbortError'||error instanceof TypeError))continue;
   const networkCategory=codalNetworkCategory(error);
   return {status:error?.name==='AbortError'?504:502,
    body:{error:error?.name==='AbortError'?'UPSTREAM_TIMEOUT':'UPSTREAM_NETWORK_ERROR',attempts:attempt+1,...(networkCategory?{networkCategory}:{})}};
  }finally{clearTimeout(timer);}
 }
 return {status:502,body:{error:'UPSTREAM_NETWORK_ERROR',attempts:upstreams.length}};
}

const TSETMC_CODAL_ROW_ID=id=>typeof id==='string'&&/^\d{1,20}$/.test(id)&&BigInt(id)>0n;
const CODAL_ATTACHMENT_MAX_BYTES=25*1024*1024;
function codalFileNameKey(value){
 return String(value??'').trim().replace(/^"(.*)"$/,'$1').replace(/\s+/g,' ')
  .replace(/ي/g,'ی').replace(/ك/g,'ک');
}
function codalAttachmentExtension(value){
 return String(value??'').trim().replace(/^\./,'').toLowerCase();
}
function codalAttachmentMagic(bytes){
 if(bytes?.length>=5&&bytes[0]===0x25&&bytes[1]===0x50&&bytes[2]===0x44&&bytes[3]===0x46&&bytes[4]===0x2d)return 'pdf';
 if(bytes?.length>=4&&bytes[0]===0x50&&bytes[1]===0x4b&&bytes[2]===0x03&&bytes[3]===0x04)return 'xlsx';
 if(bytes?.length>=8&&bytes[0]===0xd0&&bytes[1]===0xcf&&bytes[2]===0x11&&bytes[3]===0xe0&&
    bytes[4]===0xa1&&bytes[5]===0xb1&&bytes[6]===0x1a&&bytes[7]===0xe1)return 'xls';
 return null;
}
async function readBoundedUpstreamBytes(response,maxBytes){
 const length=response.headers.get('content-length');
 if(length!==null&&!/^\d+$/.test(length))return undefined;
 const expectedLength=length===null?null:Number(length);
 if(expectedLength!==null&&expectedLength>maxBytes)return null;
 const reader=response.body?.getReader();
 if(!reader)return undefined;
 const chunks=[];let total=0;
 try{
  while(true){
   const part=await reader.read();
   if(part.done)break;
   const chunk=part.value instanceof Uint8Array?part.value:new Uint8Array(part.value||[]);
   total+=chunk.byteLength;
   if(total>maxBytes){await reader.cancel().catch(()=>{});return null;}
   chunks.push(chunk);
  }
 }finally{try{reader.releaseLock();}catch{}}
 if(expectedLength!==null&&total!==expectedLength)return undefined;
 if(!total)return new Uint8Array();
 const bytes=new Uint8Array(total);let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 return bytes;
}
async function proxyCodalAttachments(symbol,tracingNo,fetchImpl=fetch){
 if(typeof symbol!=='string'||!CODAL_SYMBOL.test(symbol)||/[\s\u0000-\u001F\u007F]/u.test(symbol)||
    typeof tracingNo!=='string'||!/^\d{1,20}$/.test(tracingNo)||BigInt(tracingNo)<=0n)
  return {status:400,body:{error:'INVALID_CODAL_ATTACHMENT_QUERY'}};
 const instrument=await proxyTsetmcRequest('instrument-search',{symbol},fetchImpl);
 if(instrument.status!==200)return instrument;
 if(!Array.isArray(instrument.body?.instrumentSearch))
  return {status:502,body:{error:'UPSTREAM_INSTRUMENT_SCHEMA_INVALID'}};
 const candidates=instrument.body.instrumentSearch
  .filter(item=>codalNormalizeSymbol(item?.lVal18AFC||item?.lVal18)===codalNormalizeSymbol(symbol)&&
    TSETMC_INSTRUMENT_ID(String(item?.insCode??'')));
 if(!candidates.length)return {status:404,body:{error:'INSTRUMENT_NOT_FOUND'}};
 const resolved=await resolveTsetmcInstrumentId(candidates,fetchImpl);
 if(!resolved)return {status:409,body:{error:'AMBIGUOUS_INSTRUMENT_ID'}};
 const prepared=await proxyTsetmcRequest('codal-prepared-data',{instrumentId:resolved.instrumentId,top:50},fetchImpl);
 if(prepared.status!==200)return prepared;
 if(!Array.isArray(prepared.body?.preparedData)||prepared.body.preparedData.length>50)
  return {status:502,body:{error:'UPSTREAM_CODAL_SCHEMA_INVALID'}};
 const filingRows=prepared.body.preparedData
  .filter(row=>codalNormalizeSymbol(row?.symbol)===codalNormalizeSymbol(symbol)&&
   codalAsciiDigits(row?.tracingNo)===tracingNo);
 const mainRows=[...new Set(filingRows.map(row=>String(row?.mainTableRowID??'')).filter(TSETMC_CODAL_ROW_ID))];
 if(mainRows.length!==1)return {status:mainRows.length?409:404,body:{error:mainRows.length?'AMBIGUOUS_CODAL_FILING':'CODAL_FILING_NOT_FOUND'}};
 const [byTrace,byRow]=await Promise.all([
  proxyTsetmcRequest('codal-attachments-by-tracing',{tracingNo},fetchImpl),
  proxyTsetmcRequest('codal-attachments-by-row',{mainTableRowID:mainRows[0]},fetchImpl)
 ]);
 if(byTrace.status!==200)return byTrace;
 if(byRow.status!==200)return byRow;
 if(!Array.isArray(byTrace.body?.fileAttachment)||!Array.isArray(byRow.body?.fileAttachment)||
    byTrace.body.fileAttachment.length>100||byRow.body.fileAttachment.length>100)
  return {status:502,body:{error:'UPSTREAM_ATTACHMENT_SCHEMA_INVALID'}};
 const traceRows=byTrace.body.fileAttachment;
 const rowRows=byRow.body.fileAttachment;
 const attachments=[];
 for(const item of traceRows){
  const id=String(item?.id??''),fileName=String(item?.fileName??''),nameKey=codalFileNameKey(fileName);
  const extension=codalAttachmentExtension(item?.fileExtension),rowOrder=Number(item?.rowOrder);
  if(!TSETMC_CODAL_ROW_ID(id)||!nameKey||nameKey.length>240||!['pdf','xls','xlsx'].includes(extension)||
     codalAsciiDigits(item?.tracingNo)!==tracingNo||!Number.isSafeInteger(rowOrder)||rowOrder<1||rowOrder>100)continue;
  const sameTraceId=traceRows.filter(row=>String(row?.id??'')===id);
  if(sameTraceId.length!==1)continue;
  const corroborated=rowRows.filter(row=>String(row?.id??'')===id&&
   codalFileNameKey(row?.fileName)===nameKey&&codalAttachmentExtension(row?.fileExtension)===extension);
  if(corroborated.length!==1)continue;
  attachments.push({id,rowOrder,fileName,fileExtension:extension});
 }
 if(!attachments.length)return {status:404,body:{error:'CODAL_ATTACHMENT_NOT_FOUND'}};
 if(attachments.length>20)return {status:502,body:{error:'CODAL_ATTACHMENT_LIST_TOO_LARGE'}};
 if(new Set(attachments.map(item=>item.rowOrder)).size!==attachments.length)
  return {status:409,body:{error:'AMBIGUOUS_CODAL_ATTACHMENT_ROW_ORDER'}};
 attachments.sort((a,b)=>a.rowOrder-b.rowOrder||a.id.localeCompare(b.id));
 return {status:200,body:{
  source:'TSETMC_CODAL_MIRROR',directCodal:false,originVerified:false,
  financialEvidence:'INSUFFICIENT_EVIDENCE',symbol,tracingNo,mainTableRowID:mainRows[0],
  instrumentId:resolved.instrumentId,instrumentResolution:resolved.resolution,
  attachments
 }};
}
async function proxyCodalAttachment(symbol,tracingNo,attachmentId,fetchImpl=fetch){
 if(typeof attachmentId!=='string'||!TSETMC_CODAL_ROW_ID(attachmentId))
  return {status:400,body:{error:'INVALID_ATTACHMENT_ID'}};
 const metadata=await proxyCodalAttachments(symbol,tracingNo,fetchImpl);
 if(metadata.status!==200)return metadata;
 const matches=metadata.body.attachments.filter(item=>item.id===attachmentId);
 if(matches.length!==1)return {status:404,body:{error:'CODAL_ATTACHMENT_NOT_FOUND'}};
 const selected=matches[0],path='/api/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/'+tracingNo+'/'+selected.rowOrder;
 for(let attempt=0;attempt<2;attempt++){
  const host=attempt===0?'https://cdn.tsetmc.com':'https://cdn10.tsetmc.com';
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  try{
   const upstream=await fetchImpl(new URL(path,host+'/api').toString(),{
    method:'GET',cache:'no-store',redirect:'error',signal:controller.signal,
    headers:{Accept:'*/*','Accept-Language':'fa-IR,fa;q=0.9,en;q=0.8',
     'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
     Referer:'https://www.tsetmc.com/'}
   });
   if(upstream.status===429)return {status:429,body:{error:'UPSTREAM_RATE_LIMIT'}};
   if(upstream.status!==200){
    if(attempt===0&&[502,503,504].includes(upstream.status))continue;
    return {status:502,body:{error:'UPSTREAM_ATTACHMENT_HTTP_ERROR',upstreamStatus:upstream.status}};
   }
   const contentType=(upstream.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
   if(contentType==='text/html')return {status:502,body:{error:'UPSTREAM_ATTACHMENT_NOT_A_DOCUMENT'}};
   const expectedUpstreamMime=selected.fileExtension==='pdf'?'application/pdf':selected.fileExtension==='xlsx'?
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/vnd.ms-excel';
   if(contentType&&contentType!==expectedUpstreamMime&&contentType!=='application/octet-stream'&&contentType!=='binary/octet-stream')
    return {status:502,body:{error:'UPSTREAM_ATTACHMENT_CONTENT_TYPE_MISMATCH'}};
   const bytes=await readBoundedUpstreamBytes(upstream,CODAL_ATTACHMENT_MAX_BYTES);
   if(bytes===null)return {status:502,body:{error:'UPSTREAM_ATTACHMENT_TOO_LARGE'}};
   if(bytes===undefined)return {status:502,body:{error:'UPSTREAM_ATTACHMENT_LENGTH_MISMATCH'}};
   const magic=codalAttachmentMagic(bytes);
   if(!magic||magic!==selected.fileExtension)return {status:502,body:{error:'UPSTREAM_ATTACHMENT_SIGNATURE_MISMATCH'}};
   const mime=magic==='pdf'?'application/pdf':magic==='xlsx'?
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/vnd.ms-excel';
   const safeName=codalFileNameKey(selected.fileName).replaceAll(String.fromCharCode(92),'_').replaceAll('/','_').replace(/[\u0000-\u001F\u007F]/g,'_').slice(0,180)||('codal-attachment.'+magic);
   const encodedName=encodeURIComponent(safeName).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
   return {status:200,bytes,headers:{
    'Content-Type':mime,'Content-Length':String(bytes.byteLength),
    'Content-Disposition':"attachment; filename=attachment."+magic+"; filename*=UTF-8''"+encodedName,
    'Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':'sandbox','Referrer-Policy':'no-referrer',
    'X-Sahamban-Source':'TSETMC_CODAL_MIRROR','X-Sahamban-Original-Verified':'false',
    'X-Sahamban-File-Signature':'MATCHED'
   }};
  }catch(error){
   if(attempt===0&&(error?.name==='AbortError'||error instanceof TypeError))continue;
   return {status:error?.name==='AbortError'?504:502,body:{error:error?.name==='AbortError'?'UPSTREAM_ATTACHMENT_TIMEOUT':'UPSTREAM_ATTACHMENT_NETWORK_ERROR',...(codalNetworkCategory(error)?{networkCategory:codalNetworkCategory(error)}:{})}};
  }finally{clearTimeout(timer);}
 }
 return {status:502,body:{error:'UPSTREAM_ATTACHMENT_NETWORK_ERROR'}};
}

function send(body,status=200,origin=null){
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff','Vary':'Origin'};
 if(origin)headers['Access-Control-Allow-Origin']=origin;
 return new Response(JSON.stringify(body),{status,headers});
}
function fromBase64url(value){
 if(typeof value!=='string'||!value||!/^[A-Za-z0-9_-]+$/.test(value)||value.length>4096)throw Error('token encoding');
 const base=value.replace(/-/g,'+').replace(/_/g,'/');
 const raw=atob(base+'='.repeat((4-base.length%4)%4));
 return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
async function verifyPilotToken(authHeader,secret,nowMs){
 if(typeof authHeader!=='string'||!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(authHeader)||authHeader.length>5000)return null;
 if(typeof secret!=='string'||encoder.encode(secret).length<32)return null;
 const token=authHeader.slice(7),parts=token.split('.');
 try{
  const head=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(fromBase64url(parts[0])));
  if(!head||head.alg!=='HS256'||head.typ!=='JWT'||Object.keys(head).sort().join(',')!=='alg,typ')return null;
  const signed=encoder.encode(parts[0]+'.'+parts[1]),tag=fromBase64url(parts[2]);
  if(tag.length!==32)return null;
  const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  if(!await crypto.subtle.verify('HMAC',key,tag,signed))return null;
  const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(fromBase64url(parts[1])));
  if(!p||p.iss!==TOKEN_ISSUER||p.aud!==TOKEN_AUDIENCE||
     typeof p.sub!=='string'||!SUBJECT.test(p.sub)||typeof p.jti!=='string'||!TOKEN_ID.test(p.jti))return null;
  for(const k of ['iat','nbf','exp'])if(!Number.isSafeInteger(p[k]))return null;
  const now=Math.floor(nowMs/1000);
  // Maximum one-hour lifetime. Some clock skew on nbf/iat, never on exp.
  if(p.exp<=now||p.nbf>now+30||p.iat>now+30||p.iat>p.nbf||
     p.exp<=p.iat||p.exp-p.iat>3600||p.exp-p.nbf>3600)return null;
  return p.sub;
 }catch(_){return null;}
}
function parsePaidUntil(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value))return null;
 const n=Date.parse(value);
 return Number.isFinite(n)&&new Date(n).toISOString().slice(0,19)===value.slice(0,19)?n:null;
}
async function lookupEntitlement(db,subject,nowMs){
 if(!db||typeof db.prepare!=='function')return {state:'UNAVAILABLE',http:503};
 try{
  const row=await db.prepare(QUERY).bind(subject).first();
  if(!row||row.account_status!=='ACTIVE'||typeof row.user_id!=='string')return {state:'INACTIVE',http:403};
  if(row.paid_until===null)return {state:'NO_SUBSCRIPTION',http:403};
  if((row.suspended!==0&&row.suspended!==1)||(row.auto_renew_cancelled!==0&&row.auto_renew_cancelled!==1))return {state:'UNAVAILABLE',http:503};
  if(row.suspended===1)return {state:'PAYMENT_REVIEW_REQUIRED',http:403};
  const until=parsePaidUntil(row.paid_until);
  if(until===null)return {state:'UNAVAILABLE',http:503};
  if(until<=nowMs)return {state:'EXPIRED',http:403};
  return {state:'ACTIVE',http:200,paidUntil:row.paid_until,autoRenewCancelled:row.auto_renew_cancelled===1};
 }catch(_){return {state:'UNAVAILABLE',http:503};}
}
export default {
 async fetch(request,env){
  const url=new URL(request.url),nowMs=Date.now(),origin=request.headers.get('Origin'),allowed=typeof env?.PWA_ORIGIN==='string'&&/^https:\/\/[a-z0-9.-]+(?::[0-9]+)?$/i.test(env.PWA_ORIGIN)?env.PWA_ORIGIN:null;
  const cors=origin&&allowed&&origin===allowed?origin:null;
  if(request.method==='OPTIONS'){
   if(!cors)return send({error:'ORIGIN_NOT_ALLOWED'},403);
   const methods=['/api/v1/public/tsetmc','/api/v1/public/codal-search','/api/v1/public/codal-attachments','/api/v1/public/codal-attachment'].includes(url.pathname)?'GET, OPTIONS':'GET, POST, OPTIONS';
   return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':cors,'Access-Control-Allow-Methods':methods,'Access-Control-Allow-Headers':'Authorization','Access-Control-Max-Age':'300','Cache-Control':'no-store','Vary':'Origin'}});
  }
  if(request.method!=='GET'&&request.method!=='POST')return send({error:'METHOD_NOT_ALLOWED'},405,cors);
  if(url.pathname==='/api/v1/health'&&request.method==='GET')return send({status:'prototype',paymentsEnabled:false,checkoutEnabled:false},200,cors);

  if(url.pathname==='/api/v1/public/tsetmc'){
   if(request.method!=='GET')return send({error:'METHOD_NOT_ALLOWED'},405,cors);
   if(!cors)return send({error:'ORIGIN_NOT_ALLOWED'},403);
   const keys=[...url.searchParams.keys()],resource=url.searchParams.get('resource');
   if(!resource||url.searchParams.getAll('resource').length!==1)return send({error:'INVALID_QUERY'},400,cors);
   let params;
   if(resource==='instrument-search'&&keys.every(k=>k==='resource'||k==='symbol')&&
      url.searchParams.getAll('symbol').length===1){
    params={symbol:url.searchParams.get('symbol')};
   }else if((resource==='closing-price'||resource==='daily-history')&&
      keys.every(k=>k==='resource'||k==='instrumentId')&&url.searchParams.getAll('instrumentId').length===1){
    params={instrumentId:url.searchParams.get('instrumentId')};
   }else return send({error:'INVALID_QUERY'},400,cors);
   const limiter=env.TSETMC_RATE_LIMITER;
   if(!limiter||typeof limiter.limit!=='function')return send({error:'RATE_LIMITER_UNAVAILABLE'},503,cors);
   let allowance;
   try{
    const clientKey=request.headers.get('CF-Connecting-IP')||'unknown';
    allowance=await limiter.limit({key:'tsetmc:'+clientKey});
   }catch(_){return send({error:'RATE_LIMITER_UNAVAILABLE'},503,cors);}
   if(!allowance||allowance.success!==true)return send({error:'RATE_LIMITED'},429,cors);
   const result=await proxyTsetmcRequest(resource,params);
   return send(result.body,result.status,cors);
  }
  if(url.pathname==='/api/v1/public/codal-search'){
   if(request.method!=='GET')return send({error:'METHOD_NOT_ALLOWED'},405,cors);
   if(!cors)return send({error:'ORIGIN_NOT_ALLOWED'},403);
   if([...url.searchParams.keys()].some(k=>k!=='symbol')||url.searchParams.getAll('symbol').length!==1)return send({error:'INVALID_QUERY'},400,cors);
   // Public CODAL search is read-only but still needs an edge quota. Reuse the
   // provisioned limiter with a separate key namespace; fail closed if absent.
   const limiter=env.TSETMC_RATE_LIMITER;
   if(!limiter||typeof limiter.limit!=='function')return send({error:'RATE_LIMITER_UNAVAILABLE'},503,cors);
   let allowance;
   try{
    const clientKey=request.headers.get('CF-Connecting-IP')||'unknown';
    allowance=await limiter.limit({key:'codal:'+clientKey});
   }catch(_){return send({error:'RATE_LIMITER_UNAVAILABLE'},503,cors);}
   if(!allowance||allowance.success!==true)return send({error:'RATE_LIMITED'},429,cors);
   const result=await proxyCodalSearch(url.searchParams.get('symbol'));
   return send(result.body,result.status,cors);
  }
  if(url.pathname==='/api/v1/public/codal-attachments'){
   if(request.method!=='GET')return send({error:'METHOD_NOT_ALLOWED'},405,cors);
   if(!cors)return send({error:'ORIGIN_NOT_ALLOWED'},403);
   const keys=[...url.searchParams.keys()];
   if(keys.some(k=>k!=='symbol'&&k!=='tracingNo')||
      url.searchParams.getAll('symbol').length!==1||url.searchParams.getAll('tracingNo').length!==1)
    return send({error:'INVALID_QUERY'},400,cors);
   const limiter=env.TSETMC_RATE_LIMITER;
   if(!limiter||typeof limiter.limit!=='function')return send({error:'RATE_LIMITER_UNAVAILABLE'},503,cors);
   let allowance;
   try{allowance=await limiter.limit({key:'codal:'+ (request.headers.get('CF-Connecting-IP')||'unknown')});}
   catch(_){return send({error:'RATE_LIMITER_UNAVAILABLE'},503,cors);}
   if(!allowance||allowance.success!==true)return send({error:'RATE_LIMITED'},429,cors);
   const result=await proxyCodalAttachments(url.searchParams.get('symbol'),url.searchParams.get('tracingNo'));
   return send(result.body,result.status,cors);
  }
  if(url.pathname==='/api/v1/public/codal-attachment'){
   if(request.method!=='GET')return send({error:'METHOD_NOT_ALLOWED'},405,cors);
   if(!cors)return send({error:'ORIGIN_NOT_ALLOWED'},403);
   const keys=[...url.searchParams.keys()];
   if(keys.some(k=>!['symbol','tracingNo','attachmentId'].includes(k))||
      url.searchParams.getAll('symbol').length!==1||url.searchParams.getAll('tracingNo').length!==1||
      url.searchParams.getAll('attachmentId').length!==1)
    return send({error:'INVALID_QUERY'},400,cors);
   const limiter=env.TSETMC_RATE_LIMITER;
   if(!limiter||typeof limiter.limit!=='function')return send({error:'RATE_LIMITER_UNAVAILABLE'},503,cors);
   let allowance;
   try{allowance=await limiter.limit({key:'codal:'+ (request.headers.get('CF-Connecting-IP')||'unknown')});}
   catch(_){return send({error:'RATE_LIMITER_UNAVAILABLE'},503,cors);}
   if(!allowance||allowance.success!==true)return send({error:'RATE_LIMITED'},429,cors);
   const result=await proxyCodalAttachment(url.searchParams.get('symbol'),url.searchParams.get('tracingNo'),
    url.searchParams.get('attachmentId'));
   if(result.status!==200)return send(result.body,result.status,cors);
   return new Response(result.bytes,{status:200,headers:{...result.headers,
    'Access-Control-Allow-Origin':cors,'Access-Control-Expose-Headers':'Content-Disposition, X-Sahamban-Source, X-Sahamban-Original-Verified, X-Sahamban-File-Signature','Vary':'Origin'}});
  }
  const isEntitlement=url.pathname==='/api/v1/me/entitlement';
  const isOrders=url.pathname==='/api/v1/me/orders';
  const isPrepaidOrders=url.pathname==='/api/v1/me/prepaid-orders';
  const isPrepaidOverview=url.pathname==='/api/v1/me/prepaid-overview';
  if(!isEntitlement&&!isOrders&&!isPrepaidOrders&&!isPrepaidOverview)return send({error:'NOT_FOUND'},404,cors);
  if(isEntitlement&&request.method!=='GET')return send({error:'METHOD_NOT_ALLOWED'},405,cors);
  if(isOrders&&request.method!=='GET'&&request.method!=='POST')return send({error:'METHOD_NOT_ALLOWED'},405,cors);
  if(isPrepaidOrders&&request.method!=='GET'&&request.method!=='POST')return send({error:'METHOD_NOT_ALLOWED'},405,cors);
  if(isPrepaidOverview&&request.method!=='GET')return send({error:'METHOD_NOT_ALLOWED'},405,cors);
  if(origin&&!cors)return send({error:'ORIGIN_NOT_ALLOWED'},403);
  if(url.search)return send({error:'QUERY_NOT_ALLOWED'},400,cors);
  const subject=await verifyPilotToken(request.headers.get('Authorization'),env?.AUTH_HMAC_SECRET,nowMs);
  if(!subject)return send({proEnabled:false,reason:'NOT_AUTHENTICATED'},401,cors);
  if(isPrepaidOverview){
   if(env?.PREPAID_ORDERS_ENABLED!=='true')return send({error:'FEATURE_DISABLED'},404,cors);
   const result=await prepaidAccountOverview(env?.SAHAMBAN_DB,{
    authenticatedSubject:subject,now:new Date(nowMs).toISOString()
   });
   return send(result,result.status||503,cors);
  }
  if(isPrepaidOrders){
   // Controlled pilot only. Disabled by default; commercial identity and D1
   // migration are prerequisites before enabling. Never accepts client prices.
   if(env?.PREPAID_ORDERS_ENABLED!=='true')return send({error:'FEATURE_DISABLED'},404,cors);
   if(request.method==='GET'){
    const pending=await findPrepaidPendingOrder(env?.SAHAMBAN_DB,subject);
    return send(pending,pending.status||200,cors);
   }
   if(request.method==='POST'){
    if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')
     return send({error:'JSON_REQUIRED'},415,cors);
    const length=request.headers.get('Content-Length');
    if(length!==null&&(!/^[0-9]+$/.test(length)||Number(length)>1024))return send({error:'BODY_TOO_LARGE'},413,cors);
    let body;
    try{body=await request.json();}catch(_){return send({error:'INVALID_JSON'},400,cors);}
    if(!body||typeof body!=='object'||Array.isArray(body)||
      Object.keys(body).length!==1||typeof body.planId!=='string')
     return send({error:'INVALID_REQUEST'},400,cors);
    const order=await createPrepaidOrder(env?.SAHAMBAN_DB,{
     authenticatedSubject:subject,planId:body.planId,now:new Date(nowMs).toISOString(),
     makeOrderId:()=>('ord_'+Array.from(crypto.getRandomValues(new Uint8Array(16)),
      b=>b.toString(16).padStart(2,'0')).join(''))
    });
    return send(order,order.status||503,cors);
   }
  }
  if(isOrders){
   if(request.method==='POST'){
    // No body is necessary or accepted: identity and price are server-trusted.
    const length=request.headers.get('Content-Length');
    if(length!==null&&length!=='0')return send({error:'REQUEST_BODY_NOT_ALLOWED'},400,cors);
    // Workers may expose an empty POST body as a readable stream instead of null.
    // Reject the first actual byte without buffering an attacker-controlled body.
    if(request.body){
     const reader=request.body.getReader();
     let first;
     try{first=await reader.read();}catch(_){return send({error:'REQUEST_BODY_NOT_ALLOWED'},400,cors);}
     finally{reader.cancel().catch(()=>{});}
     if(!first.done)return send({error:'REQUEST_BODY_NOT_ALLOWED'},400,cors);
    }
    const order=await createPilotPendingOrder(env?.SAHAMBAN_DB,{
     authenticatedSubject:subject,now:new Date(nowMs).toISOString(),
     configuredPriceRial:env?.PILOT_ANNUAL_PRICE_RIAL,
     enabled:env?.PILOT_ORDERS_ENABLED==='true',
     makeOrderId:()=>('ord_'+Array.from(crypto.getRandomValues(new Uint8Array(16)),
       b=>b.toString(16).padStart(2,'0')).join(''))
    });
    return send(order,order.status,cors);
   }
   const pending=await findPilotPendingOrder(env?.SAHAMBAN_DB,subject);
   return send(pending,pending.status,cors);
  }
  const result=await lookupEntitlement(env?.SAHAMBAN_DB,subject,nowMs);
  if(result.http!==200)return send({proEnabled:false,reason:result.state},result.http,cors);
  return send({proEnabled:true,reason:'ACTIVE',paidUntil:result.paidUntil,autoRenewCancelled:result.autoRenewCancelled},200,cors);
 }
};
export {verifyPilotToken,lookupEntitlement,proxyCodalSearch,proxyCodalAttachments,proxyCodalAttachment,proxyTsetmcRequest,codalNetworkCategory,codalAttachmentMagic};
