'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {TARGETS,GAP_TARGETS,PAYMENT_TARGETS,FINANCIAL_TARGETS,run}=require('./codal-folad-pre2020-pdf-v1.cjs');
const {buildOfficialPdfUrl}=require('./codal-iran-relay-registration-notice-capture-v1.cjs');
test('fixed source inventory covers five capital windows, correction chains, three annual meetings and registration',()=>{
 assert.deepEqual(TARGETS.map(x=>x.tracingNo),['34346','128179','128112','175504','175929','176116','176171','175444','175511','230402','221500','515298','519147']);
 assert.equal(new Set(TARGETS.map(x=>x.marketDate)).size,5);
 for(const t of TARGETS){assert.equal(t.hasPdf,true);assert.match(buildOfficialPdfUrl(t),/^https:\/\/codal\.ir\/DownloadFile\.aspx\?/);}
});
async function scenario(denyAt,mode='capital'){
 const targets=mode==='financial'?FINANCIAL_TARGETS:mode==='payments'?PAYMENT_TARGETS:mode==='gaps'?GAP_TARGETS:TARGETS;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pre2020-pdf-'));
 const calls=[];const bytes=Buffer.from('%PDF-1.7 synthetic');
 try{
  const report=await run({appName:'sahamban-codal-relay',token:'test-token-0123456789-abcdefghijklmnop',outputDir:dir,mode,fetchImpl:async url=>{
   const u=new URL(url);assert.equal(u.pathname,'/v1/codal/document');
   const t=targets[calls.length];calls.push(u);
   const sourceUrl=mode==='payments'?t.sourceUrl:buildOfficialPdfUrl(t);
   assert.equal(u.searchParams.get('url'),sourceUrl);
   if(calls.length===denyAt)return new Response('',{status:429});
   return new Response(bytes,{headers:{'content-type':'application/pdf','x-sahamban-relay-transport':'iran','x-sahamban-relay-source':'CODAL_DIRECT','x-sahamban-relay-upstream-status':'200','x-sahamban-relay-upstream-url':sourceUrl,'x-sahamban-relay-document-format':'PDF','x-sahamban-relay-document-sha256':createHash('sha256').update(bytes).digest('hex')}});
  }});
  return {report,calls,files:fs.readdirSync(dir)};
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
test('13 document GETs only; no search, no financial acceptance; preserve partial evidence and stop on denial',async()=>{
 const x=await scenario();assert.equal(x.report.status,'ALL_THIRTEEN_ADVERTISED_PDFS_CAPTURED');assert.equal(x.calls.length,13);assert.equal(x.files.length,14);
 for(const k of ['legalEffectiveDatesVerified','correctionPrecedenceVerified','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(x.report[k],false);
 const y=await scenario(3);assert.equal(y.calls.length,3);assert.equal(y.report.status,'INCOMPLETE');assert.equal(y.files.length,3);
});

test('nine exact new advertised documents, no repeats, no attribution from metadata',async()=>{
 assert.deepEqual(GAP_TARGETS.map(x=>x.tracingNo),['49365','83508','286638','363426','366524','457311','557772','47709','49363']);
 assert.ok(GAP_TARGETS.every(x=>TARGETS.every(y=>x.tracingNo!==y.tracingNo)));
 const a=await scenario(undefined,'gaps');assert.equal(a.report.status,'ALL_NINE_ADVERTISED_PDFS_CAPTURED');assert.equal(a.calls.length,9);assert.equal(a.files.length,10);
 for(const k of ['legalEffectiveDatesVerified','correctionPrecedenceVerified','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(a.report[k],false);
 const b=await scenario(2,'gaps');assert.equal(b.calls.length,2);assert.equal(b.report.status,'INCOMPLETE');
});

test('two literal payment attachment links from captured HTML; no repeat of 404 index or promotion to decision',async()=>{
 assert.deepEqual(PAYMENT_TARGETS.map(x=>x.tracingNo),['19587','13632']);
 const a=await scenario(undefined,'payments');assert.equal(a.report.status,'BOTH_PAYMENT_PDFS_CAPTURED');assert.equal(a.calls.length,2);assert.equal(a.files.length,3);
 for(const k of ['legalEffectiveDatesVerified','correctionPrecedenceVerified','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(a.report[k],false);
 const b=await scenario(1,'payments');assert.equal(b.calls.length,1);assert.equal(b.report.status,'INCOMPLETE');
});

test('five financial disclosures are exact new candidates, not approved meeting decisions',async()=>{
 assert.deepEqual(FINANCIAL_TARGETS.map(x=>x.tracingNo),['13637','13638','13633','13666','13659']);
 assert.ok(FINANCIAL_TARGETS.every(x=>[...TARGETS,...GAP_TARGETS,...PAYMENT_TARGETS].every(y=>x.tracingNo!==y.tracingNo)));
 const a=await scenario(undefined,'financial');assert.equal(a.report.status,'ALL_FIVE_FINANCIAL_PDFS_CAPTURED');assert.equal(a.calls.length,5);assert.equal(a.files.length,6);
 for(const k of ['legalEffectiveDatesVerified','correctionPrecedenceVerified','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(a.report[k],false);
 const b=await scenario(2,'financial');assert.equal(b.calls.length,2);assert.equal(b.report.status,'INCOMPLETE');
});


const officialAudit=require('../docs/evidence/2026-12-19/folad-pre2020-official-capture-audit-v1.json');
const reconciliation=require('../docs/evidence/2026-12-19/folad-pre2020-financial-reconciliation.json');
const paymentLinks=require('../docs/evidence/2026-12-19/folad-old-payment-attachment-links.json');
test('official pre-2020 CODAL metadata, all 22 PDF hashes and correction/event boundaries remain explicit',()=>{
 assert.deepEqual(officialAudit.filings.map(x=>x.tracingNo),TARGETS.map(x=>x.tracingNo));
 assert.equal(officialAudit.sourceEvidence.pdfCapture.status,'ALL_THIRTEEN_ADVERTISED_PDFS_CAPTURED');
 assert.equal(officialAudit.sourceEvidence.pdfCapture.pdfCount,13);
 assert.equal(officialAudit.sourceEvidence.pdfCapture.locallyRehashedPdfCount,13);
 assert.equal(officialAudit.sourceEvidence.pdfCapture.manifestHashMatches,13);
 assert.ok(officialAudit.filings.every(x=>x.pdf.bytes>0&&x.pdf.pages>0&&/^[a-f0-9]{64}$/.test(x.pdf.sha256)));
 assert.equal(officialAudit.sourceEvidence.officialSearch.pages.find(x=>x.file==='20130727-page-1.json').sha256,'6adef10433323907fb5f4593ed5f1cbd21ca91c63aa916b914305393bc79bc21');
 const byId=Object.fromEntries(officialAudit.filings.map(x=>[x.tracingNo,x]));
 for(const id of ['175929','176116','175511'])assert.match(byId[id].title,/اصلاحیه/);
 assert.equal(byId['175929'].review.status,'NOT_APPROVED_ADJOURNED');
 assert.equal(byId['176116'].review.status,'ADJOURNMENT_ONLY_NO_DECISION_TABLE');
 assert.equal(byId['176171'].review.status,'APPROVED');
 assert.equal(byId['176171'].review.chronologyAnomaly.length>0,true);
 assert.equal(byId['175511'].review.dpsRial,660);
 assert.equal(byId['175511'].review.countsAsSeparateDividendEvent,false);
 assert.equal(byId['519147'].review.issuerDeclaredRegistryDateJalali,'1397/12/12');
 assert.equal(officialAudit.correctionReview.annualDividend1393.economicEventCount,1);
 assert.equal(officialAudit.correctionReview.extraordinaryCapitalMeeting1393.approvedCapitalEventCount,1);
 assert.equal(reconciliation.officialMetadataAudit.file,'folad-pre2020-official-capture-audit-v1.json');
 assert.equal(reconciliation.officialMetadataAudit.correctionPrecedenceIndependentlyVerified,false);
 assert.deepEqual(officialAudit.additionalFilings.map(x=>x.tracingNo),GAP_TARGETS.map(x=>x.tracingNo));
 assert.equal(new Set([...officialAudit.filings,...officialAudit.additionalFilings].map(x=>x.tracingNo)).size,22);
 assert.ok(officialAudit.additionalFilings.every(x=>x.pdf.bytes>0&&x.pdf.pages>0&&/^[a-f0-9]{64}$/.test(x.pdf.sha256)));
 assert.equal(officialAudit.sourceEvidence.oldAdjustmentDiscovery.pages.length,13);
 assert.ok(officialAudit.sourceEvidence.oldAdjustmentDiscovery.pages.every(x=>x.httpStatus===200&&/^[a-f0-9]{64}$/.test(x.sha256)));
 assert.equal(officialAudit.sourceEvidence.oldAdjustmentPdfCapture.pdfCount,9);
 assert.equal(officialAudit.sourceEvidence.oldAdjustmentPdfCapture.locallyRehashedPdfCount,9);
 assert.equal(officialAudit.sourceEvidence.oldAdjustmentPdfCapture.manifestHashMatches,9);
 assert.equal(officialAudit.disposition.pdfRecordsIncludingCorrectionsAndRegistration,22);
 assert.equal(officialAudit.disposition.annualDividendEventsWithDirectCodalPdf,9);
 assert.equal(officialAudit.disposition.consecutiveFiscalYearDpsCoverage.from,1389);
 assert.equal(officialAudit.disposition.consecutiveFiscalYearDpsCoverage.to,1397);
 assert.deepEqual(officialAudit.disposition.missingFiscalYearDpsDecisions,[1387,1388]);
 assert.equal(officialAudit.registration2011.issuerDeclaredRegistryDateJalali,'1390/04/16');
 assert.equal(officialAudit.correctionReview.annualDividend1395.economicEventCount,1);
 assert.equal(officialAudit.correctionReview.annualDividend1395.dpsChanged,false);
 assert.equal(officialAudit.additionalFilings.find(x=>x.tracingNo==='49363').review.countsAsCapitalEvent,false);
 assert.equal(reconciliation.dividendEvents.length,9);
 assert.equal(reconciliation.registration2011.issuerDeclaredRegistryDateJalali,'1390/04/16');
 assert.equal(officialAudit.sourceEvidence.paymentAttachmentIndexCapture.pdfBytesCaptured,2);
 assert.equal(officialAudit.sourceEvidence.paymentAttachmentIndexCapture.status,'BOTH_PAYMENT_PDFS_CAPTURED');
 assert.equal(officialAudit.sourceEvidence.paymentAttachmentPdfCapture.workflowRunId,50800571086);
 assert.equal(officialAudit.sourceEvidence.paymentAttachmentPdfCapture.runAttempt,3);
 assert.equal(officialAudit.sourceEvidence.paymentAttachmentPdfCapture.artifactId,17462634594);
 assert.equal(officialAudit.sourceEvidence.paymentAttachmentPdfCapture.pdfCount,2);
 assert.equal(officialAudit.sourceEvidence.paymentAttachmentPdfCapture.localPdfSha256Recheck,'PASS');
 assert.deepEqual(paymentLinks.pdfTargets.map(x=>x.tracingNo),['19587','13632']);
 assert.ok(paymentLinks.pdfTargets.every(x=>x.pdfCapture.localSha256RecheckMatches===true&&/^[a-f0-9]{64}$/.test(x.pdfCapture.sha256)));
 assert.equal(paymentLinks.pdfTargets.find(x=>x.tracingNo==='19587').pdfCapture.issuerReportedAgmDateJalali,'1389/04/14');
 assert.equal(paymentLinks.pdfTargets.find(x=>x.tracingNo==='13632').pdfCapture.fiscalYearEndJalali,'1387/12/30');
 assert.ok(paymentLinks.pdfTargets.every(x=>x.pdfCapture.isAgmDecision===false&&x.pdfCapture.dpsRial===null));
 assert.equal(paymentLinks.directDecisionVerified,false);
 assert.equal(reconciliation.paymentScheduleEvidence.decision,'PAYMENT_SCHEDULE_ONLY_NOT_AGM_DECISION');
 assert.deepEqual(reconciliation.paymentScheduleEvidence.missingFiscalYearDpsDecisions,[1387,1388]);
 assert.deepEqual(officialAudit.disposition.missingFiscalYearDpsDecisions,[1387,1388]);
 assert.equal(officialAudit.disposition.paymentScheduleAttachmentPdfsCaptured,2);
 assert.equal(officialAudit.disposition.pdfRecordsIncludingCorrectionsAndRegistration,22);
 for(const key of ['completePre2020CorporateActionInventory','completePre2020DpsExDateInventory','legalEffectiveDatesVerified','correctionPrecedenceIndependentlyVerified','officialExchangeAdjustmentMethodVerified','priceAdjustmentAllowed','totalReturnApproved','attestationIssued'])assert.equal(officialAudit.disposition[key],false);
});
