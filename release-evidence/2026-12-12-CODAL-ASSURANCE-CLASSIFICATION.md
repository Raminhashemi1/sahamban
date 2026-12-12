# CODAL assurance classification evidence — 2026-12-12

## Source reviewed
User-provided screenshots of the original CODAL report for Bank Eghtesad Novin (ونوین), titled «گزارش بررسی اجمالی حسابرس مستقل» and covering interim financial statements for the six-month period ended 1405/06/31.

## Source-derived classification
- Report type: limited review, not a full statutory audit.
- Standard stated in the report: Standard 2410 (بررسی اجمالی اطلاعات مالی میان‌دوره‌ای).
- Paragraph 8 is headed «نتیجه‌گیری مشروط».
- The conclusion is expressly subject to the effects of matters in paragraphs 3 and 4 and potential adjustments arising from limitations described in paragraphs 5–7.
- Accordingly, the correct structured values for this specific document are `auditStatus=LIMITED_REVIEW` and `assuranceConclusion=QUALIFIED`.

## Important interpretation boundary
For a limited-review report, preserve the source term «نتیجه‌گیری مشروط»; do not relabel it as a full-audit qualified opinion. The screenshots expose the report header and conclusion paragraph; paragraphs 3–7 must be read from the complete original report before summarizing the specific underlying matters or quantifying their financial effects.

## Product safety requirement
A limited review is never represented as a full audit. A qualified, adverse, disclaimer, unknown, or not-applicable assurance conclusion blocks the fundamental entry gate. Only a report explicitly classified as a full audit with an explicitly unmodified conclusion may pass this particular assurance prerequisite; this does not authenticate the document or independently validate its figures. Financial evidence remains subject to source-byte, issuer, period, unit, statement-basis, arithmetic, and market-price checks. Trading signals remain disabled when evidence is incomplete or unverified.

## Implementation scope in this change
This change adds separate report-type and assurance-conclusion fields to the local CODAL row-intake/recheck flow, forwards them into fundamental evidence review and decision gating, displays the conclusion, and preserves legacy packets as UNKNOWN. It does not add automatic PDF OCR or automatic auditor-conclusion extraction. The current report classification is based on the user-provided original-report screenshots and must be confirmed against the complete PDF before any automatic extraction is claimed.
