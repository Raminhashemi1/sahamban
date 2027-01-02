'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ocr=require('../codal-pdf-ocr-v156.js');
const debtIntake=require('../debt-document-intake-v1.js');
const auditFindings=require('../codal-audit-findings-v157.js');
// OCR excerpts captured from the actual TSETMC-mirror PDF, physical pages 3–8.
const reportText=fs.readFileSync(require('node:path').join(__dirname,'fixtures/codal-review-v156.ocr.txt'),'utf8');

function file(name='report.pdf',bytes=Buffer.from('%PDF-1.7\nfixture')){
 return {name,size:bytes.length,async arrayBuffer(){return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);}};
}
function mockPdfjs(pages){
 return {getDocument(options){
  assert.equal(options.isEvalSupported,false);
  assert.ok(options.data instanceof Uint8Array);
  return {promise:Promise.resolve({
   numPages:pages.length,
   async getPage(n){
    const p=pages[n-1];
    return {
     async getTextContent(){return {items:p.text?[{str:p.text,hasEOL:true}]:[]};},
     getViewport({scale}){return {width:1000*scale,height:800*scale};},
     render({canvasContext,viewport}){assert.ok(canvasContext);assert.ok(viewport.width>0);return {promise:Promise.resolve()};},
     cleanup(){}
    };
   },
   async cleanup(){}
  }),async destroy(){}};
 }};
}
function fakeWindow(){
 return {document:{createElement(tag){
  assert.equal(tag,'canvas');
  return {width:0,height:0,getContext(){return {fillStyle:'',fillRect(){}};}};
 }}};
}

test('Persian/Arabic normalization and limited-review qualified conclusion are classified separately from audit opinion',()=>{
 const r=ocr.classifyAuditReport({text:reportText,metadataTitle:'صورت‌های مالی میان‌دوره‌ای (حسابرسی شده)',ocrConfidence:82.4});
 assert.equal(r.reportType,'LIMITED_REVIEW');
 assert.equal(r.conclusion,'QUALIFIED');
 assert.equal(r.limitedAssurance,true);
 assert.equal(r.auditOpinionExpressed,false);
 assert.equal(r.noAuditOpinionExpressed,true);
 assert.equal(r.qualifiedConclusion,true);
 assert.equal(r.qualifiedBasisDetected,true);
 assert.equal(r.metadataConflict,true);
 assert.deepEqual(r.issues,[
  'TAX_CONTINGENCY','FINANCIAL_STATEMENT_DISCLOSURE','SUBSIDIARY_OR_INVESTMENT_EVIDENCE',
  'MISSING_CONFIRMATIONS_OR_RECONCILIATIONS','FOREIGN_CORRESPONDENT_BALANCES'
 ]);
 assert.equal(r.financialEvidence,'INSUFFICIENT_EVIDENCE');
 assert.equal(r.tradingSignalsEnabled,false);
});

test('original Vonoovin report pages classify as limited-review qualified with no full audit opinion',()=>{
 const raw=fs.readFileSync(require('node:path').join(__dirname,'fixtures/vonoovin-auditor-report-pages-3-6-tesseract5.txt'),'utf8');
 const text=raw.replace(/\[\[PDF_PAGE=\d+\]\]/g,' ');
 const r=ocr.classifyAuditReport({
  text,metadataTitle:'اطلاعات و صورت‌های مالی میان‌دوره‌ای (حسابرسی شده)',
  ocrConfidence:80.7,ocrUsed:true
 });
 assert.equal(r.reportType,'LIMITED_REVIEW');
 assert.equal(r.conclusion,'QUALIFIED');
 assert.equal(r.noAuditOpinionExpressed,true);
 assert.equal(r.qualifiedBasisDetected,true);
 assert.equal(r.qualifiedConclusion,true);
 assert.equal(r.metadataConflict,true);
 assert.equal(r.confidenceGate,'PASS');
 assert.equal(r.auditOpinionExpressed,false);
 assert.equal(r.tradingSignalsEnabled,false);
});

test('limited review wording is not misclassified as a full audit opinion when no qualification is detected',()=>{
 const r=ocr.classifyAuditReport({text:'گزارش بررسی اجمالی حسابرس مستقل دامنه بررسی اجمالی'});
 assert.equal(r.reportType,'LIMITED_REVIEW');
 assert.equal(r.conclusion,'UNQUALIFIED_OR_NOT_DETECTED');
 assert.equal(r.auditOpinionExpressed,false);
});

