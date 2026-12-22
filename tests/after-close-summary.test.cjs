'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {summarize,markdown}=require('./after-close-summary.cjs');
test('network timeout is never a market-data pass',()=>{
 const r=summarize({status:'UNVERIFIED_NETWORK'},{status:'UNVERIFIED_NETWORK'});
 assert.equal(r.status,'NOT_VERIFIED');
 assert.match(markdown(r),/Both GitHub-runner network paths timed out/);
});
test('gateway reachability cannot substitute for live quote verification',()=>{
 const r=summarize({status:'UNVERIFIED_NETWORK'},{status:'JSON_RESPONSE_RECEIVED'});
 assert.equal(r.status,'NOT_VERIFIED');
});
test('history publication lag never passes even if gateway is reachable',()=>{
 const r=summarize({status:'UNVERIFIED_HISTORY_NOT_PUBLISHED'},{status:'JSON_RESPONSE_RECEIVED'});
 assert.equal(r.status,'NOT_VERIFIED');
 assert.match(r.explain,/Do not merge/);
});
test('only strict CDN live verification permits verified status',()=>{
 const r=summarize({status:'AUTOMATED_QUOTE_CHECK_PASSED'},null);
 assert.equal(r.status,'VERIFIED_LIVE_QUOTE_AND_HISTORY');
 assert.match(markdown(r),/not physical-device acceptance/);
});
test('DNS, TLS, 403 and 429 remain explicit unverified outcomes',()=>{
 const cases=[
  ['UNVERIFIED_DNS_ERROR',/DNS resolution failed/],
  ['UNVERIFIED_TLS_ERROR',/TLS validation/],
  ['UNVERIFIED_ACCESS_DENIED',/HTTP 403/],
  ['UNVERIFIED_RATE_LIMITED',/HTTP 429/],
  ['UNVERIFIED_NON_JSON_RESPONSE',/not a valid JSON/]
 ];
 for(const [status,expected] of cases){
  const result=summarize({status},null);
  assert.equal(result.status,'NOT_VERIFIED');
  assert.match(result.explain,expected);
 }
});

test('missing or malformed reports cannot pass',()=>{
 for(const x of [null,{},[],{status:'AUTOMATED_QUOTE_CHECK_FAILED'}])
  assert.equal(summarize(x,null).status,'NOT_VERIFIED');
});
