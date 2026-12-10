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
async function proxyCodalSearch(symbol,fetchImpl=fetch){
 if(typeof symbol!=='string'||!CODAL_SYMBOL.test(symbol)||/[\s\u0000-\u001F\u007F]/u.test(symbol))return {status:400,body:{error:'INVALID_SYMBOL'}};
 const endpoint=new URL('https://search.codal.ir/api/search/v2/q');
 endpoint.search=new URLSearchParams({Symbol:symbol,PageNumber:'1',LetterType:'-1',Category:'-1',TracingNo:'-1',search:'true'}).toString();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const upstream=await fetchImpl(endpoint.toString(),{method:'GET',cache:'no-store',redirect:'error',signal:controller.signal,headers:{Accept:'application/json, application/xml, text/xml'}});
  if(upstream.status===429)return {status:429,body:{error:'UPSTREAM_RATE_LIMIT'}};
  if(!upstream.ok)return {status:502,body:{error:'UPSTREAM_HTTP_ERROR',upstreamStatus:upstream.status}};
  const contentType=upstream.headers.get('content-type')||'';
  if(!/json|xml/i.test(contentType))return {status:502,body:{error:'UPSTREAM_CONTENT_TYPE_UNVERIFIED'}};
  const length=Number(upstream.headers.get('content-length')||0);
  if(length>1048576)return {status:502,body:{error:'UPSTREAM_RESPONSE_TOO_LARGE'}};
  const raw=await readBoundedUpstreamText(upstream,1048576);
  if(raw===null)return {status:502,body:{error:'UPSTREAM_RESPONSE_TOO_LARGE'}};
  if(!raw)return {status:502,body:{error:'UPSTREAM_RESPONSE_INVALID_SIZE'}};
  return {status:200,body:{contentType,raw}};
 }catch(error){return {status:502,body:{error:error?.name==='AbortError'?'UPSTREAM_TIMEOUT':'UPSTREAM_NETWORK_ERROR'}};}
 finally{clearTimeout(timer);}
}
const TSETMC_INSTRUMENT_ID=id=>typeof id==='string'&&id.length>=8&&id.length<=25&&/^[0-9]+$/.test(id);
const TSETMC_DISCLOSURE_ID=id=>typeof id==='string'&&/^[1-9][0-9]{0,19}$/.test(id);
const TSETMC_ATTACHMENT_MAX=15*1024*1024;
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
 }else if(resource==='disclosure-index'&&params&&TSETMC_INSTRUMENT_ID(params.instrumentId)){
  path='/api/Codal/GetPreparedDataByInsCode/20/'+params.instrumentId;
 }else if(resource==='attachment-by-tracing'&&params&&TSETMC_DISCLOSURE_ID(params.tracingNo)){
  path='/api/Codal/GetFileAttachmentByTracingNo/'+params.tracingNo;
 }else if(resource==='attachment-by-main-row'&&params&&TSETMC_DISCLOSURE_ID(params.mainTableRowId)){
  path='/api/Codal/GetFileAttachmentByMainTableRowId/'+params.mainTableRowId;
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
   if(!upstream.ok){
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
   return {status:error?.name==='AbortError'?504:502,
    body:{error:error?.name==='AbortError'?'UPSTREAM_TIMEOUT':'UPSTREAM_NETWORK_ERROR',attempts:attempt+1}};
  }finally{clearTimeout(timer);}
 }
 return {status:502,body:{error:'UPSTREAM_NETWORK_ERROR',attempts:upstreams.length}};
}


