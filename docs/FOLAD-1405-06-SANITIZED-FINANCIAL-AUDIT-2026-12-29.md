# Folad 1405 interim financial statement — sanitized original-document audit

**Status:** implementation and offline tests only; no live CODAL request was dispatched.

## Why this path exists

The raw-document artifact destination is blocked by the repository's exhausted storage quota. This audit avoids that dependency: it fetches the exact official CODAL PDF and XLSX through the existing read-only Iran relay, processes both in memory, and publishes only a sanitized JSON manifest in the GitHub Actions run summary. It does not upload or persist either original file or full OCR text.

## Fixed scope

- **Primary filing:** Folad tracing number `1612323`; six-month interim statement for the parent company (not consolidated); period end `1405/06/31`; expected publication date `1405/07/30`; expected LetterSerial `qV4MKXMUUbQQQaQQQ9cOOObOOO8qmo3wRg==`; expected LetterType `6`.
- **Primary sources:** official CODAL PDF derived from the exact search result, and the matching official `excel.codal.ir/service/Excel/GetAll` workbook derived from the same LetterSerial.
- **Related explanation:** tracing number `1618277`, expected LetterSerial `q1TwzvITsscrZmqLPHatbw==`, LetterType `174`, and the same bounded publication window. Only its official search metadata is captured in this iteration. Its N-26 attachment is **not** downloaded or read.

The script requires exact tracing number, symbol, title fragment, LetterSerial, LetterType, and publication date. A mismatch stops the relevant capture; it does not guess another filing or silently switch to a consolidated statement.

## What is retained

The runner creates `test-artifacts/codal-folad-financial-statement-audit-v1/capture.json` transiently, validates it, and copies it into the workflow run summary. No artifact is uploaded. The manifest contains:

- official search metadata and response SHA-256;
- source URLs, byte counts, document formats, SHA-256 and relay provenance;
- PDF page count, extraction method, OCR page numbers and confidence;
- boolean issuer/period/scope/audit/unit hints;
- allowlisted financial row labels, worksheet index and a generic worksheet class (never the raw sheet name), row number, cell references and numeric values kept as strings;
- truncation and excluded-formula diagnostics.

Rows containing sensitive identity terms are excluded. Numeric values under sensitive column headers are redacted across the full worksheet; merged header ranges are parsed and every covered column is treated as sensitive, not only the top-left anchor cell. This includes generic `کد`, `شناسه`, `نام`, `ID`, `Name`, `Account` or `Code` labels and national-ID, bank-account, card, phone or address fields) are redacted across the worksheet even when the header is on a preceding row; the count is retained as a diagnostic only. Formula-backed cached values are not treated as source values. No full letter payload, raw PDF/XLSX bytes, full OCR text, personal names, national IDs or arbitrary workbook cells are retained. The parser is bounded to 20 worksheets, 5,000 returned cells per worksheet and 50,000 scanned cells per worksheet. The review packet is capped at 300 financial rows and 12 numeric cells per row; any worksheet, row or value truncation keeps the packet incomplete.

## Acceptance boundary

`SANITIZED_FINANCIAL_REVIEW_PACKET_READY` means the exact source files were fetched, hashed and reduced to a bounded review packet. It does **not** mean that a human has verified the issuer, accounting scope, units, reported figures, auditor opinion, or related correction/explanation chain.

The PDF must explicitly identify the statement as unaudited. The XLSX may omit an audit-status label (`UNKNOWN`) because the workbook can carry the statement rows without repeating the cover-page opinion; that absence is not treated as a contradiction. An explicit `AUDITED` label, conflicting audited/unaudited labels, or an ambiguous status in either source keeps the packet incomplete. Issuer, period, parent-only scope and unit hints must still agree across both sources.

The N-26 attachment remains unread. The following gates are explicitly false: human review complete, issuer identity verified, statement scope verified, figures verified, price-basis attested, price adjustment allowed, total return approved, entry eligible and trading signals enabled.

## Manual execution

The workflow mode is manual-only, requires the exact approval phrase, and accepts dispatch only from the repository owner on `main`:

`RUN_FOLAD_FINANCIAL_STATEMENT_AUDIT`

It uses the already configured dedicated Iran relay app and stops the app after the run. The workflow publishes only the sanitized `capture.json` manifest in the run summary; it does not upload an artifact. **No live run has been started by this change.** Before execution, confirm the Liara app, secrets and current billing/scale state; then obtain the owner's explicit approval for that specific live request.
