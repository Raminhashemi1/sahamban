# Fundamental analysis versus entry-gate separation — 2026-12-27

## Problem
The fundamental panel previously called the technical-entry prerequisite as its only analysis path. The prerequisite returned early for unaudited/limited-review statements, non-unmodified assurance conclusions, and non-positive or missing EPS. Consequently, valid source-row arithmetic such as margins, liquidity, cash flow, debt and working-capital ratios was hidden even when the user only requested descriptive financial analysis.

## Change
- Calculate evidence-validated financial ratios before applying audit/assurance/EPS eligibility gates.
- Preserve EPS and DPS review outputs when they can be computed from the submitted evidence.
- Keep the entry prerequisite fail-closed: limited review, unaudited statements, qualified/adverse/disclaimer/unknown assurance, invalid capital-action evidence, missing EPS and non-positive EPS remain blocked.
- Expose financialAnalysisStatus separately from the top-level gate status.
- Keep entryEligible=false and originStatus=UNVERIFIED_USER_SUPPLIED; user assertions, local hashes and UI attestations do not authenticate CODAL origin.
- Invalid symbol/report/period/unit/source-row evidence still blocks ratio exposure.

## UI
The Persian fundamental panel now distinguishes calculations ready for review while the entry gate is blocked from invalid/incomplete evidence that blocks both analysis and entry review.

No data is persisted or transmitted by this change.

## Regression coverage
- Unaudited statements retain descriptive ratios while entry remains blocked.
- Negative-EPS statements retain negative margins/returns while entry remains blocked.
- Limited-review and qualified-assurance cases retain calculations but remain ineligible.
- Invalid issuer/evidence packets expose no financial-ratio result.
- Browser UI explicitly distinguishes financial-analysis status from entry-gate status.

## Safety boundary
This change does not authenticate CODAL documents, enable trading, create valuation multiples from TSETMC history, alter user portfolios, or change Worker/D1/Secrets/Production. It is local review-only arithmetic.
