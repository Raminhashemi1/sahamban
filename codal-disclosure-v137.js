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
 async function search(symbol,{fetchImpl=fetch,timeoutMs=30000}={}){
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
   const source=envelope.source;
   const direct=source==='CODAL_DIRECT'&&envelope.directCodal===true&&
    envelope.originVerified===true&&envelope.fallbackUsed===false;
   const mirror=source==='TSETMC_CODAL_MIRROR'&&envelope.directCodal===false&&
    envelope.originVerified===false&&envelope.fallbackUsed===true&&
    typeof envelope.fallbackReason==='string'&&typeof envelope.primaryFailure==='string';
   if(!direct&&!mirror)throw new Error('INVALID_WORKER_PROVENANCE');
   const sourceUrl=typeof envelope.sourceUrl==='string'?envelope.sourceUrl:null;
   const instrumentId=typeof envelope.instrumentId==='string'?envelope.instrumentId:null;
   const reviewed=review(body,clean);
   const items=reviewed.items.map(item=>({...item,metadataSource:source,metadataSourceUrl:sourceUrl,instrumentId}));
   return {...reviewed,items,source,sourceUrl,instrumentId,
    directCodal:direct,originVerified:direct,fallbackUsed:mirror,
    fallbackReason:mirror?envelope.fallbackReason:null,
    primaryFailure:mirror?envelope.primaryFailure:null};
  }finally{clearTimeout(timer);}
 }
 async function listAttachments(tracingNo,{fetchImpl=fetch,timeoutMs=15000}={}){
  const tracing=ascii(tracingNo).trim();
  if(!/^[0-9]{1,20}$/.test(tracing)||BigInt(tracing)<=0n)throw new Error('INVALID_TRACING_NO');
  const endpoint=new URL('/api/v1/public/codal-attachments',WORKER_ROOT);
  endpoint.searchParams.set('tracingNo',tracing);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetchImpl(endpoint.toString(),{method:'GET',cache:'no-store',redirect:'error',
    signal:controller.signal,headers:{Accept:'application/json'}});
   if(!response.ok){
    const failure=await response.json().catch(()=>({}));
    throw new Error(typeof failure?.error==='string'?failure.error:'WORKER_HTTP_'+response.status);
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
 async function downloadAttachment(tracingNo,rowOrder,{fetchImpl=fetch,timeoutMs=25000}={}){
  const tracing=ascii(tracingNo).trim();
  if(!/^[0-9]{1,20}$/.test(tracing)||BigInt(tracing)<=0n)throw new Error('INVALID_TRACING_NO');
  if(!Number.isSafeInteger(Number(rowOrder))||Number(rowOrder)<0||Number(rowOrder)>999999)throw new Error('INVALID_ROW_ORDER');
  const endpoint=new URL('/api/v1/public/codal-attachment',WORKER_ROOT);
  endpoint.searchParams.set('tracingNo',tracing);endpoint.searchParams.set('rowOrder',String(Number(rowOrder)));
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetchImpl(endpoint.toString(),{method:'GET',cache:'no-store',redirect:'error',
    signal:controller.signal,headers:{Accept:'application/pdf, application/vnd.ms-excel, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}});
   if(!response.ok){
    const failure=await response.json().catch(()=>({}));
    throw new Error(typeof failure?.error==='string'?failure.error:'WORKER_HTTP_'+response.status);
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
   let fileName='codal-'+tracing+'-'+Number(rowOrder)+'.'+extension;
   if(match){try{fileName=decodeURIComponent(match[1]);}catch{throw new Error('INVALID_ATTACHMENT_FILENAME');}}
   if(!fileName||fileName.length>200||/[\/\\\u0000-\u001f\u007f]/.test(fileName))throw new Error('INVALID_ATTACHMENT_FILENAME');
   const blob=await response.blob();
   if(!blob.size||blob.size>15*1024*1024)throw new Error('INVALID_ATTACHMENT_SIZE');
   return {blob,fileName,contentType,source:'TSETMC_CODAL_MIRROR',originVerified:false};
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
   button.disabled=true;status.textContent='در حال دریافت مستقیم اطلاعیه‌ها از کدال؛ در صورت عدم دسترسی، مسیر پشتیبان TSETMC فعال می‌شود.';
   try{
    const response=await search(symbol);
    if(response.status!=='SEARCH_METADATA_VALIDATED'){
     status.textContent='اطلاعیه قابل بررسی تأیید نشد: '+response.status+'. این وضعیت به معنی نبود اطلاعیه نیست. تحلیل بنیادی: اطلاعات ناکافی.';return;
    }
    status.textContent=(response.source==='TSETMC_CODAL_MIRROR'?'اتصال مستقیم کدال برقرار نشد؛ مسیر پشتیبان TSETMC استفاده شد. ':'اطلاعیه‌ها مستقیماً از کدال دریافت شدند. ')+response.items.length+' اطلاعیه با نماد، تاریخ و شناسه معتبر تطبیق یافت؛ اصل اسناد و ارقام مالی هنوز راستی‌آزمایی نشده‌اند.'+
     (response.source==='TSETMC_CODAL_MIRROR'?' فراداده و پیوست‌ها از آینه TSETMC هستند؛ دریافت فایل از آینه، اصالت مستقیم کدال را تأیید نمی‌کند.':' لینک‌های موجود به فایل‌ها و صفحات رسمی کدال هدایت می‌شوند.');
    for(const item of response.items.slice(0,5)){
     const p=doc.createElement('p'),title=doc.createElement('strong'),meta=doc.createElement('small');
     title.textContent=item.title;
     meta.style.display='block';
     meta.textContent=' | نماد: '+item.symbol+' | تاریخ انتشار: '+item.published+' | رهگیری: '+item.tracingNo+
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
            const result=await downloadAttachment(item.tracingNo,attachment.rowOrder);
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
 return Object.freeze({WORKER_ROOT,norm,ascii,dateValid,decodeXml,parsePayload,reportUrl,excelUrl,review,search,listAttachments,downloadAttachment,mount});
});
