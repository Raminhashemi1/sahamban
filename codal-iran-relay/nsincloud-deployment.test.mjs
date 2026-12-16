import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const dockerfile = read('./Dockerfile');
const packageWorkflow = read('../.github/workflows/codal-nsincloud-package.yml');
const verifyWorkflow = read('../.github/workflows/codal-nsincloud-relay-verify.yml');
const guide = read('./NSINCLOUD-DEPLOYMENT-FA.md');

test('relay Docker image is provider-neutral and health-checks the actual service', () => {
  assert.match(dockerfile, /^FROM node:22-alpine/m);
  assert.doesNotMatch(dockerfile, /liara\.ir|liara\.run/i);
  assert.match(dockerfile, /USER node/);
  assert.match(dockerfile, /EXPOSE 8080/);
  assert.match(dockerfile, /HEALTHCHECK/);
  assert.match(dockerfile, /\/healthz/);
});

test('NSIN Cloud package workflow tests and builds without deploying or using credentials', () => {
  assert.match(packageWorkflow, /workflow_dispatch:/);
  assert.match(packageWorkflow, /npm --prefix codal-iran-relay test/);
  assert.match(packageWorkflow, /docker build --pull/);
  assert.match(packageWorkflow, /zip -X -r/);
  assert.match(packageWorkflow, /sahamban-codal-relay-nsincloud/);
  assert.match(packageWorkflow, /actions\/upload-artifact@v6/);
  assert.doesNotMatch(packageWorkflow, /secrets\.|CODAL_RELAY_TOKEN|api\.nsincloud\.ir|liara/i);
});

test('live verifier is marker-triggered, pins the relay token to NSIN Cloud hosts and preserves all 14-event gates', () => {
  assert.match(verifyWorkflow, /push:/);
  assert.ok(verifyWorkflow.includes('CODAL_RELAY_TOKEN: ${{ secrets.CODAL_RELAY_TOKEN }}'));
  assert.match(verifyWorkflow, /Load public relay URL from explicit marker file/);
  assert.ok(verifyWorkflow.includes('codal-iran-relay/NSINCLOUD-VERIFY-READY.txt'));
  assert.doesNotMatch(verifyWorkflow, /vars\\.CODAL_RELAY_URL/);
  assert.ok(verifyWorkflow.includes('codal-iran-relay/NSINCLOUD-VERIFY-READY.txt'));
  assert.ok(verifyWorkflow.includes(`        run: |
          echo "STOP REQUIRED:`));
  assert.match(verifyWorkflow, /secrets\.CODAL_RELAY_TOKEN/);
  assert.match(verifyWorkflow, /endsWith\('\.nsincloud\.ir'\)/);
  assert.match(verifyWorkflow, /verify-live-documents\.mjs/);
  assert.match(verifyWorkflow, /verify-live-event-windows\.mjs/);
  assert.match(verifyWorkflow, /eventWindowCount === 14/);
  assert.match(verifyWorkflow, /expectedMirrorTracingNoFetchedCount === 14/);
  assert.match(verifyWorkflow, /priceAdjustmentAllowed === false/);
  assert.match(verifyWorkflow, /actions\/upload-artifact@v6/);
  assert.doesNotMatch(verifyWorkflow, /LIARA_API_TOKEN|liara\.run|api\.nsincloud\.ir/);
});

test('operator guide requires Iran region, secret handling, spending cap and manual shutdown', () => {
  assert.match(guide, /ایران/);
  assert.match(guide, /CODAL_RELAY_TOKEN/);
  assert.match(guide, /۳۲/);
  assert.match(guide, /8080/);
  assert.match(guide, /سقف هزینه/);
  assert.match(guide, /خاموش/);
  assert.match(guide, /Production/i);
  assert.match(guide, /nsincloud\.ir/);
});
