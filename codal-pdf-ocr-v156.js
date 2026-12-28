'use strict';
/* v156.4: unique per-page OCR selection and downstream provenance integrity; local Persian OCR for scanned CODAL PDF pages and cautious review/audit classification. No upload or financial certification. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root?.document){root.SahambanCodalPdfOcrV156=api;api.mount(root);}
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const TESSERACT_VERSION='7.0.0';
 const TESSERACT_SCRIPT='https://cdn.jsdelivr.net/npm/tesseract.js@'+TESSERACT_VERSION+'/dist/tesseract.min.js';
 const TESSERACT_WORKER='https://cdn.jsdelivr.net/npm/tesseract.js@'+TESSERACT_VERSION+'/dist/worker.min.js';
 const TESSERACT_CORE='https://cdn.jsdelivr.net/npm/tesseract.js-core@'+TESSERACT_VERSION;
 const TESSERACT_LANG='https://cdn.jsdelivr.net/npm/@tesseract.js-data/fas@1.0.0/4.0.0_best_int';
 const MAX_FILE=15*1024*1024,MAX_PAGES=200,MAX_OCR_PAGES=24,MAX_HIGH_QUALITY_OCR_PAGES=8,MAX_TEXT=600000,MAX_RENDER_SIDE=1600,MAX_PIXELS=2200000,HIGH_RENDER_SIDE=2400,HIGH_PIXELS=4500000,MIN_TEXT_LAYER_CHARS=60,MIN_OCR_TEXT_CHARS=20;
 function normalize(value){
  return String(value??'').normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک')
   .replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[\u200c\u200e\u200f\ufeff]/g,' ')
   .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776))
   .replace(/[ \t\r\n]+/g,' ').trim();
 }
 function classifyAuditReport({text='',metadataTitle='',ocrConfidence=null,ocrUsed=false}={}){
  const t=normalize(text),m=normalize(metadataTitle);
  const limitedReview=/گزارش بررسی اجمالی حسابرس مستقل/.test(t)||/دامنه بررسی اجمالی/.test(t);
  const qualifiedBasis=/مبانی نتیجه گیری مشروط/.test(t);
  const qualified=/نتیجه گیری مشروط/.test(t.replace(/مبانی نتیجه گیری مشروط/g,''));
  const noOpinion=/از این رو اظهارنظر ارائه نمی کند/.test(t)||/اظهارنظر ارائه نمی کند/.test(t);
  const auditHeader=!limitedReview&&/گزارش حسابرس مستقل/.test(t);
  const titleClaimsAudited=/حسابرسی شده/.test(m);
  const metadataConflict=limitedReview&&titleClaimsAudited;
  const issues=[];
  if(/سازمان امور مالیاتی|بدهی مالیاتی/.test(t))issues.push('TAX_CONTINGENCY');
  if(/ارائه و افشا|رعایت نگردیده/.test(t))issues.push('FINANCIAL_STATEMENT_DISCLOSURE');
  if(/بانک تعاون اسلامی عراق|صورتهای مالی حسابرسی شده شرکتهای/.test(t))issues.push('SUBSIDIARY_OR_INVESTMENT_EVIDENCE');
  if(/صندوق توسعه ملی|صورت تطبیق حسابهای فی مابین|تاییدیه واحد حقوقی/.test(t))issues.push('MISSING_CONFIRMATIONS_OR_RECONCILIATIONS');
  if(/کارگزاران خارجی/.test(t))issues.push('FOREIGN_CORRESPONDENT_BALANCES');
  const confidenceValid=ocrUsed
   ? Number.isFinite(ocrConfidence)&&ocrConfidence>=60
   : (ocrConfidence===null||!Number.isFinite(ocrConfidence)||ocrConfidence>=60);
  let reportType='UNDETERMINED',conclusion='UNDETERMINED',status='AUDIT_TYPE_UNDETERMINED';
  if(limitedReview){
   reportType='LIMITED_REVIEW';
   conclusion=qualified?'QUALIFIED':'UNQUALIFIED_OR_NOT_DETECTED';
   status=qualified?'LIMITED_REVIEW_QUALIFIED':'LIMITED_REVIEW_DETECTED';
  }else if(auditHeader){
   reportType='AUDIT_REPORT_CANDIDATE';
   conclusion=qualified?'QUALIFIED':'UNDETERMINED';
   status='AUDIT_REPORT_REQUIRES_MANUAL_REVIEW';
  }
  if(!confidenceValid)status='LOW_OCR_CONFIDENCE_REQUIRES_MANUAL_REVIEW';
  return {
   status,reportType,conclusion,limitedAssurance:limitedReview,
   auditOpinionExpressed:limitedReview?false:null,
   noAuditOpinionExpressed:limitedReview&&noOpinion,
   qualifiedConclusion:limitedReview&&qualified,
   metadataConflict,metadataTitleClaimsAudited:titleClaimsAudited,qualifiedBasisDetected:qualifiedBasis,ocrUsed:Boolean(ocrUsed),
   issues,ocrConfidence:Number.isFinite(ocrConfidence)?Math.round(ocrConfidence*10)/10:null,
   confidenceGate:confidenceValid?'PASS':'LOW_CONFIDENCE',
   financialEvidence:'INSUFFICIENT_EVIDENCE',figuresVerified:false,originVerified:false,
   tradingSignalsEnabled:false,
   note:'OCR and report classification are decision-support evidence only. They do not authenticate CODAL origin, verify statement figures, units, tables, or audit status beyond the detected report wording.'
  };
 }
 function formClassification(report){
  if(!report||report.confidenceGate!=='PASS'||report.reportType!=='LIMITED_REVIEW'||report.ocrCoverageComplete===false)return null;
  return {auditStatus:'LIMITED_REVIEW',assuranceConclusion:report.conclusion==='QUALIFIED'?'QUALIFIED':'UNKNOWN'};
 }
 function failure(reason,extra={}){
  return {status:'LOCAL_PDF_OCR_FAILED',reason,financialEvidence:'INSUFFICIENT_EVIDENCE',
   figuresVerified:false,originVerified:false,tradingSignalsEnabled:false,...extra};
 }
 async function loadTesseract(win=globalThis){
  if(win.Tesseract?.createWorker)return win.Tesseract;
  if(!win.document?.createElement)throw new Error('TESSERACT_BROWSER_UNAVAILABLE');
  if(!win.__sahambanTesseractV156Promise){
   win.__sahambanTesseractV156Promise=new Promise((resolve,reject)=>{
    const script=win.document.createElement('script');script.src=TESSERACT_SCRIPT;
    script.async=true;script.crossOrigin='anonymous';
    script.onload=()=>win.Tesseract?.createWorker?resolve(win.Tesseract):reject(new Error('TESSERACT_API_MISSING'));
    script.onerror=()=>reject(new Error('TESSERACT_SCRIPT_LOAD_FAILED'));
    win.document.head.append(script);
   }).catch(error=>{delete win.__sahambanTesseractV156Promise;throw error;});
  }
  return win.__sahambanTesseractV156Promise;
 }
 function parsePageSelection(value,maxPages=MAX_PAGES,maxSelected=MAX_OCR_PAGES){
  const raw=String(value??'').trim();if(!raw)return null;
  const normalized=raw.replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776))
   .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[–—]/g,'-').replace(/\s/g,'');
  const pages=new Set();
  for(const part of normalized.split(/[,،;]/)){
   const match=part.match(/^(\d+)(?:-(\d+))?$/);if(!match)return null;
   const start=Number(match[1]),end=Number(match[2]||match[1]);
   if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<1||end<start||end>maxPages||end-start+1>maxSelected)return null;
   for(let page=start;page<=end;page++){pages.add(page);if(pages.size>maxSelected)return null;}
  }
  return pages.size?[...pages].sort((a,b)=>a-b):null;
 }
 async function extractAndOcr(file,{pdfjs,tesseract,win=globalThis,maxOcrPages=MAX_OCR_PAGES,
  maxPages=MAX_PAGES,maxTextChars=MAX_TEXT,onProgress,metadataTitle='',selectedOcrPages=null,ocrQuality='standard'}={}){
  if(!file||!Number.isSafeInteger(file.size)||file.size<8||file.size>MAX_FILE||
   !/\.pdf$/i.test(file.name||'')||typeof file.arrayBuffer!=='function')
   return failure('PDF_FILE_REQUIRED_OR_SIZE_INVALID');
  if(!Number.isSafeInteger(maxOcrPages)||maxOcrPages<1||maxOcrPages>MAX_OCR_PAGES||
   !Number.isSafeInteger(maxPages)||maxPages<1||maxPages>MAX_PAGES||
   !Number.isSafeInteger(maxTextChars)||maxTextChars<1024||maxTextChars>MAX_TEXT)
   return failure('INVALID_EXTRACTION_LIMITS');
  if(selectedOcrPages!==null&&(!Array.isArray(selectedOcrPages)||selectedOcrPages.length<1||selectedOcrPages.length>maxOcrPages||
   selectedOcrPages.some(n=>!Number.isSafeInteger(n)||n<1)||new Set(selectedOcrPages).size!==selectedOcrPages.length))
   return failure('INVALID_SELECTED_OCR_PAGES');
  if(!['standard','high'].includes(ocrQuality))return failure('INVALID_OCR_QUALITY');
  if(ocrQuality==='high'&&(selectedOcrPages===null||selectedOcrPages.length>MAX_HIGH_QUALITY_OCR_PAGES))
   return failure('HIGH_QUALITY_REQUIRES_UP_TO_8_SELECTED_PAGES');
  if(!pdfjs||typeof pdfjs.getDocument!=='function')return failure('PDFJS_NOT_AVAILABLE');
  let loadingTask=null,pdf=null,worker=null;
  try{
   const bytes=new Uint8Array(await file.arrayBuffer());
   if(bytes.byteLength!==file.size||bytes[0]!==0x25||bytes[1]!==0x50||bytes[2]!==0x44||bytes[3]!==0x46||bytes[4]!==0x2d)
    return failure('PDF_SIGNATURE_INVALID');
   loadingTask=pdfjs.getDocument({data:bytes,disableWorker:false,useSystemFonts:true,isEvalSupported:false,stopAtErrors:true});
   pdf=await loadingTask.promise;
   if(!Number.isSafeInteger(pdf.numPages)||pdf.numPages<1||pdf.numPages>maxPages)
    return failure('PDF_PAGE_COUNT_INVALID',{pageCount:pdf.numPages});
   const pageTexts=[];let ocrTargets=[];const sparseTextPages=[];
   let textChars=0,pagesWithText=0;
   for(let n=1;n<=pdf.numPages;n++){
    const page=await pdf.getPage(n),content=await page.getTextContent({includeMarkedContent:false});
    const items=(content.items||[]).filter(x=>x&&typeof x.str==='string'&&x.str.trim());
    const text=items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('').replace(/[ \t]+/g,' ').trim();
    if(text){
     pageTexts.push({page:n,source:'PDF_TEXT_LAYER',text});textChars+=text.length;pagesWithText++;
     if(normalize(text).replace(/\s/g,'').length<MIN_TEXT_LAYER_CHARS){ocrTargets.push(n);sparseTextPages.push(n);}
    }else ocrTargets.push(n);
    page.cleanup?.();
    if(textChars>maxTextChars)return failure('PDF_TEXT_LIMIT_EXCEEDED',{pageCount:pdf.numPages});
   }
   const allOcrTargets=ocrTargets.slice();
   if(selectedOcrPages!==null){
    if(selectedOcrPages.some(n=>n>pdf.numPages))return failure('INVALID_SELECTED_OCR_PAGES',{pageCount:pdf.numPages});
    const selected=new Set(selectedOcrPages);
    ocrTargets=allOcrTargets.filter(n=>selected.has(n));
   }else if(ocrTargets.length>maxOcrPages){
    return failure('OCR_PAGE_LIMIT_EXCEEDED',{pageCount:pdf.numPages,ocrRequiredPages:ocrTargets,ocrRequiredCount:ocrTargets.length,maxOcrPages});
   }
   const ocrOmittedPages=allOcrTargets.filter(n=>!ocrTargets.includes(n));
   let ocrCoverageComplete=ocrOmittedPages.length===0;
   if(ocrTargets.length){
    const engine=tesseract||await loadTesseract(win);
    if(typeof engine?.createWorker!=='function')return failure('TESSERACT_API_INVALID');
    worker=await engine.createWorker('fas',1,{
     workerPath:TESSERACT_WORKER,corePath:TESSERACT_CORE,langPath:TESSERACT_LANG,
     cachePath:'sahamban-tesseract-fas-v156',
     logger:m=>{if(m&&typeof m.status==='string')onProgress?.({phase:'engine',status:m.status,progress:Number(m.progress)||0});}
    });
    if(worker.setParameters)await worker.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});
    let minimumConfidence=Infinity,confidencePages=0;const ocrFailedPages=[],ocrPageConfidence=[];
    for(let i=0;i<ocrTargets.length;i++){
     const n=ocrTargets[i],page=await pdf.getPage(n),base=page.getViewport({scale:1});
     const maxSide=ocrQuality==='high'?HIGH_RENDER_SIDE:MAX_RENDER_SIDE,
      maxPixels=ocrQuality==='high'?HIGH_PIXELS:MAX_PIXELS,
      maxScale=ocrQuality==='high'?2.4:1.7;
     const scale=Math.min(maxScale,maxSide/Math.max(base.width,base.height),
      Math.sqrt(maxPixels/(base.width*base.height)));
     const viewport=page.getViewport({scale}),canvas=win.document.createElement('canvas');
     canvas.width=Math.max(1,Math.ceil(viewport.width));canvas.height=Math.max(1,Math.ceil(viewport.height));
     const ctx=canvas.getContext('2d',{alpha:false});
     if(!ctx)throw new Error('CANVAS_CONTEXT_UNAVAILABLE');
     ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
     await page.render({canvasContext:ctx,viewport,background:'rgb(255,255,255)'}).promise;
     const recognized=await worker.recognize(canvas),ocrText=String(recognized?.data?.text||'').trim();
     const confidence=Number(recognized?.data?.confidence),recognizedChars=normalize(ocrText).replace(/\s/g,'').length;
     if(ocrText){
      const existingIndex=pageTexts.findIndex(item=>item.page===n),previous=existingIndex>=0?pageTexts[existingIndex]:null;
      const ocrRecord={page:n,source:'LOCAL_PERSIAN_OCR',confidence:Number.isFinite(confidence)?confidence:null,text:ocrText};
      if(previous?.source==='PDF_TEXT_LAYER')ocrRecord.textLayerText=previous.text;
      // Keep at most one primary text record per physical page. Prefer OCR only when it
      // produced a minimally usable result; retain the sparse PDF layer if OCR failed.
      if(recognizedChars>=MIN_OCR_TEXT_CHARS||!previous){
       if(existingIndex>=0)pageTexts[existingIndex]=ocrRecord;else pageTexts.push(ocrRecord);
      }else{
       pageTexts[existingIndex]={...previous,ocrAttemptText:ocrText,
        ocrAttemptConfidence:Number.isFinite(confidence)?confidence:null};
      }
      textChars+=ocrText.length;
     }
     if(recognizedChars<MIN_OCR_TEXT_CHARS)ocrFailedPages.push(n);
     ocrPageConfidence.push({page:n,confidence:Number.isFinite(confidence)?confidence:null,textCharacters:recognizedChars});
     if(Number.isFinite(confidence)){minimumConfidence=Math.min(minimumConfidence,confidence);confidencePages++;}
     canvas.width=0;canvas.height=0;page.cleanup?.();
     if(textChars>maxTextChars)return failure('PDF_TEXT_LIMIT_EXCEEDED',{pageCount:pdf.numPages});
     onProgress?.({phase:'ocr',page:n,index:i+1,total:ocrTargets.length,confidence:Number.isFinite(confidence)?confidence:null});
    }
    if(ocrFailedPages.length)ocrCoverageComplete=false;
    const confidenceForGate=confidencePages===ocrTargets.length&&confidencePages>0&&ocrFailedPages.length===0?minimumConfidence:null;
    const combined=pageTexts.sort((a,b)=>a.page-b.page).map(p=>p.text).join('\n');
    const auditReport=classifyAuditReport({text:combined,metadataTitle,ocrConfidence:confidenceForGate,ocrUsed:ocrTargets.length>0});
    auditReport.ocrCoverageComplete=ocrCoverageComplete;auditReport.ocrOmittedPageCount=ocrOmittedPages.length;auditReport.ocrFailedPages=ocrFailedPages.slice();
    return {
     status:ocrCoverageComplete?'LOCAL_PDF_OCR_COMPLETE_UNVERIFIED':'LOCAL_PDF_OCR_PARTIAL_COMPLETE_UNVERIFIED',ocrQuality,fileName:String(file.name).slice(0,180),
     fileSizeBytes:bytes.byteLength,pageCount:pdf.numPages,pagesWithText,pagesOcr:ocrTargets.length,
     ocrPages:ocrTargets,ocrRequiredCount:allOcrTargets.length,ocrOmittedPages,ocrCoverageComplete,sparseTextPages,ocrFailedPages,
     ocrPageConfidence,
     ocrConfidence:auditReport.ocrConfidence,textCharacters:textChars,
     pageTexts:pageTexts.sort((a,b)=>a.page-b.page),auditReport,
     financialEvidence:'INSUFFICIENT_EVIDENCE',figuresVerified:false,originVerified:false,tradingSignalsEnabled:false,
     note:'متن اسکن‌ها با OCR فارسی روی دستگاه استخراج شده است؛ ارقام، واحدها، ساختار جدول‌ها و اصالت مستقیم کدال هنوز تأیید نشده‌اند.'
    };
   }
   const combined=pageTexts.map(p=>p.text).join('\n');
   const auditReport=classifyAuditReport({text:combined,metadataTitle});
   auditReport.ocrCoverageComplete=ocrCoverageComplete;auditReport.ocrOmittedPageCount=ocrOmittedPages.length;auditReport.ocrFailedPages=[];
   return {
    status:ocrCoverageComplete?'LOCAL_PDF_TEXT_COMPLETE_UNVERIFIED':'LOCAL_PDF_OCR_PARTIAL_COMPLETE_UNVERIFIED',ocrQuality,fileName:String(file.name).slice(0,180),
    fileSizeBytes:bytes.byteLength,pageCount:pdf.numPages,pagesWithText,pagesOcr:0,ocrPages:[],
    ocrRequiredCount:allOcrTargets.length,ocrOmittedPages,ocrCoverageComplete,sparseTextPages,ocrFailedPages:[],ocrPageConfidence:[],
    textCharacters:textChars,pageTexts,auditReport,
    financialEvidence:'INSUFFICIENT_EVIDENCE',figuresVerified:false,originVerified:false,tradingSignalsEnabled:false,
    note:'PDF متن قابل استخراج داشت؛ این نتیجه اصالت کدال یا صحت ارقام مالی را تأیید نمی‌کند.'
   };
  }catch(error){
   return failure('PDF_OCR_PROCESSING_FAILED',{error:String(error?.message||error).slice(0,180)});
  }finally{
   try{await worker?.terminate?.();}catch(_){}
   try{await pdf?.cleanup?.();}catch(_){}
   try{await loadingTask?.destroy?.();}catch(_){}
  }
 }
 function mount(win){
  const doc=win.document,button=doc.getElementById('codalPdfOcrRunV156'),
   status=doc.getElementById('codalPdfOcrStatusV156'),output=doc.getElementById('codalPdfOcrResultV156'),
   original=doc.getElementById('codalOriginalFileV138'),title=doc.getElementById('codalPdfMetadataTitleV156'),
   apply=doc.getElementById('codalPdfOcrApplyV156'),audit=doc.getElementById('codalRowsAuditV139'),
   conclusion=doc.getElementById('codalRowsConclusionV139'),pageInput=doc.getElementById('codalPdfOcrPagesV156');

  if(!button||!status||!output)return;
  let generation=0,pendingClassification=null;
  const selectedFile=()=>original?.files?.[0]||win.SahambanCodalIntakeV138?.getSelectedFile?.()||null;
  const update=()=>{button.disabled=!selectedFile()||!/\.pdf$/i.test(selectedFile()?.name||'');};
  original?.addEventListener('change',()=>{generation++;win.SahambanCurrentAuditFindingsV157=null;win.SahambanCurrentAuditReviewV159=null;if(typeof win.CustomEvent==='function'&&typeof win.dispatchEvent==='function')win.dispatchEvent(new win.CustomEvent('sahamban:codal-audit-findings-cleared-v159'));pendingClassification=null;if(apply)apply.disabled=true;output.replaceChildren();update();status.textContent='فایل تغییر کرد؛ نتیجه OCR قبلی باطل شد.';});
  update();
  button.addEventListener('click',async()=>{
   const file=selectedFile(),stamp=++generation;win.SahambanCurrentAuditFindingsV157=null;win.SahambanCurrentAuditReviewV159=null;if(typeof win.CustomEvent==='function'&&typeof win.dispatchEvent==='function')win.dispatchEvent(new win.CustomEvent('sahamban:codal-audit-findings-cleared-v159'));pendingClassification=null;if(apply)apply.disabled=true;
   if(!file){status.textContent='ابتدا فایل PDF را انتخاب کنید.';return;}
   button.disabled=true;output.replaceChildren();
   status.textContent='در حال آماده‌سازی PDF.js و موتور OCR فارسی؛ فایل روی همین دستگاه می‌ماند.';
   try{
    const pdfjs=await win.SahambanCodalPdfV155?.loadPdfJs?.(win);
    if(!pdfjs)throw new Error('PDFJS_NOT_AVAILABLE');
    const selectedOcrPages=parsePageSelection(pageInput?.value||'');
    if(pageInput?.value?.trim()&&!selectedOcrPages){status.textContent='بازه صفحات نامعتبر است؛ حداکثر ۲۴ صفحه یکتا با قالب ۳-۸ یا ۳،۴،۵ وارد کنید.';return;}
    const quality=doc.getElementById('codalPdfOcrHighQualityV157')?.checked?'high':'standard';
    if(quality==='high'&&(!selectedOcrPages||selectedOcrPages.length>MAX_HIGH_QUALITY_OCR_PAGES)){status.textContent='کیفیت بالاتر فقط با انتخاب حداکثر ۸ صفحه مشخص (مانند ۳-۸) فعال می‌شود.';return;}
    const result=await extractAndOcr(file,{pdfjs,win,metadataTitle:title?.value||'',selectedOcrPages,ocrQuality:quality,onProgress:p=>{
     if(stamp!==generation)return;
     status.textContent=p.phase==='ocr'?'OCR فارسی صفحه '+p.page+' ('+p.index+' از '+p.total+')':
      p.phase==='engine'?'آماده‌سازی موتور OCR: '+p.status:'در حال پردازش PDF';
    }});
    if(stamp!==generation)return;
    if(result.status==='LOCAL_PDF_OCR_FAILED'){
     status.textContent='OCR انجام نشد: '+result.reason+'. هیچ داده‌ای تأیید یا به سرور ارسال نشد.';
     return;
    }
    const a=result.auditReport;pendingClassification=formClassification(a);if(apply)apply.disabled=!pendingClassification||!audit||!conclusion;
    status.textContent='پردازش محلی تمام شد: '+result.pageCount+' صفحه؛ '+result.pagesWithText+' صفحه دارای لایه متن؛ '+result.pagesOcr+' از '+(result.ocrRequiredCount??result.pagesOcr)+' صفحه اسکن‌شده/کم‌متن OCR شد. '+(result.sparseTextPages?.length?'صفحات دارای لایه متن کم: '+result.sparseTextPages.join('، ')+'. ':'')+(result.ocrFailedPages?.length?'صفحات با خروجی OCR ناکافی: '+result.ocrFailedPages.join('، ')+'. ':'')+(result.ocrCoverageComplete===false?'نتیجه ناقص است و انتقال به فرم بنیادی مسدود می‌ماند. ':'')+'این نتیجه تأیید مالی نیست.';
    const add=(label,value)=>{const p=doc.createElement('p');p.textContent=label+': '+value;output.append(p);};
    const labels={LIMITED_REVIEW:'بررسی اجمالی (اطمینان محدود)',AUDIT_REPORT_CANDIDATE:'گزارش حسابرسی؛ نیازمند بازبینی',UNDETERMINED:'نوع گزارش نامشخص'};
    const conclusions={QUALIFIED:'مشروط',UNQUALIFIED_OR_NOT_DETECTED:'مشروط بودن تشخیص داده نشد',UNDETERMINED:'نامشخص'};
    add('کیفیت پردازش',result.ocrQuality==='high'?'بالاتر (صفحات انتخابی)':'استاندارد');
    add('نوع گزارش',labels[a.reportType]||a.reportType);
    add('نتیجه',conclusions[a.conclusion]||a.conclusion);
    add('اظهارنظر حسابرسی کامل',a.auditOpinionExpressed===false?'در گزارش بررسی اجمالی ارائه نشده':'از متن OCR قابل تعیین نیست');
    add('عبارت نتیجه‌گیری مشروط',a.qualifiedConclusion?'تشخیص داده شد':'تشخیص داده نشد');
    add('عنوان مبانی نتیجه‌گیری مشروط',a.qualifiedBasisDetected?'تشخیص داده شد':'تشخیص داده نشد');
    add('تعارض عنوان فهرست با متن سند',a.metadataConflict?'بله؛ عنوان اطلاعیه «حسابرسی‌شده» است اما متن سند گزارش بررسی اجمالی است.':'تشخیص داده نشد');
    add('موانع شناسایی‌شده',a.issues.length?a.issues.join('، '):'موردی از الگوهای شناخته‌شده شناسایی نشد');
    add('کمترین اطمینان OCR در صفحات اسکن‌شده',a.ocrConfidence===null?'ناموجود':a.ocrConfidence+' از ۱۰۰');
    add('صفحات OCR شده',result.ocrPages?.length?result.ocrPages.join('، '):'هیچ');
    add('صفحات اسکن‌شده پردازش‌نشده',result.ocrOmittedPages?.length?result.ocrOmittedPages.join('، '):'هیچ');
    add('صفحات دارای لایه متن کم که OCR شدند',result.sparseTextPages?.length?result.sparseTextPages.join('، '):'هیچ');
    add('صفحات با خروجی OCR ناکافی',result.ocrFailedPages?.length?result.ocrFailedPages.join('، '):'هیچ');
    const note=doc.createElement('p');note.className='notice';note.textContent=a.note+' هیچ رقم مالی از OCR به سبد یا دستیار معامله منتقل نمی‌شود.';output.append(note);
    const auditFindings=win.SahambanCodalAuditFindingsV157?.analyze?.({
     pageTexts:result.pageTexts,pageCount:result.pageCount,auditReport:a
    });
    if(auditFindings){
     const selectedFiling=win.SahambanCodalIntakeV138?.getSelectedFiling?.()||null;
     let localFingerprint=null;
     try{localFingerprint=await win.SahambanCodalIntakeV138?.inspectSelected?.()||null;}catch(_){}
     if(stamp!==generation)return;
     const auditFindingsRecord={
      ...auditFindings,
      filingIdentity:selectedFiling?{symbol:selectedFiling.symbol,tracingNo:selectedFiling.tracingNo,published:selectedFiling.published,
       ...(selectedFiling.issuerName!==undefined?{issuerName:selectedFiling.issuerName}:{}),
       ...(selectedFiling.expectedIssuerName!==undefined?{expectedIssuerName:selectedFiling.expectedIssuerName}:{})}:null,
      documentSha256:localFingerprint?.status==='LOCAL_FILE_FINGERPRINT_ONLY'?localFingerprint.sha256:null,
      localFingerprintStatus:localFingerprint?.status||'UNAVAILABLE',
      fileName:result.fileName,fileSizeBytes:result.fileSizeBytes
     };
     win.SahambanCurrentAuditFindingsV157=auditFindingsRecord;
     win.dispatchEvent(new win.CustomEvent('sahamban:codal-audit-findings-ready-v157',{detail:auditFindingsRecord}));
     add('پیوند گزارش به پرونده مالی',auditFindingsRecord.filingIdentity&&auditFindingsRecord.documentSha256
      ?'شناسه اطلاعیه و اثرانگشت محلی ثبت شد؛ اصالت کدال همچنان تأییدنشده است.'
      :'پیوند معتبر با پرونده مالی برقرار نشد؛ دروازه بنیادی در صورت وجود این تحلیل مسدود می‌شود.');
     add('یافته‌های ساختاریافته گزارش',auditFindings.findingCount+' مورد؛ این یافته‌ها متن‌محور و تأییدنشده‌اند.');
     const basisLabel=auditFindings.basisParagraphs?.length
      ?auditFindings.basisParagraphs.map(x=>'بند '+x.number+(x.sourcePages?.length?' (صفحه '+x.sourcePages.join('، ')+')':'')).join('؛ ')
      :'شماره‌بندی بندهای مبانی در متن استخراج‌شده تشخیص داده نشد.';
     const basisConfidenceNote=auditFindings.ocrConfidenceGate==='PASS'
      ?'شماره‌بندی استخراج‌شده؛ نیازمند تطبیق با اصل سند.'
      :'اطمینان OCR کافی نیست؛ شماره‌ها فقط سرنخ اولیه‌اند.';
     add('بندهای مبانی نتیجه‌گیری مشروط',basisLabel+' | '+basisConfidenceNote);
     if(auditFindings.conclusionParagraphs?.length){
      add('شماره بند نتیجه‌گیری',auditFindings.conclusionParagraphs.map(x=>'بند '+x.number+(x.sourcePages?.length?' (صفحه '+x.sourcePages.join('، ')+')':'')).join('؛ '));
     }
     if(auditFindings.conclusionReferences.detected){
      const cr=auditFindings.conclusionReferences;
      const direct=cr.explicitParagraphs.length?'بندهای '+cr.explicitParagraphs.join(' و '):'شماره بندهای مستقیم نامشخص';
      const range=cr.possibleAdjustmentRange?'؛ تعدیلات احتمالی بندهای '+cr.possibleAdjustmentRange[0]+' تا '+cr.possibleAdjustmentRange[1]:'';
      const mappingNote=cr.mappingToFindings==='BLOCKED_BY_OCR_CONFIDENCE_OR_COVERAGE'
       ?'کیفیت OCR یا پوشش صفحات برای اتصال قابل اتکای شماره‌بندها کافی نیست؛ فقط مشاهده متنی است.'
       :cr.mappingToFindings==='EXPLICIT_NUMBERED_PARAGRAPH_CONTEXT_MATCH'
        ?'شماره‌بندهای ارجاع‌شده با یافته‌های ساختاریافته تطبیق متنی دارند؛ تأیید انسانی همچنان لازم است.'
        :cr.mappingToFindings==='PARTIAL_NUMBERED_PARAGRAPH_CONTEXT_MATCH'
         ?'تطبیق شماره‌بندها با بخشی از یافته‌ها انجام شده؛ بررسی انسانی لازم است.'
         :'اتصال شماره‌بندها به یافته‌های استخراج‌شده هنوز اثبات نشده است.';
      add('ارجاع نتیجه‌گیری مشروط',direct+range+'؛ '+mappingNote);
     }
     for(const finding of auditFindings.findings){
      const section=doc.createElement('details'),summary=doc.createElement('summary');
      const paragraphLabel=finding.paragraphReferences?.length
       ?'بند '+finding.paragraphReferences.join('، ')
       :'شماره بند نامشخص';
      summary.textContent=finding.title+' | '+paragraphLabel+' | اولویت بازبینی '+(finding.triagePriority==='HIGH'?'زیاد':'متوسط');
      section.append(summary);
      const paragraph=doc.createElement('p');
      paragraph.textContent='حوزه‌های اثر احتمالی: '+finding.potentialFinancialChannels.join('، ');
      section.append(paragraph);
      const amount=doc.createElement('p');
      amount.textContent=finding.disclosedAmounts.length
       ?'مبالغ صریح متن (تأییدنشده): '+finding.disclosedAmounts.map(x=>x.raw).join('؛ ')
       :'مبلغ در متن استخراج‌شده مشخص نشده است.';
      section.append(amount);
      const gap=doc.createElement('p');gap.textContent='شواهد لازم برای ارزیابی: '+finding.evidenceGap;section.append(gap);
      const impact=doc.createElement('p');impact.textContent='اثر مالی و اهمیت: هنوز قابل کمی‌سازی یا تعیین نیست.';section.append(impact);
      for(const evidence of finding.evidence){
       const excerpt=doc.createElement('blockquote');
       excerpt.textContent=(Number.isInteger(evidence.paragraphReference)?'بند '+evidence.paragraphReference+' | ':'')+
        (evidence.sourcePage?'صفحه PDF '+evidence.sourcePage+' | ':'')+evidence.excerpt;
       section.append(excerpt);
      }
      output.append(section);
     }
     const caveat=doc.createElement('p');caveat.className='notice';
     caveat.textContent='تحلیل ساختاریافته جایگزین مطالعه و تطبیق اصل گزارش نیست. اولویت بازبینی، درجه اهمیت حسابداری نیست؛ مبالغ، آثار و رفع ایرادها باید با گزارش کامل و صورت‌های مالی تطبیق داده شوند.';
     output.append(caveat);
    }
    for(const p of result.pageTexts.filter(x=>x.source==='LOCAL_PERSIAN_OCR').slice(0,8)){
     const section=doc.createElement('details'),summary=doc.createElement('summary'),pre=doc.createElement('pre');
     summary.textContent='متن OCR صفحه '+p.page+' | اطمینان '+(p.confidence??'نامشخص');
     pre.textContent=p.text.slice(0,5000);pre.style.whiteSpace='pre-wrap';pre.style.overflowWrap='anywhere';
     section.append(summary,pre);output.append(section);
    }
   }catch(error){
    if(stamp===generation)status.textContent='پردازش OCR در این دستگاه در دسترس نبود ('+String(error?.message||error)+'). فایل ارسال نشده است.';
   }finally{if(stamp===generation)update();}
  });
  apply?.addEventListener('click',()=>{
   if(!pendingClassification||!audit||!conclusion){status.textContent='تشخیص قابل انتقال نیست؛ بازبینی دستی لازم است.';return;}
   audit.value=pendingClassification.auditStatus;
   conclusion.value=pendingClassification.assuranceConclusion;
   status.textContent+=' تشخیص OCR پس از اقدام شما به فرم بنیادی منتقل شد؛ لطفاً آن را با اصل گزارش تطبیق دهید. ارقام مالی همچنان تأییدنشده و سیگنال معاملاتی غیرفعال است.';
   apply.disabled=true;pendingClassification=null;
  });
 }
 return Object.freeze({TESSERACT_VERSION,TESSERACT_SCRIPT,TESSERACT_WORKER,TESSERACT_CORE,TESSERACT_LANG,
  MAX_FILE,MAX_PAGES,MAX_OCR_PAGES,MAX_TEXT,MIN_TEXT_LAYER_CHARS,MIN_OCR_TEXT_CHARS,normalize,parsePageSelection,classifyAuditReport,formClassification,loadTesseract,extractAndOcr,mount});
});