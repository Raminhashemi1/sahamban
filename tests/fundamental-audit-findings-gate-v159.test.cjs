'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const gate=require('../fundamental-decision-gate-v150.js');
require('../codal-audit-review-v159.js');
require('../fundamental-audit-findings-gate-v159.js');
const sample=()=>({symbol:'ونوین',tracing_no:'۱۲۳۴۵',publication_date:'۱۴۰۵/۰۸/۱۲',
 report_url:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=12345',
 period_end:'۱۴۰۵/۰۶/۳۱',unit:'MILLION_IRR',audit_status:'AUDITED',assurance_conclusion:'UNMODIFIED',
 statement_basis:'CONSOLIDATED',document_sha256:'b'.repeat(64),original_document_read:true,fields:{
  net_income_attributable_to_parent:{amount:2000,source_row:'سود قابل انتساب',source_page:4},
  weighted_average_shares:{amount:100000000,unit:'SHARES',source_row:'میانگین موزون سهام',source_page:5}
 }});
const findings=()=>({schema:'sahamban.codal.audit-findings.v157',status:'STRUCTURED_FINDINGS_UNVERIFIED',
 reportType:'LIMITED_REVIEW',assuranceConclusion:'QUALIFIED',fullAuditOpinionExpressed:false,metadataConflict:true,
 pageCount:192,findingCount:1,findings:[{id:'TAX_CONTINGENCY'}],
 filingIdentity:{symbol:'ونوین',tracingNo:'12345',published:'1405/08/12'},
 textCoverage:'ALL_PAGES_HAVE_EXTRACTED_TEXT',ocrConfidenceGate:'PASS',financialDocumentStatus:'LOCAL_ROW_REFERENCES_UNVERIFIED',financialRows:[{metric:'net_income_attributable_to_parent',amount:'2000',unit:'MILLION_IRR',sourcePage:4,sourceRow:'سود قابل انتساب'},{metric:'weighted_average_shares',amount:'100000000',unit:'SHARES',sourcePage:5,sourceRow:'میانگین موزون سهام'}],documentSha256:'a'.repeat(64),financialDocumentIdentity:{symbol:'ونوین',tracingNo:'12345',published:'1405/08/12',sha256:'b'.repeat(64)},manualReviewRequired:true,originVerified:false,figuresVerified:false,tradingSignalsEnabled:false});
const entry=()=>({findingId:'TAX_CONTINGENCY',disposition:'RESOLVED_WITH_EVIDENCE',
 financialRows:'مالیات پرداختنی، صفحه ۱۸',impactChannels:'بدهی و سود',
 impactAssessment:'مبلغ با یادداشت مالیاتی تطبیق شد.',amountText:'۱۲۵۰۰',amountUnitCurrency:'میلیون ریال',
 evidenceReference:'یادداشت ۱۲، صفحه ۱۸، سند پرداخت شماره ۴',
 reviewerNote:'اصل گزارش و سند رفع مغایرت تطبیق شد.',reviewedAt:'2026-12-12T18:00:00.000Z'});
