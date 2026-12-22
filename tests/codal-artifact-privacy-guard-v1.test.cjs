const test = require('node:test');
const assert = require('node:assert/strict');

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
  assert.deepEqual(guard.RAW_CODAL_ARTIFACT_MODES.filter(mode => guard.PUBLIC_SAFE_CODAL_MODES.includes(mode)), []);
});

test('an empty mode represents no approved operation and is harmless', async () => {
  const guard = await import('../codal-iran-relay/artifact-privacy-guard.mjs');
  assert.deepEqual(guard.evaluateCodalArtifactPrivacy({ mode: '', repositoryPrivate: false }), { allowed: true, reason: 'NO_APPROVED_OPERATION' });
});
