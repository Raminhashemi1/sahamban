'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const evidencePath=path.resolve(__dirname,'../docs/evidence/2026-12-19/folad-2022-registration-notice-text-audit-v1.json');
const evidence=JSON.parse(fs.readFileSync(evidencePath,'utf8'));

test('binds the Folad registration notice facts to the exact official CODAL PDF bytes',()=>{
 assert.equal(evidence.schema,'sahamban.folad.registration-notice-text-audit.v1');
 assert.equal(evidence.source.tracingNo,'948692');
 assert.equal(evidence.source.documentRole,'CAPITAL_INCREASE_REGISTRATION_NOTICE');
 assert.equal(evidence.source.pdfBytes,36292);
 assert.equal(evidence.source.pdfPages,1);
 assert.match(evidence.source.pdfSha256,/^[a-f0-9]{64}$/);
 assert.equal(evidence.source.pdfSha256,'833068927920cbfc320181a0335f832c3b7ce83af27023d2f097f0456156d62d');
 assert.equal(evidence.source.documentIssuerName,'فولاد مبارکه اصفهان');
 assert.equal(evidence.source.documentSymbol,'فولاد');
 assert.equal(evidence.source.documentIndustryCode,'271018');
 assert.equal(evidence.source.captureManifestHashMatch,true);
 assert.equal(evidence.method.manualRecheck.archiveZipIntegrity,'PASS');
 assert.equal(evidence.method.manualRecheck.archiveSha256,'672c29a469e32d500cd0259766cec9dff9ce3eb6132f8e66c45971ddc384c420');
 assert.equal(evidence.method.manualRecheck.registrationPdfSha256MatchesManifest,true);
 assert.equal(evidence.method.manualRecheck.visualReview,'PAGE_1_RENDERED_AT_300_DPI_AND_REVIEWED');
});

test('records the document-stated registration date without promoting it to an effective date or ex-date',()=>{
 assert.equal(evidence.extractedFacts.documentStatedRegistrationDateJalali,'1401/07/30');
 assert.equal(evidence.extractedFacts.permitDateJalali,'1401/04/08');
 assert.equal(evidence.extractedFacts.extraordinaryMeetingDateJalali,'1401/05/11');
 assert.equal(evidence.extractedFacts.oldCapitalMillionRial,293000000);
 assert.equal(evidence.extractedFacts.newCapitalMillionRial,530000000);
 assert.equal(evidence.extractedFacts.increaseMillionRial,237000000);
 assert.equal(evidence.extractedFacts.oldCapitalMillionRial+evidence.extractedFacts.increaseMillionRial,evidence.extractedFacts.newCapitalMillionRial);
 assert.equal(evidence.controls.documentStatedRegistrationDateVerified,true);
 assert.equal(evidence.controls.independentRegistryVerification,false);
 assert.equal(evidence.controls.legalEffectiveDateVerified,false);
 assert.equal(evidence.controls.exDateVerified,false);
 assert.equal(evidence.controls.priceAdjustmentAllowed,false);
 assert.equal(evidence.controls.totalReturnApproved,false);
});

test('keeps issuer identity assurance below verified because the notice contains no national ID or ISIN',()=>{
 assert.equal(evidence.controls.issuerDisplayNameMatchesCodalSearchMetadata,true);
 assert.equal(evidence.controls.symbolMatchesCodalSearchMetadata,true);
 assert.equal(evidence.controls.issuerNationalIdPresentInRegistrationNotice,false);
 assert.equal(evidence.controls.instrumentIsinPresentInRegistrationNotice,false);
 assert.equal(evidence.controls.issuerIdentityVerified,false);
});

test('persists only sanitized facts and no source PDF, OCR text, or identity-bearing lines',()=>{
 assert.equal(evidence.method.rawTextRetained,false);
 assert.equal(evidence.method.identityBearingLinesRetained,false);
 assert.equal(evidence.method.manualRecheck.retainedRawPdf,false);
 assert.equal(evidence.method.manualRecheck.retainedRawText,false);
 assert.equal(evidence.method.manualRecheck.retainedIdentityBearingLines,false);
 const serialized=JSON.stringify(evidence);
 for(const key of ['rawText','extractedText','pdfBase64','personalName','nationalId','dateOfBirth']){
  assert.equal(serialized.includes('"'+key+'"'),false);
 }
});
