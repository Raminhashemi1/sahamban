'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const review=require('../codal-audit-review-v159.js');
const current=()=>({
 schema:'sahamban.codal.audit-findings.v157',status:'STRUCTURED_FINDINGS_UNVERIFIED',
 reportType:'LIMITED_REVIEW',assuranceConclusion:'QUALIFIED',
 filingIdentity:{symbol:'ونوین',tracingNo:'۱۲۳۴۵',published:'۱۴۰۵/۰۸/۱۲'},
 documentSha256:'a'.repeat(64),pageCount:272,financialDocumentStatus:'LOCAL_ROW_REFERENCES_UNVERIFIED',financialRows:[{metric:'net_income',amount:'1234',unit:'MILLION_IRR',sourcePage:5,sourceRow:'سود خالص'}],financialDocumentIdentity:{symbol:'ونوین',tracingNo:'12345',published:'1405/08/12',sha256:'b'.repeat(64)},findingCount:2,
 findings:[{id:'TAX_CONTINGENCY'},{id:'FOREIGN_BROKER_RECEIVABLES'}]
});
const entry=(findingId,disposition='RESOLVED_WITH_EVIDENCE')=>({
 findingId,disposition,financialRows:'دریافتنی‌ها، صفحه ۱۸، ردیف ۴',
 impactChannels:'دارایی و سود',
 impactAssessment:'اثر با ردیف صورت مالی تطبیق شد؛ مبلغ جداگانه ثبت شده است.',
 amountText:'۱۲۵۰۰',amountUnitCurrency:'میلیون ریال',
 evidenceReference:'یادداشت ۱۲ صورت مالی، صفحه ۱۸، تأییدیه شماره ۴',
 reviewerNote:'اصل گزارش و یادداشت مربوط تطبیق شد.',
 reviewedAt:'2026-12-12T18:00:00.000Z'
});
test('review package is tied to exact symbol, tracing number, publication date, audit PDF hash and separate Excel hash',()=>{
 const f=current(),pkg=review.createPackage(f,[entry('TAX_CONTINGENCY'),entry('FOREIGN_BROKER_RECEIVABLES')],null,'PDF و Excel هر دو از اطلاعیه با شماره رهگیری ۱۲۳۴۵ هستند.');
 assert.equal(review.validatePackage(pkg,f).valid,true);
 assert.equal(review.validatePackage(pkg,f).complete,false,'finding dispositions alone cannot complete a review without full-page coverage');
 const fullyRead=review.createPackage(f,[entry('TAX_CONTINGENCY'),entry('FOREIGN_BROKER_RECEIVABLES')],{
  disposition:'FULL_REPORT_READ_WITH_FINDINGS',pagesReviewed:'۱ تا ۲۷۲',
  evidenceReference:'اصل گزارش PDF، صفحات ۱ تا ۲۷۲',
  reviewerNote:'تمام صفحات گزارش مطالعه شد و یافته‌ها به‌صورت جداگانه بررسی شدند.',
  reviewedAt:'2026-12-12T18:00:00.000Z'
 },'PDF و Excel هر دو از اطلاعیه با شماره رهگیری ۱۲۳۴۵ هستند.');
 assert.equal(review.validatePackage(fullyRead,f).complete,true);
 const wrongPageCount={...fullyRead,pageCount:271};
 assert.equal(review.validatePackage(wrongPageCount,f).valid,false);
 const wrongHash={...pkg,identity:{...pkg.identity,auditReportSha256:'b'.repeat(64)}};
 const wrongDate={...pkg,identity:{...pkg.identity,published:'1405/08/11'}};
 const wrongExcel={...pkg,financialDocumentIdentity:{...pkg.financialDocumentIdentity,sha256:'c'.repeat(64)}};
 assert.equal(review.validatePackage(wrongHash,f).reason,'REVIEW_PACKAGE_IDENTITY_OR_SCHEMA_MISMATCH');
 assert.equal(review.validatePackage(wrongDate,f).reason,'REVIEW_PACKAGE_IDENTITY_OR_SCHEMA_MISMATCH');
 assert.equal(review.validatePackage(wrongExcel,f).reason,'REVIEW_PACKAGE_IDENTITY_OR_SCHEMA_MISMATCH');
});
test('a different issuer, tracing number, Excel identity, or finding set is rejected',()=>{
 const f=current(),pkg=review.createPackage(f,[entry('TAX_CONTINGENCY'),entry('FOREIGN_BROKER_RECEIVABLES')],null,'PDF و Excel هر دو از اطلاعیه با شماره رهگیری ۱۲۳۴۵ هستند.');
 for(const changed of [
  {...f,filingIdentity:{...f.filingIdentity,symbol:'فولاد'}},
  {...f,filingIdentity:{...f.filingIdentity,tracingNo:'99999'}},
  {...f,financialDocumentIdentity:{...f.financialDocumentIdentity,tracingNo:'99999'}},
  {...f,findings:[{id:'TAX_CONTINGENCY'}],findingCount:1}
 ])assert.equal(review.validatePackage(pkg,changed).valid,false);
});
test('unresolved items can be documented but cannot be misrepresented as resolved',()=>{
 const f=current(),unresolved=entry('TAX_CONTINGENCY','UNRESOLVED');
 unresolved.evidenceReference='';unresolved.impactAssessment='اثر هنوز روشن نیست';
 const pkg=review.createPackage(f,[unresolved],null,'هر دو پیوست متعلق به یک اطلاعیه هستند.');
 assert.equal(review.validatePackage(pkg,f).valid,true);
 assert.equal(review.validatePackage(pkg,f).complete,false);
 assert.equal(review.validatePackage(pkg,f).unresolvedCount,2);
});
test('resolved and not-applicable dispositions require a specific evidence reference and impact assessment',()=>{
 const f=current(),bad=entry('TAX_CONTINGENCY');
 bad.evidenceReference='';
 const pkg=review.createPackage(f,[bad,entry('FOREIGN_BROKER_RECEIVABLES')],null,'هر دو پیوست متعلق به یک اطلاعیه هستند.');
 assert.equal(review.validatePackage(pkg,f).reason,'INVALID_OR_INCOMPLETE_FINDING_REVIEW');
});
test('amounts without an explicit unit and currency are rejected',()=>{
 const f=current(),bad=entry('TAX_CONTINGENCY');bad.amountUnitCurrency='';
 const pkg=review.createPackage(f,[bad,entry('FOREIGN_BROKER_RECEIVABLES')],null,'هر دو پیوست متعلق به یک اطلاعیه هستند.');
 assert.equal(review.validatePackage(pkg,f).valid,false);
});
test('no detected findings still requires explicit human review of the complete report',()=>{
 const f={...current(),status:'NO_STRUCTURED_FINDINGS',findingCount:0,findings:[]};
 const incomplete=review.createPackage(f,[],null,'هر دو پیوست متعلق به یک اطلاعیه هستند.');
 const incompleteValidation=review.validatePackage(incomplete,f);
 assert.equal(incompleteValidation.valid,true);
 assert.equal(incompleteValidation.complete,false);
 const partial=review.createPackage(f,[],{
  disposition:'FULL_REPORT_READ_NO_MATCHED_FINDINGS',pagesReviewed:'۱ تا ۲۷۱',
  evidenceReference:'اصل گزارش PDF، نسخه منتخب',reviewerNote:'بخش عمده گزارش مطالعه شد.',
  reviewedAt:'2026-12-12T18:00:00.000Z'
 },'هر دو پیوست متعلق به یک اطلاعیه هستند.');
 assert.equal(review.validatePackage(partial,f).complete,false);
 const complete=review.createPackage(f,[],{
  disposition:'FULL_REPORT_READ_NO_MATCHED_FINDINGS',pagesReviewed:'صفحات ۱ تا ۲۷۲',
  evidenceReference:'اصل گزارش PDF، نسخه منتخب',reviewerNote:'تمام ۲۷۲ صفحه مطالعه شد.',
  reviewedAt:'2026-12-12T18:00:00.000Z'
 },'هر دو پیوست متعلق به یک اطلاعیه هستند.');
 assert.equal(review.validatePackage(complete,f).valid,true);
 assert.equal(review.validatePackage(complete,f).complete,true);
});