const reviewPackage=(f=findings())=>require('../codal-audit-review-v159.js').createPackage(f,[entry()],{disposition:'FULL_REPORT_READ_WITH_FINDINGS',pagesReviewed:'۱ تا ۱۹۲',evidenceReference:'اصل PDF گزارش حسابرس، صفحات ۱ تا ۱۹۲',reviewerNote:'تمام صفحات گزارش با اصل PDF بررسی شد؛ یافته‌ها جداگانه ثبت شدند.',reviewedAt:'2026-12-12T18:00:00.000Z'},'PDF و Excel هر دو از اطلاعیه با شماره رهگیری ۱۲۳۴۵ هستند.');
test('separate PDF and XLSX hashes link through same symbol, tracing number and publication date',()=>{
 const f=findings(),r=gate.evaluateFundamentalGate(sample(),'ونوین',{auditFindings:f});
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_BLOCKED');
 assert.ok(r.reasons.includes('AUDITOR_FINDINGS_REVIEW_INCOMPLETE'));
 const linked=gate.evaluateFundamentalGate(sample(),'ونوین',{auditFindings:f,auditReview:reviewPackage()});
 assert.equal(linked.status,'FUNDAMENTAL_REVIEW_BLOCKED');
 assert.deepEqual(linked.reasons,[
  'CODAL_METADATA_TITLE_CONFLICTS_WITH_REPORT_TEXT',
  'LIMITED_REVIEW_IS_NOT_A_FULL_AUDIT',
  'QUALIFIED_ASSURANCE_CONCLUSION_BLOCKS_ENTRY_REVIEW',
  'FULL_AUDIT_OPINION_NOT_CONFIRMED'
 ]);
 assert.equal(linked.auditFindingsSummary.documentHashRelation,'SEPARATE_ATTACHMENTS_EXPECTED');
 assert.equal(linked.auditFindingsSummary.auditReportSha256,'a'.repeat(64));
 assert.equal(linked.auditFindingsSummary.financialDocumentSha256,'b'.repeat(64));
 assert.equal(linked.auditFindingsSummary.financialDocumentMatches,true);
 assert.equal(linked.epsRialPerShare,undefined);
 assert.equal(linked.entryEligible,false);
});
test('wrong issuer, tracing number, publication date, or missing hashes fail closed',()=>{
 const cases=[
  {data:sample(),finding:{...findings(),filingIdentity:{...findings().filingIdentity,symbol:'فولاد'}}},
  {data:sample(),finding:{...findings(),filingIdentity:{...findings().filingIdentity,tracingNo:'99999'}}},
  {data:sample(),finding:{...findings(),filingIdentity:{...findings().filingIdentity,published:'1405/08/11'}}},
  {data:sample(),finding:{...findings(),documentSha256:'bad'}},
  {data:{...sample(),document_sha256:'bad'},finding:findings()}
 ];
 for(const item of cases){
  const r=gate.evaluateFundamentalGate(item.data,'ونوین',{auditFindings:item.finding});
  assert.ok(r.reasons.includes('AUDIT_FINDINGS_NOT_LINKED_TO_FINANCIAL_STATEMENT'));
 }
});
test('even a completed human review cannot convert a limited review or qualified conclusion into a clean audit',()=>{
 const f=findings();f.reportType='LIMITED_REVIEW';f.assuranceConclusion='QUALIFIED';
 const r=gate.evaluateFundamentalGate(sample(),'ونوین',{auditFindings:f,auditReview:reviewPackage(f)});
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_BLOCKED');
 assert.ok(r.reasons.includes('LIMITED_REVIEW_IS_NOT_A_FULL_AUDIT'));
 assert.equal(r.entryEligible,false);
});
test('a completed human review of a full unmodified audit permits review-only arithmetic but never entry authorization',()=>{
 const f=findings();f.reportType='AUDIT_REPORT_CANDIDATE';f.assuranceConclusion='UNMODIFIED';f.fullAuditOpinionExpressed=true;f.metadataConflict=false;
 const r=gate.evaluateFundamentalGate(sample(),'ونوین',{auditFindings:f,auditReview:reviewPackage(f)});
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_READY');
 assert.equal(r.entryEligible,false);
 assert.equal(r.originStatus,'UNVERIFIED_USER_SUPPLIED');
 assert.equal(r.auditFindingsSummary.manualReviewComplete,true);
 assert.ok(r.entryBlockReasons.includes('CODAL_SOURCE_NOT_INDEPENDENTLY_VERIFIED'));
});
test('a different Excel hash from the imported financial packet is rejected',()=>{
 const f=findings(),data=sample();data.document_sha256='c'.repeat(64);
 const link=gate.evaluateFundamentalGate(data,'ونوین',{auditFindings:f,auditReview:reviewPackage(f)});
 assert.equal(link.status,'FUNDAMENTAL_REVIEW_BLOCKED');
 assert.ok(link.reasons.includes('AUDIT_FINDINGS_NOT_LINKED_TO_FINANCIAL_STATEMENT'));
});

test('partial OCR coverage or low OCR confidence cannot be linked as a complete auditor report',()=>{
 for(const patch of [
  x=>x.textCoverage='PARTIAL_OCR_COVERAGE',
  x=>x.textCoverage='PAGE_COVERAGE_NOT_PROVIDED',
  x=>x.ocrConfidenceGate='LOW_CONFIDENCE'
 ]){
  const f=findings();patch(f);
  const r=gate.evaluateFundamentalGate(sample(),'ونوین',{auditFindings:f,auditReview:reviewPackage(f)});
  assert.ok(r.reasons.includes('AUDIT_FINDINGS_NOT_LINKED_TO_FINANCIAL_STATEMENT'));
  assert.equal(r.entryEligible,false);
 }
});

