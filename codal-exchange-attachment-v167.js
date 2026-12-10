'use strict';
/* v167: bounded, read-only TSETMC attachment transport through the Sahamban Worker.
 * This module hashes bytes in memory only. It never authenticates CODAL origin,
 * ingests financial figures, writes user storage, or enables trading signals.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.document){root.SahambanCodalAttachmentV167=api;}
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const WORKER='https://sahamban-pro-pilot.rhashemi284.workers.dev/api/v1/public/tsetmc';
 const MAX_JSON_BYTES=1024*1024,MAX_FILE_BYTES=15*1024*1024,MAX_TOTAL_BYTES=30*1024*1024,MAX_ATTACHMENTS=5;
 const validId=value=>typeof value==='string'&&/^[1-9][0-9]{0,19}$/.test(value);
 const validTicker=value=>typeof value==='string'&&/^[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFFA-Za-z0-9‌‍]{1,20}$/u.test(value)&&!/[ \t\r\n\u0000-\u001f\u007f\/\\]/u.test(value);
 function fileNameKey(value){
  return String(value??'').trim().replace(/^"(.*)"$/,'$1').replace(/\s+/g,' ').replace(/ي/g,'ی').replace(/ك/g,'ک');
 }
 function safeDownloadName(value){
  const cleaned=String(value??'').trim().replace(/^"(.*)"$/,'$1').replace(/[\u0000-\u001f\u007f\/\\]/g,'_').replace(/\s+/g,' ').slice(0,120);
  return cleaned||'exchange-attachment';
 }
 function jsonUrl(resource,params){
  const url=new URL(WORKER);url.search=new URLSearchParams({resource,...params}).toString();return url.toString();
 }
 async function boundedJson(response,maxBytes=MAX_JSON_BYTES){
  if(!response?.ok)throw Error(response?.status===429?'TSETMC_RATE_LIMITED':'TSETMC_WORKER_HTTP_'+(response?.status||0));
  if(!/json/i.test(response.headers?.get?.('content-type')||''))throw Error('TSETMC_WORKER_CONTENT_TYPE');
  const length=response.headers.get('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>maxBytes))throw Error('TSETMC_WORKER_JSON_SIZE');
  const reader=response.body?.getReader();if(!reader)throw Error('TSETMC_WORKER_JSON_STREAM');
  const chunks=[];let total=0;
  try{
   while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;
    if(total>maxBytes){await reader.cancel().catch(()=>{});throw Error('TSETMC_WORKER_JSON_SIZE');}
    chunks.push(value);
   }
  }finally{try{reader.releaseLock();}catch(_){}}
  const bytes=new Uint8Array(total);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength;}
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
  catch(_){throw Error('TSETMC_WORKER_JSON_INVALID');}
 }
 async function requestJson(resource,params,{fetchImpl=fetch,timeoutMs=25000}={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetchImpl(jsonUrl(resource,params),{
    method:'GET',cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',
    signal:controller.signal,headers:{Accept:'application/json'}
   });
   return boundedJson(response);
  }finally{clearTimeout(timer);}
 }
 function metadataMatches(row,expected,tracingNo,requireTracing){
  return row&&Number(row.id)===expected.id&&(!requireTracing||String(row.tracingNo)===tracingNo)&&
   fileNameKey(row.fileName)===fileNameKey(expected.fileName)&&
   String(row.fileExtension??'').trim().replace(/^\./,'').toLowerCase()===expected.fileExtension;
 }
 function attachmentFormat(bytes){
  if(bytes.length>=8&&String.fromCharCode(...bytes.subarray(0,5))==='%PDF-')return 'pdf';
  if(bytes.length>=8&&bytes[0]===0x50&&bytes[1]===0x4b&&bytes[2]===0x03&&bytes[3]===0x04)return 'xlsx';
  if(bytes.length>=8&&[0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1].every((v,i)=>bytes[i]===v))return 'xls';
  return null;
 }
 function mimeMatches(format,type){
  const mime=String(type??'').split(';')[0].trim().toLowerCase();
  return (format==='pdf'&&(mime==='application/pdf'||mime==='application/octet-stream'))||
   (format==='xlsx'&&(mime==='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'||mime==='application/octet-stream'))||
   (format==='xls'&&(mime==='application/vnd.ms-excel'||mime==='application/octet-stream'));
 }
 async function readAttachment(response,{maxBytes=MAX_FILE_BYTES,totalBefore=0,subtle=globalThis.crypto?.subtle}={}){
  if(!response?.ok)throw Error(response?.status===429?'TSETMC_RATE_LIMITED':'TSETMC_ATTACHMENT_HTTP_'+(response?.status||0));
  const contentType=(response.headers?.get?.('content-type')||'').split(';')[0].trim().toLowerCase();
  const length=response.headers?.get?.('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>maxBytes))throw Error('TSETMC_ATTACHMENT_SIZE');
  const reader=response.body?.getReader();if(!reader)throw Error('TSETMC_ATTACHMENT_STREAM');
  const chunks=[];let total=0;
  try{
   while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;
    if(total>maxBytes||totalBefore+total>MAX_TOTAL_BYTES){await reader.cancel().catch(()=>{});throw Error('TSETMC_ATTACHMENT_SIZE');}
    chunks.push(value);
   }
  }finally{try{reader.releaseLock();}catch(_){}}
  if(total<8)throw Error('TSETMC_ATTACHMENT_EMPTY');
  const bytes=new Uint8Array(total);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength;}
  const format=attachmentFormat(bytes);
  if(!format||!mimeMatches(format,contentType))throw Error('TSETMC_ATTACHMENT_FORMAT_UNVERIFIED');
  if(!subtle||typeof subtle.digest!=='function')throw Error('SHA256_UNAVAILABLE');
  const digest=new Uint8Array(await subtle.digest('SHA-256',bytes));
  const sha256=[...digest].map(x=>x.toString(16).padStart(2,'0')).join('');
  return {bytes,format,contentType,sha256,blob:new Blob([bytes],{type:contentType})};
 }
 async function fetchAttachments(item,{fetchImpl=fetch,subtle=globalThis.crypto?.subtle,jsonTimeoutMs=25000,binaryTimeoutMs=40000}={}){
  if(!item||!validTicker(item.symbol)||!validId(String(item.tracingNo??''))||
   !Number.isSafeInteger(item.mainTableRowId)||item.mainTableRowId<=0||
   !Array.isArray(item.attachments)||item.attachments.length<1||item.attachments.length>MAX_ATTACHMENTS)
   throw Error('INVALID_EXCHANGE_FILING');
  const ids=new Set();
  for(const a of item.attachments){
   if(!a||!Number.isSafeInteger(a.id)||a.id<=0||ids.has(a.id)||
    typeof a.fileName!=='string'||!a.fileName||a.fileName.length>255||
    /[\u0000-\u001f\u007f\/\\]/.test(a.fileName)||
    !['pdf','xlsx','xls'].includes(String(a.fileExtension??'').toLowerCase()))throw Error('INVALID_ATTACHMENT_METADATA');
   ids.add(a.id);
  }
  const tracingNo=String(item.tracingNo),mainTableRowId=String(item.mainTableRowId);
  const [byTrace,byRow]=await Promise.all([
   requestJson('attachment-by-tracing',{tracingNo},{fetchImpl,timeoutMs:jsonTimeoutMs}),
   requestJson('attachment-by-main-row',{mainTableRowId},{fetchImpl,timeoutMs:jsonTimeoutMs})
  ]);
  const traceRows=byTrace?.fileAttachment,rowRows=byRow?.fileAttachment;
  if(!Array.isArray(traceRows)||!Array.isArray(rowRows)||traceRows.length>100||rowRows.length>100)throw Error('TSETMC_ATTACHMENT_METADATA_SCHEMA');
  const results=[];let totalBytes=0;
  for(const expected of item.attachments){
   const matches=traceRows.filter(row=>metadataMatches(row,expected,tracingNo,true));
   const corroborated=rowRows.filter(row=>metadataMatches(row,expected,tracingNo,false));
   if(matches.length!==1||corroborated.length!==1)throw Error('TSETMC_ATTACHMENT_IDENTITY_MISMATCH');
   const rowOrder=Number(matches[0].rowOrder);
   if(!Number.isSafeInteger(rowOrder)||rowOrder<1||rowOrder>100)throw Error('TSETMC_ATTACHMENT_ROW_ORDER');
   const url=jsonUrl('attachment-content',{tracingNo,rowOrder:String(rowOrder)});
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),binaryTimeoutMs);
   let file;
   try{
    const response=await fetchImpl(url,{
     method:'GET',cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',
     signal:controller.signal,headers:{Accept:'application/pdf, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, application/octet-stream'}
    });
    file=await readAttachment(response,{maxBytes:MAX_FILE_BYTES,totalBefore:totalBytes,subtle});
   }finally{clearTimeout(timer);}
   if(file.format!==expected.fileExtension)throw Error('TSETMC_ATTACHMENT_EXTENSION_MISMATCH');
   totalBytes+=file.bytes.byteLength;
   results.push({...expected,rowOrder,bytes:file.bytes.byteLength,contentType:file.contentType,format:file.format,sha256:file.sha256,blob:file.blob,
    source:'TSETMC',status:'EXCHANGE_ATTACHMENT_BYTES_HASHED_UNVERIFIED',
    originalReportVerified:false,figuresVerified:false,financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false});
  }
  return {status:'EXCHANGE_ATTACHMENTS_RECEIVED_UNVERIFIED',source:'TSETMC',attachments:results,
   totalBytes,originalReportVerified:false,figuresVerified:false,financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
 }
 function appendControls(container,item,{win=globalThis,doc=win.document}={}){
  if(!container||!doc||!win||!Array.isArray(item?.attachments)||!item.attachments.length)return null;
  const button=doc.createElement('button'),status=doc.createElement('small'),links=doc.createElement('div');
  button.type='button';button.className='secondary';button.textContent='دریافت پیوست‌ها و محاسبه هش';
  status.setAttribute('aria-live','polite');status.textContent='دریافت انجام نشده است؛ فایل‌ها فقط پس از درخواست شما دریافت می‌شوند.';
  links.className='codal-attachment-links';
  let objectUrls=[];
  const revoke=()=>{for(const url of objectUrls){try{win.URL.revokeObjectURL(url);}catch(_){}}objectUrls=[];};
  button.addEventListener('click',async()=>{
   revoke();links.replaceChildren();button.disabled=true;
   status.textContent='در حال دریافت پیوست‌ها از پراکسی فقط‌خواندنی TSETMC...';
   try{
    const result=await fetchAttachments(item,{fetchImpl:win.fetch.bind(win),subtle:win.crypto?.subtle});
    for(const f of result.attachments){
     const url=win.URL.createObjectURL(f.blob);objectUrls.push(url);
     const link=doc.createElement('a');link.href=url;link.download=safeDownloadName(f.fileName);link.rel='noopener';link.textContent='دریافت فایل: '+safeDownloadName(f.fileName);
     const meta=doc.createElement('small');meta.textContent=' | '+f.bytes.toLocaleString('en-US')+' بایت | SHA-256: '+f.sha256;
     links.append(link,meta,doc.createElement('br'));
    }
    status.textContent='دریافت و محاسبه SHA-256 انجام شد؛ منبع TSETMC است و اصالت فایل کدال و ارقام مالی تأیید نشده‌اند.';
   }catch(error){
    status.textContent='دریافت پیوست تأیید نشد ('+String(error?.message||error).slice(0,100)+'). هیچ داده مالی یا سیگنال معاملاتی ایجاد نشد.';
   }finally{button.disabled=false;}
  });
  container.append(button,status,links);
  win.addEventListener?.('pagehide',revoke,{once:true});
  return {button,status,links,revoke};
 }
 return Object.freeze({fetchAttachments,appendControls,safeDownloadName,fileNameKey,attachmentFormat,mimeMatches});
});
