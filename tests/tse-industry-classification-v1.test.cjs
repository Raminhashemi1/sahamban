'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {
 SCHEMA,ADAPTER_VERSION,SOURCE_URL,MAX_ITEMS,normalizeMarketWatchCash
}=require('../tse-industry-classification-v1.js');

function row(patch={}){
 return {
  instrumentId:'IRO1FOLD0001',
  instrumentName:'فولاد',
  companyNamePersian:'فولاد مبارکه اصفهان',
  industryid:31,
  industryname:'فلزات اساسی',
  industrysubid:3101,
  industrysubname:'تولید فولاد',
  marketid:20,
  marketname:'بورس',
  markettypeid:1,
  markettypename:'بازار نقد',
  stateid:1,
  statename:'مجاز',
  ...patch
 };
}
function provenance(patch={}){
 return {
  sourceUrl:SOURCE_URL,
  retrievedAt:'2026-12-30T12:30:00+03:30',
  sourceUpdatedAt:null,
  responseSha256:'a'.repeat(64),
  ...patch
 };
}
function snapshot(items=[row()]){return {Items:items};}

test('normalizes the documented MarketWatchCash shape without promoting it to verified peer evidence',()=>{
 const result=normalizeMarketWatchCash(snapshot(),provenance());
 assert.equal(result.status,'NORMALIZED_REVIEW_ONLY');
 assert.equal(result.schema,SCHEMA);
 assert.equal(result.adapterVersion,ADAPTER_VERSION);
 assert.equal(result.source.url,SOURCE_URL);
 assert.equal(result.source.retrievedAt,'2026-12-30T12:30:00+03:30');
 assert.equal(result.source.responseSha256,'a'.repeat(64));
 assert.equal(result.source.hashVerificationStatus,'FORMAT_ONLY_NOT_RECOMPUTED');
 assert.equal(result.records.length,1);
 assert.equal(result.records[0].instrumentId,'IRO1FOLD0001');
 assert.equal(result.records[0].symbol,'فولاد');
 assert.equal(result.records[0].issuerName,'فولاد مبارکه اصفهان');
 assert.deepEqual(result.records[0].industry,{code:'31',name:'فلزات اساسی'});
 assert.deepEqual(result.records[0].subIndustry,{code:'3101',name:'تولید فولاد'});
 assert.equal(result.records[0].observedAt,'2026-12-30T12:30:00+03:30');
 assert.equal(result.records[0].effectiveFrom,null);
 assert.equal(result.records[0].effectiveTo,null);
 assert.equal(result.records[0].effectiveDateStatus,'NOT_PROVIDED_BY_CAPTURED_CONTRACT');
 assert.equal(result.records[0].issuerIdentityStatus,'INSTRUMENT_ONLY_LEGAL_ISSUER_NOT_VERIFIED');
 assert.equal(result.records[0].securityTypeStatus,'NOT_VERIFIED_BY_FEED_CONTRACT');
 assert.equal(result.records[0].peerEligible,false);
 assert.equal(result.records[0].asOfDate,undefined);
 assert.equal(result.peerUniverseEligible,false);
 assert.equal(result.industryClassificationStatus,'OBSERVED_UNVERIFIED');
 assert.equal(result.issuerIdentityStatus,'NOT_VERIFIED_LEGAL_ISSUER');
 assert.equal(result.securityTypeStatus,'NOT_VERIFIED_BY_FEED_CONTRACT');
 assert.equal(result.temporalStatus,'OBSERVED_AT_ONLY_NO_EFFECTIVE_DATES');
 assert.equal(result.entryEligible,false);
 assert.equal(result.tradingSignalsEnabled,false);
});

test('accepts explicit value/state wrappers without coercing unsafe numeric identifiers',()=>{
 const result=normalizeMarketWatchCash(snapshot([row({
  industryid:{value:31,state:0},
  industryname:{value:'فلزات اساسی',state:0},
  industrysubid:{value:3101,state:0}
 })]),provenance());
 assert.equal(result.status,'NORMALIZED_REVIEW_ONLY');
 assert.equal(result.records[0].industry.code,'31');
 assert.equal(result.records[0].subIndustry.code,'3101');
 const unsafe=normalizeMarketWatchCash(snapshot([row({industryid:9007199254740992})]),provenance());
 assert.equal(unsafe.status,'INVALID_SNAPSHOT');
 assert.ok(unsafe.errors.includes('NO_VALID_INSTRUMENT_ROWS'));
 assert.ok(unsafe.errors.includes('INDUSTRY_ID_INVALID'));
});