test('without an attached auditor analysis, existing fundamental behavior is preserved',()=>{
 const r=gate.evaluateFundamentalGate(sample(),'ونوین');
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_READY');
 assert.equal(r.entryEligible,false);
 assert.ok(r.entryBlockReasons.includes('CODAL_SOURCE_NOT_INDEPENDENTLY_VERIFIED'));
});
test('browser global consumes current human review record and has no network or storage side effects',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const context=vm.createContext({URL});
 for(const path of ['fundamental-evidence.js','capital-adjustments.js','fundamental-decision-gate-v150.js','codal-audit-review-v159.js','fundamental-audit-findings-gate-v159.js'])
  new vm.Script(fs.readFileSync(require('node:path').join(__dirname,'..',path),'utf8'),{filename:path}).runInContext(context);
 assert.equal(typeof context.SahambanAuditFindingsGateV159.checkAuditFindingsLink,'function');
 context.SahambanCurrentAuditFindingsV157=findings();
 context.SahambanCurrentAuditReviewV159=reviewPackage(context.SahambanCurrentAuditFindingsV157);
 const r=context.SahambanFundamentalGateV150.evaluateFundamentalGate(sample(),'ونوین');
 assert.ok(r.reasons.includes('LIMITED_REVIEW_IS_NOT_A_FULL_AUDIT'));
 const source=fs.readFileSync(require('node:path').join(__dirname,'..','fundamental-audit-findings-gate-v159.js'),'utf8');
 assert.doesNotMatch(source,/localStorage|sessionStorage|XMLHttpRequest|sendBeacon|fetch\(/);
});

test('same notice and hashes cannot link a different or unknown declared financial statement basis',()=>{
 const link=require('../fundamental-audit-findings-gate-v159.js').checkAuditFindingsLink;
 const f=findings();f.financialDocumentIdentity.statementBasis='STANDALONE';
 const result=gate.evaluateFundamentalGate(sample(),'ونوین',{auditFindings:f,auditReview:reviewPackage(f)});
 assert.equal(result.status,'FUNDAMENTAL_REVIEW_BLOCKED');
 assert.ok(result.reasons.includes('STATEMENT_BASIS_MISMATCH_OR_UNCONFIRMED'));
 assert.equal(result.entryEligible,false);
 assert.equal(link({...sample(),statement_basis:'STANDALONE'},'ونوین',f,reviewPackage(f)).linked,true);
 f.filingIdentity.statementBasis='CONSOLIDATED';
 assert.equal(link({...sample(),statement_basis:'STANDALONE'},'ونوین',f,reviewPackage(f)).linked,false);
 delete f.filingIdentity.statementBasis;
 f.financialDocumentIdentity.statementBasis='UNKNOWN';
 assert.equal(link(sample(),'ونوین',f,reviewPackage(f)).linked,false);
});

test('same ticker and hashes cannot link mismatched or missing declared legal issuer metadata',()=>{
 const name='شرکت فولاد مبارکه اصفهان',sub='صندوق پژوهش فولاد مبارکه اصفهان',f=findings();
 for(const target of [f.filingIdentity,f.financialDocumentIdentity])Object.assign(target,{issuerName:name,expectedIssuerName:name});
 const data={...sample(),issuer_name:name,expected_issuer_name:name};
 const link=require('../fundamental-audit-findings-gate-v159.js').checkAuditFindingsLink;
 assert.equal(link(data,'ونوین',f,reviewPackage(f)).linked,true);
 for(const issuer_name of [sub,undefined]){
  const result=gate.evaluateFundamentalGate({...data,issuer_name},'ونوین',{auditFindings:f,auditReview:reviewPackage(f)});
  assert.equal(result.status,'FUNDAMENTAL_REVIEW_BLOCKED');
  assert.ok(result.reasons.includes('ISSUER_NAME_MISMATCH_OR_UNCONFIRMED'));
  assert.equal(result.entryEligible,false);
 }
 const changed={...f,financialDocumentIdentity:{...f.financialDocumentIdentity,issuerName:sub,expectedIssuerName:sub}};
 assert.equal(link(data,'ونوین',changed,reviewPackage(f)).linked,false);
});

test('a clean financial declaration cannot override a non-clean or unconfirmed attached auditor opinion',()=>{
 for(const [assuranceConclusion,reason] of [
  ['ADVERSE','ADVERSE_OR_DISCLAIMER_ASSURANCE_BLOCKS_ENTRY_REVIEW'],
  ['DISCLAIMER','ADVERSE_OR_DISCLAIMER_ASSURANCE_BLOCKS_ENTRY_REVIEW'],
  ['UNDETERMINED','ASSURANCE_CONCLUSION_NOT_CONFIRMED'],
  ['UNKNOWN','ASSURANCE_CONCLUSION_NOT_CONFIRMED'],
  ['UNQUALIFIED_OR_NOT_DETECTED','ASSURANCE_CONCLUSION_NOT_CONFIRMED'],
  [undefined,'ASSURANCE_CONCLUSION_NOT_CONFIRMED']
 ]){
  const f={...findings(),reportType:'AUDIT_REPORT_CANDIDATE',assuranceConclusion,fullAuditOpinionExpressed:true,metadataConflict:false};
  const r=gate.evaluateFundamentalGate(sample(),'ونوین',{auditFindings:f,auditReview:reviewPackage(f)});
  assert.equal(r.status,'FUNDAMENTAL_REVIEW_BLOCKED',String(assuranceConclusion));
  assert.ok(r.reasons.includes(reason),String(assuranceConclusion));
  assert.equal(r.epsRialPerShare,undefined);
  assert.equal(r.entryEligible,false);
 }
});
test('unconfirmed attached report type cannot be promoted by a clean declared conclusion',()=>{
 for(const reportType of ['UNDETERMINED',undefined,'UNRECOGNIZED']){
  const f={...findings(),reportType,assuranceConclusion:'UNMODIFIED',fullAuditOpinionExpressed:true,metadataConflict:false};
  const r=gate.evaluateFundamentalGate(sample(),'ونوین',{auditFindings:f,auditReview:reviewPackage(f)});
  assert.equal(r.status,'FUNDAMENTAL_REVIEW_BLOCKED');
  assert.ok(r.reasons.includes('AUDIT_REPORT_TYPE_UNCONFIRMED'));
  assert.equal(r.entryEligible,false);
 }
});