test('a basis heading alone is not treated as a qualified conclusion and missing OCR confidence fails closed',()=>{
 const basisOnly=ocr.classifyAuditReport({text:'گزارش بررسی اجمالی حسابرس مستقل مبانی نتیجه‌گیری مشروط'});
 assert.equal(basisOnly.reportType,'LIMITED_REVIEW');
 assert.equal(basisOnly.qualifiedBasisDetected,true);
 assert.equal(basisOnly.qualifiedConclusion,false);
 assert.equal(basisOnly.conclusion,'UNQUALIFIED_OR_NOT_DETECTED');
 const noConfidence=ocr.classifyAuditReport({text:reportText,ocrUsed:true,ocrConfidence:null});
 assert.equal(noConfidence.confidenceGate,'LOW_CONFIDENCE');
 assert.equal(ocr.formClassification(noConfidence),null);
});
test('unknown or low-confidence OCR never becomes a verified audit conclusion',()=>{
 const unknown=ocr.classifyAuditReport({text:'گزارش مالی شرکت'});
 assert.equal(unknown.reportType,'UNDETERMINED');
 assert.equal(unknown.financialEvidence,'INSUFFICIENT_EVIDENCE');
 const low=ocr.classifyAuditReport({text:reportText,ocrConfidence:42});
 assert.equal(low.status,'LOW_OCR_CONFIDENCE_REQUIRES_MANUAL_REVIEW');
 assert.equal(low.confidenceGate,'LOW_CONFIDENCE');
 assert.equal(low.tradingSignalsEnabled,false);
});

test('OCR processes only image-only pages locally and classifies the combined text',async()=>{
 let created=0,terminated=0,progress=0;
 const engine={async createWorker(language,oem,options){
  created++;assert.equal(language,'fas');assert.equal(oem,1);
  assert.match(options.workerPath,/tesseract\.js@7\.0\.0/);
  return {
   async setParameters(params){assert.equal(params.tessedit_pageseg_mode,'6');},
   async recognize(canvas){assert.ok(canvas.width>0);return {data:{text:reportText,confidence:82.4}};},
   async terminate(){terminated++;}
  };
 }};
 const result=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs([{text:reportText},{text:''}]),tesseract:engine,win:fakeWindow(),
  metadataTitle:'گزارش حسابرسی شده',onProgress(){progress++;}
 });
 assert.equal(result.status,'LOCAL_PDF_OCR_COMPLETE_UNVERIFIED');
 assert.equal(result.pageCount,2);
 assert.equal(result.pagesWithText,1);
 assert.equal(result.pagesOcr,1);
 assert.deepEqual(result.ocrPages,[2]);
 assert.equal(result.auditReport.reportType,'LIMITED_REVIEW');
 assert.equal(result.auditReport.conclusion,'QUALIFIED');
 assert.equal(result.auditReport.metadataConflict,true);
 assert.equal(result.figuresVerified,false);
 assert.equal(result.originVerified,false);
 assert.equal(result.tradingSignalsEnabled,false);
 assert.equal(created,1);assert.equal(terminated,1);assert.equal(progress,1);
});

