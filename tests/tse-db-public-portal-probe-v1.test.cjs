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

test('manual dispatch selects exactly one probe and defaults to TSE Database',()=>{
 const workflow=fs.readFileSync('.github/workflows/tsetmc-browser-cors-v149.yml','utf8');
 assert.match(workflow,/workflow_dispatch:\s*\n\s+inputs:\s*\n\s+probe:\s*\n\s+description:.*\n\s+required: true\n\s+type: choice\n\s+options:\s*\n\s+- tse-db\s*\n\s+- tsetmc-cors\s*\n\s+default: tse-db/);
 assert.match(workflow,/Probe official TSE database portal \(manual only\)\s*\n\s+if: github\.event_name == 'workflow_dispatch' && github\.event\.inputs\.probe == 'tse-db'/);
 assert.match(workflow,/Probe TSETMC browser-origin CORS \(manual only\)\s*\n\s+if: github\.event_name == 'workflow_dispatch' && github\.event\.inputs\.probe == 'tsetmc-cors'/);
 assert.match(workflow,/Install Playwright for manual browser-origin probe\s*\n\s+if: github\.event_name == 'workflow_dispatch' && github\.event\.inputs\.probe == 'tsetmc-cors'/);
 assert.match(workflow,/Install Chromium for manual browser-origin probe\s*\n\s+if: github\.event_name == 'workflow_dispatch' && github\.event\.inputs\.probe == 'tsetmc-cors'/);
 assert.match(workflow,/Preserve official TSE database portal discovery evidence\s*\n\s+if: always\(\) && github\.event_name == 'workflow_dispatch' && github\.event\.inputs\.probe == 'tse-db'/);
 assert.match(workflow,/Preserve browser-origin CORS evidence\s*\n\s+if: always\(\) && github\.event_name == 'workflow_dispatch' && github\.event\.inputs\.probe == 'tsetmc-cors'/);
});
