# Module 8 — Local Debt Disclosure Extraction and Repayment Stress Testing (2026-12-26)

## Scope

This tranche adds two isolated, browser-local capabilities to the existing debt maturity review:

1. Candidate extraction from the selected CODAL PDF or XLSX.
2. Deterministic stress scenarios for EBITDA, free cash flow, interest-rate exposure and principal refinancing.

The primary 40-field financial evidence allowlist (source fields, not 40 derived ratios) and the supplementary `sahamban.debt-risk-evidence.v1` contract remain unchanged except that the validated debt-risk result now exposes the matched tracing number and unit in its identity object. Neither new module changes the trading gate.

## A. Local PDF / XLSX candidate extraction

### Inputs

- PDF: the existing bounded PDF.js / Persian Tesseract pipeline returns page-level text and source page numbers. OCR coverage, page confidence and text-layer/OCR origin remain visible.
- XLSX: the existing bounded XLSX parser returns worksheet names, raw cell values, cell addresses and formula-cache flags.

The candidate engine accepts only those already-extracted structures. It does not open arbitrary URLs, upload files, read external workbooks, evaluate formulas or persist results.

### Candidate types

- `MATURITY_SCHEDULE_ROW`
- `EBITDA_DISCLOSURE`
- `CONTINGENT_LIABILITY`
- `COLLATERAL_DISCLOSURE`
- `DEBT_BALANCE_DISCLOSURE`

The parser keeps raw number tokens and may add heuristic suggestions for instrument, maturity bucket and principal/interest role. It deliberately does not infer a monetary unit, scale, reporting date, accounting sign, table-column relationship or final debt amount.

PDF candidates retain at most one primary text record per physical page, with the selected text-layer/OCR source, OCR confidence where available, line index and excerpt. A page with no extractable text and no usable OCR output has no primary text record and remains partial. When OCR successfully replaces a sparse text layer, the original layer is preserved separately as page-level provenance; a failed OCR attempt retains the original layer and remains partial. XLSX candidates retain sheet index/name, row, label cells, numeric-looking cells, preceding column-header context and formula-cache flags.

### Output contract

`sahamban.debt-document-candidates.v1` is a review artifact only. Every candidate has:

- `needsManualReview: true`
- `eligibleForFinancialEvidence: false`

The output is never accepted by the financial evidence or debt-risk engine. It cannot be used as a substitute for `sahamban.debt-risk-evidence.v1`. A human must reconcile the candidate against the actual filing, select the exact unit and scale, confirm the period-end date, map principal and interest columns, and provide the source page or cell in the supplementary evidence packet.

If OCR omits image-only pages, or the XLSX preview is truncated, the candidate result remains explicitly partial. An empty candidate list is not proof that no disclosure exists.

## B. Debt stress packet

### Identity

The JSON packet uses schema `sahamban.debt-stress-scenarios.v1` and must match the reviewed debt evidence exactly on:

- issuer `symbol`;
- `tracing_no`;
- `period_start` and `period_end`;
- `measurement_date` (must equal period end);
- `document_sha256`;
- `unit`.

The packet requires two source-backed, period-end assumptions and one explicit cash-interest classification:

- `floating_rate_exposure`: principal exposed to the stated rate shock;
- `opening_unrestricted_cash`: cash genuinely available for debt service, not simply the balance-sheet cash total.

The two amount assumptions require `amount`, `unit`, `measurement_date` and `source_row`, plus exactly one source location: a PDF `source_page`, or XLSX `source_sheet_index`, `source_sheet_name`, `source_label_cell` and `source_value_cells` with the exact `amount` cell. The cash-interest classification uses the same location contract with a label cell and no numeric value cells. Floating-rate exposure cannot exceed the complete contractual principal schedule total. The cash input is not presumed to equal reported cash and is not inferred from a balance-sheet line. `cash_interest_treatment` must be source-backed and set to `INCLUDED_IN_OPERATING_CASH_FLOW` or `EXCLUDED_FROM_OPERATING_CASH_FLOW`; this prevents incremental interest from being double-counted or omitted in the liquidity bridge.

