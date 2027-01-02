'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const intake=require('../debt-document-intake-v1.js');
function pdf(pageTexts,extra={}){return {status:'LOCAL_PDF_OCR_COMPLETE_UNVERIFIED',fileName:'notes.pdf',pageCount:pageTexts.length,
 ocrCoverageComplete:true,pageTexts:pageTexts.map((text,index)=>({page:index+1,source:'PDF_TEXT_LAYER',text})),...extra};}
test('PDF text-layer disclosures become source-page candidates, never verified financial evidence',()=>{
 const result=intake.analyzePdfResult(pdf([
  'جدول سررسید تسهیلات بانکی',
  'تسهیلات بانکی کوتاه‌مدت تا یک سال اصل ۱۲۳٬۴۵۶ سود ۷٬۸۹۰',
  'اجاره مالی ۱ تا ۲ سال اصل ۱۲٬۰۰۰ سود ۹۰۰',
  'EBITDA سال مالی ۱۴۰۴: ۵۰۰٬۰۰۰',
  'ضمانت‌نامه صادره به مبلغ ۲۵٬۰۰۰',
  'وثیقه ملکی ارزش دفتری ۱۰۰٬۰۰۰'
 ]));
 assert.equal(result.status,'CANDIDATES_FOR_MANUAL_REVIEW');
 assert.equal(result.candidateCount,6);
 const maturity=result.candidates.find(x=>x.excerpt.includes('تسهیلات بانکی کوتاه‌مدت'));
 assert.ok(maturity.candidateTypes.includes('MATURITY_SCHEDULE_ROW'));
 assert.equal(maturity.suggestions.instrumentType,'BORROWINGS');
 assert.equal(maturity.suggestions.bucket,'WITHIN_1_YEAR');
 assert.equal(maturity.suggestions.amountRole,'PRINCIPAL_AND_INTEREST_LABELS_PRESENT');
 assert.equal(maturity.sourcePage,2);
 assert.equal(maturity.amountTokens[0].normalized,'123456');
 const lease=result.candidates.find(x=>x.excerpt.includes('اجاره مالی'));
 assert.equal(lease.suggestions.instrumentType,'LEASES');
 assert.equal(lease.suggestions.bucket,'1_TO_2_YEARS');
 assert.ok(result.candidates.some(x=>x.candidateTypes.includes('EBITDA_DISCLOSURE')));
 assert.ok(result.candidates.some(x=>x.candidateTypes.includes('CONTINGENT_LIABILITY')));
 assert.ok(result.candidates.some(x=>x.candidateTypes.includes('COLLATERAL_DISCLOSURE')));
 for(const candidate of result.candidates){
  assert.equal(candidate.needsManualReview,true);
  assert.equal(candidate.eligibleForFinancialEvidence,false);
 }
});
test('partial OCR coverage remains partial even when relevant rows were found',()=>{
 const result=intake.analyzePdfResult(pdf(['سررسید تسهیلات تا یک سال اصل 100 سود 10'],{
  status:'LOCAL_PDF_OCR_PARTIAL_COMPLETE_UNVERIFIED',ocrCoverageComplete:false
 }));
 assert.equal(result.status,'PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW');
 assert.equal(result.ocrCoverageComplete,false);
 assert.equal(result.candidateCount,1);
});
test('missing or non-boolean PDF OCR coverage attestation remains partial',()=>{
 const missing=intake.analyzePdfResult(pdf(['سررسید تسهیلات تا یک سال'],{ocrCoverageComplete:undefined}));
 assert.equal(missing.status,'PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW');
 assert.equal(missing.ocrCoverageComplete,false);
 const malformed=intake.analyzePdfResult(pdf(['سررسید تسهیلات تا یک سال'],{ocrCoverageComplete:'true'}));
 assert.equal(malformed.status,'PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW');
 assert.equal(malformed.ocrCoverageComplete,false);
});
test('duplicate PDF page provenance is marked partial rather than complete',()=>{
 const result=intake.analyzePdfResult(pdf(['سررسید تسهیلات تا یک سال','سررسید تسهیلات تا یک سال'],{pageTexts:[
  {page:1,source:'PDF_TEXT_LAYER',text:'سررسید تسهیلات تا یک سال'},
  {page:1,source:'PDF_TEXT_LAYER',text:'سررسید تسهیلات تا یک سال'}
 ]}));
 assert.equal(result.status,'PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW');
 assert.equal(result.ocrCoverageComplete,false);
});
test('missing PDF pages cannot be marked complete even with a positive OCR coverage attestation',()=>{
 const result=intake.analyzePdfResult(pdf(['سررسید تسهیلات تا یک سال'],{
  pageCount:2,pageTexts:[{page:1,source:'PDF_TEXT_LAYER',text:'سررسید تسهیلات تا یک سال'}],ocrCoverageComplete:true
 }));
 assert.equal(result.status,'PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW');
 assert.equal(result.ocrCoverageComplete,false);
});
test('PDF candidate cap distinguishes exactly 400 matches from actual overflow',()=>{
 const line='تسهیلات بانکی کوتاه‌مدت تا یک سال اصل ۱۲۳٬۴۵۶ سود ۷٬۸۹۰';
 const exact=intake.analyzePdfResult(pdf([Array(400).fill(line).join('\n')]));
 assert.equal(exact.status,'CANDIDATES_FOR_MANUAL_REVIEW');
 assert.equal(exact.candidateCount,intake.MAX_CANDIDATES);
 assert.equal(exact.truncated,false);
 const result=intake.analyzePdfResult(pdf([Array(401).fill(line).join('\n')]));
 assert.equal(result.status,'PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW');
 assert.equal(result.candidateCount,intake.MAX_CANDIDATES);
 assert.equal(result.truncated,true);
 assert.equal(result.ocrCoverageComplete,true);
});
test('PDF text-size limit is still enforced after the 400-candidate cap is exceeded',()=>{
 const line='تسهیلات بانکی کوتاه‌مدت تا یک سال اصل ۱۲۳٬۴۵۶ سود ۷٬۸۹۰';
 const result=intake.analyzePdfResult(pdf([Array(401).fill(line).join('\n'),'x'.repeat(600001)]));
 assert.equal(result.status,'INSUFFICIENT_SOURCE');
 assert.equal(result.errors[0],'PDF_TEXT_LIMIT_EXCEEDED');
});
test('invalid PDF extraction, excessive pages and excessive text fail closed',()=>{
 assert.equal(intake.analyzePdfResult(null).status,'INSUFFICIENT_SOURCE');
 assert.equal(intake.analyzePdfResult({status:'LOCAL_PDF_OCR_FAILED',pageTexts:[],pageCount:1}).status,'INSUFFICIENT_SOURCE');
 const tooMany=pdf(['سررسید تسهیلات']);tooMany.pageCount=201;
 assert.equal(intake.analyzePdfResult(tooMany).status,'INSUFFICIENT_SOURCE');
 const tooMuch=pdf(['x'.repeat(600001)]);
 assert.equal(intake.analyzePdfResult(tooMuch).errors[0],'PDF_TEXT_LIMIT_EXCEEDED');
});
test('ambiguous and out-of-range OCR numbers are retained as unparsed tokens',()=>{
 const tokens=intake.amountTokens('اصل ۱٬۲۳۴٬۵۶۷ و مبلغ ۹۰۰۷۱۹۹۲۵۴۷۴۰۹۹۲ و تاریخ ۱۴۰۴/۱۲/۲۹');
 assert.equal(tokens[0].normalized,'1234567');
 assert.equal(tokens[1].normalized,null);
 assert.equal(tokens[1].formatStatus,'AMBIGUOUS_OR_OUT_OF_RANGE');
 assert.ok(!tokens.some(x=>x.raw.includes('/')));
 const year=intake.amountTokens('EBITDA سال مالی ۱۴۰۴: ۵۰۰٬۰۰۰')[0];
 assert.equal(year.formatStatus,'POSSIBLE_REPORTING_YEAR');
 assert.equal(year.normalized,null);
 const parenthesized=intake.amountTokens('مبلغ (۱۲۳٬۴۵۶)')[0];
 assert.equal(parenthesized.formatStatus,'PARENTHESIZED_SIGN_REQUIRES_REVIEW');
 assert.equal(parenthesized.normalized,null);
});
test('XLSX extraction preserves worksheet, cell, header and formula provenance',()=>{
 const preview={status:'LOCAL_XLSX_CONTENT_PREVIEW_UNVERIFIED',sheets:[{name:'یادداشت تسهیلات',truncated:false,cells:[
  {cell:'A1',text:'شرح'},{cell:'B1',text:'تا یک سال'},{cell:'C1',text:'۱ تا ۲ سال'},
  {cell:'B2',text:'اصل'},{cell:'C2',text:'سود'},
  {cell:'A3',text:'تسهیلات بانکی'},{cell:'B3',text:'1000'},{cell:'C3',text:'100',formula:true},
  {cell:'A4',text:'وثیقه ملکی'},{cell:'B4',text:'500'}
 ]}]};
 const result=intake.analyzeXlsxPreview(preview);
 assert.equal(result.status,'CANDIDATES_FOR_MANUAL_REVIEW');
 const maturity=result.candidates.find(x=>x.rowNumber===3);
 assert.ok(maturity.candidateTypes.includes('MATURITY_SCHEDULE_ROW'));
 assert.equal(maturity.sheetIndex,1);
 assert.equal(maturity.sheetName,'یادداشت تسهیلات');
 assert.equal(maturity.labelCells[0].cell,'A3');
 assert.equal(maturity.valueCells[0].cell,'B3');
 assert.equal(maturity.valueCells[0].columnHeaders.some(x=>x.text==='تا یک سال'),true);
 assert.equal(maturity.valueCells[0].amountRoleHint,'PRINCIPAL_CANDIDATE');
 assert.equal(maturity.valueCells[1].formulaCachedValue,true);
 assert.equal(maturity.valueCells[1].amountRoleHint,'INTEREST_CANDIDATE');
 const collateral=result.candidates.find(x=>x.rowNumber===4);
 assert.ok(collateral.candidateTypes.includes('COLLATERAL_DISCLOSURE'));
 assert.equal(collateral.candidateTypes.includes('MATURITY_SCHEDULE_ROW'),false,'a previous data row must not leak into header context');
 assert.equal(collateral.valueCells[0].columnHeaders.length,0,'headers from a preceding table must not be reused for collateral rows');
 assert.equal(collateral.valueCells[0].amountRoleHint,'UNSPECIFIED');
 assert.equal(collateral.eligibleForFinancialEvidence,false);
});
test('truncated XLSX preview is explicitly partial and malformed previews are rejected',()=>{
 const preview={status:'LOCAL_XLSX_CONTENT_PREVIEW_UNVERIFIED',sheets:[{name:'S',truncated:true,cells:[{cell:'A1',text:'EBITDA'},{cell:'B1',text:'100'}]}]};
 assert.equal(intake.analyzeXlsxPreview(preview).status,'PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW');
 assert.equal(intake.analyzeXlsxPreview({status:'FAILED',sheets:[]}).status,'INSUFFICIENT_SOURCE');
});
test('workbook-level truncation and sheet-count mismatch remain partial',()=>{
 const makePreview=metadata=>({status:'LOCAL_XLSX_CONTENT_PREVIEW_UNVERIFIED',...metadata,sheets:[
  {name:'یادداشت تسهیلات',truncated:false,cells:[
   {cell:'A1',text:'تسهیلات بانکی کوتاه‌مدت'},{cell:'B1',text:'100'}
  ]}
 ]});
 for(const metadata of [
  {workbookSheetCount:2,parsedSheetCount:1,truncatedSheets:true},
  {workbookSheetCount:2,parsedSheetCount:1,truncatedSheets:false},
  {workbookSheetCount:2,truncatedSheets:false}
 ]){
  const result=intake.analyzeXlsxPreview(makePreview(metadata));
  assert.equal(result.status,'PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW');
  assert.equal(result.truncated,true);
 }
});

