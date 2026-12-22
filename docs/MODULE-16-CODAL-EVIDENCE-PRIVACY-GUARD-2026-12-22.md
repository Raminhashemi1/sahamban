# CODAL evidence artifact privacy guard — 2026-12-22

## Finding

The repository is public. GitHub Actions artifacts attached to a public repository must be treated as publicly accessible; a manifest label such as `OWNER_OR_RESTRICTED_ARCHIVE_ONLY` does not itself enforce access restrictions.

Raw CODAL PDFs and attachment bytes must not be uploaded as GitHub Actions artifacts from this public repository. Existing artifacts are not deleted by this change; owner-side private archival and cleanup remain pending.

## Preventive control added

A fail-closed guard now runs before any Liara deployment or live CODAL request in both relevant workflows:

- `.github/workflows/codal-iran-relay-pilot.yml`
- `.github/workflows/codal-worker-live-v149.yml`

On a public repository, the guard rejects all raw-document modes, including original CODAL captures, 2026 and historical PDF follow-ups, pre-2020 PDF capture, old adjustment/payment/financial PDFs, mirror candidate PDFs and original-document candidate PDFs.

Public-safe modes remain limited to market-data probes, bounded metadata discovery, and the PII-minimized registration attachment audit. Unknown modes fail closed. Raw-document modes can pass the guard only when the repository itself is private.

## Existing artifact disposition

- No existing artifact was deleted.
- No raw PDF, OCR text, personal name, national identifier or identity-bearing line was added to Git by this change.
- The owner must first retain private copies and verify SHA-256, then remove public raw-document artifacts.
- Metadata-only artifacts may be retained after a separate content review.

The guard prevents recurrence; it does not retroactively make existing artifacts private.


## Existing CODAL artifacts found in the public repository — inventory snapshot 2026-12-22

The repository Actions API returned the following artifact records. Run-page links are included so the owner can preserve and then remove the appropriate artifact in GitHub's UI.

| Artifact | Artifact ID | Run ID | Size (bytes) | Expires | Disposition |
|---|---:|---:|---:|---|---|
| `sahamban-codal-iran-original-documents-v1` | 17402577357 | 50716603806 | 3,060,966 | 2027-01-20 | Restricted raw originals |
| `sahamban-codal-iran-original-documents-v1` | 17298458376 | 50460005779 | 3,060,964 | 2027-01-18 | Restricted raw originals |
| `sahamban-codal-folad-2026-followup-v1` | 17302534042 | 50470655526 | 76,636 | 2027-01-18 | Restricted source documents |
| `sahamban-codal-1502445-attachment-v1` | 17303531148 | 50471770549 | 14,407 | 2027-01-18 | Restricted attachments |
| `sahamban-codal-folad-historical-followup-v1` | 17303464227 | 50473543558 | 492,611 | 2027-01-18 | Restricted historical source documents |
| `sahamban-codal-folad-pre2020-pdf-v1` | 17320413199 | 50514774334 | 503,989 | 2027-01-18 | Restricted raw PDFs |
| `sahamban-codal-folad-old-adjustment-pdf-v1` | 17322689095 | 50521037579 | 376,179 | 2027-01-18 | Restricted raw PDFs |
| `sahamban-codal-folad-old-attachments-v1` | 17323966691 | 50523062111 | 6,270 | 2027-01-18 | Treat as restricted pending contents review |
| `sahamban-codal-folad-old-payment-pdf-v1` | 17462634594 | 50800571086 | 138,110 | 2027-01-20 | Restricted raw PDFs |
| `sahamban-codal-folad-old-payment-pdf-v1` | 17324213202 | 50524317416 | 138,110 | 2027-01-18 | Restricted raw PDFs |
| `sahamban-codal-folad-old-financial-pdf-v1` | 17324721569 | 50525275805 | 342,783 | 2027-01-18 | Restricted raw PDFs |
| `sahamban-codal-folad-pre2020-discovery-v1` | 17320141092 | 50513508063 | 15,352 | 2027-01-18 | Discovery metadata; content review |
| `sahamban-codal-folad-old-adjustment-gaps-v1` | 17321832228 | 50518717449 | 25,339 | 2027-01-18 | Discovery metadata; content review |

Run pages:
- https://github.com/Raminhashemi1/sahamban/actions/runs/50716603806
- https://github.com/Raminhashemi1/sahamban/actions/runs/50460005779
- https://github.com/Raminhashemi1/sahamban/actions/runs/50470655526
- https://github.com/Raminhashemi1/sahamban/actions/runs/50471770549
- https://github.com/Raminhashemi1/sahamban/actions/runs/50473543558
- https://github.com/Raminhashemi1/sahamban/actions/runs/50514774334
- https://github.com/Raminhashemi1/sahamban/actions/runs/50521037579
- https://github.com/Raminhashemi1/sahamban/actions/runs/50523062111
- https://github.com/Raminhashemi1/sahamban/actions/runs/50800571086
- https://github.com/Raminhashemi1/sahamban/actions/runs/50524317416
- https://github.com/Raminhashemi1/sahamban/actions/runs/50525275805
- https://github.com/Raminhashemi1/sahamban/actions/runs/50513508063
- https://github.com/Raminhashemi1/sahamban/actions/runs/50518717449

The registration audit artifacts named `sahamban-codal-folad-registration-pdf-audit-v1` (13 small artifacts, each 1.6–3.4 KB), registration attachment-index artifacts (two 1.2 KB artifacts), and the 13663 metadata artifact (671 bytes) are emitted from `capture.json` only by their current workflow paths. They are classified as sanitized metadata, subject to a separate content review.

### Required owner cleanup

1. Preserve private copies of restricted artifacts first.
2. Verify each retained copy against its SHA-256 manifest.
3. Delete restricted artifacts from their Actions run pages after backup verification.
4. Review discovery and sanitized metadata artifacts separately.

No existing artifact has been deleted. This connector can inspect and download artifacts but does not provide an artifact-delete operation.
