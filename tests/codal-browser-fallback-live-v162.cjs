'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {chromium}=require('playwright');
const PAGE='https://raminhashemi1.github.io/sahamban/codal-mobile-origin-test.html';
const WORKER='https://sahamban-pro-pilot.rhashemi284.workers.dev';
const SYMBOL='فولاد';
const report={checkedAt:new Date().toISOString(),page:PAGE,symbol:SYMBOL,viewport:{width:390,height:844,isMobile:true,hasTouch:true},
 scope:'Inject the candidate CODAL browser module into the published exact GitHub Pages origin. Force only the Worker request to return a simulated upstream 502, then validate real browser CORS reads to fixed TSETMC mirror endpoints and one real attachment. Public issuer data only; no user or portfolio data.'};
function finish(status,extra={}){
 Object.assign(report,extra);report.status=status;
 fs.mkdirSync('test-artifacts',{recursive:true});
 fs.writeFileSync('test-artifacts/codal-browser-fallback-live-v162.json',JSON.stringify(report,null,2)+'\n');
 console.log('CODAL_BROWSER_FALLBACK_LIVE_STATUS: '+status);
 console.log('CODAL_BROWSER_FALLBACK_LIVE_EVIDENCE: '+JSON.stringify(report));
}
(async()=>{
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true,serviceWorkers:'block'});
  const page=await context.newPage();page.setDefaultTimeout(600000);
  const externalNonGet=[];
  page.on('request',request=>{if(request.method()!=='GET')externalNonGet.push({method:request.method(),url:request.url()});});
  await page.goto(PAGE,{waitUntil:'domcontentloaded',timeout:30000});
  await page.addScriptTag({path:'codal-disclosure-v137.js'});
  await page.addScriptTag({path:'codal-pdf-preview-v155.js'});
  await page.addScriptTag({path:'codal-pdf-ocr-v156.js'});
  const result=await page.evaluate(async({workerRoot,symbol})=>{
   const api=window.SahambanCodalV137;
   if(!api||typeof api.search!=='function'||typeof api.listAttachments!=='function'||typeof api.downloadAttachment!=='function')
    throw new Error('CANDIDATE_CODAL_MODULE_NOT_LOADED');
   const nativeFetch=window.fetch.bind(window);
   let officialProbe={status:'UNVERIFIED',httpStatus:null,contentType:null,letters:null,error:null};
   try{
    const officialUrl=new URL('https://search.codal.ir/api/search/v2/q');
    officialUrl.search=new URLSearchParams({Symbol:symbol,PageNumber:'1',LetterType:'-1',Category:'-1',TracingNo:'-1',search:'true'}).toString();
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
    try{
     const response=await nativeFetch(officialUrl.toString(),{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',
      signal:controller.signal,headers:{Accept:'application/json'}});
     officialProbe.httpStatus=response.status;officialProbe.contentType=response.headers.get('content-type')||'';
     if(response.status===403)officialProbe.status='DIRECT_CODAL_BROWSER_ACCESS_DENIED';
     else if(response.status===429)officialProbe.status='DIRECT_CODAL_BROWSER_RATE_LIMITED';
     else if(!response.ok)officialProbe.status='DIRECT_CODAL_BROWSER_HTTP_ERROR';
     else{
      const length=Number(response.headers.get('content-length')||0);
      if(length>1048576)throw new Error('CODAL_RESPONSE_TOO_LARGE');
      const raw=await response.text();
      if(raw.length>1048576)throw new Error('CODAL_RESPONSE_TOO_LARGE');
      const parsed=api.parsePayload(raw,officialProbe.contentType);
      const reviewed=api.review(parsed,symbol);
      officialProbe.letters=reviewed.items.length;
      officialProbe.status=reviewed.status==='SEARCH_METADATA_VALIDATED'?'DIRECT_CODAL_BROWSER_METADATA_VALIDATED':
       reviewed.status==='UNVERIFIED_EMPTY_SEARCH'?'DIRECT_CODAL_BROWSER_VALID_EMPTY':'DIRECT_CODAL_BROWSER_SCHEMA_UNVERIFIED';
     }
    }finally{clearTimeout(timer);}
   }catch(error){
    officialProbe.status=error?.name==='AbortError'?'DIRECT_CODAL_BROWSER_TIMEOUT':
     error?.name==='TypeError'?'DIRECT_CODAL_BROWSER_CORS_OR_NETWORK':'DIRECT_CODAL_BROWSER_UNVERIFIED';
    officialProbe.error=String(error?.message||error).slice(0,160);
   }
   const calls=[];
   const fetchImpl=async(url,options)=>{
    calls.push({url,method:options?.method||'GET'});
    if(String(url).startsWith(workerRoot)){
     const path=new URL(url).pathname;
     const status=path.endsWith('/codal-search')?502:404;
     const error=status===502?'UPSTREAM_NETWORK_ERROR':'NOT_FOUND';
     return new Response(JSON.stringify({error}),{status,headers:{'content-type':'application/json'}});
    }
    return nativeFetch(url,options);
   };
   const search=await api.search(symbol,{fetchImpl});
   if(search.status!=='SEARCH_METADATA_VALIDATED'||search.source!=='TSETMC_CODAL_MIRROR'||search.directCodal!==false||!search.items.length)
    throw new Error('BROWSER_MIRROR_SEARCH_NOT_VALIDATED');
   const filingCandidates=search.items.map(x=>({
    tracingNo:x.tracingNo,title:x.title,published:x.published,hasPdf:x.hasPdf,hasExcel:x.hasExcel,
    subsidiaryLabel:api.norm(x.title).includes('شرکت')
   }));
   // Prefer the six-month financial filing without a subsidiary-company label.
   // The mirror search for a parent symbol also returns filings of group entities.
   const issuerFinancial=search.items.find(x=>x.hasPdf&&api.norm(x.title).includes('صورتهایمالی')&&
    api.norm(x.title).includes('1405/06/31')&&!api.norm(x.title).includes('شرکت'));
   const filing=issuerFinancial||search.items.find(x=>x.hasPdf&&api.norm(x.title).includes('صورتهایمالی')&&
    !api.norm(x.title).includes('شرکت'))||search.items.find(x=>x.hasPdf)||search.items.find(x=>x.hasExcel);
   if(!filing)throw new Error('NO_DISCLOSURE_WITH_SUPPORTED_ATTACHMENT');
   const filingSelectionRule=issuerFinancial?'SIX_MONTH_1405_PARENT_SYMBOL_NO_SUBSIDIARY_LABEL':
    api.norm(filing.title).includes('شرکت')?'FALLBACK_SUBSIDIARY_LABEL_UNVERIFIED':'PARENT_SYMBOL_NO_SUBSIDIARY_LABEL_PERIOD_UNVERIFIED';
   const metadata=await api.listAttachments(filing.tracingNo,{fetchImpl});
   const attachment=metadata.attachments.find(x=>!x.ambiguousRowOrder&&x.fileExtension==='pdf');
   if(!attachment)throw new Error('NO_UNAMBIGUOUS_PDF_ATTACHMENT');
   const file=await api.downloadAttachment(filing.tracingNo,attachment.rowOrder,{
    fetchImpl,fileExtension:attachment.fileExtension,fileName:attachment.fileName
   });
   const bytes=new Uint8Array(await file.blob.arrayBuffer());
   const signature=String.fromCharCode(...bytes.slice(0,5));
   if(signature!=='%PDF-'||!bytes.length||bytes.length>15*1024*1024)
    throw new Error('REAL_PDF_SIGNATURE_OR_SIZE_INVALID');
   window.__sahambanFallbackPdfBlob=file.blob;
   const digest=await crypto.subtle.digest('SHA-256',bytes);
   const hash=Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join('');
   let localOcr={status:'NOT_ATTEMPTED',reason:'UNINITIALIZED'};
   try{
    const pdfjs=await window.SahambanCodalPdfV155?.loadPdfJs?.(window);
    if(!pdfjs||!window.SahambanCodalPdfOcrV156?.extractAndOcr)throw new Error('LOCAL_PDF_OCR_MODULE_UNAVAILABLE');
    const pdfFile={name:file.fileName,size:bytes.byteLength,
     arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};
    const ocr=await window.SahambanCodalPdfOcrV156.extractAndOcr(pdfFile,{pdfjs,win:window,selectedOcrPages:[3,4,5,6,7,8],ocrQuality:'high'});
    const ocrApi=window.SahambanCodalPdfOcrV156;
    const pageSignals=(ocr.pageTexts||[]).map(p=>{const t=ocrApi.normalize(p.text);return {
     page:p.page,source:p.source,confidence:p.confidence??null,textCharacters:p.text.length,
     reviewWording:/بررسی اجمالی/.test(t),auditorWording:/حسابرس مستقل/.test(t),
     qualifiedConclusion:/نتیجه گیری مشروط/.test(t.replace(/مبانی نتیجه گیری مشروط/g,'')),
     qualifiedBasis:/مبانی نتیجه گیری مشروط/.test(t),standard2410:/2410/.test(t)
    };});
    localOcr={
     status:ocr.status,reason:ocr.reason||null,pageCount:ocr.pageCount??null,
     pagesWithText:ocr.pagesWithText??null,pagesOcr:ocr.pagesOcr??null,
     ocrRequiredCount:ocr.ocrRequiredCount??null,ocrOmittedPages:ocr.ocrOmittedPages??[],ocrCoverageComplete:ocr.ocrCoverageComplete??null,
     ocrPageConfidence:ocr.ocrPageConfidence??[],pageSignals,ocrQuality:ocr.ocrQuality||'unknown',
     ocrConfidence:ocr.ocrConfidence??ocr.auditReport?.ocrConfidence??null,
     reportType:ocr.auditReport?.reportType||'UNDETERMINED',
     conclusion:ocr.auditReport?.conclusion||'UNDETERMINED',
     confidenceGate:ocr.auditReport?.confidenceGate||'LOW_CONFIDENCE',
     issueCodes:ocr.auditReport?.issues||[],
     financialEvidence:ocr.financialEvidence||'INSUFFICIENT_EVIDENCE',
     originVerified:ocr.originVerified===true,figuresVerified:ocr.figuresVerified===true,
     tradingSignalsEnabled:ocr.tradingSignalsEnabled===true
    };
   }catch(error){localOcr={status:'LOCAL_OCR_ATTEMPT_FAILED',reason:String(error?.message||error).slice(0,180)};}
   return {
    symbol,filingSelectionRule,searchStatus:search.status,source:search.source,directCodal:search.directCodal,
    originVerified:search.originVerified,fallbackUsed:search.fallbackUsed,
    filingCount:search.items.length,filingCandidates,tracingNo:filing.tracingNo,filingTitle:filing.title,
    attachmentCount:metadata.attachments.length,rowOrder:attachment.rowOrder,
    fileName:file.fileName,fileBytes:bytes.length,fileSignature:signature,sha256:hash,
    fileSource:file.source,fileOriginVerified:file.originVerified,
    workerRequestCount:calls.filter(x=>x.url.startsWith(workerRoot)).length,
    localOcr,
    mirrorHosts:Array.from(new Set(calls.map(x=>{try{return new URL(x.url).origin}catch{return ''}}).filter(x=>x.includes('tsetmc.com'))))
    ,officialProbe
   };
  },{workerRoot:WORKER,symbol:SYMBOL});
  // Preserve the actual public mirror PDF, not only its JSON metadata. The
  // artifact name is generated from the validated tracing number, never from
  // an untrusted path supplied by the remote filing.
  const pdfName='codal-tsetmc-mirror-'+String(result.tracingNo).replace(/[^0-9]/g,'')+'.pdf';
  fs.mkdirSync('test-artifacts',{recursive:true});
  const [pdfDownload]=await Promise.all([
   page.waitForEvent('download',{timeout:30000}),
   page.evaluate(name=>{
    const blob=window.__sahambanFallbackPdfBlob;
    if(!(blob instanceof Blob))throw new Error('MIRROR_PDF_BLOB_NOT_AVAILABLE_FOR_ARTIFACT');
    const url=URL.createObjectURL(blob),anchor=document.createElement('a');
    anchor.href=url;anchor.download=name;document.body.appendChild(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(url),120000);
   },pdfName)
  ]);
  const pdfArtifactPath=path.join('test-artifacts',pdfName);
  await pdfDownload.saveAs(pdfArtifactPath);
  const savedPdf=fs.readFileSync(pdfArtifactPath);
  const savedPdfSha256=crypto.createHash('sha256').update(savedPdf).digest('hex');
  if(savedPdf.length!==result.fileBytes||savedPdfSha256!==result.sha256)
   throw new Error('PRESERVED_MIRROR_PDF_SIZE_OR_SHA256_MISMATCH');
  result.preservedPdfArtifact={fileName:pdfName,bytes:savedPdf.length,sha256:savedPdfSha256,source:result.fileSource,originVerified:result.fileOriginVerified};
  result.externalNonGetRequestCount=externalNonGet.length;
  result.externalNonGetRequests=externalNonGet.slice(0,10);
  finish('BROWSER_ORIGIN_TSETMC_MIRROR_FALLBACK_AND_REAL_PDF_OK',result);
  console.log('TSETMC_MIRROR_PDF_OCR_EVIDENCE: '+JSON.stringify(result.localOcr));
  if(result.externalNonGetRequestCount!==0)throw new Error('NON_GET_REQUEST_DETECTED_DURING_LOCAL_PDF_OCR');
  await context.close();
 }catch(error){
  finish('UNVERIFIED_BROWSER_FALLBACK',{errorName:error?.name||'Error',safeError:String(error?.message||error).slice(0,220)});
  process.exitCode=1;
 }finally{await browser?.close().catch(()=>{});}
})().catch(error=>{finish('UNVERIFIED_DIAGNOSTIC_ERROR',{safeError:String(error?.message||error).slice(0,220)});process.exitCode=1;});
