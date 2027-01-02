'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {
 SCHEMA,REQUIRED_EVIDENCE,reconcile
}=require('../tse-issuer-reconciliation-v1.js');

const REVIEWED_AT='2026-12-30T14:00:00+03:30';
function snapshot(patch={}){
 return {
  instrumentId:'IRO1FOLD0001',
  symbol:'فولاد',
  issuerName:'فولاد مبارکه اصفهان',
  industry:{code:'31',name:'فلزات اساسی'},
  subIndustry:{code:'3101',name:'تولید فولاد'},
  symbolCollision:false,
  ...patch
 };
}
function evidence(kind,patch={}){
 const urls={
  CODAL_ISSUER_DISCLOSURE:'https://codal.ir/ReportList.aspx?instrument=IRO1FOLD0001',
  TSE_INSTRUMENT_PROFILE:'https://www.tsetmc.com/Instrument/12345',
  TSE_SECURITY_TYPE:'https://www.tse.ir/security-type/ordinary-share',
  TSE_INDUSTRY_CLASSIFICATION:'https://new.tse.ir/listing.html?instrument=IRO1FOLD0001'
 };
 return {
  kind,instrumentId:'IRO1FOLD0001',url:urls[kind],capturedAt:REVIEWED_AT,
  ...patch
 };
}
function review(reviewerId='reviewer-a',patch={}){
 return {reviewerId,reviewedAt:REVIEWED_AT,decision:'APPROVE_CANDIDATE',...patch};
}
function input(patch={}){
 return {
  instrumentId:'IRO1FOLD0001',
  symbol:'فولاد',
  feedIssuerName:'فولاد مبارکه اصفهان',
  legalIssuerName:'شرکت فولاد مبارکه اصفهان',
  issuerNationalId:'10101010101',
  securityType:'ORDINARY_SHARE',
  industryCode:'31',
  subIndustryCode:'3101',
  classificationAsOf:'2026-12-29',
  evidence:REQUIRED_EVIDENCE.map(kind=>evidence(kind)),
  reviews:[review()],
  ...patch
 };
}

test('validates a synthetic ordinary-share reconciliation without enabling peer eligibility',()=>{
 const result=reconcile(snapshot(),input());
 assert.equal(result.schema,SCHEMA);
 assert.equal(result.status,'READY_FOR_SECOND_REVIEW');
 assert.equal(result.instrument.instrumentId,'IRO1FOLD0001');
 assert.equal(result.instrument.securityType,'ORDINARY_SHARE');
 assert.equal(result.instrument.issuerNationalIdValidation,'LENGTH_AND_DIGITS_FORMAT_ONLY_NO_CHECKSUM_OR_REGISTRY_LOOKUP');
 assert.equal(result.evidenceReferences.length,4);
 assert.equal(result.reviewSummary.reviewers,1);
 assert.equal(result.assurance.evidenceHostAllowlistChecked,true);
 assert.equal(result.assurance.evidenceContentFetched,false);
 assert.equal(result.assurance.evidenceContentAuthenticated,false);
 assert.equal(result.assurance.issuerIdentityVerified,false);
 assert.equal(result.assurance.ordinaryShareEligibilityVerified,false);
 assert.equal(result.assurance.classificationEffectiveDateVerified,false);
 assert.equal(result.assurance.peerUniverseEligible,false);
 assert.equal(result.assurance.tradingSignalsEnabled,false);
});

test('requires exact ISIN equality between the snapshot, reconciliation and each evidence reference',()=>{
 const result=reconcile(snapshot(),input({instrumentId:'IRO1ABCD0002'}));
 assert.equal(result.status,'NEEDS_REVIEW');
 assert.ok(result.errors.includes('INSTRUMENT_ID_MISMATCH'));
 const wrongEvidence=reconcile(snapshot(),input({
  evidence:REQUIRED_EVIDENCE.map(kind=>evidence(kind,{
   instrumentId:kind==='CODAL_ISSUER_DISCLOSURE'?'IRO1ABCD0002':'IRO1FOLD0001'
  }))
 }));
 assert.equal(wrongEvidence.status,'NEEDS_REVIEW');
 assert.ok(wrongEvidence.errors.includes('EVIDENCE_INSTRUMENT_ID_MISMATCH'));
});

test('normalizes Arabic/Persian yeh, kaf and zero-width formatting in feed issuer names',()=>{
 const variantSnapshot=snapshot({issuerName:'شرکت‌ فولادي مباركه اصفهان'});
 const result=reconcile(variantSnapshot,input({feedIssuerName:'شرکت فولادی مبارکه اصفهان'}));
 assert.equal(result.status,'READY_FOR_SECOND_REVIEW',JSON.stringify(result.errors));
 assert.equal(result.checks.feedIssuerNameMatches,true);
});

