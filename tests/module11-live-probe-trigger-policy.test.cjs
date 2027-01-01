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
  assert.equal(smoke.includes('run: node tests/'+script),false,script+' must not run in push/PR smoke');
 }
 assert.ok(smoke.includes('node --test tests/tsetmc-worker-live-v1.test.cjs'));
 assert.ok(smoke.includes('node --test tests/live-broker-market-connectivity.test.cjs'));
});

test('recurring monitor skips the previous and rescheduled one-shot dates while remaining scheduled on other dates',()=>{
 const after=read('.github/workflows/live-market-after-close.yml');
 const afterTriggers=after.split(/\r?\n/).slice(0,10).join('\n');
 assert.ok(afterTriggers.includes('workflow_dispatch:'));
 assert.equal(afterTriggers.includes('push:'),false);
 const monitor=read('.github/workflows/live-market-monitor-v135.yml');
 const monitorTriggers=monitor.split(/\r?\n/).slice(0,18).join('\n');
 assert.ok(monitorTriggers.includes('workflow_dispatch:'));
 assert.ok(monitorTriggers.includes('schedule:'));
 assert.ok(monitor.includes('Guard recurring TSETMC monitor on the one-shot capture date'));
 assert.ok(monitor.includes('TZ=Asia/Tehran date +%F'));
 assert.ok(monitor.includes('if [[ "$tehran_date" == "2026-12-26" || "$tehran_date" == "2026-12-27" || "$tehran_date" == "2026-12-28" || "$tehran_date" == "2027-01-02" ]]'));
 const liveAt=monitor.indexOf('- name: Check live public quote (read-only; never reads portfolio)');
 assert.ok(liveAt>=0);
 const nextStep=monitor.indexOf('\n      - ',liveAt+1);
 const liveBlock=monitor.slice(liveAt,nextStep<0?monitor.length:nextStep);
 assert.ok(liveBlock.includes("if: steps.one-shot-guard.outputs.skip_live_probe != 'true'"));
 const pilot=read('.github/workflows/codal-iran-relay-pilot.yml');
 const scheduledCrons=[...pilot.matchAll(/cron: '([^']+)'/g)].map(match=>match[1]);
 assert.deepEqual(scheduledCrons,[
  '30 6 2 1 *','45 6 2 1 *','0 7 2 1 *','15 7 2 1 *','30 7 2 1 *'
 ]);
 assert.ok(pilot.includes('RUN_FOLAD_LIVE_NEXT_SESSION_20270102'));
 assert.ok(pilot.includes('RUN_FOLAD_LIVE_NEXT_SESSION_20270102_MANUAL_FALLBACK'));
 assert.ok(pilot.includes("github.event.repository.private == true && steps.approval.outputs.mode == 'foladnextsession20270102'"));
 assert.ok(pilot.includes("github.event.repository.private != true && steps.approval.outputs.mode == 'foladnextsession20270102'"));
 assert.ok(pilot.includes('sahamban-tsetmc-iran-folad-live-20270102-manifest-v1'));
 assert.ok(pilot.includes('path: test-artifacts/tsetmc-iran-folad-live-20270102-v1/public-manifest.json'));

 assert.ok(pilot.includes('nextSessionManualFallbackOpen'));
 assert.ok(pilot.includes('run-name:'));
 assert.ok(pilot.includes('display_title == $title'));
 assert.ok(pilot.includes('.event == "schedule" or .event == "workflow_dispatch"'));
 assert.ok(pilot.includes('"$GITHUB_REF" == "refs/heads/main"'));
 assert.equal(pilot.split('ACTOR: ${{ github.actor }}').length-1,2);
 assert.ok(pilot.includes('"${ACTOR,,}" != "raminhashemi1"'));
 assert.ok(pilot.includes('"${ACTOR,,}" == "raminhashemi1"'));
 assert.ok(pilot.includes('Manual Module 11 fallback is restricted to repository owner Raminhashemi1.'));
 assert.ok(pilot.includes('tehran_date="$(TZ=Asia/Tehran date +%F)"'));
 assert.ok(pilot.includes('[[ "$tehran_date" != "2027-01-02" ]]'));
 assert.ok(pilot.includes('SKIP expired one-shot Module 11 capture'));
 assert.ok(pilot.includes('actions: read'));
 assert.ok(pilot.includes('schedule-dedupe:'));
 assert.ok(pilot.includes("needs.schedule-dedupe.outputs.run_capture != 'false'"));
 assert.ok(pilot.includes('run_started_at != null'));
 assert.ok(pilot.includes('name == "egress-test" and .started_at != null'));
 assert.equal(pilot.includes('name == "egress-test" and .conclusion != "skipped"'),false);
 assert.ok(pilot.includes('No earlier Module 11 schedule/manual egress-test attempt exists'));
 assert.ok(pilot.includes('RUN_FOLAD_LIVE_NEXT_SESSION_20270102" || "$APPROVAL" == "RUN_FOLAD_LIVE_NEXT_SESSION_20270102_MANUAL_FALLBACK'));
});


