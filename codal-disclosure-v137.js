'use strict';
/* v152: CODAL discovery through the fixed Sahamban Worker; JSON/XML metadata only. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.document){root.SahambanCodalV137=api;api.mount(root);}
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const WORKER_ROOT='https://sahamban-pro-pilot.rhashemi284.workers.dev';
 const MAX_SYMBOL=20;
 function norm(v){return String(v??'').replace(/[\s\u200c\u200e\u200f\ufeff]/g,'').replace(/ي/g,'ی').replace(/ك/g,'ک').toUpperCase();}
 function ascii(v){return String(v??'').replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));}
 function dateValid(value){
  const m=ascii(value).trim().match(/^(13\d\d|14\d\d)[/-](\d\d?)[/-](\d\d?)(?:\s+(\d\d?):(\d\d)(?::(\d\d))?)?$/);
  if(!m)return false;
  const year=Number(m[1]),month=Number(m[2]),day=Number(m[3]);
  if(month<1||month>12||day<1||day>(month<=6?31:30))return false;
  if(m[4]!==undefined&&(Number(m[4])>23||Number(m[5])>59||(m[6]!==undefined&&Number(m[6])>59)))return false;
  if(month===12&&day===30){
   try{
    const fmt=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
    for(let d=18;d<=22;d++){
     const parts=Object.fromEntries(fmt.formatToParts(new Date(Date.UTC(year+622,2,d))).map(p=>[p.type,p.value]));
     if(parts.year===String(year)&&parts.month==='12'&&parts.day==='30')return true;
    }
   }catch{}
   return false;
  }
  return true;
 }
 function decodeXml(value){
  return String(value??'').replace(/&lt;/g,'<').replace(/&gt;/g,'>')
   .replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&')
   .replace(/&#(\d+);/g,(_,n)=>{const x=Number(n);return x>0&&x<=0x10ffff&&!(x>=0xd800&&x<=0xdfff)?String.fromCodePoint(x):'';})
   .replace(/&#x([0-9a-f]+);/gi,(_,n)=>{const x=parseInt(n,16);return x>0&&x<=0x10ffff&&!(x>=0xd800&&x<=0xdfff)?String.fromCodePoint(x):'';});
 }
 function xmlTag(chunk,name){
  const re=new RegExp('<(?:[\\w.-]+:)?'+name+'(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?'+name+'\\s*>','i');
  const m=String(chunk??'').match(re);
  return m?decodeXml(m[1].replace(/<[^>]+>/g,'').trim()):'';
 }
 function parsePayload(raw,contentType=''){
  const source=String(raw??'').replace(/^\uFEFF/,'').trim();
  if(!source)throw new Error('EMPTY_UPSTREAM_BODY');
  if(/json/i.test(contentType)||source.startsWith('{')){
   const body=JSON.parse(source);
   if(!body||typeof body!=='object'||!Array.isArray(body.Letters))throw new Error('INVALID_JSON_SCHEMA');
   return {Total:Number(body.Total),Page:Number(body.Page??1),Letters:body.Letters};
  }
  if(!source.startsWith('<'))throw new Error('UNSUPPORTED_UPSTREAM_FORMAT');
  const matches=[...source.matchAll(/<(?:[\w.-]+:)?CodalLetterHeaderDto(?:\s[^>]*)?>([\s\S]*?)<\/(?:[\w.-]+:)?CodalLetterHeaderDto\s*>/gi)];
  if(!/<(?:[\w.-]+:)?SearchReportListDto(?:\s|>)/i.test(source)&&!matches.length)throw new Error('UNRECOGNIZED_CODAL_XML');
  const letters=matches.map(m=>({
   Symbol:xmlTag(m[1],'Symbol'),CompanyName:xmlTag(m[1],'CompanyName'),Title:xmlTag(m[1],'Title'),TracingNo:xmlTag(m[1],'TracingNo'),
   PublishDateTime:xmlTag(m[1],'PublishDateTime'),SentDateTime:xmlTag(m[1],'SentDateTime'),
   HasExcel:/^true$/i.test(xmlTag(m[1],'HasExcel')),HasPdf:/^true$/i.test(xmlTag(m[1],'HasPdf')),
   Url:xmlTag(m[1],'Url'),ExcelUrl:xmlTag(m[1],'ExcelUrl'),AttachmentUrl:xmlTag(m[1],'AttachmentUrl')
  }));
  const total=xmlTag(source,'Total');
  return {Total:total===''?letters.length:Number(total),Page:Number(xmlTag(source,'Page')||1),Letters:letters};
 }
 function reportUrl(raw){
  if(typeof raw!=='string'||raw.length>2048||!raw.trim()||raw.startsWith('//')||
   /[\s\\\u0000-\u001f\u007f]/.test(raw)||(!raw.startsWith('/')&&!/^https:\/\//i.test(raw)))return null;
  try{
   const u=new URL(raw,'https://www.codal.ir');
   if(u.protocol!=='https:'||!['codal.ir','www.codal.ir'].includes(u.hostname.toLowerCase())||
    u.username||u.password||u.port||!u.searchParams.size)return null;
   if(!/^\/Reports\//i.test(u.pathname)&&!/^\/DownloadFile\.aspx$/i.test(u.pathname))return null;
   return u.href;
  }catch{return null;}
 }
 function excelUrl(raw){
  if(typeof raw!=='string'||raw.length>2048||!raw.trim()||raw.startsWith('//')||
   /[\s\\\u0000-\u001f\u007f]/.test(raw)||(!raw.startsWith('/')&&!/^https:\/\//i.test(raw)))return null;
  try{
   const u=new URL(raw,'https://excel.codal.ir');
   if(u.protocol!=='https:'||u.hostname.toLowerCase()!=='excel.codal.ir'||
    u.username||u.password||u.port||u.search||u.hash)return null;
   if(!/^\/service\/Excel\/GetAll\/[A-Za-z0-9%=_-]{8,256}\/\d{1,3}$/i.test(u.pathname))return null;
   return u.href;
  }catch{return null;}
 }
 function flag(value){return value===true||String(value??'').trim().toLowerCase()==='true'||String(value??'').trim()==='1';}
 function normalizeIssuerName(value){
  if(typeof value!=='string'||value.length>240||/[\u0000-\u001f\u007f]/.test(value))return '';
  return value.normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک')
   .replace(/[\u200c\u200e\u200f\ufeff]/g,' ').replace(/\s+/g,' ').trim();
 }
 function review(body,target,{expectedIssuerName}={}){
  const strictIssuer=expectedIssuerName!==undefined&&expectedIssuerName!==null&&expectedIssuerName!=='';
  const expected=normalizeIssuerName(expectedIssuerName);
  if(strictIssuer&&!expected)return {status:'INVALID_EXPECTED_ISSUER_NAME',items:[],rejected:0,financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
  const total=Number(body?.Total),page=Number(body?.Page??1);
  if(!norm(target)||norm(target).length>MAX_SYMBOL||!Number.isSafeInteger(total)||total<0||
   !Number.isSafeInteger(page)||page<1||!Array.isArray(body?.Letters)||body.Letters.length>100||
   body.Letters.length>total)
   return {status:'UNVERIFIED_SEARCH_SCHEMA',items:[],rejected:0,financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
  const items=[],seen=new Set();let rejected=0,issuerRejected=0;
  for(const x of body.Letters){
   const symbol=norm(x?.Symbol),title=String(x?.Title??'').trim(),tracing=ascii(x?.TracingNo).trim();
   const published=ascii(x?.PublishDateTime||x?.SentDateTime||'').trim();
   if(symbol!==norm(target)||!title||title.length>500||!/^\d{1,20}$/.test(tracing)||
    BigInt(tracing)<=0n||!dateValid(published)||seen.has(tracing)){rejected++;continue;}
   const issuerName=normalizeIssuerName(x?.CompanyName);
   if(strictIssuer&&issuerName!==expected){rejected++;issuerRejected++;continue;}
   seen.add(tracing);
   items.push({symbol,title,tracingNo:tracing,published,
    ...(issuerName?{issuerName}:{}),...(strictIssuer?{expectedIssuerName:expected,issuerNameStatus:'EXACT_METADATA_NAME_MATCH_UNVERIFIED'}:{}),
    originalUrl:reportUrl(x?.Url||x?.AttachmentUrl),excelUrl:excelUrl(x?.ExcelUrl),
    hasExcel:flag(x?.HasExcel),hasPdf:flag(x?.HasPdf)});
  }
  return {status:items.length?'SEARCH_METADATA_VALIDATED':body.Letters.length?'UNVERIFIED_NO_VALID_LETTERS':'UNVERIFIED_EMPTY_SEARCH',
   items,rejected,...(strictIssuer?{issuerRejected,issuerNameStatus:'STRICT_METADATA_FILTER_ONLY'}:{}),financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
 }


 const TSETMC_BROWSER_HOSTS=Object.freeze(['https://cdn.tsetmc.com','https://cdn10.tsetmc.com']);
 const TSETMC_JSON_LIMIT=1024*1024,TSETMC_FILE_LIMIT=15*1024*1024;
 const NETWORK_FAILURE_CODES=new Set(['UPSTREAM_NETWORK_ERROR','UPSTREAM_TIMEOUT','CODAL_NETWORK_ERROR','CODAL_TIMEOUT','UPSTREAM_HTTP_ERROR','CODAL_HTTP_ERROR']);
 function canUseBrowserMirror(error,allowMissingRoute=false){
  if(!error)return false;
  const status=Number(error.status||error.httpStatus||0),code=String(error.code||error.message||'').split(':')[0];
  if(status===401||status===403||status===429||['UPSTREAM_RATE_LIMIT','CODAL_RATE_LIMITED','CODAL_ACCESS_DENIED'].includes(code))return false;
  if(allowMissingRoute&&status===404)return true;
  return (status>=500&&NETWORK_FAILURE_CODES.has(code))||NETWORK_FAILURE_CODES.has(code)||
   (typeof TypeError!=='undefined'&&error instanceof TypeError)||error?.name==='AbortError';
 }
 async function readBoundedBytes(response,maxBytes){
  const length=response.headers?.get?.('content-length');
  if(length!==null&&length!==undefined&&(!/^[0-9]+$/.test(length)||Number(length)>maxBytes))throw new Error('TSETMC_RESPONSE_TOO_LARGE');
  const reader=response.body?.getReader?.();
  if(!reader){
   const bytes=new Uint8Array(await response.arrayBuffer());
   if(!bytes.length||bytes.byteLength>maxBytes)throw new Error('TSETMC_RESPONSE_SIZE_INVALID');
   return bytes;
  }
  const chunks=[];let total=0;
  try{
   while(true){
    const part=await reader.read();if(part.done)break;
    total+=part.value?.byteLength||0;
    if(total>maxBytes){await reader.cancel().catch(()=>{});throw new Error('TSETMC_RESPONSE_TOO_LARGE');}
    chunks.push(part.value);
   }
  }finally{try{reader.releaseLock();}catch{}}
  if(!total)throw new Error('TSETMC_EMPTY_RESPONSE');
  const bytes=new Uint8Array(total);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return bytes;
 }
 async function requestBrowserMirror(path,{fetchImpl=fetch,maxBytes=TSETMC_JSON_LIMIT,json=true,timeoutMs=12000}={}){
  if(typeof path!=='string'||!path.startsWith('/api/')||path.length>500||/[\u0000-\u001f\u007f]/.test(path))
   throw new Error('INVALID_TSETMC_PATH');
  const errors=[];
  for(const host of TSETMC_BROWSER_HOSTS){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
   try{
    const response=await fetchImpl(host+path,{
     method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',
     signal:controller.signal,headers:{Accept:json?'application/json':'*/*'}
    });
    if(!response.ok){
     const error=new Error('TSETMC_HTTP_'+response.status);error.status=response.status;
     errors.push(host+': '+error.message);
     if([401,403,429].includes(response.status))throw error;
     continue;
    }
    const contentType=response.headers?.get?.('content-type')||'';
    if(json&&!/json/i.test(contentType))throw new Error('TSETMC_CONTENT_TYPE_UNVERIFIED');
    if(!json&&/json|text\/html/i.test(contentType))throw new Error('TSETMC_NOT_A_FILE');
    const bytes=await readBoundedBytes(response,maxBytes);
    return {bytes,contentType,host};
   }catch(error){
    if([401,403,429].includes(Number(error?.status)))throw error;
    errors.push(host+': '+String(error?.message||error).slice(0,100));
   }finally{clearTimeout(timer);}
  }
  throw new Error('TSETMC_BROWSER_FETCH_FAILED: '+errors.join(' | '));
 }
 async function browserMirrorJson(path,fetchImpl,timeoutMs=12000){
  const result=await requestBrowserMirror(path,{fetchImpl,maxBytes:TSETMC_JSON_LIMIT,json:true,timeoutMs});
  let body;try{body=JSON.parse(new TextDecoder().decode(result.bytes));}
  catch{throw new Error('TSETMC_INVALID_JSON');}
  if(!body||typeof body!=='object'||Array.isArray(body))throw new Error('TSETMC_INVALID_SCHEMA');
  return {...result,body};
 }
 function gregorianToJalali(value){
  const raw=ascii(value).trim();if(dateValid(raw))return raw;
  const digits=raw.replace(/[^0-9]/g,'').slice(0,8);if(!/^\d{8}$/.test(digits))return '';
  const year=Number(digits.slice(0,4)),month=Number(digits.slice(4,6)),day=Number(digits.slice(6,8));
  const date=new Date(Date.UTC(year,month-1,day));
  if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)return '';
  try{
   const fmt=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'UTC'});
   const parts=Object.fromEntries(fmt.formatToParts(date).map(p=>[p.type,p.value]));
   if(!/^(13|14)\d{2}$/.test(parts.year||''))return '';
   return parts.year+'/'+String(parts.month).padStart(2,'0')+'/'+String(parts.day).padStart(2,'0');
  }catch{return '';}
 }
 async function searchBrowserMirror(symbol,{fetchImpl=fetch,primaryFailure='WORKER_UPSTREAM_UNAVAILABLE',expectedIssuerName}={}){
  const instrumentResult=await browserMirrorJson('/api/Instrument/GetInstrumentSearch/'+encodeURIComponent(symbol),fetchImpl);
  const candidates=Array.isArray(instrumentResult.body.instrumentSearch)?instrumentResult.body.instrumentSearch:[];
  const exact=candidates.find(item=>norm(item?.lVal18AFC||item?.lVal18)===norm(symbol)&&
   typeof item?.insCode==='string'&&/^\d{8,25}$/.test(item.insCode));
  if(!exact)throw new Error('TSETMC_EXACT_INSTRUMENT_NOT_FOUND');
  const instrumentId=exact.insCode;
  const preparedPath='/api/Codal/GetPreparedDataByInsCode/50/'+instrumentId;
  const prepared=await browserMirrorJson(preparedPath,fetchImpl);
  if(!Array.isArray(prepared.body.preparedData)||prepared.body.preparedData.length>50)
   throw new Error('TSETMC_DISCLOSURE_SCHEMA_INVALID');
  const letters=prepared.body.preparedData.filter(row=>norm(row?.symbol)===norm(symbol)).map(row=>{
   const tracing=ascii(row?.tracingNo).trim();
   const published=gregorianToJalali(row?.publishDateTime_DEven??row?.publishDateTime_Gregorian);
   return {
    Symbol:String(row?.symbol??''),CompanyName:typeof row?.companyName==='string'?row.companyName:'',Title:String(row?.title??''),TracingNo:tracing,
    PublishDateTime:published,SentDateTime:published,
    HasExcel:Number(row?.hasExcelReport)===1,HasPdf:Number(row?.hasPDFReport)>0,
    Url:'',ExcelUrl:''
   };
  });
  const reviewed=review({Total:letters.length,Page:1,Letters:letters},symbol,{expectedIssuerName});
  const sourceUrl=prepared.host+preparedPath;
  const items=reviewed.items.map(item=>({...item,metadataSource:'TSETMC_CODAL_MIRROR',metadataSourceUrl:sourceUrl,instrumentId}));
  return {...reviewed,items,source:'TSETMC_CODAL_MIRROR',sourceUrl,instrumentId,
   directCodal:false,originVerified:false,fallbackUsed:true,
   fallbackReason:'WORKER_UPSTREAM_UNAVAILABLE',primaryFailure:String(primaryFailure).slice(0,100)};
 }
 function safeMirrorFileName(value,extension){
  let name=String(value||'').replace(/^[\"']+|[\"']+$/g,'').replace(/[\u0000-\u001f\u007f]/g,'').replace(/[<>:"|?*]/g,'_').split('/').pop().split('\\').pop().trim().slice(0,160);
  if(!name)name='codal-attachment.'+extension;
  if(!/\.[A-Za-z0-9]{1,8}$/.test(name))name+='.'+extension;
  return name;
 }
 async function listBrowserMirrorAttachments(tracing,fetchImpl){
  const result=await browserMirrorJson('/api/Codal/GetFileAttachmentByTracingNo/'+tracing,fetchImpl);
  if(!Array.isArray(result.body.fileAttachment)||result.body.fileAttachment.length>100)
   throw new Error('TSETMC_ATTACHMENT_SCHEMA_INVALID');
  const attachments=[];
  for(const item of result.body.fileAttachment){
   const rowOrder=Number(item?.rowOrder);
   if(!Number.isSafeInteger(rowOrder)||rowOrder<0||rowOrder>999999)continue;
   const rawName=String(item?.fileName??'');
   const fromName=rawName.replace(/^["']+|["']+$/g,'').match(/\.([A-Za-z0-9]{1,8})$/)?.[1]?.toLowerCase()||'';
   const rawExt=String(item?.fileExtension??'').replace(/^\./,'').toLowerCase();
   const extension=['pdf','xls','xlsx'].includes(rawExt)?rawExt:fromName;
   if(!['pdf','xls','xlsx'].includes(extension))continue;
   attachments.push({id:/^\d{1,20}$/.test(String(item?.id??''))?String(item.id):null,
    rowOrder,fileName:safeMirrorFileName(rawName,extension),fileExtension:extension,supported:true});
  }
  const counts=new Map();for(const item of attachments)counts.set(item.rowOrder,(counts.get(item.rowOrder)||0)+1);
  return {source:'TSETMC_CODAL_MIRROR',directCodal:false,originVerified:false,tracingNo:tracing,
   attachments:attachments.map(item=>({...item,ambiguousRowOrder:counts.get(item.rowOrder)>1}))};
 }
 function detectMirrorFile(bytes){
  if(bytes.length>=5&&bytes[0]===0x25&&bytes[1]===0x50&&bytes[2]===0x44&&bytes[3]===0x46&&bytes[4]===0x2d)return 'pdf';
  if(bytes.length>=4&&bytes[0]===0x50&&bytes[1]===0x4b&&bytes[2]===0x03&&bytes[3]===0x04)return 'xlsx';
  if(bytes.length>=8&&[0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1].every((v,i)=>bytes[i]===v))return 'xls';
  return '';
 }
 async function downloadBrowserMirrorAttachment(tracing,rowOrder,{fetchImpl=fetch,fileExtension='',fileName=''}={}){
  const result=await requestBrowserMirror('/api/Codal/GetAttachmentContentFileByTracingNoAndRowOrder/'+tracing+'/'+rowOrder,
   {fetchImpl,maxBytes:TSETMC_FILE_LIMIT,json:false,timeoutMs:25000});
  const extension=detectMirrorFile(result.bytes);
  if(!extension||(['pdf','xls','xlsx'].includes(fileExtension)&&extension!==fileExtension))
   throw new Error('TSETMC_ATTACHMENT_SIGNATURE_MISMATCH');
  const mime=extension==='pdf'?'application/pdf':extension==='xls'?'application/vnd.ms-excel':
   'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const name=safeMirrorFileName(fileName||('codal-'+tracing+'-'+rowOrder+'.'+extension),extension);
  if(!name.toLowerCase().endsWith('.'+extension))throw new Error('TSETMC_ATTACHMENT_FILENAME_EXTENSION_MISMATCH');
  return {blob:new Blob([result.bytes],{type:mime}),fileName:name,contentType:mime,
   source:'TSETMC_CODAL_MIRROR',originVerified:false};
 }
 let nativeCodalRequestSequence=0;
 function nativeCodalRequest(bridge,symbol,timeoutMs=20000){
  if(!bridge||typeof bridge.postMessage!=='function'||
   typeof bridge.addEventListener!=='function'||typeof bridge.removeEventListener!=='function')
   return Promise.resolve(null);
  const requestId='codal-'+Date.now()+'-'+(++nativeCodalRequestSequence);
  return new Promise((resolve,reject)=>{
   let settled=false;
   const finish=(error,value)=>{
    if(settled)return;settled=true;clearTimeout(timer);
    try{bridge.removeEventListener('message',onMessage);}catch{}
    if(error)reject(error);else resolve(value);
   };
   const onMessage=event=>{
    let message;try{message=JSON.parse(String(event?.data??''));}catch{return;}
    if(message?.type!=='codal-search-result'||message.requestId!==requestId)return;
    finish(null,message);
   };
   const timer=setTimeout(()=>{
    const error=new Error('CODAL_NATIVE_TIMEOUT');error.code='CODAL_NATIVE_TIMEOUT';finish(error);
   },timeoutMs);
   try{
    bridge.addEventListener('message',onMessage);
    bridge.postMessage(JSON.stringify({type:'codal-search',requestId,symbol}));
   }catch(error){
    const wrapped=new Error('CODAL_NATIVE_BRIDGE_ERROR');wrapped.code='CODAL_NATIVE_BRIDGE_ERROR';finish(wrapped);
   }
  });
 }
 async function searchNativeCodal(symbol,bridge,timeoutMs,expectedIssuerName){
  const envelope=await nativeCodalRequest(bridge,symbol,Math.min(Math.max(timeoutMs,8000),25000));
  if(!envelope)return null;
  const status=Number(envelope.status||0),code=String(envelope.error||'');
  if(status!==200){
   const error=new Error(code||'CODAL_NATIVE_HTTP_ERROR');
   error.status=status;error.code=code;
   if([401,403,429].includes(status))throw error;
   if(['DNS_FAILED','TIMEOUT','TLS_FAILED','CODAL_HTTP_ERROR','CODAL_NATIVE_TIMEOUT','CODAL_NATIVE_BRIDGE_ERROR'].includes(code))
    return null;
   throw error;
  }
  if(envelope.source!=='CODAL_DIRECT'||envelope.directCodal!==true||
   envelope.originVerified!==true||envelope.fallbackUsed!==false||
   typeof envelope.raw!=='string'||typeof envelope.contentType!=='string')
   throw new Error('INVALID_NATIVE_CODAL_PROVENANCE');
  const body=parsePayload(envelope.raw,envelope.contentType);
  const reviewed=review(body,symbol,{expectedIssuerName});
  const sourceUrl='https://search.codal.ir/api/search/v2/q';
  const items=reviewed.items.map(item=>({...item,metadataSource:'CODAL_DIRECT',metadataSourceUrl:sourceUrl,instrumentId:null}));
  return {...reviewed,items,source:'CODAL_DIRECT',sourceUrl,instrumentId:null,
   directCodal:true,originVerified:true,fallbackUsed:false,fallbackReason:null,
   primaryFailure:null,transport:'ANDROID_NATIVE'};
 }

 async function search(symbol,{fetchImpl=fetch,timeoutMs=30000,nativeBridge=null,expectedIssuerName}={}){
  const clean=String(symbol??'').trim();
  if(!norm(clean)||clean.length>MAX_SYMBOL||/[\s\u0000-\u001f\u007f]/.test(clean))throw new Error('INVALID_SYMBOL');
  if(nativeBridge){
   const nativeResult=await searchNativeCodal(clean,nativeBridge,timeoutMs,expectedIssuerName);
   if(nativeResult)return nativeResult;
  }
  const endpoint=new URL('/api/v1/public/codal-search',WORKER_ROOT);
  endpoint.searchParams.set('symbol',clean);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   let response;
   try{
    response=await fetchImpl(endpoint.toString(),{method:'GET',cache:'no-store',redirect:'error',
     signal:controller.signal,headers:{Accept:'application/json'}});
   }catch(error){
    if(canUseBrowserMirror(error))return await searchBrowserMirror(clean,{fetchImpl,expectedIssuerName,primaryFailure:error?.code||error?.message||'WORKER_NETWORK_ERROR'});
    throw error;
   }
   if(!response.ok){
    const failure=await response.json().catch(()=>({}));
    const error=new Error(typeof failure?.error==='string'?failure.error:'WORKER_HTTP_'+response.status);
    error.status=response.status;error.code=String(failure?.error||'');
    if(canUseBrowserMirror(error))return await searchBrowserMirror(clean,{fetchImpl,expectedIssuerName,primaryFailure:error.code||error.message});
    throw error;
   }
   const envelope=await response.json();
   if(!envelope||typeof envelope.raw!=='string'||typeof envelope.contentType!=='string')
    throw new Error('INVALID_WORKER_ENVELOPE');
   const body=parsePayload(envelope.raw,envelope.contentType);
   const source=envelope.source;
   const direct=source==='CODAL_DIRECT'&&envelope.directCodal===true&&
    envelope.originVerified===true&&envelope.fallbackUsed===false;
   const mirror=source==='TSETMC_CODAL_MIRROR'&&envelope.directCodal===false&&
    envelope.originVerified===false&&(
     (envelope.fallbackUsed===true&&typeof envelope.fallbackReason==='string'&&typeof envelope.primaryFailure==='string')||
     (envelope.fallbackUsed===undefined&&envelope.fallbackReason===undefined&&envelope.primaryFailure===undefined)
    );
   if(!direct&&!mirror)throw new Error('INVALID_WORKER_PROVENANCE');
   const sourceUrl=typeof envelope.sourceUrl==='string'?envelope.sourceUrl:null;
   const instrumentId=typeof envelope.instrumentId==='string'?envelope.instrumentId:null;
   const reviewed=review(body,clean,{expectedIssuerName});
   const items=reviewed.items.map(item=>({...item,metadataSource:source,metadataSourceUrl:sourceUrl,instrumentId}));
   return {...reviewed,items,source,sourceUrl,instrumentId,
    directCodal:direct,originVerified:direct,fallbackUsed:mirror,
    fallbackReason:mirror?(envelope.fallbackReason||'WORKER_TSETMC_MIRROR'):null,
    primaryFailure:mirror?(envelope.primaryFailure||null):null};
  }finally{clearTimeout(timer);}
 }
 async function listAttachments(tracingNo,{fetchImpl=fetch,timeoutMs=15000}={}){
  const tracing=ascii(tracingNo).trim();
  if(!/^[0-9]{1,20}$/.test(tracing)||BigInt(tracing)<=0n)throw new Error('INVALID_TRACING_NO');
  const endpoint=new URL('/api/v1/public/codal-attachments',WORKER_ROOT);
  endpoint.searchParams.set('tracingNo',tracing);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   let response;
   try{
    response=await fetchImpl(endpoint.toString(),{method:'GET',cache:'no-store',redirect:'error',
     signal:controller.signal,headers:{Accept:'application/json'}});
   }catch(error){
    if(canUseBrowserMirror(error,true))return await listBrowserMirrorAttachments(tracing,fetchImpl);
    throw error;
   }
   if(!response.ok){
    const failure=await response.json().catch(()=>({}));
    const error=new Error(typeof failure?.error==='string'?failure.error:'WORKER_HTTP_'+response.status);
    error.status=response.status;error.code=String(failure?.error||'');
    if(canUseBrowserMirror(error,true))return await listBrowserMirrorAttachments(tracing,fetchImpl);
    throw error;
   }
   const body=await response.json();
   if(!body||body.source!=='TSETMC_CODAL_MIRROR'||body.directCodal!==false||
      body.originVerified!==false||body.tracingNo!==tracing||!Array.isArray(body.attachments)||
      body.attachments.length>100)throw new Error('INVALID_ATTACHMENT_METADATA');
   const attachments=body.attachments.filter(x=>x&&Number.isSafeInteger(x.rowOrder)&&x.rowOrder>=0&&
    typeof x.fileName==='string'&&x.fileName.length>0&&x.fileName.length<=200&&
    ['pdf','xls','xlsx'].includes(x.fileExtension)&&typeof x.ambiguousRowOrder==='boolean');
   if(attachments.length!==body.attachments.length)throw new Error('INVALID_ATTACHMENT_METADATA');
   return {source:body.source,directCodal:false,originVerified:false,tracingNo:tracing,attachments};
  }finally{clearTimeout(timer);}
 }
 async function downloadAttachment(tracingNo,rowOrder,{fetchImpl=fetch,timeoutMs=25000,fileExtension='',fileName=''}={}){
  const tracing=ascii(tracingNo).trim();
  if(!/^[0-9]{1,20}$/.test(tracing)||BigInt(tracing)<=0n)throw new Error('INVALID_TRACING_NO');
  if(!Number.isSafeInteger(Number(rowOrder))||Number(rowOrder)<0||Number(rowOrder)>999999)throw new Error('INVALID_ROW_ORDER');
  const endpoint=new URL('/api/v1/public/codal-attachment',WORKER_ROOT);
  endpoint.searchParams.set('tracingNo',tracing);endpoint.searchParams.set('rowOrder',String(Number(rowOrder)));
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   let response;
   try{
    response=await fetchImpl(endpoint.toString(),{method:'GET',cache:'no-store',redirect:'error',
     signal:controller.signal,headers:{Accept:'*/*'}});
   }catch(error){
    if(canUseBrowserMirror(error,true))return await downloadBrowserMirrorAttachment(tracing,Number(rowOrder),{fetchImpl,fileExtension,fileName});
    throw error;
   }
   if(!response.ok){
    const failure=await response.json().catch(()=>({}));
    const error=new Error(typeof failure?.error==='string'?failure.error:'WORKER_HTTP_'+response.status);
    error.status=response.status;error.code=String(failure?.error||'');
    if(canUseBrowserMirror(error,true))return await downloadBrowserMirrorAttachment(tracing,Number(rowOrder),{fetchImpl,fileExtension,fileName});
    throw error;
   }
   if(response.headers.get('X-Codal-Source')!=='TSETMC_CODAL_MIRROR'||
      response.headers.get('X-Codal-Origin-Verified')!=='false')throw new Error('UNVERIFIED_ATTACHMENT_HEADERS');
   const contentType=response.headers.get('Content-Type')||'';
   const extension=contentType==='application/pdf'?'pdf':
    contentType==='application/vnd.ms-excel'?'xls':
    contentType==='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'?'xlsx':'';
   if(!extension)throw new Error('UNSUPPORTED_ATTACHMENT_CONTENT_TYPE');
   const disposition=response.headers.get('Content-Disposition')||'';
   const match=disposition.match(/filename\*=UTF-8''([^;]+)/i);
   let resolvedName='codal-'+tracing+'-'+Number(rowOrder)+'.'+extension;
   if(match){try{resolvedName=decodeURIComponent(match[1]);}catch{throw new Error('INVALID_ATTACHMENT_FILENAME');}}
   if(!resolvedName||resolvedName.length>200||resolvedName.includes('/')||resolvedName.includes('\\')||
      /[\u0000-\u001f\u007f]/.test(resolvedName))throw new Error('INVALID_ATTACHMENT_FILENAME');
   const blob=await response.blob();
   if(!blob.size||blob.size>15*1024*1024)throw new Error('INVALID_ATTACHMENT_SIZE');
   return {blob,fileName:resolvedName,contentType,source:'TSETMC_CODAL_MIRROR',originVerified:false};
  }finally{clearTimeout(timer);}
 }

 function mount(win){
  const doc=win.document,root=doc.getElementById('codalEvidenceV137');if(!root)return;
  const input=doc.getElementById('codalEvidenceSymbolV137'),button=doc.getElementById('codalEvidenceRunV137');
  const status=doc.getElementById('codalEvidenceStatusV137'),results=doc.getElementById('codalEvidenceResultsV137');
  if(!input||!button||!status||!results)return;
  button.addEventListener('click',async()=>{
   results.replaceChildren();const symbol=input.value.trim();
   if(!symbol||symbol.length>MAX_SYMBOL){status.textContent='نماد معتبر وارد کنید.';return;}
   button.disabled=true;status.textContent=win.sahambanNativeCodal?'در حال دریافت مستقیم اطلاعیه‌ها از کدال رسمی از طریق ارتباط بومی اندروید...':'در حال دریافت اطلاعیه‌ها از مسیر رسمی سهمینو...';
   try{
    const expectedIssuerName=doc.getElementById('codalEvidenceIssuerV137')?.value?.trim()||undefined;
    const response=await search(symbol,{nativeBridge:win.sahambanNativeCodal,expectedIssuerName});
    if(response.status!=='SEARCH_METADATA_VALIDATED'){
     status.textContent='اطلاعیه قابل بررسی تأیید نشد: '+response.status+(expectedIssuerName?' | تعداد موارد فاقد نام منطبق ناشر: '+(response.issuerRejected??0):'')+'. این وضعیت به معنی نبود اطلاعیه نیست. تحلیل بنیادی: اطلاعات ناکافی.';return;
    }
    status.textContent=(response.source==='TSETMC_CODAL_MIRROR'?'فراداده اطلاعیه‌های کدال از آینه TSETMC دریافت شد؛ اتصال مستقیم کدال برقرار نشد. ':response.transport==='ANDROID_NATIVE'?'اطلاعیه‌ها مستقیماً از کدال رسمی و از طریق اتصال بومی اندروید دریافت شدند. ':'اطلاعیه‌ها مستقیماً از کدال دریافت شدند. ')+response.items.length+' اطلاعیه با نماد، تاریخ و شناسه معتبر تطبیق یافت؛ اصل اسناد و ارقام مالی هنوز راستی‌آزمایی نشده‌اند.'+
     (response.source==='TSETMC_CODAL_MIRROR'?' فراداده و پیوست‌ها از آینه TSETMC هستند؛ دریافت فایل از آینه، اصالت مستقیم کدال را تأیید نمی‌کند.':' لینک‌های موجود به فایل‌ها و صفحات رسمی کدال هدایت می‌شوند.');
    for(const item of response.items.slice(0,5)){
     const p=doc.createElement('p'),title=doc.createElement('strong'),meta=doc.createElement('small');
     title.textContent=item.title;
     meta.style.display='block';
     meta.textContent=' | نماد: '+item.symbol+' | نام ناشر در فراداده: '+(item.issuerName||'نامشخص')+' | تطبیق نام: '+(item.issuerNameStatus==='EXACT_METADATA_NAME_MATCH_UNVERIFIED'?'منطبق، تأییدنشده':'انجام نشده')+' | تاریخ انتشار: '+item.published+' | رهگیری: '+item.tracingNo+
      ' | Excel: '+(item.hasExcel?'دارد':'ندارد')+' | PDF: '+(item.hasPdf?'دارد':'ندارد')+(response.source==='TSETMC_CODAL_MIRROR'?' | منبع فراداده: آینه TSETMC؛ لینک/اصل فایل در این مسیر ارائه نشده':'');
     p.append(title,meta);
     if(item.originalUrl){
      const a=doc.createElement('a');a.href=item.originalUrl;a.target='_blank';a.rel='noopener noreferrer nofollow';
      a.textContent='مشاهده اصل اطلاعیه در کدال (محتوا هنوز راستی‌آزمایی نشده)';a.style.display='block';p.append(a);
     }
     if(item.excelUrl){
      const a=doc.createElement('a');a.href=item.excelUrl;a.target='_blank';a.rel='noopener noreferrer nofollow';
      a.textContent='دریافت فایل Excel از کدال';a.style.display='block';p.append(a);
     }
     if(item.hasPdf||item.hasExcel){
      const attachmentPanel=doc.createElement('div'),loadAttachments=doc.createElement('button'),
       attachmentStatus=doc.createElement('p'),attachmentList=doc.createElement('div');
      loadAttachments.type='button';loadAttachments.className='secondary';
      loadAttachments.textContent='بررسی پیوست‌ها از مسیر پشتیبان TSETMC';
      attachmentStatus.className='muted';attachmentStatus.setAttribute('aria-live','polite');
      loadAttachments.addEventListener('click',async()=>{
       loadAttachments.disabled=true;attachmentList.replaceChildren();
       attachmentStatus.textContent='در حال دریافت فراداده پیوست‌ها از آینه TSETMC...';
       try{
        const found=await listAttachments(item.tracingNo);
        if(!found.attachments.length){
         attachmentStatus.textContent='پیوست PDF/XLS/XLSX قابل شناسایی از آینه دریافت نشد؛ این وضعیت به معنی نبود فایل در کدال نیست.';
         return;
        }
        attachmentStatus.textContent=found.attachments.length+' پیوست قابل شناسایی از آینه دریافت شد. اصل کدال و اصالت فایل هنوز تأیید نشده است.';
        for(const attachment of found.attachments){
         const row=doc.createElement('p'),label=doc.createElement('small');
         label.textContent=attachment.fileName+' | ردیف پیوست: '+attachment.rowOrder+
          (attachment.ambiguousRowOrder?' | شماره ردیف تکراری؛ دانلود خودکار مسدود شد':'');
         row.append(label);
         if(!attachment.ambiguousRowOrder){
          const download=doc.createElement('button');download.type='button';download.className='secondary';
          download.textContent='دریافت '+attachment.fileExtension.toUpperCase();
          download.addEventListener('click',async()=>{
           download.disabled=true;attachmentStatus.textContent='در حال دریافت پیوست از آینه TSETMC...';
           try{
            const result=await downloadAttachment(item.tracingNo,attachment.rowOrder,{fileExtension:attachment.fileExtension,fileName:attachment.fileName});
            const objectUrl=win.URL.createObjectURL(result.blob),anchor=doc.createElement('a');
            anchor.href=objectUrl;anchor.download=result.fileName;anchor.rel='noopener';
            doc.body.append(anchor);anchor.click();anchor.remove();
            win.setTimeout(()=>win.URL.revokeObjectURL(objectUrl),30000);
            attachmentStatus.textContent='فایل از آینه TSETMC دریافت شد. اصالت مستقیم کدال یا ارتباط قطعی فایل با اصل اطلاعیه تأیید نشده است. برای بررسی محلی، فایل دانلودشده را در بخش اثر انگشت و استخراج XLSX انتخاب کنید.';
           }catch(error){
            const code=String(error?.message||error);
            attachmentStatus.textContent='دریافت پیوست تأیید نشد ('+code+'). فایل به‌عنوان اصل کدال ثبت نمی‌شود.';
           }finally{download.disabled=false;}
          });
          row.append(doc.createTextNode(' '),download);
         }
         attachmentList.append(row);
        }
       }catch(error){
        attachmentStatus.textContent='فراداده پیوست دریافت نشد ('+String(error?.message||error)+'). این خطا به معنی نبود اطلاعیه یا فایل نیست.';
       }finally{loadAttachments.disabled=false;}
      });
      attachmentPanel.append(loadAttachments,attachmentStatus,attachmentList);
      p.append(attachmentPanel);
     }
     if(win.SahambanCodalIntakeV138?.select&&
        (item.originalUrl||response.source==='TSETMC_CODAL_MIRROR')){
      const choose=doc.createElement('button');choose.type='button';choose.className='secondary';
      choose.textContent=item.originalUrl?'انتخاب برای بررسی اصل سند':'انتخاب برای بررسی محلی فایل';
      choose.addEventListener('click',()=>{if(win.SahambanCodalIntakeV138.select(item))win.location.hash='codalOriginalV138';});
      p.append(choose);
     }
     results.append(p);
    }
   }catch(error){
    const code=String(error?.message||error);
    const message=code==='UPSTREAM_NETWORK_ERROR'?
     'درگاه سهمینو نتوانست از آینه داده‌ای TSETMC اطلاعات اطلاعیه‌ها را دریافت کند. این خطا به معنی نبود اطلاعیه نیست.':
     code==='UPSTREAM_TIMEOUT'?'مهلت پاسخ آینه داده‌ای TSETMC تمام شد. این خطا به معنی نبود اطلاعیه نیست.':
     code==='UPSTREAM_RATE_LIMIT'?'منبع TSETMC محدودیت تعداد درخواست اعمال کرده است؛ فعلاً درخواست را تکرار نکنید.':
     'جست‌وجوی کدال تأیید نشد ('+code+'). این خطا به معنی نبود اطلاعیه نیست.';
    status.textContent=message+' تحلیل بنیادی: اطلاعات ناکافی؛ هیچ عدد مالی یا سیگنالی تولید نشد.';
   }finally{button.disabled=false;}
  });
 }
 return Object.freeze({WORKER_ROOT,norm,ascii,dateValid,normalizeIssuerName,decodeXml,parsePayload,reportUrl,excelUrl,review,search,listAttachments,downloadAttachment,mount});
});
