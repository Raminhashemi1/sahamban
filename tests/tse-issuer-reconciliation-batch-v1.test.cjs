'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const {
 BATCH_SCHEMA,MAX_RECONCILIATION_BYTES,parseArgs,readPrivateRegularFile,auditBatch,exitCodeForReport,main
}=require('../tools/audit-tse-issuer-reconciliation-batch-v1.cjs');
const {
 REQUIRED_EVIDENCE
}=require('../tse-issuer-reconciliation-v1.js');

const RETRIEVED_AT='2026-12-30T12:30:00+03:30';
const REVIEWED_AT='2026-12-30T14:00:00+03:30';
function marketRow(patch={}){
 return {
  instrumentId:'IRO1FOLD0001',
  instrumentName:'فولاد',
  companyNamePersian:'فولاد مبارکه اصفهان',
  industryid:31,industryname:'فلزات اساسی',
  industrysubid:3101,industrysubname:'تولید فولاد',
  marketid:20,marketname:'بورس',markettypeid:1,markettypename:'بازار نقد',
  stateid:1,statename:'مجاز',
  ...patch
 };
}
function capture(rows=[marketRow()]){
 return Buffer.from(JSON.stringify({Items:rows})+'\n','utf8');
}
function evidence(kind){
 const urls={
  CODAL_ISSUER_DISCLOSURE:'https://codal.ir/ReportList.aspx?instrument=IRO1FOLD0001',
  TSE_INSTRUMENT_PROFILE:'https://www.tsetmc.com/Instrument/12345',
  TSE_SECURITY_TYPE:'https://www.tse.ir/security-type/ordinary-share',
  TSE_INDUSTRY_CLASSIFICATION:'https://new.tse.ir/listing.html?instrument=IRO1FOLD0001'
 };
 return {kind,instrumentId:'IRO1FOLD0001',url:urls[kind],capturedAt:REVIEWED_AT};
}
function reconciliation(patch={}){
 return {
  instrumentId:'IRO1FOLD0001',symbol:'فولاد',
  feedIssuerName:'فولاد مبارکه اصفهان',
  legalIssuerName:'شرکت فولاد مبارکه اصفهان',
  issuerNationalId:'10101010101',
  securityType:'ORDINARY_SHARE',
  industryCode:'31',subIndustryCode:'3101',
  classificationAsOf:'2026-12-29',
  evidence:REQUIRED_EVIDENCE.map(evidence),
  reviews:[{reviewerId:'reviewer-a',reviewedAt:REVIEWED_AT,decision:'APPROVE_CANDIDATE'}],
  ...patch
 };
}
function batch(records=[reconciliation()]){
 return Buffer.from(JSON.stringify({schema:BATCH_SCHEMA,records})+'\n','utf8');
}
function metadata(patch={}){
 return {retrievedAt:RETRIEVED_AT,sourceUpdatedAt:null,...patch};
}

test('requires both local file paths and timezone-aware retrieval metadata',()=>{
 assert.throws(()=>parseArgs([]),/INPUT_PATH_REQUIRED/);
 assert.throws(()=>parseArgs(['--input','capture.json']),/RECONCILIATIONS_PATH_REQUIRED/);
 assert.throws(()=>parseArgs(['--input','capture.json','--reconciliations','review.json']),/RETRIEVED_AT_REQUIRED/);
 assert.throws(()=>parseArgs(['--input','a','--reconciliations','b','--retrieved-at',RETRIEVED_AT,'--bad','x']),/UNKNOWN_ARGUMENT/);
 assert.equal(parseArgs(['--input','a','--reconciliations','b','--retrieved-at',RETRIEVED_AT]).retrievedAt,RETRIEVED_AT);
});

test('audits a local capture and manual record without granting peer eligibility',()=>{
 const raw=capture(),manual=batch();
 const report=auditBatch(raw,manual,metadata());
 assert.equal(report.schema,BATCH_SCHEMA);
 assert.equal(report.status,'RECONCILIATION_REVIEW_COMPLETE');
 assert.equal(report.capture.sha256,crypto.createHash('sha256').update(raw).digest('hex'));
 assert.equal(report.capture.sha256ComputedFromExactInputBytes,true);
 assert.equal(report.capture.rawInputModified,false);
 assert.equal(report.capture.rawInputCopiedByTool,false);
 assert.equal(report.counts.snapshotRecords,1);
 assert.equal(report.counts.matched,1);
 assert.equal(report.counts.readyForSecondReview,1);
 assert.equal(report.counts.snapshotRowsWithoutSubmittedReconciliation,0);
 assert.equal(report.results[0].status,'READY_FOR_SECOND_REVIEW');
 assert.equal(report.assurance.issuerIdentityVerified,false);
 assert.equal(report.assurance.peerUniverseEligible,false);
 assert.equal(report.assurance.tradingSignalsEnabled,false);
 assert.equal(exitCodeForReport(report),0);
});

