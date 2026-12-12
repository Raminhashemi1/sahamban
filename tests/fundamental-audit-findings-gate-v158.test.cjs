'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const gate=require('../fundamental-decision-gate-v150.js');
require('../fundamental-audit-findings-gate-v158.js');
const sample=()=>({symbol:'ونوین',tracing_no:'۱۲۳۴۵',
 report_url:'https://www.codal.ir/Reports/Decision.aspx?LetterSerial=12345',
 publication_date:'۱۴۰۵/۰۸/۱۲',period_end:'۱۴۰۵/۰۶/۳۱',unit:'MILLION_IRR',
 audit_status:'AUDITED',assurance_conclusion:'UNMODIFIED',statement_basis:'CONSOLIDATED',
 document_sha256:'a'.repeat(64),original_document_read:true,fields:{
  net_income_attributable_to_parent:{amount:2000,source_row:'سود قابل انتساب',source_page:4},
  weighted_average_shares:{amount:100000000,unit:'SHARES',source_row:'میانگین موزون سهام',source_page:5}
 }});
const findings=()=>({
 schema:'sahamban.codal.audit-findings.v157',status:'STRUCTURED_FINDINGS_UNVERIFIED',
 findingCount:1,findings:[{id:'TAX_CONTINGENCY'}],
 filingIdentity:{symbol:'ونوین',tracingNo:'12345'},documentSha256:'a'.repeat(64),
 manualReviewRequired:true,originVerified:false,figuresVerified:false,tradingSignalsEnabled:false
});
test('a same-issuer, same-tracing, same-file auditor finding blocks otherwise unmodified audited financial review',()=>{
 const r=gate.evaluateFundamentalGate(sample(),'ونوین',{auditFindings:findings()});
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_BLOCKED');
 assert.ok(r.reasons.includes('UNRESOLVED_AUDITOR_FINDINGS_REQUIRE_MANUAL_REVIEW'));
 assert.deepEqual(r.auditFindingsSummary.findingIds,['TAX_CONTINGENCY']);
 assert.equal(r.auditFindingsSummary.findingCount,1);
 assert.equal(r.entryEligible,false);
 assert.equal(r.tradingSignalsEnabled,false);
 assert.equal(r.financialEvidence,'AUDIT_FINDINGS_REVIEW_REQUIRED');
 assert.equal(r.epsRialPerShare,undefined,'ratios and EPS must not be calculated before auditor findings are reviewed');
});
test('an audit finding from another issuer or tracing number cannot be attached to this financial statement',()=>{
 for(const patch of [
  x=>x.filingIdentity.symbol='فولاد',
  x=>x.filingIdentity.tracingNo='99999',
  x=>x.documentSha256='b'.repeat(64)
 ]){
  const a=findings();patch(a);
  const r=gate.evaluateFundamentalGate(sample(),'ونوین',{auditFindings:a});
  assert.equal(r.status,'FUNDAMENTAL_REVIEW_BLOCKED');
  assert.ok(r.reasons.includes('AUDIT_FINDINGS_NOT_LINKED_TO_FINANCIAL_STATEMENT'));
  assert.equal(r.auditFindingsSummary.linkStatus,'UNLINKED_OR_INVALID');
 }
});
test('no detected findings is not treated as auditor clearance',()=>{
 const a=findings();a.status='NO_STRUCTURED_FINDINGS';a.findings=[];a.findingCount=0;
 const r=gate.evaluateFundamentalGate(sample(),'ونوین',{auditFindings:a});
 assert.ok(r.reasons.includes('AUDIT_REPORT_WITH_NO_DETECTED_FINDINGS_REQUIRES_MANUAL_REVIEW'));
 assert.equal(r.entryEligible,false);
});
test('malformed or self-cleared audit findings cannot bypass the manual review block',()=>{
 for(const patch of [
  x=>x.manualReviewRequired=false,
  x=>x.originVerified=true,
  x=>x.figuresVerified=true,
  x=>x.tradingSignalsEnabled=true,
  x=>x.findingCount=0,
  x=>x.schema='other'
 ]){
  const a=findings();patch(a);
  const r=gate.evaluateFundamentalGate(sample(),'ونوین',{auditFindings:a});
  assert.ok(r.reasons.includes('AUDIT_FINDINGS_NOT_LINKED_TO_FINANCIAL_STATEMENT'));
 }
});
test('without an attached auditor analysis, the existing fundamental gate behavior is preserved',()=>{
 const r=gate.evaluateFundamentalGate(sample(),'ونوین');
 assert.equal(r.status,'FUNDAMENTAL_REVIEW_READY');
 assert.equal(r.entryEligible,false);
 assert.ok(r.entryBlockReasons.includes('CODAL_SOURCE_NOT_INDEPENDENTLY_VERIFIED'));
});
test('wrapper is available as a browser global and is not network or storage enabled',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const context=vm.createContext({URL});
 for(const path of ['fundamental-evidence.js','capital-adjustments.js','fundamental-decision-gate-v150.js','fundamental-audit-findings-gate-v158.js'])
  new vm.Script(fs.readFileSync(require('node:path').join(__dirname,'..',path),'utf8'),{filename:path}).runInContext(context);
 assert.equal(typeof context.SahambanAuditFindingsGateV158.checkAuditFindingsLink,'function');
 assert.equal(typeof context.SahambanFundamentalGateV150.evaluateFundamentalGate,'function');
 context.SahambanCurrentAuditFindingsV157=findings();
 const currentReview=context.SahambanFundamentalGateV150.evaluateFundamentalGate(sample(),'ونوین');
 assert.ok(currentReview.reasons.includes('UNRESOLVED_AUDITOR_FINDINGS_REQUIRE_MANUAL_REVIEW'));
 const source=fs.readFileSync(require('node:path').join(__dirname,'..','fundamental-audit-findings-gate-v158.js'),'utf8');
 assert.doesNotMatch(source,/localStorage|sessionStorage|XMLHttpRequest|sendBeacon|fetch\(/);
});
