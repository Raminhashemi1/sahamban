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
test('unnumbered OCR excerpt yields five findings without inventing paragraph numbers or amounts',()=>{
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
test('actual Vonoovin numbered basis paragraphs 3-7 remain linked across page breaks and map to qualified-conclusion references',()=>{
 const pageTexts=[
  {page:3,source:'PDF_TEXT_LAYER',text:'مبانی نتیجه‌گیری مشروط\n۳ - طبق یادداشت توضیحی ۴۲-۴ مازاد مورد مطالبه سازمان امور مالیاتی نسبت به مبالغ پرداختی و پرداختنی بابت مالیات عملکرد سال‌ها بدهی مالیاتی بانک است.'},
  {page:4,source:'PDF_TEXT_LAYER',text:'ادامه بند ۳؛ با توجه به موارد بالا و رویه‌های سازمان امور مالیاتی، احتساب بدهی مالیاتی بیشتر در حساب‌ها ضروری است.\n۴ - الزامات استانداردهای حسابداری درخصوص نحوه ارائه و افشای صورت‌های مالی تلفیقی و جداگانه رعایت نگردیده است.'},
  {page:5,source:'PDF_TEXT_LAYER',text:'۵- سرفصل سرمایه‌گذاری در سهام و سایر اوراق بهادار بانک شامل سرمایه‌گذاری در بانک تعاون اسلامی عراق است؛ امکان کسب شواهد حسابرسی کافی و مناسب میسر نشده و صورت‌های مالی حسابرسی‌شده شرکت‌های وابسته ارائه نشده است.\n۶- صورت‌تطبیق حساب‌های فی‌مابین با صندوق توسعه ملی و بدهی به بانک‌ها و مؤسسات اعتباری غیربانکی ارائه نشده است؛ تأییدیه واحد حقوقی دریافت نگردیده است.\n۷- سرفصل سایر دریافتنی‌ها از کارگزاران خارجی شامل مانده نقد ارزی است.'},
  {page:6,source:'PDF_TEXT_LAYER',text:'ادامه بند ۷؛ صورت‌ریز اقلام، قراردادها و صورت‌تطبیق حساب‌ها با کارگزاران خارجی ارائه نشده است.\nنتیجه‌گیری مشروط\n۸ - براساس بررسی اجمالی انجام‌شده، به‌استثنای آثار موارد مندرج در بندهای ۳ و ۴ و تعدیلات احتمالی ناشی از محدودیت‌های بندهای ۵ الی ۷.'}
 ];
 const result=findings.analyze({pageTexts,pageCount:192,auditReport});
 assert.equal(result.basisSectionDetected,true);
 assert.deepEqual(result.basisParagraphs.map(x=>x.number),[3,4,5,6,7]);
 assert.deepEqual(result.basisParagraphs[0].sourcePages,[3,4]);
 assert.deepEqual(result.basisParagraphs[4].sourcePages,[5,6]);
 assert.deepEqual(result.conclusionParagraphs.map(x=>x.number),[8]);
 assert.deepEqual(result.findings.map(x=>x.paragraphReferences),[[3],[4],[5],[6],[7]]);
 assert.ok(result.findings.every(x=>x.evidence.some(e=>e.paragraphExcerpt&&e.paragraphExcerpt.length>0)));
 assert.ok(result.findings.every(x=>x.evidence.every(e=>Array.isArray(e.paragraphSourcePages))));
 assert.deepEqual(result.findings.map(x=>x.paragraphReferences),[[3],[4],[5],[6],[7]]);
 assert.deepEqual(result.conclusionReferences.explicitParagraphs,[3,4]);
 assert.deepEqual(result.conclusionReferences.possibleAdjustmentRange,[5,7]);
 assert.equal(result.conclusionReferences.mappingToFindings,'EXPLICIT_NUMBERED_PARAGRAPH_CONTEXT_MATCH');
 assert.deepEqual(result.conclusionReferences.findingMapping,[
  {paragraph:3,findingIds:['TAX_CONTINGENCY']},
  {paragraph:4,findingIds:['FINANCIAL_STATEMENT_PRESENTATION']},
  {paragraph:5,findingIds:['INVESTMENT_EVIDENCE_LIMITATION']},
  {paragraph:6,findingIds:['NATIONAL_DEVELOPMENT_FUND_RECONCILIATION']},
  {paragraph:7,findingIds:['FOREIGN_BROKER_RECEIVABLES']}
 ]);
 assert.equal(result.textCoverage,'PARTIAL_OR_UNCONFIRMED');
 assert.equal(result.entryGateEffect,'BLOCKED_BY_LIMITED_REVIEW');
 assert.equal(result.tradingSignalsEnabled,false);
});

test('high-resolution Tesseract reference OCR from the original Vonoovin PDF maps all five qualified-basis paragraphs',()=>{
 const raw=fs.readFileSync(path.join(__dirname,'fixtures/vonoovin-auditor-report-pages-3-6-tesseract5.txt'),'utf8');
 // Independent Tesseract 5.3 reference mean confidences at 240 dpi; not the app's Tesseract.js gate.
 const confidence={3:80.7,4:83.5,5:82.1,6:82.2};
 const pageTexts=[...raw.matchAll(/\[\[PDF_PAGE=(\d+)\]\]\s*([\s\S]*?)(?=\[\[PDF_PAGE=\d+\]\]|$)/g)]
  .map(match=>({page:Number(match[1]),source:'LOCAL_TESSERACT_REFERENCE',confidence:confidence[Number(match[1])],text:match[2].trim()}));
 assert.deepEqual(pageTexts.map(x=>x.page),[3,4,5,6]);
 const result=findings.analyze({pageTexts,pageCount:192,auditReport});
 assert.deepEqual(result.basisParagraphs.map(x=>x.number),[3,4,5,6,7]);
 assert.deepEqual(result.basisParagraphs[0].sourcePages,[3,4]);
 assert.deepEqual(result.basisParagraphs[4].sourcePages,[5,6]);
 assert.deepEqual(result.conclusionParagraphs.map(x=>x.number),[8]);
 assert.deepEqual(result.findings.map(x=>x.paragraphReferences),[[3],[4],[5],[6],[7]]);
 assert.equal(result.conclusionReferences.mappingToFindings,'EXPLICIT_NUMBERED_PARAGRAPH_CONTEXT_MATCH');
 assert.equal(result.textCoverage,'PARTIAL_OR_UNCONFIRMED');
 assert.equal(result.entryGateEffect,'BLOCKED_BY_LIMITED_REVIEW');
 assert.equal(result.tradingSignalsEnabled,false);
});

test('numbered clauses in other report sections are not assigned to qualified-basis paragraphs',()=>{
 const result=findings.analyze({pageTexts:[
  {page:7,source:'PDF_TEXT_LAYER',text:'سایر اطلاعات\n۳ - سازمان امور مالیاتی در گزارش تفسیری مدیریت مورد اشاره قرار گرفته است.'}
 ],auditReport});
 const item=result.findings.find(x=>x.id==='TAX_CONTINGENCY');
 assert.equal(result.basisParagraphs.length,0);
 assert.deepEqual(item.paragraphReferences,[]);
 assert.equal(item.paragraphReferenceStatus,'NOT_PRESENT_IN_EXTRACT');
});

test('low OCR confidence blocks paragraph-to-finding mapping even when numbered text is detected',()=>{
 const result=findings.analyze({pageTexts:[
  {page:3,source:'LOCAL_PERSIAN_OCR',confidence:30,text:'مبانی نتیجه‌گیری مشروط\n۳ - مازاد مورد مطالبه سازمان امور مالیاتی و بدهی مالیاتی بانک.'},
  {page:6,source:'LOCAL_PERSIAN_OCR',confidence:30,text:'نتیجه‌گیری مشروط\n۸ - به‌استثنای آثار موارد مندرج در بندهای ۳ و ۴ و تعدیلات احتمالی بندهای ۵ الی ۷.'}
 ],pageCount:192,auditReport:{...auditReport,confidenceGate:'LOW_CONFIDENCE'}});
 assert.deepEqual(result.basisParagraphs.map(x=>x.number),[3]);
 assert.equal(result.conclusionReferences.detected,true);
 assert.equal(result.conclusionReferences.mappingToFindings,'BLOCKED_BY_OCR_CONFIDENCE_OR_COVERAGE');
 assert.equal(result.tradingSignalsEnabled,false);
});

test('missing PDF pages reset paragraph context so a later unnumbered finding is not misattributed',()=>{
 const result=findings.analyze({pageTexts:[
  {page:3,source:'PDF_TEXT_LAYER',text:'مبانی نتیجه‌گیری مشروط\n۳ - مازاد مورد مطالبه سازمان امور مالیاتی و بدهی مالیاتی بانک.'},
  {page:5,source:'PDF_TEXT_LAYER',text:'سرمایه‌گذاری در بانک تعاون اسلامی عراق؛ امکان کسب شواهد حسابرسی کافی و مناسب میسر نشده است.'},
  {page:6,source:'PDF_TEXT_LAYER',text:'نتیجه‌گیری مشروط\n۸ - به‌استثنای آثار موارد مندرج در بندهای ۳ و ۴ و تعدیلات احتمالی بندهای ۵ الی ۷.'}
 ],pageCount:192,auditReport});
 const investment=result.findings.find(x=>x.id==='INVESTMENT_EVIDENCE_LIMITATION');
 assert.deepEqual(investment.paragraphReferences,[]);
 assert.deepEqual(result.basisParagraphs.map(x=>x.number),[3]);
 assert.equal(result.conclusionReferences.mappingToFindings,'PARTIAL_NUMBERED_PARAGRAPH_CONTEXT_MATCH');
});

test('qualified conclusion references are recorded but are not assigned to unnumbered findings',()=>{
 const result=findings.analyze({text:'نتیجه‌گیری مشروط: به استثنای آثار موارد مندرج در بندهای ۳ و ۴ و تعدیلات احتمالی بندهای ۵ الی ۷.'});
 assert.deepEqual(result.conclusionReferences.explicitParagraphs,[3,4]);
 assert.deepEqual(result.conclusionReferences.possibleAdjustmentRange,[5,7]);
 assert.equal(result.findings.length,0);
 assert.equal(result.conclusionReferences.mappingToFindings,'BLOCKED_BY_OCR_CONFIDENCE_OR_COVERAGE');
});
test('missing OCR confidence or coverage metadata fails closed for paragraph mapping',()=>{
 const pageTexts=[
  {page:3,source:'PDF_TEXT_LAYER',text:'مبانی نتیجه‌گیری مشروط\\n۳ - مازاد مورد مطالبه سازمان امور مالیاتی و بدهی مالیاتی بانک.'},
  {page:6,source:'PDF_TEXT_LAYER',text:'نتیجه‌گیری مشروط\\n۸ - به‌استثنای آثار موارد مندرج در بندهای ۳ و ۴ و تعدیلات احتمالی بندهای ۵ الی ۷.'}
 ];
 for(const incompleteAuditReport of [
  null,
  {confidenceGate:'PASS'},
  {ocrCoverageComplete:true},
  {confidenceGate:'UNKNOWN',ocrCoverageComplete:true},
  {confidenceGate:'PASS',ocrCoverageComplete:false}
 ]){
  const result=findings.analyze({pageTexts,pageCount:192,auditReport:incompleteAuditReport});
  assert.equal(result.conclusionReferences.mappingToFindings,'BLOCKED_BY_OCR_CONFIDENCE_OR_COVERAGE');
  assert.equal(result.tradingSignalsEnabled,false);
 }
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
test('page coverage requires the exact 1..pageCount set and rejects gaps masked by out-of-range pages',()=>{
 const gap=findings.analyze({pageTexts:[
  {page:2,text:'صفحه دوم گزارش'},
  {page:3,text:'صفحه سوم گزارش'}
 ],pageCount:2});
 assert.equal(gap.textCoverage,'PARTIAL_OR_UNCONFIRMED');
 const extra=findings.analyze({pageTexts:[
  {page:1,text:'صفحه اول گزارش'},
  {page:2,text:'صفحه دوم گزارش'},
  {page:3,text:'صفحه اضافی'}
 ],pageCount:2});
 assert.equal(extra.textCoverage,'PARTIAL_OR_UNCONFIRMED');
 const complete=findings.analyze({pageTexts:[
  {page:1,text:'گزارش بررسی اجمالی حسابرس مستقل'},
  {page:2,text:'مبانی نتیجه‌گیری مشروط'}
 ],pageCount:2});
 assert.equal(complete.textCoverage,'ALL_PAGES_HAVE_EXTRACTED_TEXT');
});
test('module is safe to load in browser and is wired after local OCR without network or storage access',()=>{
 const js=fs.readFileSync(path.join(__dirname,'..','codal-audit-findings-v157.js'),'utf8');
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 const sw=fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8');
 const ocr=fs.readFileSync(path.join(__dirname,'..','codal-pdf-ocr-v156.js'),'utf8');
 assert.doesNotMatch(js,/localStorage|sessionStorage|XMLHttpRequest|sendBeacon|fetch\(/);
 assert.ok(html.includes('codal-audit-findings-v157.js?v=157.2'));
 assert.ok(sw.includes('codal-audit-findings-v157.js?v=157.2'));
 assert.ok(ocr.includes('SahambanCodalAuditFindingsV157?.analyze'));
 assert.ok(ocr.includes('بندهای مبانی نتیجه‌گیری مشروط'));
 assert.ok(ocr.includes('finding.paragraphReferences'));
 assert.ok(ocr.includes('BLOCKED_BY_OCR_CONFIDENCE_OR_COVERAGE'));
 assert.ok(ocr.includes('اثر مالی و اهمیت: هنوز قابل کمی‌سازی یا تعیین نیست.'));
 assert.ok(html.indexOf('codal-pdf-ocr-v156.js?v=156.5')<html.indexOf('codal-audit-findings-v157.js?v=157.2'));
 assert.ok(html.indexOf('codal-audit-findings-v157.js?v=157.2')<html.indexOf('codal-audit-review-v159.js?v=159.17'));
});
