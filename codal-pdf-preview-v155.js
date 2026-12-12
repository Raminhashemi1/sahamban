'use strict';
/* v155: local PDF text-layer preview through PDF.js; no file upload, OCR or financial certification. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root?.document){root.SahambanCodalPdfV155=api;api.mount(root);}
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const PDFJS_VERSION='4.10.38';
 const PDFJS_MODULE='https://cdn.jsdelivr.net/npm/pdfjs-dist@'+PDFJS_VERSION+'/build/pdf.min.mjs';
 const PDFJS_WORKER='https://cdn.jsdelivr.net/npm/pdfjs-dist@'+PDFJS_VERSION+'/build/pdf.worker.min.mjs';
 const MAX_FILE=15*1024*1024,MAX_PAGES=200,MAX_ITEMS=100000,MAX_TEXT=5*1024*1024;
 const PREVIEW_PAGES=12,PREVIEW_CHARS=6000;
 const TERMS=['صورت‌های مالی','صورتهای مالی','سود خالص','درآمد','دارایی','بدهی','حقوق صاحبان سهام','جریان وجوه نقد'];
 function fail(reason,extra={}){
  return {status:'LOCAL_PDF_TEXT_PREVIEW_UNVERIFIED_FAILED',reason,financialEvidence:'INSUFFICIENT_EVIDENCE',
   originVerified:false,figuresVerified:false,tradingSignalsEnabled:false,...extra};
 }
 async function loadPdfJs(win=globalThis){
  if(win.SahambanPdfJsLibraryV155?.getDocument)return win.SahambanPdfJsLibraryV155;
  if(!win.__sahambanPdfJsPromiseV155){
   win.__sahambanPdfJsPromiseV155=import(PDFJS_MODULE).then(lib=>{
    if(!lib||typeof lib.getDocument!=='function')throw new Error('PDFJS_MODULE_INVALID');
    lib.GlobalWorkerOptions.workerSrc=PDFJS_WORKER;
    win.SahambanPdfJsLibraryV155=lib;
    return lib;
   }).catch(error=>{
    delete win.__sahambanPdfJsPromiseV155;
    throw new Error('PDFJS_LOAD_FAILED: '+String(error?.message||error).slice(0,120));
   });
  }
  return win.__sahambanPdfJsPromiseV155;
 }
 async function extract(file,{pdfjs,maxPages=MAX_PAGES,maxItems=MAX_ITEMS,maxTextChars=MAX_TEXT,onProgress,disableWorker=false}={}){
  if(!file||!Number.isSafeInteger(file.size)||file.size<8||file.size>MAX_FILE||
     !/\.pdf$/i.test(file.name||'')||typeof file.arrayBuffer!=='function')
   return fail('PDF_FILE_REQUIRED_OR_SIZE_INVALID');
  if(!pdfjs||typeof pdfjs.getDocument!=='function')return fail('PDFJS_NOT_AVAILABLE');
  if(!Number.isSafeInteger(maxPages)||maxPages<1||maxPages>MAX_PAGES||
     !Number.isSafeInteger(maxItems)||maxItems<1||maxItems>MAX_ITEMS||
     !Number.isSafeInteger(maxTextChars)||maxTextChars<1024||maxTextChars>MAX_TEXT)
   return fail('INVALID_EXTRACTION_LIMITS');
  let loadingTask=null,pdf=null;
  try{
   const bytes=new Uint8Array(await file.arrayBuffer());
   if(bytes.byteLength!==file.size||bytes.byteLength<8||
      bytes[0]!==0x25||bytes[1]!==0x50||bytes[2]!==0x44||bytes[3]!==0x46||bytes[4]!==0x2d)
    return fail('PDF_SIGNATURE_INVALID');
   loadingTask=pdfjs.getDocument({data:bytes,disableWorker,useSystemFonts:true,isEvalSupported:false,stopAtErrors:true});
   pdf=await loadingTask.promise;
   if(!Number.isSafeInteger(pdf.numPages)||pdf.numPages<1||pdf.numPages>MAX_PAGES)
    return fail('PDF_PAGE_COUNT_INVALID');
   if(pdf.numPages>maxPages)return fail('PDF_PAGE_LIMIT_EXCEEDED',{pageCount:pdf.numPages,maxPages});
   let totalItems=0,totalChars=0,pagesWithText=0;
   const pageSummaries=[],preview=[];
   for(let pageNumber=1;pageNumber<=pdf.numPages;pageNumber++){
    const page=await pdf.getPage(pageNumber);
    const textContent=await page.getTextContent({includeMarkedContent:false});
    const items=(textContent.items||[]).filter(item=>item&&typeof item.str==='string'&&item.str.trim());
    totalItems+=items.length;
    const text=items.map(item=>item.str+(item.hasEOL?'\n':' ')).join('').replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').trim();
    totalChars+=text.length;
    if(totalItems>maxItems||totalChars>maxTextChars)return fail('PDF_TEXT_EXTRACTION_LIMIT',{pageCount:pdf.numPages});
    const matched=TERMS.filter(term=>text.includes(term));
    if(text)pagesWithText++;
    pageSummaries.push({page:pageNumber,textItems:items.length,textChars:text.length,hasText:Boolean(text),keywords:matched});
    if(text&&(preview.length<3||matched.length)&&preview.length<PREVIEW_PAGES)
     preview.push({page:pageNumber,textItems:items.length,keywords:matched,text:text.slice(0,PREVIEW_CHARS)});
    onProgress?.({page:pageNumber,totalPages:pdf.numPages,textItems:totalItems,textChars:totalChars});
    page.cleanup?.();
   }
   const emptyPages=pageSummaries.filter(x=>!x.hasText).map(x=>x.page);
   return {
    status:pagesWithText?'LOCAL_PDF_TEXT_PREVIEW_UNVERIFIED':'PDF_TEXT_LAYER_EMPTY',
    fileName:String(file.name).slice(0,180),fileSizeBytes:bytes.byteLength,
    pageCount:pdf.numPages,pagesWithText,pagesWithoutText:emptyPages.length,
    ocrRequiredPages:emptyPages.slice(0,50),ocrRequiredCount:emptyPages.length,
    textItems:totalItems,textCharacters:totalChars,
    pageSummaries,previewPages:preview,
    originVerified:false,figuresVerified:false,tradingSignalsEnabled:false,
    financialEvidence:'INSUFFICIENT_EVIDENCE',
    note:'Local PDF text-layer preview only. OCR is not performed; page layout, table columns, units, audit status, CODAL origin and financial figures are not verified.'
   };
  }catch(error){
   return fail('PDFJS_EXTRACTION_FAILED',{error:String(error?.message||error).slice(0,180)});
  }finally{
   try{await pdf?.cleanup?.();}catch(_){}
   try{await loadingTask?.destroy?.();}catch(_){}
  }
 }
 function mount(win){
  const doc=win.document,button=doc.getElementById('codalPdfRunV155'),
   status=doc.getElementById('codalPdfStatusV155'),pages=doc.getElementById('codalPdfPagesV155');
  if(!button||!status||!pages)return;
  const original=doc.getElementById('codalOriginalFileV138');
  let generation=0;
  const selectedFile=()=>original?.files?.[0]||win.SahambanCodalIntakeV138?.getSelectedFile?.()||null;
  const updateAvailability=()=>{
   const file=selectedFile();
   button.disabled=!file||!/\.pdf$/i.test(file.name||'');
  };
  original?.addEventListener('change',()=>{
   generation++;pages.replaceChildren();updateAvailability();
   status.textContent='فایل تغییر کرد؛ پیش‌نمایش PDF قبلی باطل شد.';
  });
  updateAvailability();
  button.addEventListener('click',async()=>{
   const file=selectedFile(),stamp=++generation;
   if(!file||!/\.pdf$/i.test(file.name||'')){status.textContent='ابتدا فایل PDF را در بخش انتخاب فایل اصلی انتخاب کنید.';return;}
   button.disabled=true;pages.replaceChildren();status.textContent='در حال بارگذاری PDF.js و استخراج متن روی همین دستگاه؛ فایل گزارش ارسال نمی‌شود.';
   try{
    const pdfjs=await loadPdfJs(win);
    const result=await extract(file,{pdfjs,onProgress:p=>{
     if(stamp===generation)status.textContent='استخراج صفحه '+p.page+' از '+p.totalPages+'؛ متن استخراج‌شده '+p.textChars+' نویسه.';
    }});
    if(stamp!==generation)return;
    if(result.status!=='LOCAL_PDF_TEXT_PREVIEW_UNVERIFIED'){
     status.textContent='پیش‌نمایش متن PDF انجام نشد: '+(result.reason||result.status)+'. ممکن است OCR یا بررسی قالب جداگانه لازم باشد.';
     return;
    }
    status.textContent='متن '+result.pagesWithText+' از '+result.pageCount+' صفحه استخراج شد؛ '+result.textItems+' قطعه متن و '+result.textCharacters+' نویسه. '+result.pagesWithoutText+' صفحه متن قابل استخراج نداشت. این نتیجه اصالت کدال یا ارقام مالی را تأیید نمی‌کند.';
    for(const preview of result.previewPages){
     const section=doc.createElement('section'),heading=doc.createElement('h4'),pre=doc.createElement('pre');
     heading.textContent='صفحه '+preview.page+(preview.keywords.length?' | '+preview.keywords.join('، '):'');
     pre.textContent=preview.text;
     pre.style.whiteSpace='pre-wrap';pre.style.overflowWrap='anywhere';
     section.append(heading,pre);pages.append(section);
    }
    const note=doc.createElement('p');note.className='muted';
    note.textContent=result.note+' هش فایل/پیش‌نمایش محلی، جایگزین تطبیق انسانی با اصل اطلاعیه و واحدهای صورت مالی نیست.';
    pages.append(note);
   }catch(error){
    if(stamp===generation)status.textContent='استخراج متن PDF در این دستگاه در دسترس نبود ('+String(error?.message||error)+'). فایل ارسال نشده است؛ این وضعیت اصالت کدال یا ارقام مالی را تأیید نمی‌کند.';
   }finally{
    if(stamp===generation)updateAvailability();
   }
  });
 }
 return Object.freeze({PDFJS_VERSION,PDFJS_MODULE,PDFJS_WORKER,MAX_FILE,MAX_PAGES,TERMS,loadPdfJs,extract,mount});
});