test('audit-linked calculation requires the exact reviewed metric set, amounts, units and locations',()=>{
 const f=findings();Object.assign(f,{reportType:'AUDIT_REPORT_CANDIDATE',assuranceConclusion:'UNMODIFIED',fullAuditOpinionExpressed:true,metadataConflict:false});
 const pkg=reviewPackage(f),data=sample(),key='net_income_attributable_to_parent';
 const evaluate=value=>gate.evaluateFundamentalGate(value,'ونوین',{auditFindings:f,auditReview:pkg});
 assert.equal(evaluate(data).status,'FUNDAMENTAL_REVIEW_READY');
 for(const patch of [{amount:2001},{unit:'IRR'},{source_page:7},{source_row:'ردیف دیگر'}]){
  const altered={...data,fields:{...data.fields,[key]:{...data.fields[key],...patch}}};
  const r=evaluate(altered);
  assert.equal(r.status,'FUNDAMENTAL_REVIEW_BLOCKED');assert.ok(r.reasons.includes('AUDIT_FINANCIAL_ROWS_MISMATCH'));assert.equal(r.entryEligible,false);
 }
 const extra={...data,fields:{...data.fields,revenue:{amount:50,source_page:6,source_row:'درآمد'}}};
 const missing={...data,fields:{weighted_average_shares:data.fields.weighted_average_shares}};
 for(const altered of [extra,missing])assert.ok(evaluate(altered).reasons.includes('AUDIT_FINANCIAL_ROWS_MISMATCH'));
 const changed={...f,financialRows:f.financialRows.map(row=>row.metric===key?{...row,amount:'2001'}:row)};
 const changedData={...data,fields:{...data.fields,[key]:{...data.fields[key],amount:2001}}};
 assert.ok(gate.evaluateFundamentalGate(changedData,'ونوین',{auditFindings:changed,auditReview:pkg}).reasons.includes('REVIEW_FINANCIAL_ROWS_CHANGED_OR_MISSING'));
});
test('reviewed sheet coordinates, reported sign and measurement date must match fundamental input',()=>{
 const f=findings(),link=require('../fundamental-audit-findings-gate-v159.js').checkAuditFindingsLink;
 const data=sample();
 f.financialRows.push({metric:'capital_expenditures_ppe',amount:'5.0',reportedAmount:'-5.00',unit:'MILLION_IRR',signConvention:'OUTFLOW_POSITIVE',sourceSheetIndex:1,sourceSheetName:'نقد',sourceLabelCell:'A4',sourceValueCell:'B4',sourceRow:'خرید دارایی'});
 data.fields.capital_expenditures_ppe={amount:5,reported_amount:-5,sign_convention:'OUTFLOW_POSITIVE',source_sheet_index:1,source_sheet_name:'نقد',source_label_cell:'A4',source_value_cell:'B4',source_row:'خرید دارایی'};
 f.financialRows.push({metric:'total_assets',amount:'100',unit:'MILLION_IRR',measurementDate:'14050631',sourcePage:8,sourceRow:'دارایی'});
 data.fields.total_assets={amount:100,measurement_date:'۱۴۰۵/۰۶/۳۱',source_page:8,source_row:'دارایی'};
 const pkg=reviewPackage(f);
 assert.equal(link(data,'ونوین',f,pkg).linked,true);
 for(const [metric,patch] of [['capital_expenditures_ppe',{source_value_cell:'C4'}],['capital_expenditures_ppe',{reported_amount:5}],['capital_expenditures_ppe',{sign_convention:'OTHER'}],['total_assets',{measurement_date:'1405/06/30'}]]){
  const altered={...data,fields:{...data.fields,[metric]:{...data.fields[metric],...patch}}};
  assert.equal(link(altered,'ونوین',f,pkg).linked,false);
 }
});