test('financial XLSX row packet must match the audit PDF notice identity and carry a separate valid hash',()=>{
 const f=current(),packet={schema:'sahamban.codal.row-audit.v1',status:'LOCAL_ROW_REFERENCES_UNVERIFIED',
  document:{symbol:'ونوین',tracingNo:'۱۲۳۴۵',publicationDate:'۱۴۰۵/۰۸/۱۲ ۱۰:۳۰:۰۰',sha256:'b'.repeat(64),format:'XLSX_ZIP_CONTAINER_UNINSPECTED'},
  fields:[{metric:'net_income',amount:1234,unit:'MILLION_IRR',sourcePage:5,sourceRow:'سود خالص'}]};
 const valid=review.validateFinancialPacket(packet,f);
 assert.equal(valid.valid,true);
 assert.equal(valid.identity.sha256,'b'.repeat(64));
 assert.equal(valid.rows[0].sourceRow,'سود خالص');
 const mismatch={...packet,document:{...packet.document,tracingNo:'99999'}};
 assert.equal(review.validateFinancialPacket(mismatch,f).valid,false);
 const htmlXls={...packet,document:{...packet.document,format:'HTML_XLS_COMPAT_UNINSPECTED'}};
 const htmlValid=review.validateFinancialPacket(htmlXls,f);
 assert.equal(htmlValid.valid,true);
 assert.equal(htmlValid.identity.sha256,'b'.repeat(64));
});


