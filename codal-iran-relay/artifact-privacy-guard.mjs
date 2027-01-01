import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export const RAW_CODAL_ARTIFACT_MODES = Object.freeze([
  'codal','codal2026','codalattachment','codalhistory','codalpre2020pdfs',
  'codaloldpdfs','codaloldattachments','codaloldpayments','codaloldfinancial',
  'codaldiagnostic','codaloriginalcandidate'
]);

// The one-shot capture keeps raw payload files only in the ephemeral runner workspace.
// On a public repository, only the sanitized capture.json manifest is uploaded.
// The full raw payload artifact remains separately gated to private repositories.
export const PRIVATE_MARKET_ARTIFACT_MODES = Object.freeze([]);

export const PUBLIC_SAFE_MARKET_MANIFEST_MODES = Object.freeze([
  'foladnextsession20270102'
]);

export const PUBLIC_SAFE_CODAL_MODES = Object.freeze([
  'skip','cleanup','tsetmc','recheck','foladtrades','foladsession20','foladwatch20',
  'foladfollowup20','folad13663','foladregistrationattachments','foladregistrationaudit','foladregistrationnotices','foladregistrationnoticepdfs',
  'codalpre2020','codaloldgaps'
]);

export function evaluateCodalArtifactPrivacy({ mode, repositoryPrivate } = {}) {
  const normalizedMode = String(mode ?? '').trim();
  const isPrivate = repositoryPrivate === true || String(repositoryPrivate).toLowerCase() === 'true';
  if (!normalizedMode) return { allowed: true, reason: 'NO_APPROVED_OPERATION' };
  if (PUBLIC_SAFE_CODAL_MODES.includes(normalizedMode)) return { allowed: true, reason: 'PUBLIC_SAFE_MODE' };
  if (PUBLIC_SAFE_MARKET_MANIFEST_MODES.includes(normalizedMode)) return { allowed: true, reason: 'PUBLIC_SAFE_SANITIZED_MARKET_MANIFEST' };
  if (RAW_CODAL_ARTIFACT_MODES.includes(normalizedMode)) {
    return isPrivate
      ? { allowed: true, reason: 'PRIVATE_REPOSITORY' }
      : { allowed: false, code: 'RAW_CODAL_ARTIFACTS_FORBIDDEN_IN_PUBLIC_REPOSITORY' };
  }
  if (PRIVATE_MARKET_ARTIFACT_MODES.includes(normalizedMode)) {
    return isPrivate
      ? { allowed: true, reason: 'PRIVATE_REPOSITORY' }
      : { allowed: false, code: 'RAW_MARKET_ARTIFACTS_FORBIDDEN_IN_PUBLIC_REPOSITORY' };
  }
  return { allowed: false, code: 'UNCLASSIFIED_CODAL_MODE_FORBIDDEN' };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.env.CODAL_MODE ?? '';
  const repositoryPrivate = process.env.REPOSITORY_PRIVATE ?? 'false';
  const result = evaluateCodalArtifactPrivacy({ mode, repositoryPrivate });
  if (!result.allowed) {
    console.error(`::error::${result.code} (mode=${mode || '(empty)'}, repositoryPrivate=${repositoryPrivate})`);
    process.exit(1);
  }
  console.log(`CODAL_ARTIFACT_PRIVACY_GUARD_OK: mode=${mode || '(empty)'} reason=${result.reason}`);
}
