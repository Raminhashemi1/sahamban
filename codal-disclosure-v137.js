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
   Symbol:xmlTag(m[1],'Symbol'),Title:xmlTag(m[1],'Title'),TracingNo:xmlTag(m[1],'TracingNo'),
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
 function review(body,target){
  const total=Number(body?.Total),page=Number(body?.Page??1);
  if(!norm(target)||norm(target).length>MAX_SYMBOL||!Number.isSafeInteger(total)||total<0||
   !Number.isSafeInteger(page)||page<1||!Array.isArray(body?.Letters)||body.Letters.length>100||
   body.Letters.length>total)
   return {status:'UNVERIFIED_SEARCH_SCHEMA',items:[],rejected:0,financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
  const items=[],seen=new Set();let rejected=0;
  for(const x of body.Letters){
   const symbol=norm(x?.Symbol),title=String(x?.Title??'').trim(),tracing=ascii(x?.TracingNo).trim();
   const published=ascii(x?.PublishDateTime||x?.SentDateTime||'').trim();
   if(symbol!==norm(target)||!title||title.length>500||!/^\d{1,20}$/.test(tracing)||
    BigInt(tracing)<=0n||!dateValid(published)||seen.has(tracing)){rejected++;continue;}
   seen.add(tracing);
   items.push({symbol,title,tracingNo:tracing,published,
    originalUrl:reportUrl(x?.Url||x?.AttachmentUrl),excelUrl:excelUrl(x?.ExcelUrl),
    hasExcel:flag(x?.HasExcel),hasPdf:flag(x?.HasPdf)});
  }
  return {status:items.length?'SEARCH_METADATA_VALIDATED':body.Letters.length?'UNVERIFIED_NO_VALID_LETTERS':'UNVERIFIED_EMPTY_SEARCH',
   items,rejected,financialEvidence:'INSUFFICIENT_EVIDENCE',tradingSignalsEnabled:false};
 }
 // Worker may fail over between two fixed TSETMC mirrors for two sequential search calls.
 async function search(symbol,{fetchImpl=fetch,timeoutMs=35000}={}){
  const clean=String(symbol??'').trim();
  if(!norm(clean)||clean.length>MAX_SYMBOL||/[\s\u0000-\u001f\u007f]/.test(clean))throw new Error('INVALID_SYMBOL');
  const endpoint=new URL('/api/v1/public/codal-search',WORKER_ROOT);
  endpoint.searchParams.set('symbol',clean);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetchImpl(endpoint.toString(),{method:'GET',cache:'no-store',redirect:'error',
    signal:controller.signal,headers:{Accept:'application/json'}});
   if(!response.ok){
    const failure=await response.json().catch(()=>({}));
    throw new Error(typeof failure?.error==='string'?failure.error:'WORKER_HTTP_'+response.status);
   }
   const envelope=await response.json();
   if(!envelope||typeof envelope.raw!=='string'||typeof envelope.contentType!=='string')
    throw new Error('INVALID_WORKER_ENVELOPE');
   const body=parsePayload(envelope.raw,envelope.contentType);
   const source=typeof envelope.source==='string'?envelope.source:'CODAL_DIRECT';
   const sourceUrl=typeof envelope.sourceUrl==='string'?envelope.sourceUrl:null;
   const instrumentId=typeof envelope.instrumentId==='string'?envelope.instrumentId:null;
   const reviewed=review(body,clean);
   const items=reviewed.items.map(item=>({...item,metadataSource:source,metadataSourceUrl:sourceUrl,instrumentId}));
   return {...reviewed,items,source,sourceUrl,instrumentId,
    directCodal:envelope.directCodal===true,originVerified:envelope.originVerified===true};
  }finally{clearTimeout(timer);}
 }
 // Attachment metadata resolves the issuer, filing and two corroborating attachment endpoints.
 async function getAttachments(symbol,tracingNo,{fetchImpl=fetch,timeoutMs=50000}={}){
  const clean=String(symbol??'').trim(),trace=ascii(tracingNo).trim();
  if(!norm(clean)||clean.length>MAX_SYMBOL||/[\s\u0000-\u001f\u007f]/.test(clean)||
     !/^\d{1,20}$/.test(trace)||BigInt(trace)<=0n)throw new Error('INVALID_CODAL_ATTACHMENT_QUERY');
  const endpoint=new URL('/api/v1/public/codal-attachments',WORKER_ROOT);
  endpoint.searchParams.set('symbol',clean);endpoint.searchParams.set('tracingNo',trace);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetchImpl(endpoint.toString(),{method:'GET',cache:'no-store',redirect:'error',
    signal:controller.signal,headers:{Accept:'application/json'}});
   if(!response.ok){
    const failure=await response.json().catch(()=>({}));
    throw new Error(typeof failure?.error==='string'?failure.error:'WORKER_HTTP_'+response.status);
   }
   const body=await response.json();
   if(!body||body.source!=='TSETMC_CODAL_MIRROR'||body.directCodal!==false||body.originVerified!==false||
      norm(body.symbol)!==norm(clean)||String(body.tracingNo)!==trace||
      !Array.isArray(body.attachments)||body.attachments.length>20)
    throw new Error('INVALID_CODAL_ATTACHMENT_ENVELOPE');
   const seen=new Set(),seenRowOrders=new Set(),attachments=[];
   for(const item of body.attachments){
    const id=String(item?.id??''),rowOrder=Number(item?.rowOrder),fileName=String(item?.fileName??'').trim();
    const extension=String(item?.fileExtension??'').replace(/^\./,'').toLowerCase();
    if(!/^\d{1,20}$/.test(id)||BigInt(id)<=0n||seen.has(id)||seenRowOrders.has(rowOrder)||
       !Number.isSafeInteger(rowOrder)||rowOrder<1||rowOrder>100||
       !fileName||fileName.length>240||/[\u0000-\u001f\u007f]/.test(fileName)||
       !['pdf','xls','xlsx'].includes(extension))throw new Error('INVALID_CODAL_ATTACHMENT_METADATA');
    seen.add(id);seenRowOrders.add(rowOrder);attachments.push({id,rowOrder,fileName,fileExtension:extension});
   }
   return {source:body.source,directCodal:false,originVerified:false,
    financialEvidence:'INSUFFICIENT_EVIDENCE',symbol:clean,tracingNo:trace,attachments};
  }finally{clearTimeout(timer);}
 }
 function attachmentUrl(symbol,tracingNo,attachmentId){
  const clean=String(symbol??'').trim(),trace=ascii(tracingNo).trim(),id=String(attachmentId??'');
  if(!norm(clean)||clean.length>MAX_SYMBOL||/[\s\u0000-\u001f\u007f]/.test(clean)||
     !/^\d{1,20}$/.test(trace)||BigInt(trace)<=0n||!/^\d{1,20}$/.test(id)||BigInt(id)<=0n)
   throw new Error('INVALID_CODAL_ATTACHMENT_QUERY');
  const endpoint=new URL('/api/v1/public/codal-attachment',WORKER_ROOT);
  endpoint.searchParams.set('symbol',clean);endpoint.searchParams.set('tracingNo',trace);
  endpoint.searchParams.set('attachmentId',id);
  return endpoint.href;
 }
 // Binary download revalidates metadata before a bounded two-mirror file transfer.
 async function downloadAttachment(symbol,tracingNo,attachmentId,{fetchImpl=fetch,expectedExtension,timeoutMs=90000}={}){
  const extension=String(expectedExtension??'').replace(/^\./,'').toLowerCase();
  if(!['pdf','xls','xlsx'].includes(extension))throw new Error('INVALID_CODAL_ATTACHMENT_EXTENSION');
  const endpoint=attachmentUrl(symbol,tracingNo,attachmentId);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetchImpl(endpoint,{method:'GET',cache:'no-store',redirect:'error',
    signal:controller.signal,headers:{Accept:'application/pdf, application/vnd.ms-excel, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}});
   if(!response.ok){
    const failure=await response.json().catch(()=>({}));
    throw new Error(typeof failure?.error==='string'?failure.error:'WORKER_HTTP_'+response.status);
   }
   if(response.headers?.get('X-Sahamban-Source')!=='TSETMC_CODAL_MIRROR'||
      response.headers?.get('X-Sahamban-Original-Verified')!=='false'||
      response.headers?.get('X-Sahamban-File-Signature')!=='MATCHED')
    throw new Error('UNVERIFIED_CODAL_ATTACHMENT_RESPONSE');
   const expectedMime=extension==='pdf'?'application/pdf':extension==='xlsx'?
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/vnd.ms-excel';
   if(String(response.headers?.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!==expectedMime)
    throw new Error('CODAL_ATTACHMENT_MIME_MISMATCH');
   if(typeof response.blob!=='function')throw new Error('CODAL_ATTACHMENT_BODY_UNAVAILABLE');
   const blob=await response.blob();
   if(!blob||!Number.isSafeInteger(blob.size)||blob.size<8||blob.size>25*1024*1024)
    throw new Error('CODAL_ATTACHMENT_SIZE_INVALID');
   const bytes=new Uint8Array(await blob.slice(0,8).arrayBuffer());
   const signature=extension==='pdf'?bytes[0]===0x25&&bytes[1]===0x50&&bytes[2]===0x44&&bytes[3]===0x46&&bytes[4]===0x2d:
    extension==='xlsx'?bytes[0]===0x50&&bytes[1]===0x4b&&bytes[2]===0x03&&bytes[3]===0x04:
    bytes[0]===0xd0&&bytes[1]===0xcf&&bytes[2]===0x11&&bytes[3]===0xe0&&bytes[4]===0xa1&&bytes[5]===0xb1&&bytes[6]===0x1a&&bytes[7]===0xe1;
   if(!signature)throw new Error('CODAL_ATTACHMENT_SIGNATURE_MISMATCH');
   return {blob,contentType:expectedMime,fileExtension:extension};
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
   button.disabled=true;status.textContent='در حال دریافت فهرست اطلاعیه‌های کدال از مسیر جایگزین TSETMC؛ نتیجه هنوز تأیید نشده است.';
   try{
    const response=await search(symbol);
    if(response.status!=='SEARCH_METADATA_VALIDATED'){
     status.textContent='اطلاعیه قابل بررسی تأیید نشد: '+response.status+'. این وضعیت به معنی نبود اطلاعیه نیست. تحلیل بنیادی: اطلاعات ناکافی.';return;
    }
    status.textContent=(response.source==='TSETMC_CODAL_MIRROR'?'فراداده اطلاعیه‌ها از آینه TSETMC دریافت شد؛ ':'جست‌وجوی کدال انجام شد؛ ')+response.items.length+' اطلاعیه با نماد، تاریخ و شناسه معتبر تطبیق یافت؛ اصل اسناد و ارقام مالی هنوز راستی‌آزمایی نشده‌اند.'+
     (response.source==='TSETMC_CODAL_MIRROR'?' پیوست‌ها از مسیر جداگانه و فقط پس از تطبیق شناسه قابل دریافت‌اند.':'');
    for(const item of response.items.slice(0,5)){
     const p=doc.createElement('p'),title=doc.createElement('strong'),meta=doc.createElement('small');
     title.textContent=item.title;
     meta.style.display='block';
     meta.textContent=' | نماد: '+item.symbol+' | تاریخ انتشار: '+item.published+' | رهگیری: '+item.tracingNo+
      ' | Excel: '+(item.hasExcel?'دارد':'ندارد')+' | PDF: '+(item.hasPdf?'دارد':'ندارد')+(response.source==='TSETMC_CODAL_MIRROR'?' | منبع فراداده: آینه TSETMC؛ اصالت مستقیم کدال تأیید نشده':'');
     p.append(title,meta);
     if(item.originalUrl){
      const a=doc.createElement('a');a.href=item.originalUrl;a.target='_blank';a.rel='noopener noreferrer nofollow';
      a.textContent='مشاهده اصل اطلاعیه در کدال (محتوا هنوز راستی‌آزمایی نشده)';a.style.display='block';p.append(a);
     }
     if(item.excelUrl){
      const a=doc.createElement('a');a.href=item.excelUrl;a.target='_blank';a.rel='noopener noreferrer nofollow';
      a.textContent='دریافت فایل Excel از کدال';a.style.display='block';p.append(a);
     }
     if(response.source==='TSETMC_CODAL_MIRROR'){
      const load=doc.createElement('button');load.type='button';load.className='secondary';
      load.textContent='دریافت پیوست‌های اطلاعیه';
      load.addEventListener('click',async()=>{
       load.disabled=true;load.textContent='در حال دریافت فهرست پیوست‌ها…';
       try{
        const found=await getAttachments(symbol,item.tracingNo);
        const list=doc.createElement('div');
        if(!found.attachments.length){list.textContent='پیوست قابل تطبیق پیدا نشد؛ این نتیجه به معنی نبود اصل اطلاعیه نیست.';}
        for(const file of found.attachments){
         const download=doc.createElement('button');download.type='button';download.className='secondary';
         download.textContent='دریافت '+file.fileName+' ('+file.fileExtension.toUpperCase()+')';
         download.addEventListener('click',async()=>{
          download.disabled=true;download.textContent='در حال دریافت فایل…';
          try{
           const result=await downloadAttachment(symbol,item.tracingNo,file.id,{
            fetchImpl:win.fetch.bind(win),expectedExtension:file.fileExtension
           });
           const objectUrl=win.URL.createObjectURL(result.blob),anchor=doc.createElement('a');
           anchor.href=objectUrl;anchor.download=file.fileName.replaceAll(String.fromCharCode(92),'_').replaceAll('/','_').slice(0,180);anchor.hidden=true;doc.body.append(anchor);
           anchor.click();anchor.remove();
           win.setTimeout(()=>win.URL.revokeObjectURL(objectUrl),30000);
           const note=doc.createElement('small');
           note.textContent='فایل از آینه TSETMC دریافت شد؛ اصالت مستقیم کدال و ارقام مالی تأیید نشده‌اند.';
           list.append(note);
          }catch(error){
           const note=doc.createElement('small');
           note.textContent='دریافت فایل تأیید نشد ('+String(error?.message||error)+'). تحلیل بنیادی همچنان اطلاعات ناکافی است.';
           list.append(note);
          }finally{download.disabled=false;download.textContent='دریافت '+file.fileName+' ('+file.fileExtension.toUpperCase()+')';}
         });
         list.append(download);
        }
        load.replaceWith(list);
       }catch(error){
        const note=doc.createElement('small');note.textContent='دریافت پیوست تأیید نشد ('+String(error?.message||error)+'). تحلیل بنیادی همچنان اطلاعات ناکافی است.';
        load.after(note);
       }finally{load.disabled=false;load.textContent='دریافت پیوست‌های اطلاعیه';}
      });
      p.append(load);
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
 return Object.freeze({WORKER_ROOT,norm,ascii,dateValid,decodeXml,parsePayload,reportUrl,excelUrl,review,search,getAttachments,attachmentUrl,downloadAttachment,mount});
});