test('sparse PDF text layers are OCRed instead of being counted as complete page coverage',async()=>{
 let recognized=0;
 const engine={async createWorker(){return {async recognize(){recognized++;return {data:{text:reportText,confidence:82.4}};},async terminate(){}};}};
 const result=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs([{text:'گزارش حسابرس مستقل'}]),tesseract:engine,win:fakeWindow()
 });
 assert.deepEqual(result.sparseTextPages,[1]);
 assert.deepEqual(result.ocrPages,[1]);
 assert.equal(result.pageTexts.length,1,'each physical page must have one primary text record');
 assert.equal(result.pageTexts[0].source,'LOCAL_PERSIAN_OCR');
 assert.equal(result.pageTexts[0].textLayerText,'گزارش حسابرس مستقل','the sparse PDF text layer remains available as provenance');
 assert.equal(result.ocrRequiredCount,1);
 assert.equal(result.pagesWithText,1);
 assert.equal(result.ocrCoverageComplete,true);
 assert.deepEqual(result.ocrFailedPages,[]);
 assert.equal(result.auditReport.ocrCoverageComplete,true);
 assert.equal(recognized,1);
});
test('sparse-page OCR replaces the page primary text without duplicating audit or debt candidates',async()=>{
 const recognizedText='گزارش بررسی اجمالی حسابرس مستقل\nمبانی نتیجه‌گیری مشروط\n۳ - بدهی مالیاتی مورد مطالبه سازمان امور مالیاتی\nجدول سررسید تسهیلات بانکی تا یک سال اصل ۱۲۳٬۴۵۶ سود ۷٬۸۹۰';
 const engine={async createWorker(){return {async recognize(){return {data:{text:recognizedText,confidence:84.2}};},async terminate(){}};}};
 const result=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs([{text:'بدهی مالیاتی'}]),tesseract:engine,win:fakeWindow()
 });
 assert.equal(result.status,'LOCAL_PDF_OCR_COMPLETE_UNVERIFIED');
 assert.equal(result.pageTexts.length,1);
 assert.equal(result.pageTexts[0].page,1);
 assert.equal(result.pageTexts[0].source,'LOCAL_PERSIAN_OCR');
 assert.equal(result.pageTexts[0].textLayerText,'بدهی مالیاتی');
 const audit=auditFindings.analyze({pageTexts:result.pageTexts,pageCount:result.pageCount,auditReport:result.auditReport});
 const tax=audit.findings.find(item=>item.id==='TAX_CONTINGENCY');
 assert.ok(tax);
 assert.equal(tax.evidence.length,1,'the same page must not duplicate auditor evidence');
 const candidates=debtIntake.analyzePdfResult(result);
 assert.equal(candidates.status,'CANDIDATES_FOR_MANUAL_REVIEW');
 assert.ok(candidates.candidates.some(item=>item.candidateTypes.includes('MATURITY_SCHEDULE_ROW')));
 assert.ok(candidates.candidates.every(item=>item.sourceType==='LOCAL_PERSIAN_OCR'));
});

test('failed OCR on a sparse text-layer page preserves one primary source record and remains partial',async()=>{
 const engine={async createWorker(){return {async recognize(){return {data:{text:'۱',confidence:99}};},async terminate(){}};}};
 const result=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs([{text:'بدهی مالیاتی'}]),tesseract:engine,win:fakeWindow()
 });
 assert.equal(result.pageTexts.length,1);
 assert.equal(result.pageTexts[0].source,'PDF_TEXT_LAYER');
 assert.equal(result.pageTexts[0].text,'بدهی مالیاتی');
 assert.equal(result.pageTexts[0].ocrAttemptText,'۱');
 assert.equal(result.pageTexts[0].ocrAttemptConfidence,99);
 assert.deepEqual(result.ocrFailedPages,[1]);
 assert.equal(result.ocrCoverageComplete,false);
 assert.equal(debtIntake.analyzePdfResult(result).status,'PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW');
});

test('high-confidence but empty or very short OCR output does not count as complete coverage',async()=>{
 const engine={async createWorker(){return {async recognize(){return {data:{text:'۱',confidence:99}};},async terminate(){}};}};
 const result=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs([{text:''}]),tesseract:engine,win:fakeWindow()
 });
 assert.deepEqual(result.ocrFailedPages,[1]);
 assert.equal(result.ocrCoverageComplete,false);
 assert.equal(result.status,'LOCAL_PDF_OCR_PARTIAL_COMPLETE_UNVERIFIED');
 assert.equal(result.auditReport.ocrCoverageComplete,false);
 assert.equal(result.auditReport.confidenceGate,'LOW_CONFIDENCE');
 assert.equal(ocr.formClassification(result.auditReport),null);
});

test('an image-only page with empty OCR output has no primary text record and remains partial',async()=>{
 const engine={async createWorker(){return {async recognize(){return {data:{text:'',confidence:99}};},async terminate(){}};}};
 const result=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs([{text:''}]),tesseract:engine,win:fakeWindow()
 });
 assert.equal(result.pageTexts.length,0);
 assert.deepEqual(result.ocrFailedPages,[1]);
 assert.equal(result.ocrCoverageComplete,false);
 assert.equal(debtIntake.analyzePdfResult(result).status,'PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW');
});