test('candidate limits and no network/storage side effects remain explicit',()=>{
 assert.equal(intake.MAX_CANDIDATES,400);
 const code=require('node:fs').readFileSync(require.resolve('../debt-document-intake-v1.js'),'utf8');
 assert.doesNotMatch(code,/fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage/);
});

test('conflicting or identical duplicate XLSX cell addresses make the affected worksheet ambiguous',()=>{
 for(const duplicateValue of ['100','999']){
  const preview={status:'LOCAL_XLSX_CONTENT_PREVIEW_UNVERIFIED',sheets:[
   {name:'Ambiguous',truncated:false,cells:[{cell:'A1',text:'EBITDA'},{cell:'B1',text:'100'},{cell:'B1',text:duplicateValue}]},
   {name:'Independent',truncated:false,cells:[{cell:'A1',text:'EBITDA'},{cell:'B1',text:'200'}]}
  ]};
  const result=intake.analyzeXlsxPreview(preview);
  assert.equal(result.status,'PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW');
  assert.equal(result.truncated,true);
  assert.equal(result.candidateCount,1);
  assert.equal(result.candidates[0].sheetIndex,2);
  assert.equal(result.candidates[0].valueCells[0].rawValue,'200');
  assert.equal(result.candidates[0].eligibleForFinancialEvidence,false);
 }
});
test('the same cell address in distinct worksheets is not a duplicate',()=>{
 const result=intake.analyzeXlsxPreview({status:'LOCAL_XLSX_CONTENT_PREVIEW_UNVERIFIED',sheets:[
  {name:'A',truncated:false,cells:[{cell:'A1',text:'EBITDA'},{cell:'B1',text:'100'}]},
  {name:'B',truncated:false,cells:[{cell:'A1',text:'EBITDA'},{cell:'B1',text:'200'}]}
 ]});
 assert.equal(result.status,'CANDIDATES_FOR_MANUAL_REVIEW');
 assert.equal(result.candidateCount,2);
 assert.deepEqual(result.candidates.map(c=>c.sheetIndex),[1,2]);
});

test('XLSX candidate cap only marks partial when a further candidate exists',()=>{
 for(const [count,extra,partial] of [[399,false,false],[400,false,false],[400,true,false],[401,false,true]]){
  const cells=Array.from({length:count},(_,i)=>[
   {cell:'A'+(i+1),text:'EBITDA'},{cell:'B'+(i+1),text:'100'}
  ]).flat();
  if(extra)cells.push({cell:'A'+(count+1),text:'plain'},{cell:'B'+(count+1),text:'100'});
  const result=intake.analyzeXlsxPreview({status:'LOCAL_XLSX_CONTENT_PREVIEW_UNVERIFIED',sheets:[{name:'Notes',cells}]});
  assert.equal(result.candidateCount,Math.min(count,400));
  assert.equal(result.truncated,partial);
  assert.equal(result.status,partial?'PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW':'CANDIDATES_FOR_MANUAL_REVIEW');
 }
});