test('financial packet rejects duplicate metrics, unknown metrics and unsafe row references',()=>{
 const f=current(),base={schema:'sahamban.codal.row-audit.v1',status:'LOCAL_ROW_REFERENCES_UNVERIFIED',
  document:{symbol:'ونوین',tracingNo:'۱۲۳۴۵',publicationDate:'۱۴۰۵/۰۸/۱۲',sha256:'b'.repeat(64),format:'XLSX_ZIP_CONTAINER_UNINSPECTED'},
  fields:[{metric:'net_income',amount:1234,unit:'MILLION_IRR',sourcePage:5,sourceRow:'سود خالص'}]};
 const duplicate={...base,fields:[...base.fields,{...base.fields[0]}]};
 const unknown={...base,fields:[{...base.fields[0],metric:'tax_liability'}]};
 const unsafe={...base,fields:[{...base.fields[0],sourceRow:'سود خالص\u0000<script>'}]};
 for(const packet of [duplicate,unknown,unsafe])assert.equal(review.validateFinancialPacket(packet,f).valid,false);
});


test('structured finding-to-row links preserve paragraph and exact Excel source references',()=>{
 const f=current();
 f.findings=[{id:'TAX_CONTINGENCY',candidateMetrics:['net_income'],paragraphReferences:[3],evidence:[{paragraphReference:3,sourcePage:4}]}];
 const row={metric:'net_income',amount:'1234',unit:'MILLION_IRR',sourcePage:5,sourceRow:'سود خالص'};
 const linked=entry('TAX_CONTINGENCY');
 linked.sourceParagraphs=[3];
 linked.financialRowLinks=[{...row}];
 assert.equal(review.validateEntry(linked,'TAX_CONTINGENCY',f.findings[0],f),true);
 const pkg=review.createPackage(f,[linked],null,'PDF و Excel متعلق به یک اطلاعیه هستند.');
 assert.equal(review.validatePackage(pkg,f).valid,true);
 for(const altered of [
  {...linked,sourceParagraphs:[4]},
  {...linked,financialRowLinks:[{...row,amount:'9999'}]},
  {...linked,financialRowLinks:[{...row,sourcePage:6}]},
  {...linked,financialRowLinks:[{...row,sourceRow:'ردیف جعلی'}]},
  {...linked,financialRowLinks:[{...row,metric:'total_assets'}]},
  {...linked,financialRowLinks:[{...row},{...row}]}
 ])assert.equal(review.validateEntry(altered,'TAX_CONTINGENCY',f.findings[0],f),false);
 const forgedPackage=review.createPackage(f,[{...linked,financialRowLinks:[{...row,amount:'9999'}]}],null,'PDF و Excel متعلق به یک اطلاعیه هستند.');
 assert.equal(review.validatePackage(forgedPackage,f).reason,'INVALID_OR_INCOMPLETE_FINDING_REVIEW');
});
test('paragraph reference helper uses only explicit positive paragraph numbers',()=>{
 assert.deepEqual(review.paragraphRefsOf({paragraphReferences:[3,4,0,-1,'5',3],evidence:[
  {paragraphReference:5},{paragraphReference:null},{paragraphReference:7}
 ]}),[3,4,5,7]);
});

