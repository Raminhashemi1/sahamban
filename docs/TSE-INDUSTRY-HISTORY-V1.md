# TSE industry history ledger v1

## Purpose

This module provides an append-only, deterministic history layer for normalized MarketWatchCash observations. It is deliberately separate from source acquisition, issuer reconciliation, peer-universe selection and trading decisions.

It does **not** make the current TSE listing page operationally verified. The accepted input is still the existing offline adapter's normalized snapshot from the community-documented MarketWatchCash gateway, whose source status remains unverified.

## Files

- `tse-industry-history-v1.js` — pure UMD/CommonJS ledger contract and append function.
- `tests/tse-industry-history-v1.test.cjs` — synthetic regression suite.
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

The module itself performs no network requests and no filesystem or browser-storage writes. Persistence, retention policy, access control, backups, and tamper-evident storage are intentionally outside this pure v1 engine.

## Safety invariants

All output keeps the following disabled:

- issuer legal identity verification;
- security-type / ordinary-share verification;
- effective-date verification;
- peer-universe eligibility;
- trading signals.

A syntactically valid history ledger is not an authoritative industry master. It is an audit-friendly archive of unverified observations. Do not enable peer comparison until the source, complete market coverage, issuer identity, security type and classification effective dates have independently accepted evidence.

## Test coverage

The synthetic test suite covers initial append, multiple ISINs, observed classification changes, idempotency, conflicting capture identities, partial capture rejection, unapproved source rejection, fabricated effective-date rejection, disabled eligibility flags, older backfill, symbol-only rename, immutability, malformed ledgers and offline/no-storage behavior.
