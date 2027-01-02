# TSE issuer reconciliation v1

## Purpose and boundary

`tse-issuer-reconciliation-v1.js` validates a manually prepared reconciliation record against one normalized MarketWatchCash row. It is an offline consistency and evidence-reference validator, not a registry lookup, legal opinion, or automatic security classifier.

It deliberately does **not**:
- fetch CODAL, TSE, TSETMC, or SEO pages;
- authenticate TLS, response content, publication status, or document signatures;
- establish that a company identifier belongs to the named legal issuer;
- decide that a security is an ordinary share based on the submitted label;
- verify historical industry effective dates;
- add an instrument to the peer universe or enable trading signals.

All assurance flags for issuer verification, ordinary-share verification, effective-date verification, peer eligibility, and trading signals remain `false`, including after two reviewers attest.

## Reconciliation record

The caller supplies one record for each exact instrument ISIN:

```json
{
  "instrumentId": "<ISIN copied from the normalized snapshot>",
  "symbol": "<exact observed symbol>",
  "feedIssuerName": "<exact observed company name>",
  "legalIssuerName": "<legal name transcribed from official evidence>",
  "issuerNationalId": "<11-digit issuer identifier; format check only>",
  "securityType": "ORDINARY_SHARE",
  "industryCode": "<observed industry code>",
  "subIndustryCode": "<observed sub-industry code>",
  "classificationAsOf": "YYYY-MM-DD",
  "evidence": [
    {
      "kind": "CODAL_ISSUER_DISCLOSURE",
      "instrumentId": "<same ISIN>",
      "url": "https://codal.ir/<official-document-path>",
      "capturedAt": "YYYY-MM-DDTHH:mm:ss+03:30",
      "documentSha256": "<optional SHA-256 of privately retained evidence bytes>"
    },
    {
      "kind": "TSE_INSTRUMENT_PROFILE",
      "instrumentId": "<same ISIN>",
      "url": "https://www.tsetmc.com/<official-instrument-path>",
      "capturedAt": "YYYY-MM-DDTHH:mm:ss+03:30"
    },
    {
      "kind": "TSE_SECURITY_TYPE",
      "instrumentId": "<same ISIN>",
      "url": "https://www.tse.ir/<official-security-type-path>",
      "capturedAt": "YYYY-MM-DDTHH:mm:ss+03:30"
    },
    {
      "kind": "TSE_INDUSTRY_CLASSIFICATION",
      "instrumentId": "<same ISIN>",
      "url": "https://new.tse.ir/<official-classification-path>",
      "capturedAt": "YYYY-MM-DDTHH:mm:ss+03:30"
    }
  ],
  "reviews": [
    {
      "reviewerId": "<reviewer-1 identifier>",
      "reviewedAt": "YYYY-MM-DDTHH:mm:ss+03:30",
      "decision": "APPROVE_CANDIDATE"
    }
  ]
}
```

This is a schema illustration only; placeholder URLs and values are not real evidence. Each evidence reference must identify the exact same ISIN and use HTTPS on the host allowlist for its evidence class:

| Evidence class | Allowed hostnames |
|---|---|
| CODAL issuer disclosure | `codal.ir`, `www.codal.ir` |
| TSE instrument profile | `tse.ir`, `www.tse.ir`, `new.tse.ir`, `tsetmc.com`, `www.tsetmc.com` |
| TSE security type | TSE/TSETMC hosts above, plus `seo.ir`, `www.seo.ir` |
| TSE industry classification | TSE/TSETMC hosts above |

Feed issuer-name consistency normalizes Arabic/Persian yeh and kaf variants and removes zero-width formatting marks before comparison; this is orthographic normalization, not legal-identity verification. The validator checks hostnames and record structure only. It does not retrieve the URLs or verify that the referenced page actually supports the asserted fact. Preserve the original documents and their hashes in an approved private evidence location, not in this repository or public CI artifacts.

## Security types and review states

Supported labels are `ORDINARY_SHARE`, `PREFERRED_SHARE`, `RIGHTS`, `ETF`, `DEBT_SECURITY`, `DEPOSIT_CERTIFICATE`, `DERIVATIVE`, `FUND_UNIT`, `OTHER`, and `UNKNOWN`. Only the `ORDINARY_SHARE` label can reach a review-ready state; all other labels are explicitly non-ordinary and excluded.

