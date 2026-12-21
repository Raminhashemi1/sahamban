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
