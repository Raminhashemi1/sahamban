'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function artifactRetention(workflowPath, artifactName) {
  const content = fs.readFileSync(path.join(ROOT, workflowPath), 'utf8');
  const token = 'name: ' + artifactName;
  const nameIndex = content.indexOf(token);
  assert.notEqual(nameIndex, -1, 'missing artifact: ' + artifactName);
  assert.equal(content.indexOf(token, nameIndex + token.length), -1, 'duplicate artifact: ' + artifactName);
  const actionIndex = content.lastIndexOf('uses: actions/upload-artifact', nameIndex);
  assert.ok(actionIndex >= 0, 'missing upload-artifact action for ' + artifactName);
  const retentionIndex = content.indexOf('retention-days:', nameIndex);
  assert.ok(retentionIndex >= 0, 'missing retention-days for ' + artifactName);
  const stepStart = content.lastIndexOf('\n      - ', actionIndex) + 1;
  const stepEnd = content.indexOf('\n      - ', retentionIndex);
  const block = content.slice(stepStart, stepEnd < 0 ? content.length : stepEnd);
  assert.match(block, /uses: actions\/upload-artifact@/);
  const match = block.match(/retention-days:\s*([^\r\n]+)/);
  assert.ok(match, 'retention value missing for ' + artifactName);
  return match[1].trim();
}

test('synthetic CI evidence artifacts expire after three days', () => {
  const expected = [
    ['.github/workflows/smoke-tests.yml', 'sahamban-pwa-install-v119-chromium'],
    ['.github/workflows/smoke-tests.yml', 'sahamban-a11y-chromium-v118'],
    ['.github/workflows/smoke-tests.yml', 'sahamban-chromium-holdings-ui-v117'],
    ['.github/workflows/smoke-tests.yml', 'sahamban-android-lowend-v110'],
    ['.github/workflows/webkit-mobile-v106.yml', 'sahamban-pwa-install-v119-webkit'],
    ['.github/workflows/webkit-mobile-v106.yml', 'sahamban-a11y-webkit-v118'],
    ['.github/workflows/webkit-mobile-v106.yml', 'sahamban-webkit-holdings-ui-v117'],
    ['.github/workflows/broker-amount-limits-v124.yml', 'sahamban-broker-limits-v124'],
    ['.github/workflows/holdings-lifecycle-v121.yml', 'sahamban-synthetic-holdings-v121'],
    ['.github/workflows/holdings-lifecycle-v127.yml', 'sahamban-synthetic-holdings-v127'],
    ['.github/workflows/portfolio-editing-lifecycle-v149.yml', 'sahamban-portfolio-editing-lifecycle-v149'],
    ['.github/workflows/pwa-asset-integrity-v125.yml', 'sahamban-pwa-assets-v125'],
    ['.github/workflows/quote-basis-v122.yml', 'sahamban-mocked-quote-v122']
  ];
  for (const [workflow, artifact] of expected) {
    assert.equal(artifactRetention(workflow, artifact), '3', workflow + ' / ' + artifact);
  }
});

test('manual, failure and raw-source evidence keep their longer retention windows', () => {
  assert.equal(artifactRetention('.github/workflows/smoke-tests.yml', 'sahamban-module-3-live-three-mode-v163'), '14');
  assert.equal(artifactRetention('.github/workflows/smoke-tests.yml', 'sahamban-chromium-failure'), '7');
  assert.equal(artifactRetention('.github/workflows/webkit-mobile-v106.yml', 'sahamban-webkit-mobile-failure'), '7');
  assert.equal(artifactRetention('.github/workflows/android-pilot-debug.yml', 'sahmino-android-codal-native-debug-v2-TEST-ONLY'), "${{ github.event_name == 'workflow_dispatch' && 7 || 3 }}");
  assert.equal(artifactRetention('.github/workflows/codal-iran-relay-pilot.yml', 'sahamban-codal-iran-original-documents-v1'), '30');
});
