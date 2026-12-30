# TSE industry history ledger v1

## Purpose

This module provides an append-only, deterministic history layer for normalized MarketWatchCash observations. It is deliberately separate from source acquisition, issuer reconciliation, peer-universe selection and trading decisions.

It does **not** make the current TSE listing page operationally verified. The accepted input is still the existing offline adapter's normalized snapshot from the community-documented MarketWatchCash gateway, whose source status remains unverified.

## Files

- `tse-industry-history-v1.js` — pure UMD/CommonJS ledger contract and append function.
- `tests/tse-industry-history-v1.test.cjs` — synthetic regression suite for the pure engine.
- `tools/append-tse-industry-history-v1.cjs` — optional local-only writer that emits a new versioned ledger file.
- `tests/append-tse-industry-history-v1.test.cjs` — CLI, file-safety and persistence regression suite.
- `tse-industry-classification-v1.js` — existing offline MarketWatchCash normalizer.

## Ledger contract

Empty ledger:

```json
{
  "schema": "sahamban.tse-industry-history-ledger.v1",
  "observations": []
}
```

Each appended observation has its own schema, a monotonically increasing append sequence, ISIN identity, observed symbol and issuer display name, industry/sub-industry code and label, observation timestamp, source URL, capture hash string, and explicit verification states.

The module accepts only complete normalized snapshots with no rejected rows. Partial captures and unreviewed collision states that are not complete normalized snapshots are rejected. A complete snapshot containing symbol collisions may be retained as an observation, but it does not make the symbol unique or authorize issuer matching.

## Temporal semantics

Three concepts must not be conflated:

- `observedAt`: the timestamp at which the source response was captured;
- `effectiveFrom`: the date on which the exchange says the classification legally became effective;
- `effectiveTo`: the date on which that classification ceased to apply.

For the current feed contract, `effectiveFrom` and `effectiveTo` are always `null`, and `effectiveDateStatus` is `NOT_PROVIDED_BY_CAPTURED_CONTRACT`. The module rejects caller-supplied effective dates. It never copies `observedAt` into an effective-date field.

A later capture that contains different industry codes creates an append-only observation and a comparison event named `OBSERVED_CLASSIFICATION_CHANGE_NOT_EFFECTIVE_DATE`. This indicates only that two captured responses differ. It does not establish when the exchange made the change.

## Append and idempotency rules

`appendSnapshot(ledger, normalizedSnapshot)` returns a new ledger and never mutates its inputs.

- Identity is keyed by ISIN, observation time and capture SHA-256 string.
- Re-appending the same observation is idempotent.
- Reusing the same capture identity for different content fails closed.
- Existing observations are never edited or deleted.
- A later upload of an older capture can be appended for historical backfill; it is not misreported as a newer classification change.
- Malformed ledgers, invalid ISINs, duplicate instruments, partial snapshots, oversized snapshots and unverified effective dates are rejected.
- The capture hash is carried forward as supplied by the adapter. The adapter labels it `FORMAT_ONLY_NOT_RECOMPUTED`; this ledger does not authenticate the bytes or the source.

## Minimal API

```js
const {
  createEmptyLedger,
  appendSnapshot
} = require('./tse-industry-history-v1.js');

const ledger = createEmptyLedger();
const result = appendSnapshot(ledger, normalizedSnapshot);

if (result.status === 'APPENDED_REVIEW_ONLY') {
  // Persist result.ledger only in an approved, versioned private store.
}
```

The pure module performs no network requests and no filesystem or browser-storage writes. The optional CLI wraps it for private local workflows: it reads a normalized snapshot and optional prior ledger using non-following file descriptors, bounds file sizes, validates stable file identity during reads, and writes a **new** versioned output file with restrictive permissions. It refuses to overwrite an existing output and never edits the input snapshot or prior ledger. The writer uses a same-directory temporary file and an exclusive hard-link publish to avoid replacing an existing version. Retention policy, access control, backups and tamper-evident storage remain operational responsibilities.

### Local versioned persistence

First create a normalized snapshot in approved private storage using the existing offline capture audit workflow. Then append it to a new ledger version:

```sh
node tools/append-tse-industry-history-v1.cjs \\
  --input /secure/private/normalized-industry-snapshot.json \\
  --ledger /secure/private/industry-history-v1.json \\
  --output /secure/private/industry-history-v2.json
```

Omit `--ledger` only when creating the first ledger version. The output path must not already exist. The command writes a new JSON ledger file; it does not overwrite the previous version. Use access-controlled private storage and preserve the source capture/evidence separately. Do not upload raw market captures or private source documents to CI.

## Safety invariants

All output keeps the following disabled:

- issuer legal identity verification;
- security-type / ordinary-share verification;
- effective-date verification;
- peer-universe eligibility;
- trading signals.

A syntactically valid history ledger is not an authoritative industry master. It is an audit-friendly archive of unverified observations. Do not enable peer comparison until the source, complete market coverage, issuer identity, security type and classification effective dates have independently accepted evidence.

## Test coverage

The pure-engine synthetic suite covers initial append, multiple ISINs, observed classification changes, idempotency, conflicting capture identities, partial capture rejection, unapproved source rejection, fabricated effective-date rejection, disabled eligibility flags, older backfill, symbol-only rename, immutability, malformed ledgers and offline/no-storage behavior. The CLI suite covers argument validation, versioned output creation, append from a prior version, no-overwrite behavior, partial snapshot rejection, symlink/size/UTF-8/JSON failures, malformed ledgers, restrictive output permissions and local-only operation.
