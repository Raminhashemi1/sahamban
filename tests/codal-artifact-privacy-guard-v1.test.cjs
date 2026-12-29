const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('every raw CODAL document mode is blocked on a public repository', async () => {
  const guard = await import('../codal-iran-relay/artifact-privacy-guard.mjs');
  for (const mode of guard.RAW_CODAL_ARTIFACT_MODES) {
    const result = guard.evaluateCodalArtifactPrivacy({ mode, repositoryPrivate: false });
    assert.equal(result.allowed, false, mode);
    assert.equal(result.code, 'RAW_CODAL_ARTIFACTS_FORBIDDEN_IN_PUBLIC_REPOSITORY', mode);
  }
});

test('raw CODAL document modes are allowed only on a private repository', async () => {
  const guard = await import('../codal-iran-relay/artifact-privacy-guard.mjs');
  for (const mode of guard.RAW_CODAL_ARTIFACT_MODES) {
    assert.deepEqual(guard.evaluateCodalArtifactPrivacy({ mode, repositoryPrivate: true }), { allowed: true, reason: 'PRIVATE_REPOSITORY' }, mode);
  }
});

test('bounded metadata and sanitized audit modes remain public-safe', async () => {
  const guard = await import('../codal-iran-relay/artifact-privacy-guard.mjs');
  for (const mode of guard.PUBLIC_SAFE_CODAL_MODES) {
    assert.deepEqual(guard.evaluateCodalArtifactPrivacy({ mode, repositoryPrivate: false }), { allowed: true, reason: 'PUBLIC_SAFE_MODE' }, mode);
  }
});

test('two fixed registration-notice PDFs remain public-safe because only sanitized facts are persisted', async () => {
  const guard = await import('../codal-iran-relay/artifact-privacy-guard.mjs');
  assert.deepEqual(guard.evaluateCodalArtifactPrivacy({ mode: 'foladregistrationnoticepdfs', repositoryPrivate: false }), {
    allowed: true, reason: 'PUBLIC_SAFE_MODE'
  });
});

test('sanitized Folad financial statement audit is public-safe and publishes only one manifest', async () => {
  const guard = await import('../codal-iran-relay/artifact-privacy-guard.mjs');
  assert.deepEqual(guard.evaluateCodalArtifactPrivacy({ mode: 'foladfinancialstatementaudit', repositoryPrivate: false }), {
    allowed: true, reason: 'PUBLIC_SAFE_MODE'
  });
  const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/codal-iran-relay-pilot.yml'), 'utf8');
  assert.match(workflow, /RUN_FOLAD_FINANCIAL_STATEMENT_AUDIT/);
  assert.match(workflow, /RUN_FOLAD_FINANCIAL_STATEMENT_AUDIT\\) \\[\\[ "\\$GITHUB_EVENT_NAME" == "workflow_dispatch" && "\\$GITHUB_REF" == "refs\\/heads\\/main" && "\\$\\{ACTOR,,\\}" == "raminhashemi1" \\]\\]/);
  const step = workflow.split('      - name: Publish sanitized Folad financial statement review manifest to workflow summary\n')[1]?.split('\n      - name:')[0];
  assert.ok(step, 'expected sanitized-only workflow summary step');
  assert.match(step, /capture\.json/);
  assert.match(step, /if: success\(\)/);
  assert.match(step, /cat "\$file"[\s\S]*GITHUB_STEP_SUMMARY/);
  assert.doesNotMatch(step, /actions\/upload-artifact|\.pdf|\.xlsx|rawText|extractedText/);
});

test('unknown modes fail closed even on a private repository', async () => {
  const guard = await import('../codal-iran-relay/artifact-privacy-guard.mjs');
  for (const repositoryPrivate of [false, true]) {
    const result = guard.evaluateCodalArtifactPrivacy({ mode: 'codal-new-unclassified-mode', repositoryPrivate });
    assert.equal(result.allowed, false);
    assert.equal(result.code, 'UNCLASSIFIED_CODAL_MODE_FORBIDDEN');
  }
});

test('mode allowlists are disjoint and duplicate-free', async () => {
  const guard = await import('../codal-iran-relay/artifact-privacy-guard.mjs');
  assert.equal(new Set(guard.RAW_CODAL_ARTIFACT_MODES).size, guard.RAW_CODAL_ARTIFACT_MODES.length);
  assert.equal(new Set(guard.PUBLIC_SAFE_CODAL_MODES).size, guard.PUBLIC_SAFE_CODAL_MODES.length);
  const all = [...guard.RAW_CODAL_ARTIFACT_MODES, ...guard.PUBLIC_SAFE_CODAL_MODES, ...guard.PRIVATE_MARKET_ARTIFACT_MODES];
  assert.equal(new Set(all).size, all.length, 'all classification lists must be disjoint and duplicate-free');
});

test('an empty mode represents no approved operation and is harmless', async () => {
  const guard = await import('../codal-iran-relay/artifact-privacy-guard.mjs');
  assert.deepEqual(guard.evaluateCodalArtifactPrivacy({ mode: '', repositoryPrivate: false }), { allowed: true, reason: 'NO_APPROVED_OPERATION' });
});

test('Module 11 raw next-session market evidence is private-only', async () => {
  const guard = await import('../codal-iran-relay/artifact-privacy-guard.mjs');
  for (const repositoryPrivate of [false, 'false', undefined]) {
    assert.deepEqual(guard.evaluateCodalArtifactPrivacy({ mode: 'foladnextsession28', repositoryPrivate }), {
      allowed: false, code: 'RAW_MARKET_ARTIFACTS_FORBIDDEN_IN_PUBLIC_REPOSITORY'
    });
  }
  for (const repositoryPrivate of [true, 'true']) {
    assert.deepEqual(guard.evaluateCodalArtifactPrivacy({ mode: 'foladnextsession28', repositoryPrivate }), {
      allowed: true, reason: 'PRIVATE_REPOSITORY'
    });
  }
});

test('every Iran relay workflow approval mode has an explicit privacy classification', async () => {
  const guard = await import('../codal-iran-relay/artifact-privacy-guard.mjs');
  const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/codal-iran-relay-pilot.yml'), 'utf8');
  const modes = new Set([...workflow.matchAll(/echo "mode=([a-z0-9]+)" >> "\$GITHUB_OUTPUT"/g)].map(match => match[1]));
  assert.ok(modes.has('foladnextsession28'), 'must include the live capture mode');
  assert.ok(modes.size >= 23, 'approval-mode extraction must cover the existing workflow');
  const classified = new Set([...guard.RAW_CODAL_ARTIFACT_MODES, ...guard.PUBLIC_SAFE_CODAL_MODES, ...guard.PRIVATE_MARKET_ARTIFACT_MODES]);
  for (const mode of modes) assert.ok(classified.has(mode), 'unclassified approval mode: ' + mode);
});

test('next-session raw artifact upload independently requires a private repository', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/codal-iran-relay-pilot.yml'), 'utf8');
  const step = workflow.split('      - name: Preserve next-session live Folad evidence and SHA-256 manifest\n')[1]?.split('\n      - name:')[0];
  assert.ok(step, 'expected raw upload step');
  assert.match(step, /if: always\(\) && github\.event\.repository\.private == true && steps\.approval\.outputs\.mode == 'foladnextsession28'/);
  assert.match(step, /path: test-artifacts\/tsetmc-iran-folad-live-20261228-v1\//);
});