test('requires exact snapshot symbol, feed issuer and industry hierarchy matches',()=>{
 const symbol=reconcile(snapshot(),input({symbol:'فولاد 2'}));
 assert.ok(symbol.errors.includes('SYMBOL_MISMATCH'));
 const issuer=reconcile(snapshot(),input({feedIssuerName:'نام متفاوت'}));
 assert.ok(issuer.errors.includes('FEED_ISSUER_NAME_MISMATCH'));
 const industry=reconcile(snapshot(),input({industryCode:'32'}));
 assert.ok(industry.errors.includes('INDUSTRY_CODE_MISMATCH'));
});

test('requires legal issuer name, an 11-digit issuer identifier and a valid classification date',()=>{
 const result=reconcile(snapshot(),input({
  legalIssuerName:' ',issuerNationalId:'1234',classificationAsOf:'2026-02-30'
 }));
 assert.ok(result.errors.includes('LEGAL_ISSUER_NAME_REQUIRED'));
 assert.ok(result.errors.includes('ISSUER_NATIONAL_ID_MUST_BE_11_DIGITS_FORMAT_ONLY'));
 assert.ok(result.errors.includes('CLASSIFICATION_AS_OF_INVALID'));
});

test('requires all four distinct evidence classes',()=>{
 const result=reconcile(snapshot(),input({evidence:[evidence('CODAL_ISSUER_DISCLOSURE')]}));
 assert.ok(result.errors.includes('REQUIRED_EVIDENCE_SET_INCOMPLETE'));
 for(const kind of REQUIRED_EVIDENCE.slice(1))assert.ok(result.errors.includes('MISSING_EVIDENCE_'+kind));
});

test('rejects duplicate evidence kinds even when the evidence array has four entries',()=>{
 const evidenceRows=REQUIRED_EVIDENCE.map(kind=>evidence(kind));
 evidenceRows[3]=evidence('TSE_SECURITY_TYPE');
 const result=reconcile(snapshot(),input({evidence:evidenceRows}));
 assert.ok(result.errors.includes('DUPLICATE_EVIDENCE_KIND'));
 assert.ok(result.errors.includes('MISSING_EVIDENCE_TSE_INDUSTRY_CLASSIFICATION'));
});

test('requires HTTPS and the exact allowlisted host for each evidence class',()=>{
 const insecure=reconcile(snapshot(),input({
  evidence:REQUIRED_EVIDENCE.map(kind=>evidence(kind,{url:'http://codal.ir/ReportList.aspx'}))
 }));
 assert.ok(insecure.errors.includes('EVIDENCE_URL_INVALID'));
 const wrongHost=reconcile(snapshot(),input({
  evidence:REQUIRED_EVIDENCE.map(kind=>evidence(kind))
    .map(item=>item.kind==='CODAL_ISSUER_DISCLOSURE'?{...item,url:'https://example.com/fake'}:item)
 }));
 assert.ok(wrongHost.errors.includes('EVIDENCE_HOST_NOT_ALLOWED_FOR_KIND'));
});

test('rejects URL credentials, explicit ports, fragments-only paths and non-HTTPS schemes',()=>{
 for(const url of [
  'https://user:pass@codal.ir/ReportList.aspx',
  'https://codal.ir:8443/ReportList.aspx',
  'javascript:alert(1)',
  'https://codal.ir/'
 ]){
  const result=reconcile(snapshot(),input({
   evidence:REQUIRED_EVIDENCE.map(kind=>evidence(kind))
    .map(item=>item.kind==='CODAL_ISSUER_DISCLOSURE'?{...item,url}:item)
  }));
  assert.ok(result.errors.includes('EVIDENCE_URL_INVALID'),url);
 }
});

test('requires evidence capture timestamps with explicit timezone and real calendar dates',()=>{
 const result=reconcile(snapshot(),input({
  evidence:REQUIRED_EVIDENCE.map(kind=>evidence(kind,{capturedAt:'2026-02-30T14:00:00+03:30'}))
 }));
 assert.ok(result.errors.includes('EVIDENCE_CAPTURED_AT_INVALID'));
});

test('keeps ETFs, rights, debt and unknown instruments out of the ordinary-share candidate path',()=>{
 for(const securityType of ['ETF','RIGHTS','DEBT_SECURITY','UNKNOWN']){
  const result=reconcile(snapshot(),input({securityType}));
  assert.equal(result.status,'NON_ORDINARY_SECURITY');
  assert.equal(result.assurance.peerUniverseEligible,false);
  assert.equal(result.assurance.tradingSignalsEnabled,false);
 }
});

test('supports two distinct human attestations but still requires a separate allowlist decision',()=>{
 const result=reconcile(snapshot(),input({reviews:[review('reviewer-a'),review('reviewer-b')]}));
 assert.equal(result.status,'MANUAL_ATTESTATION_COMPLETE_PENDING_ALLOWLIST');
 assert.equal(result.reviewSummary.distinctReviewerIds,2);
 assert.equal(result.reviewSummary.reviewerIdentityAuthenticated,false);
 assert.equal(result.reviewSummary.attestationComplete,true);
 assert.equal(result.assurance.peerUniverseEligible,false);
});

