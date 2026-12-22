'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const probe=fs.readFileSync('tests/tse-db-public-portal-probe-v1.cjs','utf8');

test('official TSE database probe is one bounded read-only GET with no credentials or user data',()=>{
 assert.match(probe,/https:\/\/www\.tse\.ir\/tsedb\/main-page/);
 assert.match(probe,/method:'GET'/);
 assert.match(probe,/redirect:'manual'/);
 assert.match(probe,/AbortSignal\.timeout\(9000\)/);
 assert.match(probe,/MAX_BYTES=512\*1024/);
 assert.match(probe,/readBounded/);
 assert.doesNotMatch(probe,/Authorization|Bearer |localStorage|sessionStorage|sahamban-broker-holdings|portfolioData/);
});

test('portal timeouts and access/network failures remain unverified, never market-data PASS',()=>{
 assert.match(probe,/error\?\.name==='TimeoutError'/);
 assert.match(probe,/UNVERIFIED_NETWORK_TIMEOUT/);
 assert.match(probe,/UNVERIFIED_HTTP_RESPONSE/);
 assert.doesNotMatch(probe,/PASS_MARKET|VERIFIED_MARKET/);
});