test('weakest scanned-page confidence controls the gate; one weak page blocks transfer',async()=>{
 let index=0;
 const engine={async createWorker(){
  return {
   async recognize(){const values=[82.4,43.2];return {data:{text:reportText,confidence:values[index++]}};},
   async terminate(){}
  };
 }};
 const result=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs([{text:''},{text:''}]),tesseract:engine,win:fakeWindow()
 });
 assert.equal(result.pagesOcr,2);
 assert.equal(result.auditReport.ocrConfidence,43.2);
 assert.equal(result.auditReport.confidenceGate,'LOW_CONFIDENCE');
 assert.equal(ocr.formClassification(result.auditReport),null);
});
test('missing confidence from any OCR page blocks the confidence gate',async()=>{
 let index=0;
 const engine={async createWorker(){
  return {
   async recognize(){const values=[82.4,undefined];const confidence=values[index++];return {data:{text:reportText,...(confidence===undefined?{}:{confidence})}};},
   async terminate(){}
  };
 }};
 const result=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs([{text:''},{text:''}]),tesseract:engine,win:fakeWindow()
 });
 assert.equal(result.auditReport.ocrConfidence,null);
 assert.equal(result.auditReport.confidenceGate,'LOW_CONFIDENCE');
 assert.equal(ocr.formClassification(result.auditReport),null);
});
test('page selection parser accepts Persian ranges and rejects unsafe or oversized selections',()=>{
 assert.deepEqual(ocr.parsePageSelection('۳-۸'),[3,4,5,6,7,8]);
 assert.deepEqual(ocr.parsePageSelection('3,5،7'),[3,5,7]);
 assert.equal(ocr.parsePageSelection('1-25'),null);
 assert.equal(ocr.parsePageSelection('0'),null);
 assert.equal(ocr.parsePageSelection('3-x'),null);
 assert.equal(ocr.parsePageSelection(''),null);
});
test('selected OCR pages produce a partial result and cannot transfer into fundamental review',async()=>{
 let recognized=0;
 const engine={async createWorker(){
  return {
   async recognize(){recognized++;return {data:{text:reportText,confidence:82.4}};},
   async terminate(){}
  };
 }};
 const result=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs(Array.from({length:10},()=>({text:''}))),
  tesseract:engine,win:fakeWindow(),selectedOcrPages:[3,4,5,6,7,8]
 });
 assert.equal(result.status,'LOCAL_PDF_OCR_PARTIAL_COMPLETE_UNVERIFIED');
 assert.equal(result.ocrRequiredCount,10);
 assert.equal(result.pagesOcr,6);
 assert.deepEqual(result.ocrPages,[3,4,5,6,7,8]);
 assert.deepEqual(result.ocrOmittedPages,[1,2,9,10]);
 assert.equal(result.ocrCoverageComplete,false);
 assert.equal(result.auditReport.ocrCoverageComplete,false);
 assert.equal(result.auditReport.reportType,'LIMITED_REVIEW');
 assert.equal(result.auditReport.conclusion,'QUALIFIED');
 assert.equal(ocr.formClassification(result.auditReport),null);
 assert.equal(recognized,6);
});
test('selected text-layer pages do not disguise unprocessed image pages',async()=>{
 const result=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs([{text:reportText},{text:''}]),selectedOcrPages:[1]
 });
 assert.equal(result.status,'LOCAL_PDF_OCR_PARTIAL_COMPLETE_UNVERIFIED');
 assert.equal(result.pagesOcr,0);
 assert.deepEqual(result.ocrOmittedPages,[2]);
 assert.equal(result.auditReport.ocrCoverageComplete,false);
 assert.equal(ocr.formClassification(result.auditReport),null);
});
test('selected OCR page numbers outside the PDF fail closed',async()=>{
 let created=0;
 const result=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs([{text:''},{text:''}]),selectedOcrPages:[1,3],
  tesseract:{async createWorker(){created++;}},win:fakeWindow()
 });
 assert.equal(result.reason,'INVALID_SELECTED_OCR_PAGES');
 assert.equal(created,0);
});
test('high-quality OCR is bounded to eight explicitly selected pages',async()=>{
 const noSelection=await ocr.extractAndOcr(file(),{pdfjs:mockPdfjs([{text:''}]),ocrQuality:'high'});
 assert.equal(noSelection.reason,'HIGH_QUALITY_REQUIRES_UP_TO_8_SELECTED_PAGES');
 const tooMany=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs(Array.from({length:9},()=>({text:''}))),
  selectedOcrPages:[1,2,3,4,5,6,7,8,9],ocrQuality:'high'
 });
 assert.equal(tooMany.reason,'HIGH_QUALITY_REQUIRES_UP_TO_8_SELECTED_PAGES');
});
test('high-quality OCR uses the higher pixel budget while staying bounded',async()=>{
 const dimensions=[];
 const win={document:{createElement(){
  return {width:0,height:0,getContext(){return {fillStyle:'',fillRect(){}};}};
 }}};
 const engine={async createWorker(){
  return {async recognize(canvas){dimensions.push([canvas.width,canvas.height]);return {data:{text:reportText,confidence:77.5}};},async terminate(){}};
 }};
 const result=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs(Array.from({length:6},()=>({text:''}))),
  tesseract:engine,win,selectedOcrPages:[1,2,3,4,5,6],ocrQuality:'high'
 });
 assert.equal(result.ocrQuality,'high');
 assert.equal(result.pagesOcr,6);
 assert.equal(result.ocrCoverageComplete,true);
 assert.equal(result.auditReport.ocrConfidence,77.5);
 assert.equal(dimensions.length,6);
 for(const [width,height] of dimensions){
  assert.ok(width<=2400&&height<=2400);
  assert.ok(width*height<=4510000);
 }
});

