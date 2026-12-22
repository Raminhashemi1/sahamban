'use strict';
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const assert=require('node:assert/strict');

const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');

test('push and PR smoke retain deterministic market tests but do not execute live probes',()=>{
 const smoke=read('.github/workflows/smoke-tests.yml');
 for(const script of [
  'live-market-connectivity.cjs',
  'tsetmc-worker-live-v1.cjs',
  'live-broker-market-connectivity.cjs'
 ]){
  const escaped=script.replaceAll('.','\\.');
  assert.doesNotMatch(smoke,new RegExp('run:\\s*node\\s+tests/'+escaped+'(?:\\s|$)'),script+' must not run in push/PR smoke');
 }
 assert.match(smoke,/node --test tests\\/tsetmc-worker-live-v1\\.test\\.cjs/);
 assert.match(smoke,/node --test tests\\/live-broker-market-connectivity\\.test\\.cjs/);
});

test('after-close live market probe is manual-only while the scheduled monitor remains available',()=>{
 const after=read('.github/workflows/live-market-after-close.yml');
 assert.match(after,/\\n  workflow_dispatch:/);
 assert.doesNotMatch(after,/\\n  push:/);
 const monitor=read('.github/workflows/live-market-monitor-v135.yml');
 assert.match(monitor,/\\n  workflow_dispatch:/);
 assert.match(monitor,/\\n  schedule:/);
});

test('deployed Worker upstream diagnostic remains explicitly dispatchable',()=>{
 const worker=read('.github/workflows/cloudflare-worker-upstream-diagnostic.yml');
 assert.match(worker,/\\n  workflow_dispatch:/);
 const pilot=read('.github/workflows/cloudflare-pilot-deploy.yml');
 assert.match(pilot,/DEPLOY_PILOT_NO_PAYMENTS/);
 assert.match(pilot,/workflow_dispatch:/);
});
