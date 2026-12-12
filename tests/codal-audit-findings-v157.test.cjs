'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const findings=require('../codal-audit-findings-v157.js');
const reportText=fs.readFileSync(path.join(__dirname,'fixtures/codal-review-v156.ocr.txt'),'utf8');
const auditReport={
 reportType:'LIMITED_REVIEW',conclusion:'QUALIFIED',auditOpinionExpressed:false,
 confidenceGate:'PASS',ocrCoverageComplete:true
};
test('actual Vonoovin OCR excerpt yields five separately structured findings without inventing amounts or paragraph numbers',()=>{
 const result=findings.analyze({text:reportText,auditReport});
 assert.equal(result.status,'STRUCTURED_FINDINGS_UNVERIFIED');
 assert.equal(result.reportType,'LIMITED_REVIEW');
 assert.equal(result.assuranceConclusion,'QUALIFIED');
 assert.equal(result.findingCount,5);
 assert.deepEqual(result.findings.map(x=>x.id),[
  'TAX_CONTINGENCY','FINANCIAL_STATEMENT_PRESENTATION','INVESTMENT_EVIDENCE_LIMITATION',
  'NATIONAL_DEVELOPMENT_FUND_RECONCILIATION','FOREIGN_BROKER_RECEIVABLES'
 ]);
 for(const item of result.findings){
  assert.equal(item.status,'TEXT_MATCHED_UNVERIFIED');
  assert.equal(item.paragraphReferenceStatus,'NOT_PRESENT_IN_EXTRACT');
  assert.equal(item.paragraphReferences.length,0);
  assert.equal(item.disclosedAmounts.length,0);
  assert.equal(item.amountStatus,'NOT_STATED_IN_EXTRACT');
  assert.equal(item.financialImpact,'NOT_QUANTIFIABLE_FROM_EXTRACT');
  assert.equal(item.materiality,'NOT_ASSESSED');
  assert.equal(item.resolvedStatus,'NOT_ESTABLISHED_FROM_EXTRACT');
  assert.ok(item.candidateMetrics.length>0,'each matched finding should expose conservative financial-row search suggestions');
 }
 assert.equal(result.conclusionReferences.detected,true);
 assert.deepEqual(result.conclusionReferences.explicitParagraphs,[3,4]);
 assert.deepEqual(result.conclusionReferences.possibleAdjustmentRange,[5,7]);
 assert.equal(result.conclusionReferences.mappingToFindings,'NOT_ESTABLISHED');
 assert.equal(result.entryGateEffect,'BLOCKED_BY_LIMITED_REVIEW');
 assert.equal(result.originVerified,false);
 assert.equal(result.figuresVerified,false);
 assert.equal(result.tradingSignalsEnabled,false);
});

test('metadata title claiming audited cannot override limited-review wording in the report body',()=>{
 const result=findings.analyze({text:'گزارش بررسی اجمالی حسابرس مستقل؛ نتیجه‌گیری مشروط',
  auditReport:{reportType:'LIMITED_REVIEW',conclusion:'QUALIFIED',metadataConflict:true,
   auditOpinionExpressed:false,confidenceGate:'PASS',ocrCoverageComplete:true}});
 assert.equal(result.metadataConflict,true);
 assert.equal(result.reportType,'LIMITED_REVIEW');
 assert.equal(result.assuranceConclusion,'QUALIFIED');
 assert.equal(result.tradingSignalsEnabled,false);
});

test('source page and explicit paragraph references are preserved, never inferred',()=>{
 const result=findings.analyze({pageTexts:[
  {page:4,source:'PDF_TEXT_LAYER',text:'بند ۳ - بدهی مالیاتی مورد اعتراض، مبلغ ۱۲ میلیون ریال.'}
 ],auditReport});
 const item=result.findings.find(x=>x.id==='TAX_CONTINGENCY');
 assert.equal(item.evidence[0].sourcePage,4);
 assert.equal(item.evidence[0].paragraphReference,3);
 assert.deepEqual(item.paragraphReferences,[3]);
 assert.equal(item.disclosedAmounts.length,1);
 assert.equal(item.disclosedAmounts[0].value,12);
 assert.equal(item.disclosedAmounts[0].scale,'میلیون');
 assert.equal(item.disclosedAmounts[0].currency,'ریال');
 assert.equal(item.disclosedAmounts[0].normalizationStatus,'NOT_NORMALIZED');
});
test('qualified conclusion references are recorded but are not assigned to unnumbered findings',()=>{
 const result=findings.analyze({text:'نتیجه‌گیری مشروط: به استثنای آثار موارد مندرج در بندهای ۳ و ۴ و تعدیلات احتمالی بندهای ۵ الی ۷.'});
 assert.deepEqual(result.conclusionReferences.explicitParagraphs,[3,4]);
 assert.deepEqual(result.conclusionReferences.possibleAdjustmentRange,[5,7]);
 assert.equal(result.findings.length,0);
 assert.equal(result.conclusionReferences.mappingToFindings,'NOT_ESTABLISHED');
});
test('partial OCR coverage remains visible and blocks any impression of complete reading',()=>{
 const result=findings.analyze({text:reportText,auditReport:{...auditReport,ocrCoverageComplete:false}});
 assert.equal(result.textCoverage,'PARTIAL_OCR_COVERAGE');
 assert.equal(result.manualReviewRequired,true);
 assert.equal(result.tradingSignalsEnabled,false);
});
test('a report with no recognized issue returns no findings rather than fabricated clean assurance',()=>{
 const result=findings.analyze({text:'صورت‌های مالی شرکت برای دوره شش ماهه'});
 assert.equal(result.status,'NO_STRUCTURED_FINDINGS');
 assert.equal(result.findingCount,0);
 assert.equal(result.reportType,'UNDETERMINED');
 assert.equal(result.materialityAssessed,false);
 assert.equal(result.manualReviewRequired,true);
});
test('page coverage is not claimed unless page count and extracted page numbers support it',()=>{
 const result=findings.analyze({pageTexts:[
  {page:1,text:'گزارش بررسی اجمالی حسابرس مستقل'},
  {page:2,text:'مبانی نتیجه‌گیری مشروط'}
 ],pageCount:5});
 assert.equal(result.textCoverage,'PARTIAL_OR_UNCONFIRMED');
});
test('module is safe to load in browser and is wired after local OCR without network or storage access',()=>{
 const js=fs.readFileSync(path.join(__dirname,'..','codal-audit-findings-v157.js'),'utf8');
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 const sw=fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8');
 const ocr=fs.readFileSync(path.join(__dirname,'..','codal-pdf-ocr-v156.js'),'utf8');
 assert.doesNotMatch(js,/localStorage|sessionStorage|XMLHttpRequest|sendBeacon|fetch\(/);
 assert.ok(html.includes('codal-audit-findings-v157.js?v=157.0'));
 assert.ok(sw.includes('codal-audit-findings-v157.js?v=157.0'));
 assert.ok(ocr.includes('SahambanCodalAuditFindingsV157?.analyze'));
 assert.ok(ocr.includes('اثر مالی و اهمیت: هنوز قابل کمی‌سازی یا تعیین نیست.'));
 assert.ok(html.indexOf('codal-pdf-ocr-v156.js?v=156.1')<html.indexOf('codal-audit-findings-v157.js?v=157.0'));
 assert.ok(html.indexOf('codal-audit-findings-v157.js?v=157.0')<html.indexOf('codal-audit-review-v159.js?v=159.0'));
});
