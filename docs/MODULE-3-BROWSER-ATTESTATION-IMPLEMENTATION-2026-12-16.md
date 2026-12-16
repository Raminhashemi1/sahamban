# Module 3 — browser attestation integration (16 December 2026)

## Scope

This implementation is limited to Module 3's signed price-basis attestation path. It does not change release workflows, APK/AAB production, store submissions, paid infrastructure, portfolio state, or trading execution.

## Contract alignment

The browser verifier in \`price-basis-attestation-v1.js\` verifies the same envelope and payload contract emitted by the Node-side \`price-basis-attestor-v1.js\` and defined in \`schemas/price-basis-attestation-v1.schema.json\`:

- Envelope schema: \`sahamban.price-basis-attestation.v1\`.
- Payload schema: \`sahamban.price-basis-payload.v1\`.
- Signature: Ed25519 over canonical JSON with lexicographically sorted object keys.
- Trust registry schema: \`sahamban.price-basis-trust-anchors.v1\`.

The browser implementation intentionally does not accept a second simplified payload format. A signature is necessary but not sufficient: the verifier also checks the trust-key fingerprint, active validity interval, symbol/InsCode scope, official CODAL URL allowlist, document hashes, independent event-ratio arithmetic, complete TSETMC event coverage, all three series fingerprints, and exact binding of the decision history to the attested total-return series.

## Local attestation-pack format

The user imports a local JSON file after fetching the current three-mode TSETMC snapshot. The exact pack shape is:

\`\`\`json
{
  "schema": "sahamban.price-basis-attestation-pack.v1",
  "attestations": [
    {
      "symbol": "نماد",
      "insCode": "12345678901234567",
      "attestation": {
        "schema": "sahamban.price-basis-attestation.v1",
        "algorithm": "Ed25519",
        "keyId": "owner-approved-key-id",
        "payload": {},
        "signature": "base64-signature"
      }
    }
  ]
}
\`\`\`

The example is structural only; it is not a valid attestation. The actual payload must satisfy the published JSON Schema and the independent attestor's validation rules.

The pack is read into memory only. It is not uploaded or persisted. Entries are matched to the exact normalized symbol and InsCode; duplicate or unknown mappings are rejected. A new TSETMC snapshot invalidates the previously imported pack and any analysis derived from it.

## Decision-flow safety

1. Three-mode TSETMC data is fetched and remains provisional.
2. A local signed pack is attached to the exact quote identity.
3. The browser loads the same-origin \`config/price-basis-trust-anchors.v1.json\` and verifies the Ed25519 signature with WebCrypto.
4. Only a quote object whose full envelope, source documents, event mapping, event ratios, three series hashes, and total-return history binding all pass is admitted to the decision engine.
5. The same run-scoped verification capability is passed to the temporal holdout and signal audit. Internally-created prefixes of the already-verified quote inherit that capability; arbitrary caller-created prefixes do not.
6. The signed envelope is retained in the decision report and local JSON audit export.

Any missing or invalid condition fails closed: no score, entry candidate, stop, target, holdout result, or export is produced for that quote.

## Current gates — not waived

- \`config/price-basis-trust-anchors.v1.json\` is still \`NOT_CONFIGURED\` with an empty key list. No key was generated, invented, or silently trusted.
- Direct official CODAL origin, complete legal-event coverage, independent review, and signed attestation remain distinct acceptance gates. TSETMC mirror material is not promoted to official CODAL evidence.
- PR #300 records the current direct-origin transport limitation and mirror-review status. Browser verification code does not change that evidence status.
- No production signal is enabled until an owner-approved independent Ed25519 public key and a valid signed attestation bound to the current TSETMC snapshot are available.

## Automated validation

The focused workflow \`.github/workflows/module3-decision-assistant.yml\` runs the browser/server attestation parity tests, decision UI tests, signal-audit and holdout prefix tests, TSETMC and CODAL event-search tests, prospective ledger tests, and syntax checks.

The first PR #302 run completed **158/158 tests successfully**, with zero failures, skips, or todos. This is engineering validation of the verifier and integration, not official-source or trust-anchor acceptance.


## Follow-up hardening — 16 December 2026

- Each quote is copied into a JSON-compatible snapshot and deeply frozen before asynchronous signature verification. The decision engine, holdout and audit therefore operate on the exact object that was verified, not a mutable live reference.
- Decision-history rows must contain exactly \`date\` and \`close\`; extra unauthenticated fields such as \`tradeActivity\` or \`tradedValue\` are rejected because they could otherwise affect session filtering or ranking without being covered by the signed series fingerprint.
- The local pack and each pack entry use exact allowlisted keys; extension fields are rejected.
- The latest focused workflow run \`49796224707\` completed **160/160 tests successfully**, zero failures, zero skips, zero todos, and all syntax checks passed.


## Pack generation contract

The Node-side attestor now exports \`buildAttestationPack(entries)\`. It accepts only already-signed Ed25519 envelopes that pass the existing payload-shape checks, binds each envelope to the exact symbol and InsCode, rejects duplicate instruments and extra fields, and emits the same \`sahamban.price-basis-attestation-pack.v1\` shape consumed by the browser. The matching JSON Schema is \`schemas/price-basis-attestation-pack-v1.schema.json\`.

This helper does not create or store a private key, approve a trust anchor, fetch documents on its own, or make an unsigned review packet acceptable. Each input envelope must already have been produced by the independent signing workflow.


## Server-side pack assembly and latest validation — 16 December 2026

The server attestor now exports \`buildAttestationPack(entries)\`, and the pack contract has its own JSON Schema at \`schemas/price-basis-attestation-pack-v1.schema.json\`. Tests exercise the server builder directly into the browser's \`attachPack\` function, including exact identity binding, duplicate rejection and extra-field rejection.

Latest focused workflow run: \`49796812938\` — **162 passed, 0 failed, 0 skipped, 0 todos**; syntax checks passed.


## Trust-registry hardening — 16 December 2026

The trust registry now has its own strict JSON Schema: \`schemas/price-basis-trust-anchors-v1.schema.json\`. Both Node and browser validators enforce the same allowlisted fields, unique key IDs, Ed25519-only key records, fingerprint syntax, validity windows, revocation-state consistency, and bounded, unique symbol/InsCode scopes. Unknown fields fail closed.

The server-side \`buildAttestationPack(entries, { trustRegistry, now })\` now requires a configured registry and verifies each envelope's Ed25519 signature, key fingerprint, active status, validity interval, and instrument scope before emitting a pack. A missing registry, untrusted key, invalid signature, or ambiguous registry cannot produce a pack. Full quote-series and CODAL event reconciliation remains a separate browser/server quote-verification step.

Latest focused workflow run after the registry-parity tests: \`49830319632\` — **167 passed, 0 failed, 0 skipped, 0 todos**; syntax checks passed.


### Pairwise instrument scope

For a trust key, \`scope.symbols[i]\` authorizes only \`scope.insCodes[i]\`. The two arrays must have equal length; they are not independent allowlists and do not form a Cartesian product. Both server and browser enforce this rule to prevent an unintended symbol/code cross-pair from inheriting trust.


## Cache and revocation hardening — 16 December 2026

The trust-anchor JSON is no longer part of the service-worker precache. Requests for its exact same-origin path bypass Cache Storage entirely: successful network responses are not written to cache, and a network error, redirect, opaque response, or non-2xx response yields a non-cacheable 503 rather than a stale registry. The service-worker cache namespace and the verifier/UI asset query versions were bumped so clients receive the updated policy.

The browser registry loader now coalesces concurrent fetches only while a request is in flight, then clears the promise. A decision run fetches one fresh registry snapshot and reuses that snapshot consistently across its symbol batch; a later run fetches again. Fetches remain same-origin, \`no-store\`, \`credentials: omit\`, and \`redirect: error\`.

The trust-anchor PEM contract is now identical in the JSON Schema, Node validator and browser validator, including canonical PEM framing and the 80-character minimum. Focused workflow run \`49836596286\`: **174/174 tests passed**, with zero failures, skips, or todos; syntax validation passed.