test('OCR page cap fails closed before creating an OCR worker',async()=>{
 let created=0;
 const result=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs([{text:''},{text:''}]),maxOcrPages:1,
  tesseract:{async createWorker(){created++;}},win:fakeWindow()
 });
 assert.equal(result.reason,'OCR_PAGE_LIMIT_EXCEEDED');
 assert.equal(result.ocrRequiredCount,2);
 assert.equal(created,0);
 assert.equal(result.tradingSignalsEnabled,false);
});

test('invalid file and invalid PDF signature are rejected before OCR',async()=>{
 assert.equal((await ocr.extractAndOcr(file('report.xlsx'),{pdfjs:mockPdfjs([])})).reason,'PDF_FILE_REQUIRED_OR_SIZE_INVALID');
 assert.equal((await ocr.extractAndOcr(file('bad.pdf',Buffer.from('not a pdf')),{pdfjs:mockPdfjs([])})).reason,'PDF_SIGNATURE_INVALID');
});

test('PDF text extraction without image pages still runs report classification without loading OCR engine',async()=>{
 let created=0;
 const result=await ocr.extractAndOcr(file(),{
  pdfjs:mockPdfjs([{text:reportText}]),tesseract:{async createWorker(){created++;}}
 });
 assert.equal(result.status,'LOCAL_PDF_TEXT_COMPLETE_UNVERIFIED');
 assert.equal(result.pagesOcr,0);
 assert.equal(result.auditReport.reportType,'LIMITED_REVIEW');
 assert.equal(created,0);
});

test('only high-confidence limited-review classification can be explicitly transferred to the fundamental form',()=>{
 const qualified=ocr.formClassification({confidenceGate:'PASS',reportType:'LIMITED_REVIEW',conclusion:'QUALIFIED'});
 assert.deepEqual(qualified,{auditStatus:'LIMITED_REVIEW',assuranceConclusion:'QUALIFIED'});
 const noConclusion=ocr.formClassification({confidenceGate:'PASS',reportType:'LIMITED_REVIEW',conclusion:'UNQUALIFIED_OR_NOT_DETECTED'});
 assert.deepEqual(noConclusion,{auditStatus:'LIMITED_REVIEW',assuranceConclusion:'UNKNOWN'});
 assert.equal(ocr.formClassification({confidenceGate:'LOW_CONFIDENCE',reportType:'LIMITED_REVIEW',conclusion:'QUALIFIED'}),null);
 assert.equal(ocr.formClassification({confidenceGate:'PASS',reportType:'AUDIT_REPORT_CANDIDATE',conclusion:'UNDETERMINED'}),null);
 assert.equal(ocr.formClassification({confidenceGate:'PASS',reportType:'UNDETERMINED',conclusion:'UNDETERMINED'}),null);
});