test('human review module is local-only and does not use storage, network or portfolio APIs',()=>{
 const fs=require('node:fs'),source=fs.readFileSync(require('node:path').join(__dirname,'..','codal-audit-review-v159.js'),'utf8');
 assert.doesNotMatch(source,/localStorage|sessionStorage|indexedDB|XMLHttpRequest|sendBeacon|fetch\(/);
 assert.ok(source.includes('financialRowLinks'));
 assert.ok(source.includes('sourceParagraphs'));
 assert.ok(source.includes('اتصال ساختاریافته به این بند'));
 assert.ok(source.includes('paragraphRefsOf'));
 assert.doesNotMatch(source,/\b(?:portfolio|holdings|positions)\b/i);
});

test('review package never asserts CODAL origin, figure verification or trading permission',()=>{
 const f=current(),pkg=review.createPackage(f,[entry('TAX_CONTINGENCY'),entry('FOREIGN_BROKER_RECEIVABLES')],null,'هر دو پیوست متعلق به یک اطلاعیه هستند.');
 assert.equal(pkg.originVerified,undefined);
 assert.equal(pkg.figuresVerified,undefined);
 assert.equal(pkg.tradingSignalsEnabled,undefined);
 assert.ok(pkg.limitations.some(x=>x.includes('اصالت کدال')));
});


test('financial XLSX row packet preserves worksheet/cell locators and rejects incomplete or mixed locations',()=>{
 const f=current(),packet={schema:'sahamban.codal.row-audit.v1',status:'LOCAL_ROW_REFERENCES_UNVERIFIED',
  document:{symbol:'ونوین',tracingNo:'۱۲۳۴۵',publicationDate:'۱۴۰۵/۰۸/۱۲ ۱۰:۳۰:۰۰',sha256:'b'.repeat(64),format:'XLSX_ZIP_CONTAINER_UNINSPECTED'},
  fields:[{metric:'net_income',amount:1234,unit:'MILLION_IRR',sourceSheetIndex:2,sourceSheetName:'صورت مالی',sourceLabelCell:'A17',sourceValueCell:'D17',sourceRow:'سود خالص'}]};
 const valid=review.validateFinancialPacket(packet,f);
 assert.equal(valid.valid,true);
 assert.equal(valid.rows[0].sourceSheetIndex,2);
 assert.equal(valid.rows[0].sourceSheetName,'صورت مالی');
 assert.equal(valid.rows[0].sourceLabelCell,'A17');
 assert.equal(valid.rows[0].sourceValueCell,'D17');
 const incomplete={...packet,fields:[{...packet.fields[0],sourceValueCell:''}]};
 assert.equal(review.validateFinancialPacket(incomplete,f).valid,false);
 const crossRow={...packet,fields:[{...packet.fields[0],sourceValueCell:'D18'}]};
 assert.equal(review.validateFinancialPacket(crossRow,f).valid,false);
 const mixed={...packet,fields:[{...packet.fields[0],sourcePage:5}]};
 assert.equal(review.validateFinancialPacket(mixed,f).valid,false);
});

test('structured finding-to-row links preserve and verify exact XLSX worksheet/cell locators',()=>{
 const f=current();
 f.financialRows=[{metric:'net_income',amount:'1234',unit:'MILLION_IRR',sourceSheetIndex:2,sourceSheetName:'صورت مالی',sourceLabelCell:'A17',sourceValueCell:'D17',sourceRow:'سود خالص'}];
 f.findings=[{id:'TAX_CONTINGENCY',candidateMetrics:['net_income'],paragraphReferences:[3],evidence:[{paragraphReference:3,sourcePage:4}]}];
 const row={metric:'net_income',amount:'1234',unit:'MILLION_IRR',sourceSheetIndex:2,sourceSheetName:'صورت مالی',sourceLabelCell:'A17',sourceValueCell:'D17',sourceRow:'سود خالص'};
 const linked={...entry('TAX_CONTINGENCY'),financialRowLinks:[row]};
 assert.equal(review.validateEntry(linked,'TAX_CONTINGENCY',f.findings[0],f),true);
 assert.equal(review.validateEntry({...linked,financialRowLinks:[{...row,sourceValueCell:'E17'}]},'TAX_CONTINGENCY',f.findings[0],f),false);
 assert.equal(review.validateEntry({...linked,financialRowLinks:[{...row,sourceValueCell:'D18'}]},'TAX_CONTINGENCY',f.findings[0],f),false);
 assert.equal(review.validateEntry({...linked,financialRowLinks:[{...row,sourceSheetName:'صورت مالی تلفیقی'}]},'TAX_CONTINGENCY',f.findings[0],f),false);
});
test('audit review UI renders PDF page and XLSX worksheet/cell locators without losing either',()=>{
 const fs=require('node:fs'),source=fs.readFileSync(require('node:path').join(__dirname,'..','codal-audit-review-v159.js'),'utf8');
 assert.ok(source.includes('sourceLocationText'));
 assert.ok(source.includes('sourceSheetIndex'));
 assert.ok(source.includes('sourceValueCell'));
 assert.ok(source.includes('sameSourceLocation'));
});

test('financial packet rejects non-canonical page/sheet indices and impossible Excel coordinates',()=>{
 const f=current(),base={schema:'sahamban.codal.row-audit.v1',status:'LOCAL_ROW_REFERENCES_UNVERIFIED',
  document:{symbol:'ونوین',tracingNo:'۱۲۳۴۵',publicationDate:'۱۴۰۵/۰۸/۱۲ ۱۰:۳۰:۰۰',sha256:'b'.repeat(64),format:'XLSX_ZIP_CONTAINER_UNINSPECTED'},
  fields:[]};
 const row={metric:'net_income',amount:1234,unit:'MILLION_IRR',sourceSheetIndex:2,sourceSheetName:'صورت مالی',sourceLabelCell:'A17',sourceValueCell:'D17',sourceRow:'سود خالص'};
 for(const patch of [
  {sourceSheetIndex:'1e0'},
  {sourceSheetIndex:'02'},
  {sourceLabelCell:'XFE1'},
  {sourceValueCell:'A1048577'},
  {sourceLabelCell:'ZZZ1'}
 ]){
  assert.equal(review.validateFinancialPacket({...base,fields:[{...row,...patch}]},f).valid,false);
 }
 for(const sourcePage of ['1e0','01','0','100000']){
  const pageRow={metric:'net_income',amount:1234,unit:'MILLION_IRR',sourcePage,sourceRow:'سود خالص'};
  assert.equal(review.validateFinancialPacket({...base,fields:[pageRow]},f).valid,false);
 }
 const boundary={...row,sourceLabelCell:'XFD1048576',sourceValueCell:'A1048576'};
 assert.equal(review.validateFinancialPacket({...base,fields:[boundary]},f).valid,true);
});

test('financial packet accepts all five liquidity rows and preserves PDF and XLSX source locators',()=>{
 const f=current(),base={schema:'sahamban.codal.row-audit.v1',status:'LOCAL_ROW_REFERENCES_UNVERIFIED',
  document:{symbol:'ونوین',tracingNo:'۱۲۳۴۵',publicationDate:'۱۴۰۵/۰۸/۱۲',periodEnd:'۱۴۰۵/۰۶/۳۱',sha256:'b'.repeat(64),format:'XLSX_ZIP_CONTAINER_UNINSPECTED'},
  fields:[
   {metric:'current_assets',amount:'8000',unit:'MILLION_IRR',measurementDate:'۱۴۰۵/۰۶/۳۱',sourcePage:7,sourceRow:'جمع دارایی‌های جاری'},
   {metric:'current_liabilities',amount:'5000',unit:'MILLION_IRR',measurementDate:'۱۴۰۵/۰۶/۳۱',sourcePage:7,sourceRow:'جمع بدهی‌های جاری'},
   {metric:'inventories',amount:'1200',unit:'MILLION_IRR',measurementDate:'۱۴۰۵/۰۶/۳۱',sourcePage:8,sourceRow:'موجودی مواد و کالا'},
   {metric:'prepaid_expenses',amount:'300',unit:'MILLION_IRR',measurementDate:'۱۴۰۵/۰۶/۳۱',sourcePage:8,sourceRow:'پیش‌پرداخت‌ها'},
   {metric:'cash_and_cash_equivalents',amount:'900',unit:'MILLION_IRR',measurementDate:'۱۴۰۵/۰۶/۳۱',sourceSheetIndex:2,sourceSheetName:'ترازنامه',sourceLabelCell:'A21',sourceValueCell:'D21',sourceRow:'وجه نقد و معادل وجه نقد'}
  ]};
 const result=review.validateFinancialPacket(base,f);
 assert.equal(result.valid,true);
 assert.deepEqual(result.rows.map(row=>row.metric),[
  'current_assets','current_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents'
 ]);
 assert.deepEqual(result.rows.slice(0,4).map(row=>row.sourcePage),[7,7,8,8]);
 assert.deepEqual(
  {sheetIndex:result.rows[4].sourceSheetIndex,sheetName:result.rows[4].sourceSheetName,
   labelCell:result.rows[4].sourceLabelCell,valueCell:result.rows[4].sourceValueCell},
  {sheetIndex:2,sheetName:'ترازنامه',labelCell:'A21',valueCell:'D21'}
 );
 assert.equal(result.rows.every(row=>row.unit==='MILLION_IRR'),true);
});
test('liquidity rows cannot be mislabeled as share-count units in audit packet review',()=>{
 const f=current(),base={schema:'sahamban.codal.row-audit.v1',status:'LOCAL_ROW_REFERENCES_UNVERIFIED',
  document:{symbol:'ونوین',tracingNo:'۱۲۳۴۵',publicationDate:'۱۴۰۵/۰۸/۱۲',periodEnd:'۱۴۰۵/۰۶/۳۱',sha256:'b'.repeat(64),format:'XLSX_ZIP_CONTAINER_UNINSPECTED'},
  fields:[{metric:'current_assets',amount:'8000',unit:'SHARES',measurementDate:'۱۴۰۵/۰۶/۳۱',sourcePage:7,sourceRow:'جمع دارایی‌های جاری'}]};
 assert.equal(review.validateFinancialPacket(base,f).valid,false);
});


test('financial packet preserves opening-assets dates and signed PPE capex normalization metadata',()=>{
 const f=current(),packet={schema:'sahamban.codal.row-audit.v1',status:'LOCAL_ROW_REFERENCES_UNVERIFIED',
  document:{symbol:'ونوین',tracingNo:'۱۲۳۴۵',publicationDate:'۱۴۰۵/۰۸/۱۲',periodStart:'۱۴۰۵/۰۱/۰۱',
   sha256:'b'.repeat(64),format:'XLSX_ZIP_CONTAINER_UNINSPECTED'},
  fields:[
   {metric:'beginning_total_assets',amount:'10000',unit:'MILLION_IRR',sourcePage:3,sourceRow:'جمع دارایی‌ها ابتدای دوره',measurementDate:'۱۴۰۵/۰۱/۰۱'},
   {metric:'capital_expenditures_ppe',amount:'2500',unit:'MILLION_IRR',sourcePage:8,sourceRow:'خرید دارایی‌های ثابت مشهود',reportedAmount:-2500,signConvention:'OUTFLOW_POSITIVE'}
  ]};
 const result=review.validateFinancialPacket(packet,f);
 assert.equal(result.valid,true);
 assert.equal(result.rows[0].measurementDate,'14050101');
 assert.equal(result.rows[1].reportedAmount,'-2500');
 assert.equal(result.rows[1].signConvention,'OUTFLOW_POSITIVE');
 for(const bad of [
  {...packet,fields:[{...packet.fields[0],measurementDate:'۱۴۰۵/۰۱/۰۲'}]},
  {...packet,document:{...packet.document,periodStart:'۱۴۰۵/۰۱/۰۲'}},
  {...packet,fields:[{...packet.fields[0],amount:'0'}]},
  {...packet,fields:[{...packet.fields[1],reportedAmount:2400}]},
  {...packet,fields:[{...packet.fields[1],signConvention:'OUTFLOW_NEGATIVE'}]},
  {...packet,fields:[{...packet.fields[1],reportedAmount:undefined}]}
 ])assert.equal(review.validateFinancialPacket(bad,f).valid,false);
});

test('financial row links cannot alter opening-assets dates or PPE capex sign metadata',()=>{
 const f=current(),opening={metric:'beginning_total_assets',amount:'10000',unit:'MILLION_IRR',
  sourcePage:3,sourceRow:'جمع دارایی‌ها ابتدای دوره',measurementDate:'1405/01/01'},
 capex={metric:'capital_expenditures_ppe',amount:'2500',unit:'MILLION_IRR',
  sourcePage:8,sourceRow:'خرید دارایی‌های ثابت مشهود',reportedAmount:'-2500',signConvention:'OUTFLOW_POSITIVE'};
 f.financialRows=[opening,capex];
 const finding={id:'CASH_FLOW_QUALITY',candidateMetrics:['beginning_total_assets','capital_expenditures_ppe']};
 const valid={...entry('CASH_FLOW_QUALITY'),financialRowLinks:[{...opening},{...capex}]};
 assert.equal(review.validateEntry(valid,'CASH_FLOW_QUALITY',finding,f),true);
 for(const changed of [
  {...valid,financialRowLinks:[{...opening,measurementDate:'1405/01/02'},{...capex}]},
  {...valid,financialRowLinks:[{...opening},{...capex,reportedAmount:'-2400'}]},
  {...valid,financialRowLinks:[{...opening},{...capex,signConvention:'OUTFLOW_NEGATIVE'}]}
 ])assert.equal(review.validateEntry(changed,'CASH_FLOW_QUALITY',finding,f),false);
});

test('financial packet requires exact period-end dates for all closing balance-sheet rows',()=>{
 const f=current(),metrics=['total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents','equity','equity_attributable_to_parent','trade_receivables','trade_payables'];
 for(const metric of metrics){
  const packet={schema:'sahamban.codal.row-audit.v1',status:'LOCAL_ROW_REFERENCES_UNVERIFIED',
   document:{symbol:'ونوین',tracingNo:'۱۲۳۴۵',publicationDate:'۱۴۰۵/۰۸/۱۲',periodEnd:'۱۴۰۵/۰۶/۳۱',sha256:'b'.repeat(64),format:'XLSX_ZIP_CONTAINER_UNINSPECTED'},
   fields:[{metric,amount:'100',unit:'MILLION_IRR',measurementDate:'۱۴۰۵/۰۶/۳۱',sourcePage:7,sourceRow:'ردیف '+metric}]};
  assert.equal(review.validateFinancialPacket(packet,f).valid,true,metric);
  for(const measurementDate of [undefined,'۱۴۰۵/۰۶/۳۰']){
   const bad={...packet,fields:[{...packet.fields[0]}]};
   if(measurementDate===undefined)delete bad.fields[0].measurementDate;else bad.fields[0].measurementDate=measurementDate;
   assert.equal(review.validateFinancialPacket(bad,f).valid,false,metric+' '+measurementDate);
  }
 }
});
test('audit review accepts all 40 supported financial metrics within the 40-row packet bound',()=>{
 const f=current();
 const metrics=[
  'revenue','gross_profit','operating_profit','net_income','net_income_attributable_to_parent',
  'total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses',
  'cash_and_cash_equivalents','beginning_total_assets','beginning_equity','beginning_equity_attributable_to_parent','beginning_inventories','capital_expenditures_ppe','equity',
  'equity_attributable_to_parent','operating_cash_flow','investing_cash_flow','financing_cash_flow',
  'shares_outstanding','weighted_average_shares','cash_dividend_approved_total','dividend_eligible_shares','net_change_in_cash','exchange_rate_effect_on_cash','cost_of_revenue','trade_receivables','beginning_trade_receivables','trade_payables','beginning_trade_payables','finance_costs','profit_before_tax','income_tax_expense'
 ];
 const packet={schema:'sahamban.codal.row-audit.v1',status:'LOCAL_ROW_REFERENCES_UNVERIFIED',
  document:{symbol:'ونوین',tracingNo:'۱۲۳۴۵',publicationDate:'۱۴۰۵/۰۸/۱۲ ۱۰:۳۰:۰۰',
   periodStart:'۱۴۰۵/۰۱/۰۱',periodEnd:'۱۴۰۵/۰۶/۳۱',sha256:'b'.repeat(64),format:'XLSX_ZIP_CONTAINER_UNINSPECTED'},
  fields:metrics.map((metric,index)=>({
   metric,amount:metric==='income_tax_expense'?'150':['capital_expenditures_ppe','cost_of_revenue','finance_costs'].includes(metric)?'5':metric==='beginning_trade_receivables'?'100':metric==='trade_receivables'?'150':metric==='beginning_trade_payables'?'80':metric==='trade_payables'?'120':'10',
   unit:['shares_outstanding','weighted_average_shares','dividend_eligible_shares'].includes(metric)?'SHARES':'MILLION_IRR',
   sourcePage:2,sourceRow:'ردیف '+index,
   ...(metric==='capital_expenditures_ppe'?{reportedAmount:'-5',signConvention:'OUTFLOW_POSITIVE'}:{}),
   ...(['cost_of_revenue','finance_costs'].includes(metric)?{reportedAmount:'-5',signConvention:'EXPENSE_POSITIVE'}:{}),
   ...(metric==='income_tax_expense'?{reportedAmount:'-150',signConvention:'EXPENSE_POSITIVE_BENEFIT_NEGATIVE',reportedSignConvention:'EXPENSE_NEGATIVE_BENEFIT_POSITIVE'}:{}),
   ...(['beginning_total_assets','beginning_equity','beginning_equity_attributable_to_parent','beginning_trade_receivables','beginning_trade_payables','beginning_inventories'].includes(metric)?{measurementDate:'۱۴۰۵/۰۱/۰۱'}:{}),
   ...(['total_assets','total_liabilities','current_assets','current_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','inventories','prepaid_expenses','cash_and_cash_equivalents','equity','equity_attributable_to_parent','trade_receivables','trade_payables'].includes(metric)?{measurementDate:'۱۴۰۵/۰۶/۳۱'}:{})
  }))};
 const checked=review.validateFinancialPacket(packet,f);
 assert.equal(checked.valid,true);
 assert.equal(checked.rows.length,40);
 const oversized={...packet,fields:[...packet.fields,...packet.fields.slice(0,3)]};
 assert.equal(review.validateFinancialPacket(oversized,f).reason,'FINANCIAL_PACKET_NOT_LINKED_TO_SELECTED_AUDIT_NOTICE');
});

test('audit review preserves signed opening-equity amounts and exact period-start dates',()=>{
 const f=current(),packet={schema:'sahamban.codal.row-audit.v1',status:'LOCAL_ROW_REFERENCES_UNVERIFIED',
  document:{symbol:'ونوین',tracingNo:'۱۲۳۴۵',publicationDate:'۱۴۰۵/۰۸/۱۲',periodStart:'۱۴۰۵/۰۱/۰۱',
   sha256:'b'.repeat(64),format:'XLSX_ZIP_CONTAINER_UNINSPECTED'},
  fields:[{metric:'beginning_equity',amount:'-500',unit:'MILLION_IRR',sourcePage:7,
   sourceRow:'حقوق صاحبان سهام ابتدای دوره',measurementDate:'۱۴۰۵/۰۱/۰۱'}]};
 const checked=review.validateFinancialPacket(packet,f);
 assert.equal(checked.valid,true);
 assert.equal(checked.rows[0].amount,'-500');
 assert.equal(checked.rows[0].measurementDate,'14050101');
 const wrongDate={...packet,fields:[{...packet.fields[0],measurementDate:'۱۴۰۵/۰۱/۰۲'}]};
 assert.equal(review.validateFinancialPacket(wrongDate,f).valid,false);
});

test('audit finding links cannot change signed opening-equity amount or period-start source date',()=>{
 const f=current(),opening={metric:'beginning_equity',amount:'-500',unit:'MILLION_IRR',
  sourcePage:7,sourceRow:'حقوق صاحبان سهام ابتدای دوره',measurementDate:'1405/01/01'};
 f.financialRows=[opening];
 const finding={id:'BALANCE_SHEET',candidateMetrics:['beginning_equity']};
 const valid={...entry('BALANCE_SHEET'),financialRowLinks:[{...opening}]};
 assert.equal(review.validateEntry(valid,'BALANCE_SHEET',finding,f),true);
 assert.equal(review.validateEntry({...valid,financialRowLinks:[{...opening,measurementDate:'1405/01/02'}]},
  'BALANCE_SHEET',finding,f),false);
 assert.equal(review.validateEntry({...valid,financialRowLinks:[{...opening,amount:'-400'}]},
  'BALANCE_SHEET',finding,f),false);
});

test('declared financial statement basis survives row import and cannot be changed in a saved review',()=>{
 const f=current(),packet={schema:'sahamban.codal.row-audit.v1',status:'LOCAL_ROW_REFERENCES_UNVERIFIED',
  document:{symbol:'ونوین',tracingNo:'12345',publicationDate:'1405/08/12',sha256:'b'.repeat(64),format:'XLSX_ZIP_CONTAINER_UNINSPECTED',statementBasis:'STANDALONE'},
  fields:[{metric:'net_income',amount:1234,unit:'MILLION_IRR',sourcePage:5,sourceRow:'سود خالص'}]};
 const imported=review.validateFinancialPacket(packet,f);
 assert.equal(imported.valid,true);assert.equal(imported.identity.statementBasis,'STANDALONE');
 f.financialDocumentIdentity=imported.identity;f.financialRows=imported.rows;
 const pkg=review.createPackage(f,[],null,'fixture');
 assert.equal(review.validatePackage(pkg,f).valid,true);
 for(const statementBasis of ['CONSOLIDATED','UNKNOWN',undefined]){
  const altered={...f,financialDocumentIdentity:{...f.financialDocumentIdentity,statementBasis}};
  assert.equal(review.validatePackage(pkg,altered).valid,false);
 }
 for(const statementBasis of ['CONSOLIDATED','UNKNOWN']){
  const altered={...f,filingIdentity:{...f.filingIdentity,statementBasis}};
  assert.equal(review.validateFinancialPacket(packet,altered).valid,false);
 }
 assert.equal(review.validateFinancialPacket({...packet,document:{...packet.document,statementBasis:'INVALID'}},f).valid,false);
 const scoped={...f,filingIdentity:{...f.filingIdentity,statementBasis:'STANDALONE'}};
 assert.equal(review.validateFinancialPacket(packet,scoped).valid,true);
 const scopedPkg=review.createPackage(scoped,[],null,'fixture');
 assert.equal(scopedPkg.identity.statementBasis,'STANDALONE');
 assert.equal(review.validatePackage(scopedPkg,scoped).valid,true);
 assert.equal(review.validatePackage({...scopedPkg,identity:{...scopedPkg.identity,statementBasis:'CONSOLIDATED'}},scoped).valid,false);
});

test('audit row import and saved review reject a changed or removed declared legal issuer',()=>{
 const name='شرکت فولاد مبارکه اصفهان',sub='صندوق پژوهش فولاد مبارکه اصفهان';
 const f=current();
 Object.assign(f.filingIdentity,{issuerName:name,expectedIssuerName:name});
 const packet={schema:'sahamban.codal.row-audit.v1',status:'LOCAL_ROW_REFERENCES_UNVERIFIED',
  document:{symbol:'ونوین',tracingNo:'12345',publicationDate:'1405/08/12',sha256:'b'.repeat(64),format:'XLSX_ZIP_CONTAINER_UNINSPECTED',issuerName:'شرکت فولاد مباركه اصفهان',expectedIssuerName:name},
  fields:[{metric:'net_income',amount:1234,unit:'MILLION_IRR',sourcePage:5,sourceRow:'سود خالص'}]};
 const imported=review.validateFinancialPacket(packet,f);
 assert.equal(imported.valid,true);assert.equal(imported.identity.issuerName,name);
 f.financialDocumentIdentity=imported.identity;f.financialRows=imported.rows;
 const pkg=review.createPackage(f,[],null,'fixture');
 assert.equal(pkg.identity.issuerName,name);assert.equal(review.validatePackage(pkg,f).valid,true);
 for(const issuerName of [sub,undefined,'']){
  assert.equal(review.validateFinancialPacket({...packet,document:{...packet.document,issuerName}},f).valid,false);
  assert.equal(review.validatePackage({...pkg,identity:{...pkg.identity,issuerName}},f).valid,false);
  assert.equal(review.validatePackage({...pkg,financialDocumentIdentity:{...pkg.financialDocumentIdentity,issuerName}},f).valid,false);
 }
 assert.equal(review.validatePackage({...pkg,identity:{...pkg.identity,expectedIssuerName:undefined}},f).valid,false);
 assert.equal(review.validateFinancialPacket({...packet,document:{...packet.document,issuerName:sub,expectedIssuerName:sub}},f).valid,false);
});

test('saved review snapshots all rows independently and rejects changes, duplicate metrics and legacy missing snapshot',()=>{
 const f=current(),pkg=review.createPackage(f,[],null,'fixture');
 assert.equal(review.validatePackage(pkg,f).valid,true);
 f.financialRows[0].amount='9999';
 assert.equal(pkg.financialRowsSnapshot[0].amount,'1234');
 assert.equal(review.validatePackage(pkg,f).reason,'REVIEW_FINANCIAL_ROWS_CHANGED_OR_MISSING');
 const original=current();
 for(const financialRows of [[...original.financialRows,...original.financialRows],[],[{...original.financialRows[0],sourcePage:7}]])
  assert.equal(review.validatePackage(pkg,{...original,financialRows}).valid,false);
 const legacy={...pkg};delete legacy.financialRowsSnapshot;
 assert.equal(review.validatePackage(legacy,original).reason,'REVIEW_FINANCIAL_ROWS_CHANGED_OR_MISSING');
});