async function readBoundedUpstreamBytes(response,maxBytes){
 const reader=response.body?.getReader();
 if(!reader)return null;
 const chunks=[];let total=0;
 try{
  while(true){
   const next=await reader.read();
   if(next.done)break;
   if(!(next.value instanceof Uint8Array))return null;
   total+=next.value.byteLength;
   if(total>maxBytes){await reader.cancel().catch(()=>{});return null;}
   chunks.push(next.value);
  }
 }finally{try{reader.releaseLock();}catch(_){}}
 if(total<8)return null;
 const bytes=new Uint8Array(total);let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 return bytes;
}
function detectTsetmcAttachment(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength<8)return null;
 const ascii=(start,end)=>String.fromCharCode(...bytes.subarray(start,end));
 if(ascii(0,5)==='%PDF-')return 'PDF';
 if(bytes[0]===0x50&&bytes[1]===0x4b&&bytes[2]===0x03&&bytes[3]===0x04)return 'XLSX';
 if([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1].every((v,i)=>bytes[i]===v))return 'XLS';
 return null;
}
async function proxyTsetmcAttachmentRequest(tracingNo,rowOrder,fetchImpl=fetch){
 if(!TSETMC_DISCLOSURE_ID(tracingNo)||!Number.isSafeInteger(rowOrder)||rowOrder<1||rowOrder>100)
  return {status:400,body:{error:'INVALID_TSETMC_ATTACHMENT_REQUEST'}};
 const path='/api/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/'+tracingNo+'/'+rowOrder;
 const upstreams=['https://cdn.tsetmc.com','https://cdn10.tsetmc.com'];
 for(let attempt=0;attempt<upstreams.length;attempt++){
  const endpoint=new URL(path,upstreams[attempt]);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
   const upstream=await fetchImpl(endpoint.toString(),{
    method:'GET',cache:'no-store',redirect:'error',signal:controller.signal,
    headers:{
     Accept:'application/pdf, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, application/octet-stream',
     'Accept-Language':'fa-IR,fa;q=0.9,en;q=0.8',
     'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
     Referer:'https://www.tsetmc.com/'
    }
   });
   if(upstream.status===429)return {status:429,body:{error:'UPSTREAM_RATE_LIMIT'}};
   if(!upstream.ok){
    if(attempt===0&&[502,503,504].includes(upstream.status))continue;
    return {status:502,body:{error:'UPSTREAM_HTTP_ERROR',upstreamStatus:upstream.status,attempts:attempt+1}};
   }
   const contentType=(upstream.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
   const length=upstream.headers.get('content-length');
   if(length!==null&&(!/^[0-9]+$/.test(length)||Number(length)>TSETMC_ATTACHMENT_MAX))
    return {status:502,body:{error:'UPSTREAM_ATTACHMENT_SIZE'}};
   const bytes=await readBoundedUpstreamBytes(upstream,TSETMC_ATTACHMENT_MAX);
   if(!bytes)return {status:502,body:{error:'UPSTREAM_ATTACHMENT_SIZE_OR_STREAM'}};
   const format=detectTsetmcAttachment(bytes);
   const mimeMatches=(format==='PDF'&&(contentType==='application/pdf'||contentType==='application/octet-stream'))||
    (format==='XLSX'&&(contentType==='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'||contentType==='application/octet-stream'))||
    (format==='XLS'&&(contentType==='application/vnd.ms-excel'||contentType==='application/octet-stream'));
   if(!format||!mimeMatches)return {status:502,body:{error:'UPSTREAM_ATTACHMENT_FORMAT_UNVERIFIED'}};
   return {status:200,body:bytes,contentType,format,bytes:bytes.byteLength};
  }catch(error){
   if(attempt===0&&(error?.name==='AbortError'||error instanceof TypeError))continue;
   return {status:error?.name==='AbortError'?504:502,
    body:{error:error?.name==='AbortError'?'UPSTREAM_TIMEOUT':'UPSTREAM_NETWORK_ERROR',attempts:attempt+1}};
  }finally{clearTimeout(timer);}
 }
 return {status:502,body:{error:'UPSTREAM_NETWORK_ERROR',attempts:upstreams.length}};
}