test('Module 11 2 January capture has a guarded owner-only manual fallback after the scheduled window',()=>{
 const pilot=read('.github/workflows/codal-iran-relay-pilot.yml');
 const capture=require('./tsetmc-iran-relay-capture-v1.cjs');
 assert.equal(capture.nextSessionWindowOpen(new Date('2027-01-02T06:30:00.000Z')),true); // Saturday 10:00 Tehran
 assert.equal(capture.nextSessionWindowOpen(new Date('2027-01-02T09:29:59.000Z')),true); // 12:59:59 Tehran
 assert.equal(capture.nextSessionWindowOpen(new Date('2027-01-02T09:30:00.000Z')),false); // 13:00 Tehran, session closed
 assert.equal(capture.nextSessionWindowOpen(new Date('2026-12-27T06:30:00.000Z')),false); // wrong date
 assert.equal(capture.nextSessionManualFallbackOpen(new Date('2027-01-02T07:39:59.000Z')),false); // before 11:10 Tehran
 assert.equal(capture.nextSessionManualFallbackOpen(new Date('2027-01-02T07:40:00.000Z')),true); // 11:10 Tehran
 assert.equal(capture.nextSessionManualFallbackOpen(new Date('2027-01-02T09:30:00.000Z')),false); // 13:00 Tehran, session closed
 assert.ok(pilot.includes('RUN_FOLAD_LIVE_NEXT_SESSION_20270102_MANUAL_FALLBACK'));
 assert.ok(pilot.includes('Manual Module 11 fallback must be dispatched from main.'));
});

test('deployed Worker upstream diagnostic remains explicitly dispatchable',()=>{
 const worker=read('.github/workflows/cloudflare-worker-upstream-diagnostic.yml');
 const workerTriggers=worker.split(/\r?\n/).slice(0,14).join('\n');
 assert.ok(workerTriggers.includes('workflow_dispatch:'));
 const pilot=read('.github/workflows/cloudflare-pilot-deploy.yml');
 assert.ok(pilot.includes('DEPLOY_PILOT_NO_PAYMENTS'));
 assert.ok(pilot.includes('workflow_dispatch:'));
});

test('TSETMC browser-origin live probes are manual-only while local schema tests remain automatic',()=>{
 const cors=read('.github/workflows/tsetmc-browser-cors-v149.yml');
 for(const step of [
  'Install Playwright for manual browser-origin probe',
  'Install Chromium for manual browser-origin probe',
  'Probe official TSE database portal (manual only)',
  'Probe TSETMC browser-origin CORS (manual only)'
 ]){
  const at=cors.indexOf('- name: '+step);
  assert.ok(at>=0,step);
  const nextStep=cors.indexOf('\n      - ',at+1);
  const block=cors.slice(at,nextStep<0?cors.length:nextStep);
  assert.ok(block.includes("if: github.event_name == 'workflow_dispatch'"),step+' must be manual-only');
 }
 assert.ok(cors.includes('run: node --test tests/tse-db-public-portal-probe-v1.test.cjs'));
 assert.ok(cors.includes("on:\n  pull_request:"));
 assert.ok(cors.includes("workflow_dispatch:"));
 assert.match(cors,/run: node tests\/tse-db-public-portal-probe-v1\.cjs/);
 assert.match(cors,/run: node tests\/tsetmc-browser-cors-v149\.cjs/);
});
