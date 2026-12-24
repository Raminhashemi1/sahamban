# Module 3 — Final acceptance record (2026-12-24)

## Final disposition

**Status: COMPLETE_WITH_RESTRICTIONS (SAFE-MODE).**

The engineering and functional scope of Module 3 is accepted as complete on the current `main` branch. This is a bounded acceptance of the decision-assistant implementation and its safety behavior. It is **not** a certification of Folad's adjusted-price history, an approval to publish adjusted prices, or authorization to activate production trading signals.

The remaining items are external evidence/trust prerequisites, not open feature-development tasks.

## Accepted implementation on `main`

- Main HEAD at acceptance: `0c1b5af21eb9428fcf1dd697e506d3f1ef86fe71`.
- PR #287 is merged and supplies the fail-closed price-basis gate across decision support and its dependent analysis paths.
- PR #303 is merged at the HEAD above. It improves CODAL event-window outcome accounting and adds the fourteen-window Folad regression.
- PR #303's dedicated CODAL event-search test job completed **46/46 PASS**.
- The post-merge check set reported fourteen successful checks and one skipped check. The skipped check was the live Module 3 three-mode workflow; it is not a live-data PASS.
- Existing CI evidence for decision-support, ranking, signal audit, temporal holdout, server ledger, browser, and mobile proxy tests remains valid for the exact commits recorded in the integrated audit plan. Synthetic fixtures are test evidence only.

## Accepted Folad evidence — review level only

- The market evidence manifest contains 23 price-adjustment rows and 12 share-count-change rows.
- TSETMC mirror discovery found candidates in all fourteen event windows (seven price-adjustment windows and seven share-change windows); 28 mirror PDFs were retained and OCR covered 36/36 retained pages.
- The owner-supplied local capture records six PDF byte streams for filings 921899, 921904, and 922050. Its manifest records HTTP 200, `application/pdf`, final host `codal.ir`, and recomputed member hashes.
- The 2022 overlap is treated as **two distinct economic actions**, not one combined action: 921904/922050 support the 1,700-rial cash-dividend meeting record; 921899 supports the capital increase from 293 billion to 530 billion shares. Their TSETMC event dates are six calendar days apart.
- The 921904 and 922050 minutes are byte-identical in the retained local capture. Their main reports differ; secondary metadata calls 922050 a correction, but legal precedence has not been independently established. They must not be double-counted as two dividend events.
- The 2026 mirror reconciliation separately identifies the 1.5-trillion-to-1.935-trillion capital change and the 55-rial dividend adjustment. These are numeric/mirror reconciliations, not independent CODAL-origin or registry authentication.
- Pre-2020 reconciliation retains five capital-event leads and nine dividend-event leads. Full history coverage and independent legal effective dates are not established.

These items are accepted as reconciled research evidence for Module 3 review and traceability. Mirror metadata, OCR, local hashes, and numeric agreement do not independently prove official origin or legal effectiveness.

## Explicit operating restrictions

The following values remain authoritative:

- `config/price-basis-trust-anchors.v1.json.status = NOT_CONFIGURED`
- `officialCodalOriginVerified = false` for the complete fourteen-window dataset
- `legalEffectiveDatesVerified = false`
- `priceAdjustmentAllowed = false`
- `totalReturnApproved = false`
- `totalReturnCandidate = null`
- `attestationIssued = false`

Therefore:

- Unattested adjusted-price history must not produce an actionable score, entry/exit candidate, stop, target, ranking, or holdout result.
- Raw/review-only data may be retained for inspection; it must not be relabelled as certified or production-ready.
- The current fail-closed behavior is the accepted safe operating mode.

## Deferred external activation gates — not feature-development work

Reopening the production price-basis gate requires all of the following evidence:

1. Official-origin originals and source metadata for the remaining event windows, obtained through the prepared Iran relay or another confirmed official-access path.
2. Independent resolution of the 2022 capital registration date and relevant ex-dates/legal effective dates.
3. An owner-approved independent attestor, with its public-key fingerprint verified out-of-band and its scope/expiry recorded in the trust registry.
4. An independent, versioned numeric oracle for all three price series.
5. One end-to-end live Folad verification binding instrument identity, event dates, raw history, adjusted history, and attestation.

No guessed trust anchor, synthetic production key, or caller-supplied verification boolean/callback may satisfy these gates.

## Pull-request disposition

The following Module 3 drafts are closed unmerged; their branches are retained for reference:

- #300 — stale/non-mergeable relay and capture draft; requires separately provisioned Iran egress.
- #302 — depends on #300 and has no owner-approved production trust anchor.
- #293 — stale/non-mergeable server-ledger draft.
- #313 — closed after review because its ledger API still permits a caller-supplied verifier override and an arbitrary trust registry, conflicting with the Module 3 trust policy.

No code from these four drafts was merged by this closure. PR #287 and PR #303 remain the accepted implementation basis on `main`.

## Change boundary

This acceptance record changes documentation only. It does not modify Module 11, Module 16, Worker behavior, D1, user data, payment/checkout, secrets, relay resources, or production trading settings.

## Final decision

**Module 3 engineering: COMPLETE (SAFE-MODE).**  
**Production adjusted-price attestation and actionable trading signals: NOT AUTHORIZED / NO-GO.**

The remaining external activation gates do not prevent closing the engineering work item for Module 3. They remain explicit prerequisites for any later production activation.
