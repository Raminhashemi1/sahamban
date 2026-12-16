import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(
  new URL('../.github/workflows/codal-iran-relay-pilot.yml', import.meta.url),
  'utf8'
);

function jobBlock(name, nextName = null) {
  const header = '  ' + name + ':\n';
  const start = workflow.indexOf(header);
  assert.notEqual(start, -1, 'workflow job block is present: ' + name);
  const contentStart = start + header.length;
  const end = nextName
    ? workflow.indexOf('  ' + nextName + ':\n', contentStart)
    : workflow.length;
  assert.notEqual(end, -1, 'next workflow job block is present: ' + nextName);
  return workflow.slice(contentStart, end);
}

test('manual pilot defaults to the non-deploying SKIP choice', () => {
  assert.match(workflow, /type: choice/);
  assert.match(workflow, /default: SKIP/);
  assert.match(workflow, /- SKIP/);
  assert.match(workflow, /- PREFLIGHT_ONLY/);
  assert.match(workflow, /- RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST/);
});

test('SKIP job performs no Liara API call or deployment operation', () => {
  const block = jobBlock('no-deployment', 'preflight-only');
  assert.match(block, /if: inputs\.approval == 'SKIP'/);
  assert.doesNotMatch(block, /npx .*liara|LIARA_API_TOKEN|app start|deploy --platform|env set/i);
});

test('PREFLIGHT_ONLY validates credentials and reads app/plan without mutation', () => {
  const block = jobBlock('preflight-only', 'egress-test');
  assert.match(block, /if: inputs\.approval == 'PREFLIGHT_ONLY'/);
  assert.match(block, /secrets\.LIARA_API_TOKEN/);
  assert.match(block, /secrets\.CODAL_RELAY_TOKEN/);
  assert.match(block, /vars\.LIARA_APP_NAME/);
  assert.ok(block.includes('@liara/cli@9.7.0 app list --output json'));
  assert.ok(block.includes('@liara/cli@9.7.0 plan list --output json'));
  assert.match(block, /verifyIranDockerApp/);
  assert.doesNotMatch(block, /\b(?:env set|app start|deploy --platform|app stop)\b/i);
  assert.doesNotMatch(block, /echo ["']\$LIARA_API_TOKEN|echo ["']\$CODAL_RELAY_TOKEN/);
});

test('deployment job is gated by the exact explicit approval choice', () => {
  const block = jobBlock('egress-test');
  assert.match(block, /if: inputs\.approval == 'RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST'/);
  assert.match(block, /test "\$APPROVAL" = "RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST"/);
  assert.match(block, /Deploy the relay to the Iran region/);
  assert.match(block, /Stop the temporary app after the egress test/);
});

test('cleanup is armed before Liara app start and verifies stop even after failures', () => {
  const block = jobBlock('egress-test');
  const start = block.indexOf('      - name: Start the pre-created temporary app');
  const output = block.indexOf('echo "start_attempted=true" >> "$GITHUB_OUTPUT"', start);
  const command = block.indexOf('liara app start', start);
  const stop = block.indexOf('Stop the temporary app after the egress test');
  const verify = block.indexOf('Verify the temporary app is stopped', stop);
  assert.ok(start >= 0 && output > start && command > output && stop > command && verify > stop);
  assert.match(block.slice(stop, verify), /if: always\(\) && steps\.start-app\.outputs\.start_attempted == 'true'/);
  assert.match(block.slice(stop, verify), /continue-on-error: true/);
  assert.match(block.slice(verify), /verifyLiaraAppStopped/);
});