test('does not echo the raw capture envelope or mutate either input buffer',()=>{
 const raw=capture(),manual=batch(),rawBefore=Buffer.from(raw),manualBefore=Buffer.from(manual);
 const report=auditBatch(raw,manual,metadata());
 const serialized=JSON.stringify(report);
 assert.deepEqual(raw,rawBefore);
 assert.deepEqual(manual,manualBefore);
 assert.equal(serialized.includes('"Items"'),false);
 assert.equal(serialized.includes('"instrumentName"'),false);
 assert.equal(serialized.includes('"companyNamePersian"'),false);
});

test('blocks a partial or malformed capture before attempting issuer reconciliation',()=>{
 const report=auditBatch(capture([marketRow({industrysubid:null})]),batch(),metadata());
 assert.equal(report.status,'CAPTURE_NOT_READY');
 assert.equal(report.results.length,0);
 assert.equal(exitCodeForReport(report),2);
});

test('allows an explicit symbol-collision snapshot to be reconciled by exact ISIN only',()=>{
 const raw=capture([
  marketRow(),
  marketRow({instrumentId:'IRO1ABCD0002',instrumentName:' فولاد '})
 ]);
 const report=auditBatch(raw,batch(),metadata());
 assert.equal(report.normalizationStatus,'REVIEW_REQUIRED_SYMBOL_COLLISIONS');
 assert.equal(report.status,'RECONCILIATION_REVIEW_COMPLETE');
 assert.deepEqual(report.results[0].warnings,['SNAPSHOT_SYMBOL_COLLISION_INSTRUMENT_ID_USED']);
 assert.equal(report.assurance.peerUniverseEligible,false);
});

test('marks duplicate manual ISIN submissions as unmatched and fails the batch',()=>{
 const report=auditBatch(capture(),batch([reconciliation(),reconciliation()]),metadata());
 assert.equal(report.status,'PARTIAL_NEEDS_REVIEW');
 assert.equal(report.counts.unmatched,2);
 assert.ok(report.results.every(item=>item.status==='DUPLICATE_RECONCILIATION_ISIN'));
 assert.equal(exitCodeForReport(report),1);
});

test('does not match a manual reconciliation to an ISIN absent from the capture',()=>{
 const report=auditBatch(capture(),batch([reconciliation({instrumentId:'IRO1ABCD0002'})]),metadata());
 assert.equal(report.status,'PARTIAL_NEEDS_REVIEW');
 assert.equal(report.results[0].status,'INSTRUMENT_NOT_FOUND_IN_CAPTURE');
 assert.equal(report.counts.unmatched,1);
});

test('counts non-ordinary instruments as explicit exclusions, never as peer candidates',()=>{
 const report=auditBatch(capture(),batch([reconciliation({securityType:'ETF'})]),metadata());
 assert.equal(report.status,'RECONCILIATION_REVIEW_COMPLETE');
 assert.equal(report.counts.nonOrdinaryExcluded,1);
 assert.equal(report.results[0].status,'NON_ORDINARY_SECURITY');
 assert.equal(report.assurance.peerUniverseEligible,false);
});

test('propagates human rejection and clarification as unresolved review outcomes',()=>{
 const rejected=auditBatch(capture(),batch([reconciliation({
  reviews:[{reviewerId:'reviewer-a',reviewedAt:REVIEWED_AT,decision:'REJECT'}]
 })]),metadata());
 assert.equal(rejected.status,'PARTIAL_NEEDS_REVIEW');
 assert.equal(rejected.results[0].status,'REJECTED_BY_HUMAN_REVIEW');
 const clarification=auditBatch(capture(),batch([reconciliation({
  reviews:[{reviewerId:'reviewer-a',reviewedAt:REVIEWED_AT,decision:'NEEDS_CLARIFICATION'}]
 })]),metadata());
 assert.equal(clarification.results[0].status,'NEEDS_CLARIFICATION');
});