function send(body,status=200,origin=null){
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff','Vary':'Origin'};
 if(origin)headers['Access-Control-Allow-Origin']=origin;
 return new Response(JSON.stringify(body),{status,headers});
}
function sendBinary(bytes,status,origin,contentType){
 const headers={
  'Content-Type':contentType,'Content-Length':String(bytes.byteLength),
  'Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff',
  'Vary':'Origin','Access-Control-Allow-Origin':origin,
  'Access-Control-Expose-Headers':'Content-Length, Content-Type'
 };
 return new Response(bytes,{status,headers});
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
   const methods=url.pathname==='/api/v1/public/tsetmc'||url.pathname==='/api/v1/public/codal-search'?'GET, OPTIONS':'GET, POST, OPTIONS';
   return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':cors,'Access-Control-Allow-Methods':methods,'Access-Control-Allow-Headers':'Authorization','Access-Control-Max-Age':'300','Cache-Control':'no-store','Vary':'Origin'}});
  }
  if(request.method!=='GET'&&request.method!=='POST')return send({error:'METHOD_NOT_ALLOWED'},405,cors);
  if(url.pathname==='/api/v1/health'&&request.method==='GET')return send({status:'prototype',paymentsEnabled:false,checkoutEnabled:false},200,cors);

  if(url.pathname==='/api/v1/public/tsetmc'){
   if(request.method!=='GET')return send({error:'METHOD_NOT_ALLOWED'},405,cors);
   if(!cors)return send({error:'ORIGIN_NOT_ALLOWED'},403);
   const keys=[...url.searchParams.keys()],resource=url.searchParams.get('resource');
   if(!resource||url.searchParams.getAll('resource').length!==1)return send({error:'INVALID_QUERY'},400,cors);
   let params,binary=false;
   if(resource==='instrument-search'&&keys.every(k=>k==='resource'||k==='symbol')&&url.searchParams.getAll('symbol').length===1){
    params={symbol:url.searchParams.get('symbol')};
   }else if(['closing-price','daily-history','disclosure-index'].includes(resource)&&
      keys.every(k=>k==='resource'||k==='instrumentId')&&url.searchParams.getAll('instrumentId').length===1){
    params={instrumentId:url.searchParams.get('instrumentId')};
   }else if(resource==='attachment-by-tracing'&&keys.every(k=>k==='resource'||k==='tracingNo')&&url.searchParams.getAll('tracingNo').length===1){
    params={tracingNo:url.searchParams.get('tracingNo')};
   }else if(resource==='attachment-by-main-row'&&keys.every(k=>k==='resource'||k==='mainTableRowId')&&url.searchParams.getAll('mainTableRowId').length===1){
    params={mainTableRowId:url.searchParams.get('mainTableRowId')};
   }else if(resource==='attachment-content'&&keys.every(k=>['resource','tracingNo','rowOrder'].includes(k))&&
      url.searchParams.getAll('tracingNo').length===1&&url.searchParams.getAll('rowOrder').length===1){
    const rowOrderText=url.searchParams.get('rowOrder');
    if(!/^[1-9][0-9]{0,2}$/.test(rowOrderText))return send({error:'INVALID_QUERY'},400,cors);
    params={tracingNo:url.searchParams.get('tracingNo'),rowOrder:Number(rowOrderText)};binary=true;
   }else return send({error:'INVALID_QUERY'},400,cors);
   const limiter=env.TSETMC_RATE_LIMITER;
   if(!limiter||typeof limiter.limit!=='function')return send({error:'RATE_LIMITER_UNAVAILABLE'},503,cors);
   let allowance;
   try{
    const clientKey=request.headers.get('CF-Connecting-IP')||'unknown';
    allowance=await limiter.limit({key:'tsetmc:'+clientKey});
   }catch(_){return send({error:'RATE_LIMITER_UNAVAILABLE'},503,cors);}
   if(!allowance||allowance.success!==true)return send({error:'RATE_LIMITED'},429,cors);
   if(binary){
    const result=await proxyTsetmcAttachmentRequest(params.tracingNo,params.rowOrder);
    if(result.status!==200)return send(result.body,result.status,cors);
    return sendBinary(result.body,200,cors,result.contentType);
   }
   const result=await proxyTsetmcRequest(resource,params);
   return send(result.body,result.status,cors);
  }
  if(url.pathname==='/api/v1/public/codal-search'){
   if(request.method!=='GET')return send({error:'METHOD_NOT_ALLOWED'},405,cors);
   if(!cors)return send({error:'ORIGIN_NOT_ALLOWED'},403);
   if([...url.searchParams.keys()].some(k=>k!=='symbol')||url.searchParams.getAll('symbol').length!==1)return send({error:'INVALID_QUERY'},400,cors);
   const result=await proxyCodalSearch(url.searchParams.get('symbol'));
   return send(result.body,result.status,cors);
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
export {verifyPilotToken,lookupEntitlement,proxyCodalSearch,proxyTsetmcRequest,proxyTsetmcAttachmentRequest,readBoundedUpstreamBytes,detectTsetmcAttachment};