test('does not count the same reviewer twice as independent review',()=>{
 const result=reconcile(snapshot(),input({reviews:[review('same-reviewer'),review('same-reviewer')]}));
 assert.equal(result.status,'NEEDS_REVIEW');
 assert.ok(result.errors.includes('REVIEWERS_MUST_BE_INDEPENDENT'));
});

test('honors explicit human rejection and clarification decisions',()=>{
 const rejected=reconcile(snapshot(),input({reviews:[review('reviewer-a',{decision:'REJECT'})]}));
 assert.equal(rejected.status,'REJECTED_BY_HUMAN_REVIEW');
 const clarification=reconcile(snapshot(),input({reviews:[review('reviewer-a',{decision:'NEEDS_CLARIFICATION'})]}));
 assert.equal(clarification.status,'NEEDS_CLARIFICATION');
});

test('does not echo arbitrary source payload fields or caller-supplied secrets',()=>{
 const result=reconcile(snapshot(),input({
  privateToken:'DO_NOT_ECHO',
  evidence:REQUIRED_EVIDENCE.map(kind=>evidence(kind,{privateNote:'DO_NOT_ECHO'}))
 }));
 const serialized=JSON.stringify(result);
 assert.equal(serialized.includes('DO_NOT_ECHO'),false);
 assert.equal(serialized.includes('privateToken'),false);
 assert.equal(serialized.includes('privateNote'),false);
});

test('keeps symbol collisions visible as a warning and uses ISIN rather than ticker as identity',()=>{
 const result=reconcile(snapshot({symbolCollision:true}),input());
 assert.equal(result.checks.instrumentIdMatches,true);
 assert.equal(result.status,'READY_FOR_SECOND_REVIEW');
 assert.deepEqual(result.warnings,['SNAPSHOT_SYMBOL_COLLISION_INSTRUMENT_ID_USED']);
 assert.equal(result.assurance.peerUniverseEligible,false);
});

test('rejects non-object snapshots and reconciliation payloads',()=>{
 assert.equal(reconcile(null,input()).status,'INVALID_RECONCILIATION');
 assert.equal(reconcile(snapshot(),null).status,'INVALID_RECONCILIATION');
});

test('exports a browser/CommonJS module without network or persistence operations',()=>{
 const source=fs.readFileSync(path.resolve(__dirname,'../tse-issuer-reconciliation-v1.js'),'utf8');
 assert.equal(source.includes('fetch('),false);
 assert.equal(source.includes('XMLHttpRequest'),false);
 assert.equal(source.includes('sendBeacon'),false);
 assert.equal(source.includes('localStorage'),false);
 assert.equal(source.includes('indexedDB'),false);
 assert.equal(source.includes('writeFileSync'),false);
});

test('validates timestamp and national identifier patterns rather than accepting escaped text',()=>{
 const badTimestamp=reconcile(snapshot(),input({reviews:[review('reviewer-a',{reviewedAt:'not-a-time\\\\d'})]}));
 assert.ok(badTimestamp.errors.includes('REVIEWED_AT_INVALID'));
 const badNationalId=reconcile(snapshot(),input({issuerNationalId:'\\\\d'.repeat(11)}));
 assert.ok(badNationalId.errors.includes('ISSUER_NATIONAL_ID_MUST_BE_11_DIGITS_FORMAT_ONLY'));
});

test('does not expose mutable host or security-type allowlists',()=>{
 const api=require('../tse-issuer-reconciliation-v1.js');
 assert.equal(Object.isFrozen(api.SECURITY_TYPES),true);
 assert.equal(Object.isFrozen(api.EVIDENCE_HOSTS),true);
 assert.equal(Object.isFrozen(api.EVIDENCE_HOSTS.CODAL_ISSUER_DISCLOSURE),true);
 assert.throws(()=>api.SECURITY_TYPES.push('FAKE_SECURITY'),TypeError);
 assert.throws(()=>api.EVIDENCE_HOSTS.CODAL_ISSUER_DISCLOSURE.push('attacker.example'),TypeError);
});

test('bounds evidence URLs and does not claim reviewer identity authentication',()=>{
 const result=reconcile(snapshot(),input({
  evidence:REQUIRED_EVIDENCE.map(kind=>evidence(kind,{
   url:kind==='CODAL_ISSUER_DISCLOSURE'?'https://codal.ir/'+ 'a'.repeat(2100):evidence(kind).url
  }))
 }));
 assert.ok(result.errors.includes('EVIDENCE_URL_INVALID'));
 assert.equal(result.assurance.peerUniverseEligible,false);
});