test('requires the exact HTTPS TSE gateway endpoint and complete timestamp/hash provenance',()=>{
 const badUrl=normalizeMarketWatchCash(snapshot(),provenance({sourceUrl:SOURCE_URL+'?x=1'}));
 assert.ok(badUrl.errors.includes('UNAPPROVED_SOURCE_URL'));
 const http=normalizeMarketWatchCash(snapshot(),provenance({sourceUrl:SOURCE_URL.replace('https:','http:')}));
 assert.ok(http.errors.includes('UNAPPROVED_SOURCE_URL'));
 const missingHash=normalizeMarketWatchCash(snapshot(),provenance({responseSha256:'not-a-hash'}));
 assert.ok(missingHash.errors.includes('RESPONSE_SHA256_FORMAT_INVALID'));
 const noZone=normalizeMarketWatchCash(snapshot(),provenance({retrievedAt:'2026-12-30T12:30:00'}));
 assert.ok(noZone.errors.includes('RETRIEVED_AT_MUST_BE_ISO8601_WITH_TIMEZONE'));
 const impossibleDate=normalizeMarketWatchCash(snapshot(),provenance({retrievedAt:'2026-02-30T12:30:00Z'}));
 assert.ok(impossibleDate.errors.includes('RETRIEVED_AT_MUST_BE_ISO8601_WITH_TIMEZONE'));
 const badUpdated=normalizeMarketWatchCash(snapshot(),provenance({sourceUpdatedAt:'2026-12-30'}));
 assert.ok(badUpdated.errors.includes('SOURCE_UPDATED_AT_MUST_BE_ISO8601_WITH_TIMEZONE'));
});

test('rejects malformed, empty, oversized and wholly invalid market-watch envelopes',()=>{
 assert.ok(normalizeMarketWatchCash([],provenance()).errors.includes('MARKET_WATCH_ITEMS_ARRAY_REQUIRED'));
 assert.ok(normalizeMarketWatchCash({Items:[]},provenance()).errors.includes('MARKET_WATCH_ITEM_COUNT_OUT_OF_RANGE'));
 assert.ok(normalizeMarketWatchCash({Items:Array(MAX_ITEMS+1).fill(row())},provenance())
  .errors.includes('MARKET_WATCH_ITEM_COUNT_OUT_OF_RANGE'));
 const invalid=normalizeMarketWatchCash(snapshot([row({instrumentId:123})]),provenance());
 assert.equal(invalid.status,'INVALID_SNAPSHOT');
 assert.ok(invalid.errors.includes('NO_VALID_INSTRUMENT_ROWS'));
 assert.equal(invalid.records.length,0);
});

test('keeps partial rows out of any peer-eligible universe and reports rejection codes',()=>{
 const result=normalizeMarketWatchCash(snapshot([
  row(),
  row({instrumentId:'IRO1ABCD0002',industrysubid:null})
 ]),provenance());
 assert.equal(result.status,'PARTIAL_NEEDS_REVIEW');
 assert.equal(result.counts.received,2);
 assert.equal(result.counts.normalized,1);
 assert.equal(result.counts.rejected,1);
 assert.ok(result.rejectedRows.some(item=>item.code==='SUBINDUSTRY_ID_INVALID'));
 assert.equal(result.peerUniverseEligible,false);
 assert.ok(result.records.every(item=>item.peerEligible===false));
});

test('fails the whole snapshot on duplicate exact instrument identifiers',()=>{
 const result=normalizeMarketWatchCash(snapshot([
  row(),
  row({instrumentName:'نماد دوم',industrysubid:3102})
 ]),provenance());
 assert.equal(result.status,'INVALID_SNAPSHOT');
 assert.deepEqual(result.errors,['DUPLICATE_INSTRUMENT_ID']);
 assert.equal(result.records.length,0);
});

test('flags duplicate display symbols without merging instruments or legal issuers',()=>{
 const result=normalizeMarketWatchCash(snapshot([
  row(),
  row({instrumentId:'IRO1ABCD0002',instrumentName:' فولاد ',companyNamePersian:'فولاد مبارکه اصفهان'})
 ]),provenance());
 assert.equal(result.status,'REVIEW_REQUIRED_SYMBOL_COLLISIONS');
 assert.equal(result.records.length,2);
 assert.ok(result.records.every(item=>item.symbolCollision));
 assert.ok(result.records.every(item=>item.peerEligible===false));
 assert.ok(result.warnings.includes('DUPLICATE_SYMBOLS_REQUIRE_INSTRUMENT_LEVEL_REVIEW'));
 assert.equal(result.issuerIdentityStatus,'NOT_VERIFIED_LEGAL_ISSUER');
});

test('does not infer common-share eligibility, legal issuer identity or historical effective dates',()=>{
 const result=normalizeMarketWatchCash(snapshot(),provenance());
 const record=result.records[0];
 assert.equal(record.securityTypeStatus,'NOT_VERIFIED_BY_FEED_CONTRACT');
 assert.equal(record.issuerIdentityStatus,'INSTRUMENT_ONLY_LEGAL_ISSUER_NOT_VERIFIED');
 assert.equal(record.effectiveFrom,null);
 assert.equal(record.effectiveTo,null);
 assert.equal(result.peerUniverseEligible,false);
 assert.equal(result.tradingSignalsEnabled,false);
});

test('is a pure offline normalizer with no network or storage side effects',()=>{
 const source=fs.readFileSync(path.resolve(__dirname,'../tse-industry-classification-v1.js'),'utf8');
 assert.ok(!source.includes('fetch('));
 assert.ok(!source.includes('XMLHttpRequest'));
 assert.ok(!source.includes('sendBeacon'));
 assert.ok(!source.includes('localStorage'));
 assert.ok(!source.includes('indexedDB'));
});