- `NEEDS_REVIEW`: identity, snapshot consistency, evidence, dates, or reviewer structure is incomplete.
- `REJECTED_BY_HUMAN_REVIEW`: at least one reviewer rejected the candidate.
- `NEEDS_CLARIFICATION`: a reviewer requested more evidence.
- `NON_ORDINARY_SECURITY`: the submitted security type is not an ordinary share.
- `READY_FOR_SECOND_REVIEW`: one complete human attestation and all structural checks passed.
- `MANUAL_ATTESTATION_COMPLETE_PENDING_ALLOWLIST`: two distinct reviewer IDs approved; a separate governed allowlist decision is still required.

A two-person attestation is not a machine verification. The validator does not set `peerUniverseEligible` or `tradingSignalsEnabled` to true under any status.

## Local use

The module exports `reconcile(snapshotRecord, reconciliationRecord)` for Node.js and the browser global `SahambanTseIssuerReconciliationV1`. It performs no network, filesystem, or browser-storage operations.

Example from a local Node.js session:

```js
const adapter = require('./tse-industry-classification-v1.js');
const reconciliation = require('./tse-issuer-reconciliation-v1.js');

const snapshot = adapter.normalizeMarketWatchCash(payload, provenance);
if (snapshot.status !== 'NORMALIZED_REVIEW_ONLY') {
  throw new Error('Resolve capture normalization issues first');
}
const result = reconciliation.reconcile(snapshot.records[0], manualRecord);
console.log(JSON.stringify(result, null, 2));
```

Do not put a real response body or private evidence document into source control, CI logs, PR comments, or public artifacts. Do not treat a review-ready status as permission to trade or compare peers.


## Private batch audit CLI

`tools/audit-tse-issuer-reconciliation-batch-v1.cjs` runs the capture normalizer and the manual reconciliation validator together against two local files. It does not read a previously generated report that could have been edited; it re-computes SHA-256 from the exact raw MarketWatchCash response bytes.

The manual file must have this envelope:

```json
{
  "schema": "sahamban.tse-issuer-reconciliation-batch.v1",
  "records": [
    {
      "instrumentId": "<ISIN>",
      "symbol": "<observed symbol>",
      "feedIssuerName": "<observed feed issuer>",
      "legalIssuerName": "<legal issuer name>",
      "issuerNationalId": "<11-digit issuer identifier>",
      "securityType": "ORDINARY_SHARE",
      "industryCode": "<industry code>",
      "subIndustryCode": "<sub-industry code>",
      "classificationAsOf": "YYYY-MM-DD",
      "evidence": [],
      "reviews": []
    }
  ]
}
```

The example shows the batch envelope only; each record's evidence and reviews must satisfy the full schema above.

Run from the repository root, using private paths and the actual retrieval time:

```sh
node tools/audit-tse-issuer-reconciliation-batch-v1.cjs \
  --input /secure/private/MarketWatchCash.json \
  --reconciliations /secure/private/issuer-reconciliations.json \
  --retrieved-at 2026-12-30T12:30:00+03:30
```

The tool accepts complete normalized captures, including symbol-collision snapshots that can be reconciled by ISIN. It blocks partial captures. Unsubmitted instruments remain counted as unreconciled. Duplicate manual ISINs, missing instruments, incomplete evidence, rejected reviews, and unresolved records produce `PARTIAL_NEEDS_REVIEW`. Non-ordinary securities are counted as explicit exclusions, not peers.

- Exit `0`: all submitted records are structurally review-ready or explicitly excluded as non-ordinary; this is not peer approval.
- Exit `1`: at least one submitted record is unresolved, rejected, or unmatched.
- Exit `2`: invalid capture, arguments, file, encoding, or batch schema.

Both input files must remain in approved private storage. The CLI writes only its report to stdout, does not create files, and never enables peer eligibility or trading signals. Input files are opened with `O_NOFOLLOW` where supported, checked through the opened descriptor as regular files, bounded before reading, and rechecked for stable file identity and size after the read. The CLI fails closed if the platform does not expose `O_NOFOLLOW`.


The input-reader hardening regression suite also covers empty and oversized files. Exact-head batch CLI tests: **16/16 passed**. This verifies local file handling and deterministic synthetic reconciliation only; it is not evidence that the actual TSE source or any issuer document is authentic.
