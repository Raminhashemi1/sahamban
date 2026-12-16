import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(
  new URL('../.github/workflows/codal-iran-relay-pilot.yml', import.meta.url),
  'utf8'
);

function jobBlock(name, nextName = null) {
  const pattern = nextName
    ? new RegExp('^  ' + name + ':\\n([\\s\\S]*?)(?=^  ' + nextName + ':)', 'm')
    : new RegExp('^  ' + name + ':\\n([\\s\\S]*)

test('manual pilot defaults to the non-deploying SKIP choice', () => {
  assert.match(workflow, /type: choice\\s+default: SKIP\\s+options:\\s+- SKIP/m);
  assert.match(workflow, /- PREFLIGHT_ONLY/);
  assert.match(workflow, /- RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST/);
});

test('SKIP job performs no Liara API call or deployment operation', () => {
  const block = jobBlock('no-deployment', 'preflight-only');
  assert.match(block, /if: inputs\\.approval == 'SKIP'/);
  assert.doesNotMatch(block, /npx .*liara|LIARA_API_TOKEN|app start|deploy --platform|env set/i);
});

test('PREFLIGHT_ONLY validates credentials and reads app/plan without mutation', () => {
  const block = jobBlock('preflight-only', 'egress-test');
  assert.match(block, /if: inputs\\.approval == 'PREFLIGHT_ONLY'/);
  assert.match(block, /secrets\\.LIARA_API_TOKEN/);
  assert.match(block, /secrets\\.CODAL_RELAY_TOKEN/);
  assert.match(block, /vars\\.LIARA_APP_NAME/);
  assert.match(block, /app list --output json/);
  assert.match(block, /plan list --output json/);
  assert.match(block, /verifyIranDockerApp/);
  assert.match(block, /LIARA_APP_MUST_BE_STOPPED_BEFORE_PILOT|verifyIranDockerApp/);
  assert.doesNotMatch(block, /\\b(?:env set|app start|deploy --platform|app stop)\\b/i);
  assert.doesNotMatch(block, /echo ["']\\$LIARA_API_TOKEN|echo ["']\\$CODAL_RELAY_TOKEN/);
});

test('deployment job is gated by the exact explicit approval choice', () => {
  const block = jobBlock('egress-test');
  assert.match(block, /if: inputs\\.approval == 'RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST'/);
  assert.match(block, /test "\\$APPROVAL" = "RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST"/);
  assert.match(block, /Deploy the relay to the Iran region/);
  assert.match(block, /Stop the temporary app after the egress test/);
});
, 'm');
  const match = workflow.match(pattern);
  assert.ok(match, 'workflow job block is present: ' + name);
  return match[1];
}

test('manual pilot defaults to the non-deploying SKIP choice', () => {
  assert.match(workflow, /type: choice\\s+default: SKIP\\s+options:\\s+- SKIP/m);
  assert.match(workflow, /- PREFLIGHT_ONLY/);
  assert.match(workflow, /- RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST/);
});

test('SKIP job performs no Liara API call or deployment operation', () => {
  const block = jobBlock('no-deployment', 'preflight-only');
  assert.match(block, /if: inputs\\.approval == 'SKIP'/);
  assert.doesNotMatch(block, /npx .*liara|LIARA_API_TOKEN|app start|deploy --platform|env set/i);
});

test('PREFLIGHT_ONLY validates credentials and reads app/plan without mutation', () => {
  const block = jobBlock('preflight-only', 'egress-test');
  assert.match(block, /if: inputs\\.approval == 'PREFLIGHT_ONLY'/);
  assert.match(block, /secrets\\.LIARA_API_TOKEN/);
  assert.match(block, /secrets\\.CODAL_RELAY_TOKEN/);
  assert.match(block, /vars\\.LIARA_APP_NAME/);
  assert.match(block, /app list --output json/);
  assert.match(block, /plan list --output json/);
  assert.match(block, /verifyIranDockerApp/);
  assert.match(block, /LIARA_APP_MUST_BE_STOPPED_BEFORE_PILOT|verifyIranDockerApp/);
  assert.doesNotMatch(block, /\\b(?:env set|app start|deploy --platform|app stop)\\b/i);
  assert.doesNotMatch(block, /echo ["']\\$LIARA_API_TOKEN|echo ["']\\$CODAL_RELAY_TOKEN/);
});

test('deployment job is gated by the exact explicit approval choice', () => {
  const block = jobBlock('egress-test', 'unused-next-job');
  assert.match(block, /if: inputs\\.approval == 'RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST'/);
  assert.match(block, /test "\\$APPROVAL" = "RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST"/);
  assert.match(block, /Deploy the relay to the Iran region/);
  assert.match(block, /Stop the temporary app after the egress test/);
});
