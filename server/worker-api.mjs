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
 * Optional Folad-only Iran relay: TSETMC_IRAN_RELAY_URL + TSETMC_IRAN_RELAY_TOKEN.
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
function codalSanitizedErrorMessages(error){
 const messages=[],visited=new Set();
 function visit(value,depth=0){
  if(!value||typeof value!=='object'||depth>4||visited.has(value)||messages.length>=4)return;
  visited.add(value);
  const raw=typeof value.message==='string'?value.message:'';
  if(raw){
   const safe=raw
    .replace(/https?:\/\/[^\s"'<>]+/gi,'[url]')
    .replace(/\b(?:bearer|token|secret|password)\b\s*[:=]?\s*[^\s,;]+/gi,'[redacted]')
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g,'[ip]')
    .replace(/[\u0000-\u001f\u007f]/g,' ')
    .replace(/\s+/g,' ')
    .trim()
    .slice(0,160);
   if(safe)messages.push(safe);
  }
  visit(value.cause,depth+1);
  if(Array.isArray(value.errors))for(const nested of value.errors.slice(0,8))visit(nested,depth+1);
 }
 visit(error);return messages;
}
function codalNetworkDiagnostics(error){
 const entries=[],visited=new Set();
 function visit(value,depth=0){
  if(!value||typeof value!=='object'||depth>4||visited.has(value)||entries.length>=8)return;
  visited.add(value);
  const name=typeof value.name==='string'&&/^[A-Za-z][A-Za-z0-9]{0,39}$/.test(value.name)?value.name:null;
  const code=typeof value.code==='string'&&/^[A-Z0-9_]{1,64}$/.test(value.code)?value.code:null;
  const message=typeof value.message==='string'?value.message.toLowerCase():'';
  let messageCategory=null;
  if(/dns|name resolution|resolve.{0,30}host/.test(message))messageCategory='DNS';
  else if(/connect.{0,20}timeout|connection.{0,20}timeout|timed out/.test(message))messageCategory='CONNECT_TIMEOUT';
  else if(/tls|ssl|certificate/.test(message))messageCategory='TLS';
  else if(/connection refused/.test(message))messageCategory='CONNECT_REFUSED';
  else if(/connection reset|socket/.test(message))messageCategory='CONNECTION_RESET';
  else if(/fetch failed/.test(message))messageCategory='FETCH_FAILED_UNCLASSIFIED';
  entries.push({name,code,messageCategory});
  visit(value.cause,depth+1);
  if(Array.isArray(value.errors))for(const nested of value.errors.slice(0,8))visit(nested,depth+1);
 }
 visit(error);
 const knownCategory=codalNetworkCategory(error);
 const networkCategory=knownCategory||entries.find(item=>item.messageCategory)?.messageCategory||'UNKNOWN';
 return {
  networkCategory,
  errorName:entries[0]?.name||null,
  errorCode:entries[0]?.code||null,
  causeName:entries[1]?.name||null,
  causeCode:entries[1]?.code||null
 };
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
const CODAL_SEARCH_ENDPOINT='https://search.codal.ir/api/search/v2/q';
function validJalaliSearchDate(value){
 const match=/^(13|14)\d{2}\/(\d{2})\/(\d{2})$/.exec(String(value??''));
 if(!match)return false;
 const year=Number(match[0].slice(0,4)),month=Number(match[2]),day=Number(match[3]);
 if(month<1||month>12||day<1||day>(month<=6?31:30))return false;
 if(month===12&&day===30){
  try{
   const formatter=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{
    year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'
   });
   for(let gregorianDay=18;gregorianDay<=22;gregorianDay++){
    const date=new Date(Date.UTC(year+622,2,gregorianDay));
    const parts=Object.fromEntries(formatter.formatToParts(date).map(part=>[part.type,part.value]));
    if(parts.year===String(year)&&parts.month==='12'&&parts.day==='30')return true;
   }
  }catch(_){}
  return false;
 }
 return true;
}
async function proxyOfficialCodalSearch(symbol,fetchImpl=fetch,searchOptions={}){
 if(typeof symbol!=='string'||!CODAL_SYMBOL.test(symbol)||/[\s\u0000-\u001F\u007F]/u.test(symbol))
  return {status:400,body:{error:'INVALID_SYMBOL'}};
 const options=searchOptions&&typeof searchOptions==='object'?searchOptions:{};
 const pageNumber=options.pageNumber===undefined?1:options.pageNumber;
 const hasFrom=options.fromDate!==undefined,hasTo=options.toDate!==undefined;
 if(!Number.isSafeInteger(pageNumber)||pageNumber<1||pageNumber>10||
    hasFrom!==hasTo||
    (hasFrom&&(!validJalaliSearchDate(options.fromDate)||!validJalaliSearchDate(options.toDate)||
      String(options.fromDate)>String(options.toDate)))){
  return {status:400,body:{error:'INVALID_CODAL_SEARCH_WINDOW'}};
 }
 const endpoint=new URL(CODAL_SEARCH_ENDPOINT);
 const query={
  Symbol:symbol,PageNumber:String(pageNumber),LetterType:'-1',Category:'-1',TracingNo:'-1',search:'true'
 };
 if(hasFrom){query.FromDate=String(options.fromDate);query.ToDate=String(options.toDate);}
 endpoint.search=new URLSearchParams(query).toString();
 const timeoutMs=Number.isSafeInteger(options.timeoutMs)?Math.min(Math.max(options.timeoutMs,1000),15000):4500;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetchImpl(endpoint.toString(),{
   method:'GET',cache:'no-store',redirect:'manual',credentials:'omit',signal:controller.signal,
   headers:{Accept:'application/json, application/xml, text/xml;q=0.9'}
  });
  if(response.status===429)return {status:429,body:{error:'CODAL_RATE_LIMITED'}};
  if(response.status===401||response.status===403)
   return {status:response.status,body:{error:'CODAL_ACCESS_DENIED',upstreamStatus:response.status}};
  if(!response.ok||Number(response.status)!==200){
   const retryable=response.status>=500&&response.status<=599;
   return {status:502,body:{error:'CODAL_HTTP_ERROR',upstreamStatus:response.status,retryable}};
  }
  const contentType=(response.headers.get('content-type')||'').slice(0,160);
  const isJson=/json/i.test(contentType),isXml=/(?:application|text)\/(?:[\w.+-]*\+)?xml/i.test(contentType);
  if(!isJson&&!isXml)return {status:502,body:{error:'CODAL_RESPONSE_UNVERIFIED',contentType}};
  const length=response.headers.get('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>2*1024*1024))
   return {status:502,body:{error:'CODAL_RESPONSE_TOO_LARGE'}};
  const raw=await readBoundedUpstreamText(response,2*1024*1024);
  if(raw===null)return {status:502,body:{error:'CODAL_RESPONSE_TOO_LARGE'}};
  if(!raw||!raw.trim())return {status:502,body:{error:'CODAL_EMPTY_RESPONSE'}};
  if(isJson){
   let body;try{body=JSON.parse(raw);}catch(_){return {status:502,body:{error:'CODAL_INVALID_JSON'}};}
   if(!body||!Array.isArray(body.Letters)||!Number.isFinite(Number(body.Total)))
    return {status:502,body:{error:'CODAL_INVALID_SCHEMA'}};
  }else if(!/<(?:[\w.-]+:)?SearchReportListDto(?:\s|>)/i.test(raw)&&
           !/<(?:[\w.-]+:)?CodalLetterHeaderDto(?:\s|>)/i.test(raw)){
   return {status:502,body:{error:'CODAL_INVALID_XML_SCHEMA'}};
  }
  return {status:200,body:{
   contentType,raw,source:'CODAL_DIRECT',sourceUrl:endpoint.toString(),
   directCodal:true,originVerified:true,fallbackUsed:false
  }};
 }catch(error){
  if(error?.name==='AbortError')
   return {status:504,body:{error:'CODAL_TIMEOUT',retryable:true}};
  const diagnostics=codalNetworkDiagnostics(error);
  return {status:502,body:{
   error:'CODAL_NETWORK_ERROR',retryable:true,
   ...diagnostics
  }};
 }finally{clearTimeout(timer);}
}
async function proxyOfficialCodalEventSearch(symbol,query,fetchImpl=fetch){
 const options=query&&typeof query==='object'?query:{};
 if(Object.keys(options).some(key=>!['pageNumber','fromDate','toDate'].includes(key))||
    !Number.isSafeInteger(options.pageNumber)||options.pageNumber<1||options.pageNumber>10||
    !validJalaliSearchDate(options.fromDate)||!validJalaliSearchDate(options.toDate)||
    String(options.fromDate)>String(options.toDate)){
  return {status:400,body:{error:'INVALID_CODAL_EVENT_SEARCH_QUERY'}};
 }
 // Historical event windows are official-CODAL-only. Do not silently substitute
 // the recent 50-row TSETMC mirror when CODAL is unavailable.
 return proxyOfficialCodalSearch(symbol,fetchImpl,{
  pageNumber:options.pageNumber,
  fromDate:options.fromDate,
  toDate:options.toDate,
  timeoutMs:10000
 });
}
async function proxyCodalSearch(symbol,fetchImpl=fetch){
 if(typeof symbol!=='string'||!CODAL_SYMBOL.test(symbol)||/[\s\u0000-\u001F\u007F]/u.test(symbol))
  return {status:400,body:{error:'INVALID_SYMBOL'}};
 // Prefer the official CODAL search host. Only transient transport/5xx failures
 // may fall back to the public TSETMC mirror. Never bypass 401/403/429 or a
 // challenge, malformed response, content-type mismatch, or schema failure.
 const official=await proxyOfficialCodalSearch(symbol,fetchImpl);
 if(official.status===200||official.status===400||official.status===401||
    official.status===403||official.status===429)return official;
 const retryable=official.body?.retryable===true&&
  ['CODAL_TIMEOUT','CODAL_NETWORK_ERROR','CODAL_HTTP_ERROR'].includes(official.body?.error);
 if(!retryable)return official;
 const mirrorInstrument=await proxyTsetmcRequest('instrument-search',{symbol},fetchImpl);
 if(mirrorInstrument.status!==200)
  return {...mirrorInstrument,body:{...mirrorInstrument.body,officialFailure:official.body.error}};
 const candidates=Array.isArray(mirrorInstrument.body?.instrumentSearch)?mirrorInstrument.body.instrumentSearch:[];
 const exact=candidates.find(item=>codalNormalizeSymbol(item?.lVal18AFC||item?.lVal18)===codalNormalizeSymbol(symbol)&&
  TSETMC_INSTRUMENT_ID(String(item?.insCode??'')));
 if(!exact){
  return {status:200,body:{
   contentType:'application/json; charset=utf-8',
   raw:JSON.stringify({Total:0,Page:1,Letters:[]}),
   source:'TSETMC_CODAL_MIRROR',directCodal:false,originVerified:false,
   fallbackUsed:true,fallbackReason:official.body.error,primaryFailure:official.body.error
  }};
 }
 const instrumentId=String(exact.insCode);
 const prepared=await proxyTsetmcRequest('codal-prepared-data',{instrumentId,top:50},fetchImpl);
 if(prepared.status!==200)
  return {...prepared,body:{...prepared.body,officialFailure:official.body.error}};
 const rows=Array.isArray(prepared.body?.preparedData)?prepared.body.preparedData:[];
 const letters=rows.filter(row=>codalNormalizeSymbol(row?.symbol)===codalNormalizeSymbol(symbol)).map(row=>{
  const published=codalGregorianToJalali(row?.publishDateTime_DEven??row?.publishDateTime_Gregorian);
  return {
   Symbol:String(row?.symbol??''),Title:String(row?.title??''),TracingNo:String(row?.tracingNo??''),
   PublishDateTime:published,SentDateTime:published,
   HasExcel:Number(row?.hasExcelReport)===1,HasPdf:Number(row?.hasPDFReport)>0,
   Url:'',ExcelUrl:'',TsetmcMainTableRowID:row?.mainTableRowID??null,
   TsetmcAttachmentID:row?.attachmentID??null
  };
 });
 const sourcePath='/api/Codal/GetPreparedDataByInsCode/50/'+instrumentId;
 return {status:200,body:{
  contentType:'application/json; charset=utf-8',
  raw:JSON.stringify({Total:letters.length,Page:1,Letters:letters}),
  source:'TSETMC_CODAL_MIRROR',sourceUrl:'https://cdn.tsetmc.com'+sourcePath,
  directCodal:false,originVerified:false,instrumentId,
  fallbackUsed:true,fallbackReason:official.body.error,primaryFailure:official.body.error
 }};
}
const CODAL_DOCUMENT_MAX_BYTES=15*1024*1024;
function safeOfficialCodalDocumentUrl(raw){
 if(typeof raw!=='string'||raw.length>2048||!raw.startsWith('https://')||
    /[\s\\\u0000-\u001F\u007F]/.test(raw))return null;
 let url;try{url=new URL(raw);}catch(_){return null;}
 const host=url.hostname.toLowerCase();
 const reportHost=host==='codal.ir'||host==='www.codal.ir';
 const reportPath=/^\/Reports\//i.test(url.pathname)||/^\/DownloadFile\.aspx$/i.test(url.pathname);
 const excelPath=host==='excel.codal.ir'&&
  /^\/service\/Excel\/GetAll\/[A-Za-z0-9%=_-]{8,256}\/\d{1,3}$/i.test(url.pathname);
 const officialReport=reportHost&&reportPath&&url.searchParams.size>0;
 const officialExcel=excelPath&&url.searchParams.size===0;
 if(url.protocol!=='https:'||!['codal.ir','www.codal.ir','excel.codal.ir'].includes(host)||
    url.username||url.password||url.port||url.hash||(!officialReport&&!officialExcel))return null;
 return url.href;
}
async function readBoundedUpstreamBytes(response,maxBytes){
 const length=response.headers?.get?.('content-length');
 if(length!==null&&length!==undefined&&(!/^\d+$/.test(length)||Number(length)>maxBytes))return null;
 if(!response.body?.getReader){
  if(typeof response.arrayBuffer!=='function')return null;
  const bytes=new Uint8Array(await response.arrayBuffer());
  return bytes.length>0&&bytes.length<=maxBytes?bytes:null;
 }
 const reader=response.body.getReader(),chunks=[];
 let total=0;
 try{
  while(true){
   const part=await reader.read();
   if(part.done)break;
   total+=part.value?.byteLength||0;
   if(total>maxBytes){await reader.cancel().catch(()=>{});return null;}
   chunks.push(part.value);
  }
 }finally{try{reader.releaseLock();}catch(_){}}
 if(!total)return null;
 const bytes=new Uint8Array(total);let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 return bytes;
}
function detectCodalDocumentFormat(bytes){
 if(bytes?.length>=5&&bytes[0]===0x25&&bytes[1]===0x50&&bytes[2]===0x44&&bytes[3]===0x46&&bytes[4]===0x2d)return 'PDF';
 if(bytes?.length>=4&&bytes[0]===0x50&&bytes[1]===0x4b&&bytes[2]===0x03&&bytes[3]===0x04)return 'XLSX';
 if(bytes?.length>=8&&[0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1].every((v,i)=>bytes[i]===v))return 'XLS';
 return null;
}
async function proxyOfficialCodalDocument(rawUrl,fetchImpl=fetch){
 const originalUrl=safeOfficialCodalDocumentUrl(rawUrl);
 if(!originalUrl)return {status:400,body:{error:'CODAL_DOCUMENT_URL_NOT_ALLOWED'}};
 if(typeof fetchImpl!=='function')return {status:503,body:{error:'CODAL_DOCUMENT_FETCH_UNAVAILABLE'}};
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 try{
  const response=await fetchImpl(originalUrl,{
   method:'GET',cache:'no-store',redirect:'manual',credentials:'omit',signal:controller.signal,
   headers:{Accept:'application/pdf, application/vnd.ms-excel, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/octet-stream'}
  });
  if(response.status===429)return {status:429,body:{error:'CODAL_RATE_LIMITED'}};
  if(response.status===401||response.status===403)
   return {status:response.status,body:{error:'CODAL_ACCESS_DENIED',upstreamStatus:response.status}};
  if(!response.ok||Number(response.status)!==200){
   return {status:502,body:{error:'CODAL_DOCUMENT_HTTP_ERROR',upstreamStatus:response.status,
    retryable:response.status>=500&&response.status<=599}};
  }
  if(response.redirected===true||(response.url&&response.url!==originalUrl))
   return {status:502,body:{error:'CODAL_DOCUMENT_REDIRECT_NOT_ALLOWED'}};
  const bytes=await readBoundedUpstreamBytes(response,CODAL_DOCUMENT_MAX_BYTES);
  if(!bytes)return {status:502,body:{error:'CODAL_DOCUMENT_SIZE_INVALID'}};
  const format=detectCodalDocumentFormat(bytes);
  if(!format)return {status:502,body:{error:'CODAL_DOCUMENT_FORMAT_UNRECOGNIZED'}};
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  const sha256=Array.from(digest,value=>value.toString(16).padStart(2,'0')).join('');
  return {status:200,body:{
   bytes,format,originalUrl,sha256,
   upstreamContentType:String(response.headers?.get?.('content-type')||'').slice(0,160),
   source:'CODAL_DIRECT',originVerified:true
  }};
 }catch(error){
  if(error?.name==='AbortError')return {status:504,body:{error:'CODAL_DOCUMENT_TIMEOUT',retryable:true}};
  const networkCategory=codalNetworkCategory(error);
  return {status:502,body:{error:'CODAL_DOCUMENT_NETWORK_ERROR',retryable:true,...(networkCategory?{networkCategory}:{})}};
 }finally{clearTimeout(timer);}
}
const TSETMC_INSTRUMENT_ID=id=>typeof id==='string'&&id.length>=8&&id.length<=25&&/^[0-9]+$/.test(id);
const TSETMC_FOLAD_INSCODE='46348559193224090';
const TSETMC_RELAY_HOST=/^sahamban-codal-relay(?:-[a-z0-9]{3,8})?\.liara\.run$/i;
const TSETMC_MAX_RESPONSE_BYTES=2*1024*1024;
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
function tsetmcSafeDiagnosticText(value,maxLength=160){
 return String(value??'')
  .replace(/<[^>]*>/g,' ')
  .replace(/https?:\/\/[^\s"'<>]+/gi,'[url]')
  .replace(/\b(?:bearer|token|secret|password)\b\s*[:=]?\s*[^\s,;]+/gi,'[redacted]')
  .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g,'[ip]')
  .replace(/[\u0000-\u001f\u007f]/g,' ')
  .replace(/\s+/g,' ')
  .trim()
  .slice(0,maxLength);
}
async function tsetmcUpstreamHttpDiagnostic(response,host,attempt){
 let html='';
 try{html=await readBoundedUpstreamText(response.clone(),8192)||'';}catch(_){}
 const titleMatch=html.match(/<title[^>]*>([\s\S]{0,512}?)<\/title>/i);
 const errorMatch=html.match(/\b(?:cloudflare\s+)?error(?:\s+code)?\s*[:#]?\s*(1\d{3})\b/i);
 const header=name=>{
  const value=response.headers?.get?.(name);
  return typeof value==='string'?tsetmcSafeDiagnosticText(value,120)||null:null;
 };
 return {
  host,attempt,upstreamStatus:response.status,
  server:header('server'),contentType:header('content-type'),
  cfRay:header('cf-ray'),cfErrorType:header('cf-error-type'),
  cfErrorOrigin:header('cf-error-origin'),
  errorCode:errorMatch?.[1]||null,
  errorTitle:titleMatch?tsetmcSafeDiagnosticText(titleMatch[1],160)||null:null
 };
}

function tsetmcExactInstrumentId(value){
 return typeof value==='string'&&/^\d{8,25}$/.test(value)?value:null;
}
function tsetmcPayloadError(resource,params,body){
 if(!body||typeof body!=='object'||Array.isArray(body))return 'UPSTREAM_INVALID_SCHEMA';
 if(resource==='instrument-search'&&!Array.isArray(body.instrumentSearch))return 'UPSTREAM_INVALID_SCHEMA';
 if(resource==='closing-price'){
  const quote=body.closingPriceInfo;
  if(!quote||typeof quote!=='object'||Array.isArray(quote))return 'UPSTREAM_INVALID_SCHEMA';
  if(tsetmcExactInstrumentId(quote.insCode)!==params.instrumentId)return 'UPSTREAM_INSTRUMENT_IDENTITY_UNVERIFIED';
 }
 if(resource==='daily-history'){
  const rows=body.closingPriceDaily;
  if(!Array.isArray(rows))return 'UPSTREAM_INVALID_SCHEMA';
  if(rows.some(row=>!row||typeof row!=='object'||Array.isArray(row)||
    tsetmcExactInstrumentId(row.insCode)!==params.instrumentId))return 'UPSTREAM_INSTRUMENT_IDENTITY_UNVERIFIED';
 }
 if(resource==='codal-prepared-data'&&!Array.isArray(body.preparedData))return 'UPSTREAM_INVALID_SCHEMA';
 return null;
}
function tsetmcRelayConfig(env){
 const raw=env?.TSETMC_IRAN_RELAY_URL,token=env?.TSETMC_IRAN_RELAY_TOKEN;
 if(raw===undefined&&token===undefined)return {configured:false};
 if(typeof raw!=='string'||typeof token!=='string'||!/^[\x21-\x7e]{32,512}$/.test(token))
  return {configured:true,error:'IRAN_RELAY_CONFIGURATION_INVALID'};
 let url;
 try{url=new URL(raw);}catch(_){return {configured:true,error:'IRAN_RELAY_CONFIGURATION_INVALID'};}
 if(url.protocol!=='https:'||!TSETMC_RELAY_HOST.test(url.hostname)||url.port||
   url.username||url.password||url.pathname!=='/'||url.search||url.hash)
  return {configured:true,error:'IRAN_RELAY_CONFIGURATION_INVALID'};
 return {configured:true,baseUrl:url.origin,token};
}
function tsetmcRelayTarget(resource,params,path){
 if(resource==='instrument-search'&&params?.symbol==='فولاد')return {role:'search',upstreamPath:path};
 if(resource==='closing-price'&&params?.instrumentId===TSETMC_FOLAD_INSCODE)return {role:'quote',upstreamPath:path};
 if(resource==='daily-history'&&params?.instrumentId===TSETMC_FOLAD_INSCODE)return {role:'history',upstreamPath:path};
 return null;
}
async function tsetmcSha256Hex(value){
 const digest=await crypto.subtle.digest('SHA-256',encoder.encode(value));
 return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}
async function proxyTsetmcViaIranRelay(target,config,fetchImpl,resource,params){
 const relayUrl=config.baseUrl+'/v1/tsetmc/folad/'+target.role;
 const expectedUpstreamUrl='https://cdn.tsetmc.com'+target.upstreamPath;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),14000);
 try{
  const response=await fetchImpl(relayUrl,{
   method:'GET',cache:'no-store',redirect:'manual',signal:controller.signal,
   headers:{Accept:'application/json',Authorization:'Bearer '+config.token}
  });
  if(response.status===429)return {status:429,body:{error:'IRAN_RELAY_RATE_LIMITED'}};
  if(response.status===401||response.status===403)return {status:503,body:{error:'IRAN_RELAY_AUTH_FAILED'}};
  if(response.status===504)return {status:504,body:{error:'IRAN_RELAY_TIMEOUT'}};
  if(response.status!==200||response.redirected===true||(response.url&&response.url!==relayUrl))
   return {status:502,body:{error:'IRAN_RELAY_UPSTREAM_UNVERIFIED',upstreamStatus:response.status}};
  const headers=response.headers;
  if(headers.get('x-sahamban-relay-transport')!=='iran'||
    headers.get('x-sahamban-relay-source')!=='TSETMC_DIRECT'||
    headers.get('x-sahamban-relay-upstream-status')!=='200'||
    headers.get('x-sahamban-relay-upstream-url')!==expectedUpstreamUrl)
   return {status:502,body:{error:'IRAN_RELAY_PROVENANCE_UNVERIFIED'}};
  if(!/json/i.test(headers.get('content-type')||''))
   return {status:502,body:{error:'IRAN_RELAY_CONTENT_TYPE_UNVERIFIED'}};
  const declared=headers.get('content-length');
  if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>TSETMC_MAX_RESPONSE_BYTES))
   return {status:502,body:{error:'IRAN_RELAY_RESPONSE_SIZE_INVALID'}};
  const raw=await readBoundedUpstreamText(response,TSETMC_MAX_RESPONSE_BYTES);
  if(raw===null)return {status:502,body:{error:'IRAN_RELAY_RESPONSE_TOO_LARGE'}};
  if(!raw)return {status:502,body:{error:'IRAN_RELAY_RESPONSE_EMPTY'}};
  const expectedHash=headers.get('x-sahamban-relay-payload-sha256')||'';
  if(!/^[a-f0-9]{64}$/.test(expectedHash)||await tsetmcSha256Hex(raw)!==expectedHash)
   return {status:502,body:{error:'IRAN_RELAY_PAYLOAD_HASH_MISMATCH'}};
  let body;
  try{body=JSON.parse(raw);}catch(_){return {status:502,body:{error:'IRAN_RELAY_INVALID_JSON'}};}
  const invalid=tsetmcPayloadError(resource,params,body);
  if(invalid)return {status:502,body:{error:invalid}};
  return {status:200,body,transport:'IRAN_RELAY'};
 }catch(error){
  const timedOut=error?.name==='AbortError'||error?.name==='TimeoutError';
  return {status:timedOut?504:502,body:{error:timedOut?'IRAN_RELAY_TIMEOUT':'IRAN_RELAY_NETWORK_ERROR'}};
 }finally{clearTimeout(timer);}
}
async function proxyTsetmcRequest(resource,params,fetchImpl=fetch,env={}){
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
 }else return {status:400,body:{error:'INVALID_TSETMC_REQUEST'}};

 // Optional private pilot path: only the pre-approved Folad targets may use
 // the Iran relay. No caller-supplied host, path, symbol or instrument code is
 // forwarded, and relay failures never fall back to another network path.
 const relayTarget=tsetmcRelayTarget(resource,params,path);
 if(relayTarget){
  const config=tsetmcRelayConfig(env);
  if(config.configured){
   if(config.error)return {status:503,body:{error:config.error}};
   return proxyTsetmcViaIranRelay(relayTarget,config,fetchImpl,resource,params);
  }
 }

 // Direct Cloudflare egress remains the default until the owner provisions
 // both private relay bindings. The two fixed TSETMC hosts are the only origins.
 const upstreams=['https://cdn.tsetmc.com','https://cdn10.tsetmc.com'];
 for(let attempt=0;attempt<upstreams.length;attempt++){
  const endpoint=new URL(path,upstreams[attempt]);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7000);
  const attemptStartedAt=Date.now();
  try{
   const upstream=await fetchImpl(endpoint.toString(),{
    method:'GET',cache:'no-store',redirect:'manual',signal:controller.signal,
    headers:{
     Accept:'application/json',
     'Accept-Language':'fa-IR,fa;q=0.9,en;q=0.8',
     'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
     Referer:'https://www.tsetmc.com/'
    }
   });
   if(upstream.status===429)return {status:429,body:{error:'UPSTREAM_RATE_LIMIT'}};
   if(upstream.status===401||upstream.status===403)
    return {status:502,body:{error:'UPSTREAM_ACCESS_DENIED',upstreamStatus:upstream.status}};
   if(!upstream.ok){
    let upstreamDiagnostics=null;
    try{
     upstreamDiagnostics=await tsetmcUpstreamHttpDiagnostic(upstream,endpoint.hostname,attempt+1);
     console.error(JSON.stringify({
      event:'TSETMC_UPSTREAM_HTTP_FAILURE',...upstreamDiagnostics,
      durationMs:Math.max(0,Date.now()-attemptStartedAt)
     }));
    }catch(error){
     try{console.error(JSON.stringify({
      event:'TSETMC_UPSTREAM_HTTP_DIAGNOSTIC_CAPTURE_FAILURE',
      host:endpoint.hostname,attempt:attempt+1,upstreamStatus:upstream.status,
      durationMs:Math.max(0,Date.now()-attemptStartedAt),
      errorName:typeof error?.name==='string'?error.name:'UNKNOWN'
     }));}catch(_){}
    }
    if(attempt===0&&[502,503,504].includes(upstream.status))continue;
    return {status:502,body:{
     error:'UPSTREAM_HTTP_ERROR',upstreamStatus:upstream.status,attempts:attempt+1,
     ...(upstreamDiagnostics?{upstreamDiagnostics}:{})
    }};
   }
   const contentType=upstream.headers.get('content-type')||'';
   if(!/json/i.test(contentType))return {status:502,body:{error:'UPSTREAM_CONTENT_TYPE_UNVERIFIED'}};
   const lengthHeader=upstream.headers.get('content-length');
   if(lengthHeader!==null&&(!/^\d+$/.test(lengthHeader)||Number(lengthHeader)>TSETMC_MAX_RESPONSE_BYTES))
    return {status:502,body:{error:'UPSTREAM_RESPONSE_SIZE_INVALID'}};
   const raw=await readBoundedUpstreamText(upstream,TSETMC_MAX_RESPONSE_BYTES);
   if(raw===null)return {status:502,body:{error:'UPSTREAM_RESPONSE_TOO_LARGE'}};
   if(!raw)return {status:502,body:{error:'UPSTREAM_RESPONSE_INVALID_SIZE'}};
   let body;
   try{body=JSON.parse(raw);}catch(_){return {status:502,body:{error:'UPSTREAM_INVALID_JSON'}};}
   const invalid=tsetmcPayloadError(resource,params,body);
   if(invalid)return {status:502,body:{error:invalid}};
   return {status:200,body};
  }catch(error){
   const networkDiagnostics=codalNetworkDiagnostics(error);
   if(error?.name==='AbortError')networkDiagnostics.networkCategory='TIMEOUT';
   try{
    console.error(JSON.stringify({
     event:'TSETMC_UPSTREAM_NETWORK_FAILURE',
     host:endpoint.hostname,attempt:attempt+1,
     durationMs:Math.max(0,Date.now()-attemptStartedAt),
     ...networkDiagnostics,
     messageHints:codalSanitizedErrorMessages(error)
    }));
   }catch(_){}
   if(attempt===0&&(error?.name==='AbortError'||error instanceof TypeError))continue;
   return {status:error?.name==='AbortError'?504:502,
    body:{error:error?.name==='AbortError'?'UPSTREAM_TIMEOUT':'UPSTREAM_NETWORK_ERROR',attempts:attempt+1,...networkDiagnostics}};
  }finally{clearTimeout(timer);}
 }
 return {status:502,body:{error:'UPSTREAM_NETWORK_ERROR',attempts:upstreams.length}};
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
   const methods=['/api/v1/public/tsetmc','/api/v1/public/codal-search','/api/v1/public/codal-event-search','/api/v1/public/codal-document'].includes(url.pathname)?'GET, OPTIONS':'GET, POST, OPTIONS';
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
   const result=await proxyTsetmcRequest(resource,params,fetch,env);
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
  if(url.pathname==='/api/v1/public/codal-event-search'){
   if(request.method!=='GET')return send({error:'METHOD_NOT_ALLOWED'},405,cors);
   if(!cors)return send({error:'ORIGIN_NOT_ALLOWED'},403);
   const keys=[...url.searchParams.keys()];
   const allowedKeys=new Set(['symbol','pageNumber','fromDate','toDate']);
   if(keys.some(key=>!allowedKeys.has(key))||
      ['symbol','pageNumber','fromDate','toDate'].some(key=>url.searchParams.getAll(key).length!==1)){
    return send({error:'INVALID_QUERY'},400,cors);
   }
   const pageRaw=url.searchParams.get('pageNumber');
   const pageNumber=/^[1-9]\d{0,1}$/.test(pageRaw)?Number(pageRaw):NaN;
   const limiter=env.TSETMC_RATE_LIMITER;
   if(!limiter||typeof limiter.limit!=='function')return send({error:'RATE_LIMITER_UNAVAILABLE'},503,cors);
   let allowance;
   try{
    const clientKey=request.headers.get('CF-Connecting-IP')||'unknown';
    allowance=await limiter.limit({key:'codal-events:'+clientKey});
   }catch(_){return send({error:'RATE_LIMITER_UNAVAILABLE'},503,cors);}
   if(!allowance||allowance.success!==true)return send({error:'RATE_LIMITED'},429,cors);
   const result=await proxyOfficialCodalEventSearch(url.searchParams.get('symbol'),{
    pageNumber,fromDate:url.searchParams.get('fromDate'),toDate:url.searchParams.get('toDate')
   });
   return send(result.body,result.status,cors);
  }
  if(url.pathname==='/api/v1/public/codal-document'){
   if(request.method!=='GET')return send({error:'METHOD_NOT_ALLOWED'},405,cors);
   if(!cors)return send({error:'ORIGIN_NOT_ALLOWED'},403);
   if([...url.searchParams.keys()].some(key=>key!=='url')||url.searchParams.getAll('url').length!==1){
    return send({error:'INVALID_QUERY'},400,cors);
   }
   const limiter=env.TSETMC_RATE_LIMITER;
   if(!limiter||typeof limiter.limit!=='function')return send({error:'RATE_LIMITER_UNAVAILABLE'},503,cors);
   let allowance;
   try{
    const clientKey=request.headers.get('CF-Connecting-IP')||'unknown';
    allowance=await limiter.limit({key:'codal-document:'+clientKey});
   }catch(_){return send({error:'RATE_LIMITER_UNAVAILABLE'},503,cors);}
   if(!allowance||allowance.success!==true)return send({error:'RATE_LIMITED'},429,cors);
   const result=await proxyOfficialCodalDocument(url.searchParams.get('url'));
   if(result.status!==200)return send(result.body,result.status,cors);
   const {bytes,format,originalUrl,sha256}=result.body;
   const contentType=format==='PDF'?'application/pdf':
    format==='XLS'?'application/vnd.ms-excel':
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
   const extension=format.toLowerCase();
   const headers={
    'Content-Type':contentType,
    'Content-Length':String(bytes.byteLength),
    'Content-Disposition':'attachment; filename="codal-original.'+extension+'"',
    'Cache-Control':'no-store, max-age=0',
    'X-Content-Type-Options':'nosniff',
    'Vary':'Origin',
    'Access-Control-Expose-Headers':'Content-Disposition, X-Sahamban-Source, X-Sahamban-Origin-Verified, X-Sahamban-Original-URL, X-Sahamban-Document-Format, X-Sahamban-Document-SHA256',
    'X-Sahamban-Source':'CODAL_DIRECT',
    'X-Sahamban-Origin-Verified':'true',
    'X-Sahamban-Original-URL':originalUrl,
    'X-Sahamban-Document-Format':format,
    'X-Sahamban-Document-SHA256':sha256
   };
   if(cors)headers['Access-Control-Allow-Origin']=cors;
   return new Response(bytes,{status:200,headers});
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
export {verifyPilotToken,lookupEntitlement,proxyCodalSearch,proxyOfficialCodalSearch,proxyOfficialCodalEventSearch,proxyOfficialCodalDocument,proxyTsetmcRequest,codalNetworkCategory};
