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
  const all = [...guard.RAW_CODAL_ARTIFACT_MODES, ...guard.PUBLIC_SAFE_CODAL_MODES, ...guard.PRIVATE_MARKET_ARTIFACT_MODES, ...guard.PUBLIC_SAFE_MARKET_MANIFEST_MODES];
  assert.equal(new Set(all).size, all.length, 'all classification lists must be disjoint and duplicate-free');
});

test('an empty mode represents no approved operation and is harmless', async () => {
  const guard = await import('../codal-iran-relay/artifact-privacy-guard.mjs');
  assert.deepEqual(guard.evaluateCodalArtifactPrivacy({ mode: '', repositoryPrivate: false }), { allowed: true, reason: 'NO_APPROVED_OPERATION' });
});

test('Module 11 public capture mode is safe only because public artifact contains a sanitized manifest', async () => {
  const guard = await import('../codal-iran-relay/artifact-privacy-guard.mjs');
  for (const repositoryPrivate of [false, 'false', undefined, true, 'true']) {
    assert.deepEqual(guard.evaluateCodalArtifactPrivacy({ mode: 'foladnextsession20270102', repositoryPrivate }), {
      allowed: true, reason: 'PUBLIC_SAFE_SANITIZED_MARKET_MANIFEST'
    });
  }
});

test('every Iran relay workflow approval mode has an explicit privacy classification', async () => {
  const guard = await import('../codal-iran-relay/artifact-privacy-guard.mjs');
  const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/codal-iran-relay-pilot.yml'), 'utf8');
  const modes = new Set([...workflow.matchAll(/echo "mode=([a-z0-9]+)" >> "\$GITHUB_OUTPUT"/g)].map(match => match[1]));
  assert.ok(modes.has('foladnextsession20270102'), 'must include the live capture mode');
  assert.ok(modes.size >= 23, 'approval-mode extraction must cover the existing workflow');
  const classified = new Set([...guard.RAW_CODAL_ARTIFACT_MODES, ...guard.PUBLIC_SAFE_CODAL_MODES, ...guard.PRIVATE_MARKET_ARTIFACT_MODES, ...guard.PUBLIC_SAFE_MARKET_MANIFEST_MODES]);
  for (const mode of modes) assert.ok(classified.has(mode), 'unclassified approval mode: ' + mode);
});

test('next-session raw artifact upload independently requires a private repository', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/codal-iran-relay-pilot.yml'), 'utf8');
  const step = workflow.split('      - name: Preserve next-session live Folad evidence and SHA-256 manifest\n')[1]?.split('\n      - name:')[0];
  assert.ok(step, 'expected raw upload step');
  assert.match(step, /if: always\(\) && github\.event\.repository\.private == true && steps\.approval\.outputs\.mode == 'foladnextsession20270102'/);
  assert.match(step, /path: test-artifacts\/tsetmc-iran-folad-live-20270102-v1\//);
});


test('public Module 11 artifact uploads only the sanitized manifest', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/codal-iran-relay-pilot.yml'), 'utf8');
  const step = workflow.split('      - name: Preserve sanitized next-session manifest only for the public repository\n')[1]?.split('\n      - name:')[0];
  assert.ok(step, 'expected sanitized public manifest upload step');
  assert.match(step, /if: always\(\) && github\.event\.repository\.private != true && steps\.approval\.outputs\.mode == 'foladnextsession20270102'/);
  assert.match(step, /path: test-artifacts\/tsetmc-iran-folad-live-20270102-v1\/public-manifest\.json/);
  assert.equal((step.match(/path: /g) || []).length, 1, 'public artifact must upload exactly one sanitized manifest file');
});
