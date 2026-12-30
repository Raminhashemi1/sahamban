'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {
 SOURCE_URL:CAPTURE_SOURCE_URL,normalizeMarketWatchCash
}=require('../tse-industry-classification-v1.js');
const {
 LEDGER_SCHEMA,OBSERVATION_SCHEMA,createEmptyLedger,validateLedger,appendSnapshot
}=require('../tse-industry-history-v1.js');

function row(patch={}){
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
function makeSnapshot({at='2026-12-30T12:30:00+03:30',hash='a'.repeat(64),items=[row()]}={}){
 return normalizeMarketWatchCash({Items:items},{
  sourceUrl:CAPTURE_SOURCE_URL,retrievedAt:at,sourceUpdatedAt:null,responseSha256:hash
 });
}
function clone(value){return JSON.parse(JSON.stringify(value));}

test('creates a versioned empty append-only ledger',()=>{
 const ledger=createEmptyLedger();
 assert.deepEqual(ledger,{schema:LEDGER_SCHEMA,observations:[]});
 assert.deepEqual(validateLedger(ledger),[]);
});

test('appends complete normalized observations by ISIN and leaves effective dates unverified',()=>{
 const snapshot=makeSnapshot({items:[
  row(),
  row({instrumentId:'IRO1ABCD0002',instrumentName:'نماد دوم',companyNamePersian:'شرکت دوم'})
 ]});
 const result=appendSnapshot(createEmptyLedger(),snapshot);
 assert.equal(result.status,'APPENDED_REVIEW_ONLY');
 assert.deepEqual(result.counts,{before:0,added:2,duplicates:0,after:2});
 assert.equal(result.ledger.observations[0].schema,OBSERVATION_SCHEMA);
 assert.equal(result.ledger.observations[0].sequence,1);
 assert.equal(result.ledger.observations[0].instrumentId,'IRO1FOLD0001');
 assert.equal(result.ledger.observations[0].observedAt,'2026-12-30T12:30:00+03:30');
 assert.equal(result.ledger.observations[0].effectiveFrom,null);
 assert.equal(result.ledger.observations[0].effectiveTo,null);
 assert.equal(result.ledger.observations[0].effectiveDateStatus,'NOT_PROVIDED_BY_CAPTURED_CONTRACT');
 assert.equal(result.ledger.observations[0].classificationStatus,'OBSERVED_UNVERIFIED');
 assert.equal(result.ledger.observations[0].peerEligible,false);
 assert.equal(result.peerUniverseEligible,false);
 assert.equal(result.classificationEffectiveDatesVerified,false);
 assert.equal(result.tradingSignalsEnabled,false);
 assert.deepEqual(validateLedger(result.ledger),[]);
});

test('records an observed classification change without inventing its legal effective date',()=>{
 const first=appendSnapshot(createEmptyLedger(),makeSnapshot());
 const second=appendSnapshot(first.ledger,makeSnapshot({
  at:'2026-12-31T12:30:00+03:30',hash:'b'.repeat(64),
  items:[row({industryid:32,industryname:'محصولات شیمیایی',industrysubid:3201,industrysubname:'مواد شیمیایی'})]
 }));
 assert.equal(second.status,'APPENDED_REVIEW_ONLY');
 assert.equal(second.ledger.observations.length,2);
 assert.equal(second.observedChanges.length,1);
 assert.equal(second.observedChanges[0].changeType,'OBSERVED_CLASSIFICATION_CHANGE_NOT_EFFECTIVE_DATE');
 assert.equal(second.observedChanges[0].effectiveDateVerified,false);
 assert.equal(second.observedChanges[0].effectiveFrom,null);
 assert.equal(second.ledger.observations[0].industry.code,'31');
 assert.equal(second.ledger.observations[1].industry.code,'32');
});

test('is idempotent for the same instrument, observation time and capture hash',()=>{
 const snapshot=makeSnapshot();
 const first=appendSnapshot(createEmptyLedger(),snapshot);
 const second=appendSnapshot(first.ledger,snapshot);
 assert.equal(second.status,'NO_NEW_OBSERVATIONS');
 assert.deepEqual(second.counts,{before:1,added:0,duplicates:1,after:1});
 assert.equal(second.ledger.observations.length,1);
});

test('rejects conflicting content under the same capture identity',()=>{
 const first=appendSnapshot(createEmptyLedger(),makeSnapshot());
 const conflicting=makeSnapshot({items:[row({industryid:32,industryname:'محصولات شیمیایی'})]});
 const result=appendSnapshot(first.ledger,conflicting);
 assert.equal(result.status,'INVALID_HISTORY_UPDATE');
 assert.ok(result.errors.includes('CAPTURE_IDENTITY_CONTENT_CONFLICT'));
});

test('rejects partial or collision-invalid captures instead of treating them as a complete market history',()=>{
 const partial=makeSnapshot({items:[
  row(),
  row({instrumentId:'IRO1ABCD0002',industryid:null})
 ]});
 assert.equal(partial.status,'PARTIAL_NEEDS_REVIEW');
 const result=appendSnapshot(createEmptyLedger(),partial);
 assert.equal(result.status,'INVALID_HISTORY_UPDATE');
 assert.ok(result.errors.includes('SNAPSHOT_MUST_BE_COMPLETE_AND_REVIEW_ONLY'));
});

test('rejects unapproved or altered source provenance',()=>{
 const snapshot=makeSnapshot();
 snapshot.source.url='https://example.com/fake';
 const result=appendSnapshot(createEmptyLedger(),snapshot);
 assert.equal(result.status,'INVALID_HISTORY_UPDATE');
 assert.ok(result.errors.includes('UNAPPROVED_CAPTURE_SOURCE'));
});

test('rejects fabricated effective dates even if attached to an otherwise valid snapshot',()=>{
 const snapshot=makeSnapshot();
 snapshot.records[0].effectiveFrom='2026-12-30';
 const result=appendSnapshot(createEmptyLedger(),snapshot);
 assert.equal(result.status,'INVALID_HISTORY_UPDATE');
 assert.ok(result.errors.includes('UNVERIFIED_EFFECTIVE_DATES_FORBIDDEN'));
});

test('rejects malformed normalized records without throwing or appending',()=>{
 const snapshot=makeSnapshot();
 snapshot.records[0].industry=null;
 const result=appendSnapshot(createEmptyLedger(),snapshot);
 assert.equal(result.status,'INVALID_HISTORY_UPDATE');
 assert.ok(result.errors.includes('INDUSTRY_INVALID'));
});

test('rejects a snapshot that tries to enable peer or trading eligibility',()=>{
 const snapshot=makeSnapshot();
 snapshot.peerUniverseEligible=true;
 const result=appendSnapshot(createEmptyLedger(),snapshot);
 assert.equal(result.status,'INVALID_HISTORY_UPDATE');
 assert.ok(result.errors.includes('ALL_ELIGIBILITY_FLAGS_MUST_REMAIN_FALSE'));
});

test('preserves older backfilled observations without calling them current changes',()=>{
 const newer=appendSnapshot(createEmptyLedger(),makeSnapshot({
  at:'2026-12-31T12:30:00+03:30',hash:'b'.repeat(64)
 }));
 const older=appendSnapshot(newer.ledger,makeSnapshot({
  at:'2026-12-29T12:30:00+03:30',hash:'c'.repeat(64),
  items:[row({industryid:32,industryname:'قدیمی'})]
 }));
 assert.equal(older.status,'APPENDED_REVIEW_ONLY');
 assert.equal(older.ledger.observations.length,2);
 assert.equal(older.observedChanges.length,0);
 assert.equal(older.ledger.observations[1].observedAt,'2026-12-29T12:30:00+03:30');
});

test('does not report a classification change for a symbol-only rename',()=>{
 const first=appendSnapshot(createEmptyLedger(),makeSnapshot());
 const second=appendSnapshot(first.ledger,makeSnapshot({
  at:'2026-12-31T12:30:00+03:30',hash:'b'.repeat(64),
  items:[row({instrumentName:'فولاد جدید'})]
 }));
 assert.equal(second.observedChanges.length,0);
});

test('does not mutate the caller ledger or snapshot',()=>{
 const snapshot=makeSnapshot();
 const beforeSnapshot=JSON.stringify(snapshot);
 const initial=createEmptyLedger();
 const beforeLedger=JSON.stringify(initial);
 appendSnapshot(initial,snapshot);
 assert.equal(JSON.stringify(snapshot),beforeSnapshot);
 assert.equal(JSON.stringify(initial),beforeLedger);
});

test('rejects malformed or non-contiguous existing ledger entries',()=>{
 const malformed={schema:LEDGER_SCHEMA,observations:[{sequence:2}]};
 const result=appendSnapshot(malformed,makeSnapshot());
 assert.equal(result.status,'INVALID_HISTORY_UPDATE');
 assert.ok(result.errors.includes('OBSERVATION_SCHEMA_INVALID'));
 assert.ok(result.errors.includes('OBSERVATION_SEQUENCE_INVALID'));
});

test('keeps observations tied to capture time, not the exchange effective date',()=>{
 const result=appendSnapshot(createEmptyLedger(),makeSnapshot());
 const item=result.ledger.observations[0];
 assert.equal(item.observedAt,item.source.retrievedAt);
 assert.equal(item.effectiveFrom,null);
 assert.equal(item.effectiveTo,null);
 assert.notEqual(item.observedAt,item.effectiveFrom);
});

test('is a pure offline ledger with no network or persistent-storage side effects',()=>{
 const source=fs.readFileSync(path.resolve(__dirname,'../tse-industry-history-v1.js'),'utf8');
 assert.ok(!source.includes('fetch('));
 assert.ok(!source.includes('XMLHttpRequest'));
 assert.ok(!source.includes('sendBeacon'));
 assert.ok(!source.includes('localStorage'));
 assert.ok(!source.includes('indexedDB'));
 assert.ok(!source.includes('writeFile'));
 assert.ok(!source.includes('unlink'));
});