### Scenario parameters

One to twelve unique scenarios are accepted. Each contains:

- `ebitda_shock_pct`: reduction to base EBITDA, 0–100%;
- `free_cash_flow_shock_pct`: absolute haircut to base free cash flow, 0–100%. If base free cash flow is negative, the same haircut worsens its absolute deficit;
- `rate_shock_bps`: simple rate increase, 0–5,000 basis points;
- `rollover_rate_pct`: assumed percentage of next-12-month principal refinanced, 0–100%.

Example structure (all figures are illustrative, not company data):

```json
{
  "schema": "sahamban.debt-stress-scenarios.v1",
  "symbol": "نماد",
  "tracing_no": "12345",
  "period_start": "1404/01/01",
  "period_end": "1404/12/29",
  "measurement_date": "1404/12/29",
  "document_sha256": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "unit": "MILLION_IRR",
  "floating_rate_exposure": {
    "amount": 100,
    "unit": "MILLION_IRR",
    "measurement_date": "1404/12/29",
    "source_row": "مانده تسهیلات با نرخ شناور",
    "source_page": 23
  },
  "opening_unrestricted_cash": {
    "amount": 50,
    "unit": "MILLION_IRR",
    "measurement_date": "1404/12/29",
    "source_row": "وجه نقد آزاد قابل تخصیص به بدهی",
    "source_page": 24
  },
  "cash_interest_treatment": {
    "status": "EXCLUDED_FROM_OPERATING_CASH_FLOW",
    "measurement_date": "1404/12/29",
    "source_row": "طبقه‌بندی بهره پرداختی در صورت جریان وجوه نقد",
    "source_page": 25
  },
  "scenarios": [
    {
      "id": "MODERATE",
      "label": "فشار متوسط",
      "ebitda_shock_pct": 10,
      "free_cash_flow_shock_pct": 20,
      "rate_shock_bps": 200,
      "rollover_rate_pct": 75
    },
    {
      "id": "SEVERE",
      "label": "فشار شدید",
      "ebitda_shock_pct": 25,
      "free_cash_flow_shock_pct": 40,
      "rate_shock_bps": 400,
      "rollover_rate_pct": 50
    }
  ]
}
```

### Calculations

For each scenario:

- `stressed EBITDA = base EBITDA − |base EBITDA| × EBITDA shock`
- `incremental annual interest = floating-rate exposure × rate shock bps / 10,000`
- `stressed finance costs = base finance costs + incremental annual interest`
- `stressed free cash flow = base FCF − |base FCF| × FCF shock`; if interest paid is included in operating cash flow, subtract the incremental rate-shock interest once from stressed FCF.
- `stressed contractual debt service = next-12-month principal + contractual interest + incremental annual interest`
- `unrefinanced principal = next-12-month principal × (1 − rollover rate)`
- `liquidity sources = opening unrestricted cash + stressed FCF`
- `liquidity uses = unrefinanced principal + contractual interest + incremental annual interest` when interest paid is excluded from operating cash flow; if included, interest remains in FCF and liquidity uses include unrefinanced principal only.
- `funding gap = max(0, liquidity uses − liquidity sources)`

The output also shows liquidity headroom and the stressed EBITDA / finance-cost and FCF / debt-service proxies.

### Material limitations

