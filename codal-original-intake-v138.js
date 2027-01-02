'use strict';
/* v138: locally hash a manually selected original report file; never authenticate its content. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.document){root.SahambanCodalIntakeV138=api;api.mount(root);}
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const MAX_BYTES=15*1024*1024;
 function normalizeIssuerName(value){
  if(typeof value!=='string'||value.length>240||/[\u0000-\u001f\u007f]/.test(value))return '';
  return value.normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک')
   .replace(/[\u200c\u200e\u200f\ufeff]/g,' ').replace(/\s+/g,' ').trim();
 }
 function safeFiling(record){
  if(!record||typeof record!=='object'||typeof record.symbol!=='string'||!record.symbol.trim()||
     !/^[0-9]{1,20}$/.test(String(record.tracingNo||''))||BigInt(record.tracingNo)<=0n||
     typeof record.published!=='string')return null;
  const published=record.published.replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
  const match=published.match(/^(13\d\d|14\d\d)[/-](\d\d?)[/-](\d\d?)(?:\s+(\d\d?):(\d\d)(?::(\d\d))?)?$/);
  const month=Number(match?.[2]),day=Number(match?.[3]);
  if(!match||month<1||month>12||day<1||day>(month<=6?31:30)||
     (match[4]!==undefined&&(Number(match[4])>23||Number(match[5])>59||(match[6]!==undefined&&Number(match[6])>59))))return null;
  if(month===12&&day===30){
   try{
    const formatter=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'});
    let leap=false;
    for(let d=18;d<=22;d++){
     const parts=Object.fromEntries(formatter.formatToParts(new Date(Date.UTC(Number(match[1])+622,2,d))).map(p=>[p.type,p.value]));
     if(parts.year===String(Number(match[1]))&&parts.month==='12'&&parts.day==='30'){leap=true;break;}
    }
    if(!leap)return null;
   }catch{return null;}
  }
  const issuerName=normalizeIssuerName(record.issuerName),expectedIssuerName=normalizeIssuerName(record.expectedIssuerName);
  const requiresName=record.expectedIssuerName!==undefined&&record.expectedIssuerName!==null&&record.expectedIssuerName!=='';
  if(requiresName&&(!expectedIssuerName||issuerName!==expectedIssuerName))return null;
  const issuerMetadata={...(issuerName?{issuerName}:{}),...(requiresName?{expectedIssuerName,issuerNameStatus:'EXACT_METADATA_NAME_MATCH_UNVERIFIED'}:{})};
  const metadataSource=String(record.metadataSource||record.source||'');
  if(metadataSource==='TSETMC_CODAL_MIRROR'){
   const raw=typeof record.metadataSourceUrl==='string'?record.metadataSourceUrl:record.sourceUrl;
   if(typeof raw!=='string'||raw.length>2048)return null;
   try{
    const u=new URL(raw);
    const match=u.pathname.match(/^\/api\/Codal\/GetPreparedDataByInsCode\/(?:50|2000)\/(\d{8,25})$/);
    if(u.protocol!=='https:'||!['cdn.tsetmc.com','cdn10.tsetmc.com'].includes(u.hostname.toLowerCase())||
       u.username||u.password||u.port||u.search||u.hash||!match||
       (record.instrumentId!==undefined&&String(record.instrumentId)!==match[1]))return null;
    return {symbol:record.symbol,tracingNo:String(record.tracingNo),published:record.published,...issuerMetadata,
     reportUrl:null,metadataSource:'TSETMC_CODAL_MIRROR',metadataSourceUrl:u.href,instrumentId:match[1]};
   }catch{return null;}
  }
  // The originating v137 metadata gate must already have accepted this official report URL.
  const url=typeof record.originalUrl==='string'?record.originalUrl:(typeof record.reportUrl==='string'?record.reportUrl:null);
  if(!url||!/^https:\/\/(?:www\.)?codal\.ir\/(?:Reports\/|DownloadFile\.aspx\?)/i.test(url))return null;
  try{
   const u=new URL(url);
   if(u.username||u.password||u.port||!u.searchParams.size)return null;
   return {symbol:record.symbol,tracingNo:String(record.tracingNo),published:record.published,...issuerMetadata,
    reportUrl:u.href,metadataSource:'CODAL_OFFICIAL_REPORT_LINK',metadataSourceUrl:null,instrumentId:null};
  }catch{return null;}
 }
 function fileKind(name,bytes){
  const extension=String(name||'').toLowerCase().split('.').pop();
  const b=new Uint8Array(bytes);
  if(extension==='pdf'&&b.length>=5&&b[0]===37&&b[1]===80&&b[2]===68&&b[3]===70&&b[4]===45)return 'PDF';
  if(extension==='xlsx'&&b.length>=4&&b[0]===80&&b[1]===75&&b[2]===3&&b[3]===4)return 'XLSX_ZIP_CONTAINER_UNINSPECTED';
  if(extension==='xls'&&b.length>=8&&[208,207,17,224,161,177,26,225].every((x,i)=>b[i]===x))return 'XLS_OLE_CONTAINER_UNINSPECTED';
  // CODAL sometimes distributes Excel-compatible HTML tables with an .xls suffix.
  // Fingerprint only: never inject or execute workbook HTML (including its form/event markup),
  // and never treat it as verified financial content.
  if(extension==='xls'&&b.length<=MAX_BYTES){
   try{
    const html=new TextDecoder('utf-8',{fatal:true}).decode(b);
    if(/^\s*(?:\uFEFF)?<html\b/i.test(html)&&
       /<meta\b[^>]*name=["']Excel Workbook(?: Frameset)?["']/i.test(html)&&
       /<(?:[A-Za-z_][\w.-]*:)?ExcelWorkbook\b/i.test(html)&&
       /<table\b/i.test(html)&&/<\/html\s*>/i.test(html)&&
       !/<(?:script|iframe|object|embed)\b/i.test(html))
     return 'HTML_XLS_COMPAT_UNINSPECTED';
   }catch{}
  }
  return null;
 }
 async function inspect(file,record,{subtle}={}){
  const filing=safeFiling(record);
  if(!filing)return {status:'REJECTED',reason:'UNVERIFIED_FILING_IDENTITY',financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
  if(!file||!Number.isSafeInteger(file.size)||file.size<=0||file.size>MAX_BYTES||typeof file.arrayBuffer!=='function')
   return {status:'REJECTED',reason:'INVALID_FILE_OR_SIZE',financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
  let bytes;
  try{bytes=await file.arrayBuffer();}catch{return {status:'REJECTED',reason:'FILE_READ_FAILED',financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};}
  if(bytes.byteLength!==file.size||!fileKind(file.name,bytes))return {status:'REJECTED',reason:'UNRECOGNIZED_DOCUMENT_FORMAT',financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
  const hash=subtle||globalThis.crypto?.subtle;
  if(!hash||typeof hash.digest!=='function')return {status:'REJECTED',reason:'SHA256_UNAVAILABLE',financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
  let digest;
  try{digest=await hash.digest('SHA-256',bytes);}catch{return {status:'REJECTED',reason:'SHA256_FAILED',financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};}
  const sha256=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  return {status:'LOCAL_FILE_FINGERPRINT_ONLY',filing,format:fileKind(file.name,bytes),fileSizeBytes:file.size,sha256,
   originalDocumentRead:false,originVerified:false,financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false,
   note:'A local hash does not establish that the file came from CODAL, is authentic, or contains correct financial figures.'};
 }
 function mount(win){
  const doc=win.document,root=doc.getElementById('codalOriginalV138');
  if(!root)return;
  const fileInput=doc.getElementById('codalOriginalFileV138'),button=doc.getElementById('codalOriginalCheckV138'),
   status=doc.getElementById('codalOriginalStatusV138'),selected=doc.getElementById('codalOriginalSelectedV138');
  if(!fileInput||!button||!status||!selected)return;
  let current=null,version=0;
  function select(record){
   version++;win.SahambanCurrentAuditFindingsV157=null;win.SahambanCurrentAuditReviewV159=null;if(typeof win.CustomEvent==='function'&&typeof win.dispatchEvent==='function')win.dispatchEvent(new win.CustomEvent('sahamban:codal-audit-findings-cleared-v159'));win.SahambanCodalRowsV139?.reset?.();current=safeFiling(record);fileInput.value='';status.textContent='فایل اصلی هنوز انتخاب و بررسی نشده است. تحلیل بنیادی: اطلاعات ناکافی.';
   selected.textContent=current?'اطلاعیه منتخب: '+current.symbol+' | ناشر در فراداده: '+(current.issuerName||'نامشخص')+' | شناسه: '+current.tracingNo+' | انتشار: '+current.published+
    (current.metadataSource==='TSETMC_CODAL_MIRROR'?' | فراداده از آینه TSETMC؛ اصل فایل باید دستی از کدال دریافت شود و هنوز به این اطلاعیه منتسب/تأیید نشده است.':''):'اطلاعیه با هویت و نشانی معتبر انتخاب نشده است.';
   fileInput.disabled=!current;button.disabled=!current;
   if(current?.metadataSource==='TSETMC_CODAL_MIRROR')
    status.textContent='فایل PDF یا Excel همین اطلاعیه را جداگانه از وب‌سایت رسمی کدال دریافت و انتخاب کنید. فقط هش محلی محاسبه می‌شود؛ پیوند فایل به اطلاعیه و اصالت آن تأیید نمی‌شود.';
   return Boolean(current);
  }
  fileInput.disabled=true;button.disabled=true;
  // Changing the selected file invalidates its previous SHA-256 and every row linked to it.
  // Incrementing version also discards the result of an asynchronous hash already in progress.
  fileInput.addEventListener('change',()=>{
   version++;win.SahambanCurrentAuditFindingsV157=null;win.SahambanCurrentAuditReviewV159=null;
   if(typeof win.CustomEvent==='function'&&typeof win.dispatchEvent==='function')win.dispatchEvent(new win.CustomEvent('sahamban:codal-audit-findings-cleared-v159'));
   win.SahambanCodalRowsV139?.reset?.();
   button.disabled=!current;
   status.textContent='فایل انتخاب‌شده تغییر کرد. اثر انگشت قبلی و ارجاعات مالی آن باطل شدند؛ دوباره SHA-256 را محاسبه کنید.';
  });
  button.addEventListener('click',async()=>{
   const file=fileInput.files?.[0],stamp=version,record=current;
   button.disabled=true;status.textContent='در حال محاسبه اثرانگشت محلی فایل؛ هیچ فایلی ارسال نمی‌شود.';
   try{
    const result=await inspect(file,record,{subtle:win.crypto?.subtle});
    if(version!==stamp)return;
    if(result.status!=='LOCAL_FILE_FINGERPRINT_ONLY'){
     status.textContent='فایل قابل پذیرش برای اثرانگشت نبود: '+result.reason+'. هیچ تحلیل مالی انجام نشد.';return;
    }
    win.SahambanCodalRowsV139?.accept?.(result);
    status.textContent='اثر انگشت محلی SHA-256: '+result.sha256+' | نوع فایل: '+result.format+' | اندازه: '+result.fileSizeBytes+
      ' بایت. این نتیجه فقط محاسبه هش است؛ اصالت کدال، محتوای سند و ارقام مالی هنوز بررسی نشده‌اند. تحلیل بنیادی: اطلاعات ناکافی.';
   }catch{if(version===stamp)status.textContent='محاسبه اثر انگشت انجام نشد. هیچ تحلیل یا سیگنال صادر نشد.';}
   finally{if(version===stamp)button.disabled=!current;}
  });
  win.SahambanCodalIntakeV138.select=select;
  win.SahambanCodalIntakeV138.getSelectedFile=()=>fileInput.files?.[0]||null;
  win.SahambanCodalIntakeV138.getSelectedFiling=()=>current?{...current}:null;
  win.SahambanCodalIntakeV138.inspectSelected=()=>inspect(fileInput.files?.[0],current,{subtle:win.crypto?.subtle});
 }
 return {MAX_BYTES,safeFiling,fileKind,inspect,mount};
});
