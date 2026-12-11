# Financial assurance classification — 2026-12-10

## Purpose
Keep a full independent audit distinct from an interim/limited review, and retain the conclusion (unmodified, qualified, adverse, disclaimer, unknown, or not applicable) as a separate field.

## Implemented behavior
- Manual CODAL row intake now supports LIMITED_REVIEW independently of AUDITED and UNAUDITED.
- The local row-audit packet preserves both auditStatus and assuranceConclusion; it remains LOCAL_ROW_REFERENCES_UNVERIFIED, financialEvidence: INSUFFICIENT_EVIDENCE, and tradingSignalsEnabled: false.
- Fundamental evidence validation recognizes limited review but does not relabel it as a full audit.
- Fundamental entry review blocks limited-review reports, missing/unknown conclusions, and qualified/adverse/disclaimer conclusions. Only AUDITED plus UNMODIFIED can pass this prerequisite; independent CODAL provenance is still separately required and entry eligibility remains false until that gate is satisfied.
- No PDF extraction, OCR, automatic financial ingestion, portfolio storage change, valuation activation, or trading-signal activation is introduced.

## Specific prior filing interpretation
For the reviewed ونوین interim report, the document wording must be represented as LIMITED_REVIEW with QUALIFIED, regardless of an index/list title that labels the filing حسابرسی‌شده. This classification records the document's own wording; it does not authenticate the source or financial figures.

## Acceptance
Node unit and browser-runtime tests cover the distinct statuses and fail-closed entry gate. The change is isolated from the experimental TSETMC attachment PR and does not authorize deployment or redistribution.