test('requires the exact batch schema and a bounded non-empty record array',()=>{
 const wrong=Buffer.from(JSON.stringify({schema:'wrong',records:[reconciliation()]}));
 assert.equal(auditBatch(capture(),wrong,metadata()).status,'INVALID_RECONCILIATION_SCHEMA');
 const empty=Buffer.from(JSON.stringify({schema:BATCH_SCHEMA,records:[]}));
 assert.equal(auditBatch(capture(),empty,metadata()).status,'INVALID_RECONCILIATION_SCHEMA');
 const huge=Buffer.from(JSON.stringify({schema:BATCH_SCHEMA,records:Array(10001).fill(reconciliation())}));
 assert.equal(auditBatch(capture(),huge,metadata()).status,'INVALID_RECONCILIATION_SCHEMA');
});

test('distinguishes malformed UTF-8 and JSON reconciliation files',()=>{
 const utf8=auditBatch(capture(),Buffer.from([0xff,0xfe]),metadata());
 assert.equal(utf8.status,'INVALID_RECONCILIATION_FILE');
 assert.ok(utf8.errors.includes('INVALID_UTF8'));
 const json=auditBatch(capture(),Buffer.from('{"schema":', 'utf8'),metadata());
 assert.equal(json.status,'INVALID_RECONCILIATION_FILE');
 assert.ok(json.errors.includes('INVALID_JSON'));
});

test('rejects invalid capture provenance and never falls back to local file timestamps',()=>{
 const report=auditBatch(capture(),batch(),metadata({retrievedAt:'2026-12-30T12:30:00'}));
 assert.equal(report.status,'CAPTURE_NOT_READY');
 assert.equal(report.normalizationStatus,'INVALID_SNAPSHOT');
});

test('validates regular non-symlink private input files and size bounds',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sahamban-tse-batch-'));
 try{
  const file=path.join(dir,'capture.json'),link=path.join(dir,'linked.json');
  fs.writeFileSync(file,capture());
  fs.symlinkSync(file,link);
  const script=path.resolve(__dirname,'../tools/audit-tse-issuer-reconciliation-batch-v1.cjs');
  const linked=main(['--input',link,'--reconciliations',file,'--retrieved-at',RETRIEVED_AT],{
   stdout:{write(){}},stderr:{write(){}}
  });
  assert.equal(linked,2);
  assert.throws(()=>require('../tools/audit-tse-issuer-reconciliation-batch-v1.cjs')
   .readPrivateRegularFile(dir,MAX_RECONCILIATION_BYTES),/REGULAR_NON_SYMLINK_FILE_REQUIRED/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('rejects empty and oversized private files before reading their contents',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sahamban-tse-batch-size-'));
 try{
  const empty=path.join(dir,'empty.json');
  const large=path.join(dir,'large.json');
  fs.writeFileSync(empty,'');
  fs.writeFileSync(large,'123456');
  assert.throws(()=>readPrivateRegularFile(empty,16),/FILE_SIZE_OUT_OF_RANGE/);
  assert.throws(()=>readPrivateRegularFile(large,5),/FILE_SIZE_OUT_OF_RANGE/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('runs end-to-end on two private local files without writing beside them',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sahamban-tse-batch-e2e-'));
 try{
  const rawPath=path.join(dir,'MarketWatchCash.json');
  const manualPath=path.join(dir,'reconciliations.json');
  const raw=capture(),manual=batch();
  fs.writeFileSync(rawPath,raw);fs.writeFileSync(manualPath,manual);
  let stdout='',stderr='';
  const code=main(['--input',rawPath,'--reconciliations',manualPath,'--retrieved-at',RETRIEVED_AT],{
   stdout:{write(value){stdout+=value;}},stderr:{write(value){stderr+=value;}}
  });
  assert.equal(code,0,stderr);
  const report=JSON.parse(stdout);
  assert.equal(report.status,'RECONCILIATION_REVIEW_COMPLETE');
  assert.deepEqual(fs.readFileSync(rawPath),raw);
  assert.deepEqual(fs.readFileSync(manualPath),manual);
  assert.deepEqual(fs.readdirSync(dir).sort(),['MarketWatchCash.json','reconciliations.json']);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('contains no network, browser storage, or persistent application operations',()=>{
 const source=fs.readFileSync(path.resolve(__dirname,'../tools/audit-tse-issuer-reconciliation-batch-v1.cjs'),'utf8');
 assert.equal(source.includes('fetch('),false);
 assert.equal(source.includes('XMLHttpRequest'),false);
 assert.equal(source.includes('sendBeacon'),false);
 assert.equal(source.includes('localStorage'),false);
 assert.equal(source.includes('indexedDB'),false);
 assert.equal(source.includes('writeFileSync'),false);
});