- The base EBITDA, finance costs and FCF must come from a matched full-year 365/366-day report. Interim periods are not annualized and cannot be used as the twelve-month stress base.
- The rate shock assumes the entire declared floating-rate balance is repriced and remains outstanding for a full year. It does not model exact repricing dates, amortization, caps/floors, hedges, basis risk, or covenant mechanics.
- Rollover is a user-entered assumption, not a confirmed refinancing facility or lender commitment.
- The liquidity calculation assumes the declared opening cash is unrestricted and that stressed FCF is available for debt service. Interest classification must be source-backed: if interest is in operating cash flow, the rate-shock increment is deducted from FCF and not added again to liquidity uses; if it is outside operating cash flow, contractual and incremental interest are added to uses. Restricted cash, minimum operating liquidity, seasonality, tax timing, working-capital shocks and other mandatory outflows may make actual availability lower.
- The FCF / debt-service ratio is shown only when interest paid is excluded from operating cash flow. If interest is included, the ratio is withheld because the FCF numerator already contains interest and would overlap the debt-service denominator. Where shown, it is a proxy, not formal DSCR. It is not a forecast and is not annualized.
- Scenarios are deterministic and unweighted. No probability of default, expected loss, credit score or valuation is calculated.

## UI and privacy

- The extraction button uses the already selected original CODAL file and the existing local PDF/XLSX readers.
- Candidate JSON can be downloaded by explicit user action; no candidate is auto-imported into the financial evidence packet.
- Stress assumptions are loaded from a separate local JSON file and require a separate user attestation.
- Changing the original file, financial evidence, stress file, selected symbol or attestation invalidates the corresponding prior result.
- No new API endpoint, server upload, persistent storage, order placement or trading signal is added.

## Regression coverage

- PDF text-layer and OCR candidate extraction with physical page provenance.
- Partial OCR coverage and truncated XLSX previews remain partial.
- Persian/Arabic digits and grouped numbers are preserved as raw candidates; ambiguous or unsafe tokens are not converted into amounts.
- XLSX sheet, row, cell, header and formula-cache provenance.
- Matched identity, period, hash and unit for stress packets.
- Floating-rate exposure bounds and mandatory source references.
- EBITDA, cash-flow, rate and rollover shocks; liquidity headroom and funding-gap calculations.
- Negative EBITDA / free cash flow, duplicate scenarios, out-of-range assumptions and missing base evidence.
- Browser global loading, PWA precache, UI invalidation and smoke workflow integration.

All outputs remain unauthenticated decision-support artifacts. Independent review of the original CODAL filing and the reported figures is required before any credit or investment conclusion.


## PDF candidate coverage and PWA cache hardening — 2026-12-27

- PDF debt intake now requires `ocrCoverageComplete === true` before it reports a complete candidate set; missing or non-boolean coverage metadata is returned as partial.
- Reaching the 400-candidate bound is explicitly `PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW`, while the separate OCR coverage attestation remains truthful.
- The debt-intake asset is versioned as `debt-document-intake-v1.js?v=1.2`; the Service Worker cache is bumped to `sahamban-static-v150-141` so existing clients do not retain the prior parser.
- PDF completeness now also requires one unique, valid extracted text record for every declared page `1..pageCount`; a missing, duplicated, invalid or out-of-range page forces `PARTIAL_CANDIDATES_FOR_MANUAL_REVIEW`, even if the caller's OCR coverage attestation says `true`. Regression coverage includes an omitted page.
- Regression coverage includes missing/malformed OCR coverage metadata and candidate-cap exhaustion. Candidate extraction remains local, unauthenticated and manual-review-only.


## XLSX worksheet coordinate-boundary parity — 2026-12-30

- The manual CODAL row-intake validator and the fundamental evidence validator now apply the same Excel worksheet limits already used by the audit-review validator: columns A:XFD (1–16,384) and rows 1–1,048,576.
- The upper valid boundary is covered by regression tests; out-of-range columns (including XFE/ZZZ) and rows above 1,048,576 fail closed before source coordinates can be treated as traceable.
- This is address-shape validation only. It does not authenticate workbook bytes, issuer identity, source origin, or financial figures.
- Updated assets: `fundamental-evidence.js?v=150.28`, `codal-source-rows-v139.js?v=139.25`; PWA static cache: `sahamban-static-v150-183`.
