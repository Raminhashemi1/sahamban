# Module 8 — Contractual Debt Service, Contingencies and Collateral (2026-12-26)

## Purpose

This follow-on tranche adds a separate, optional local JSON evidence packet for contractual debt maturities, EBITDA, contingent liabilities and pledged collateral. It does not expand the 39-row primary CODAL financial-statement allowlist. The supplementary packet is attached to one selected financial report and is analyzed only after the primary evidence engine accepts that report for review.

## Identity and provenance contract

The supplementary object must use schema `sahamban.debt-risk-evidence.v1` and match the primary financial evidence on:

- normalized issuer symbol;
- tracing number;
- period start and end;
- statement unit;
- SHA-256 document hash;
- measurement date exactly equal to the primary period end.

Every maturity, contingency, collateral and EBITDA record requires a source label and source location. PDF page-plus-row locators and all XLSX label/value cell locators must be unique across supplementary evidence, including explicit NONE_DISCLOSED statements. Reused source references, invalid identities, dates or units, duplicate maturity buckets, negative amounts, missing sources and incomplete schedules fail closed.

The browser accepts a separate JSON file up to 64 KiB. A separate user attestation is required for the supplementary notes and schedule. The attestation and local hash do not authenticate the filing or independently verify the figures.

## Contractual maturity schedule

`maturity_schedule.status` is one of:

- `COMPLETE`: exactly eight rows are required — one for each of two instrument classes (`BORROWINGS`, `LEASES`) across four buckets.
- `PARTIAL`: one to eight source-backed rows; no debt-service coverage proxy is calculated.
- `NOT_PROVIDED`: no rows; missing evidence remains explicit.

The four buckets are:

- `WITHIN_1_YEAR`
- `1_TO_2_YEARS`
- `2_TO_5_YEARS`
- `OVER_5_YEARS`

Each row reports `principal_amount` and `interest_amount` separately, in the primary report unit. A zero is accepted only as an explicit, source-referenced row. The output shows contractual principal, contractual interest and total service by bucket, plus the share of principal due within one year.

These are user-entered contractual cash-flow disclosures. They are not reconciled to balance-sheet carrying values, because undiscounted contractual cash flows and carrying values can differ. The broad buckets do not reconstruct exact instalment dates, floating-rate repricing, covenant dates, refinancing options or payment priority.

## Earnings and cash-flow coverage

An optional `ebitda` object must carry the same period start/end and unit as the primary statement. Finance costs are taken from the already validated `finance_costs` row in the primary evidence.

- `EBITDA / finance costs` is labelled a coverage proxy, not net-interest coverage. Finance costs may include items other than interest.
- `freeCashFlow / next-12-month contractual debt service` is calculated only when the maturity schedule is complete, the primary cash-flow period is a full 365/366 days, free cash flow is available, and next-12-month service is positive.
- The cash-flow ratio is explicitly **not formal DSCR**. It uses the engine's narrow free-cash-flow definition (operating cash flow less disclosed tangible PPE purchases) and does not normalize cash taxes, working-capital needs, maintenance capital expenditure, restricted cash, minimum operating liquidity, or all financing obligations.

No annualization is performed for interim statements. Missing EBITDA, finance costs, cash flow or maturity buckets are not treated as zero.

## Contingent liabilities and guarantees

`contingency_disclosure.status` is one of:

- `ITEMS_DISCLOSED`: one or more individually sourced records are required.
- `NONE_DISCLOSED`: an explicit dated source row/page stating that no items were disclosed is required.
- `NOT_ASSESSED`: no records are accepted and the analysis remains partial.

Supported categories: `TAX_DISPUTE`, `LEGAL_CLAIM`, `GUARANTEE_ISSUED`, `LETTERS_OF_CREDIT`, `COMMITMENTS`, `RELATED_PARTY_GUARANTEE`, `OTHER`.

Each record includes an amount basis (`MAXIMUM_EXPOSURE`, `CLAIMED_AMOUNT`, `COMMITMENT_AMOUNT`), a disclosed status (`OUTSTANDING`, `DISPUTED`, `CALLED`, `RELEASED`, `SETTLED`, `UNKNOWN`), the gross amount, and an optional separately disclosed provision amount.

The engine itemizes these records. It does **not** add heterogeneous or potentially overlapping exposures into a single total, subtract provisions from maximum exposure, infer probability of loss, or calculate expected loss.

## Collateral and pledged assets

`collateral_disclosure.status` uses the same three disclosure states. Each collateral row contains a type, carrying amount, secured-obligation amount, unit, period-end date and source reference.

The displayed carrying-value / secured-obligation ratio is a per-item arithmetic proxy only. It is not a liquidation value, recovery rate, loan-to-value covenant calculation, haircut, legal-priority analysis or evidence that the collateral is enforceable or unencumbered elsewhere. Rows are not aggregated because the same obligation may be secured by multiple assets.

## Source provenance: PDF page or XLSX cells

Every supplementary evidence row must use exactly one source-location mode; mixed or incomplete locations are rejected.

- **PDF:** keep `source_row` and a positive integer `source_page`.
- **XLSX:** use `source_row`, `source_sheet_index` (1–20), `source_sheet_name`, `source_label_cell`, and `source_value_cells`. The label and every value cell must be distinct cells on the same worksheet row; the complete set of label/value cell addresses must also be unique across all supplementary evidence records. Cell addresses must be single cells within Excel bounds; ranges, cross-row mappings, duplicate cells, mixed `source_page` plus XLSX fields, and extra or missing value roles are rejected.

`source_value_cells` keys are exact numeric field names: maturity rows require `principal_amount` and `interest_amount`; EBITDA requires `amount`; a contingency requires `amount` and, only when disclosed, `provision_amount`; collateral requires `carrying_amount` and `secured_obligation_amount`. For a `NONE_DISCLOSED` statement, use the label cell and an empty `source_value_cells` object. These references preserve user-provided traceability; they do not authenticate the workbook, sheet contents, formulas or amounts. The original workbook and the selected cells still require human comparison. A PDF page/row pair or any XLSX label/value cell address cannot be reused by another supplementary record; the current schema does not model one physical source row split into multiple bucket records.

## JSON shape

The following is a structural example, not issuer data. Amounts are illustrative and all source labels and PDF pages or XLSX cell references must be replaced with exact references from the actual report.

```json
{
  "schema": "sahamban.debt-risk-evidence.v1",
  "symbol": "نماد",
  "tracing_no": "12345",
  "period_start": "1404/01/01",
  "period_end": "1404/12/29",
  "measurement_date": "1404/12/29",
  "document_sha256": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "unit": "MILLION_IRR",
  "maturity_schedule": {
    "status": "COMPLETE",
    "rows": [
      {"instrument_type":"BORROWINGS","bucket":"WITHIN_1_YEAR","principal_amount":100,"interest_amount":20,"unit":"MILLION_IRR","measurement_date":"1404/12/29","source_row":"جدول سررسید تسهیلات — کمتر از یک سال","source_page":18},
      {"instrument_type":"BORROWINGS","bucket":"1_TO_2_YEARS","principal_amount":80,"interest_amount":15,"unit":"MILLION_IRR","measurement_date":"1404/12/29","source_row":"جدول سررسید تسهیلات — یک تا دو سال","source_page":18},
      {"instrument_type":"BORROWINGS","bucket":"2_TO_5_YEARS","principal_amount":200,"interest_amount":40,"unit":"MILLION_IRR","measurement_date":"1404/12/29","source_row":"جدول سررسید تسهیلات — دو تا پنج سال","source_page":18},
      {"instrument_type":"BORROWINGS","bucket":"OVER_5_YEARS","principal_amount":50,"interest_amount":10,"unit":"MILLION_IRR","measurement_date":"1404/12/29","source_row":"جدول سررسید تسهیلات — بیش از پنج سال","source_page":18},
      {"instrument_type":"LEASES","bucket":"WITHIN_1_YEAR","principal_amount":10,"interest_amount":2,"unit":"MILLION_IRR","measurement_date":"1404/12/29","source_row":"جدول سررسید اجاره — کمتر از یک سال","source_page":19},
      {"instrument_type":"LEASES","bucket":"1_TO_2_YEARS","principal_amount":10,"interest_amount":2,"unit":"MILLION_IRR","measurement_date":"1404/12/29","source_row":"جدول سررسید اجاره — یک تا دو سال","source_page":19},
      {"instrument_type":"LEASES","bucket":"2_TO_5_YEARS","principal_amount":20,"interest_amount":4,"unit":"MILLION_IRR","measurement_date":"1404/12/29","source_row":"جدول سررسید اجاره — دو تا پنج سال","source_page":19},
      {"instrument_type":"LEASES","bucket":"OVER_5_YEARS","principal_amount":5,"interest_amount":1,"unit":"MILLION_IRR","measurement_date":"1404/12/29","source_row":"جدول سررسید اجاره — بیش از پنج سال","source_page":19}
    ]
  },
  "ebitda": {
    "amount": 500,
    "unit": "MILLION_IRR",
    "period_start": "1404/01/01",
    "period_end": "1404/12/29",
    "source_row": "EBITDA گزارش‌شده در یادداشت",
    "source_page": 7
  },
  "contingency_disclosure": {"status":"ITEMS_DISCLOSED"},
  "contingent_liabilities": [
    {"category":"TAX_DISPUTE","amount_basis":"MAXIMUM_EXPOSURE","amount":70,"provision_amount":20,"status":"DISPUTED","unit":"MILLION_IRR","measurement_date":"1404/12/29","source_row":"اختلاف مالیاتی","source_page":20},
    {"category":"GUARANTEE_ISSUED","amount_basis":"MAXIMUM_EXPOSURE","amount":30,"status":"OUTSTANDING","unit":"MILLION_IRR","measurement_date":"1404/12/29","source_row":"ضمانت‌نامه صادره","source_page":21}
  ],
  "collateral_disclosure": {"status":"ITEMS_DISCLOSED"},
  "collateral": [
    {"collateral_type":"PROPERTY","carrying_amount":300,"secured_obligation_amount":200,"unit":"MILLION_IRR","measurement_date":"1404/12/29","source_row":"وثیقه ملکی","source_page":22}
  ]
}
```

For an explicit no-items disclosure, use `{"status":"NONE_DISCLOSED","measurement_date":"...","source_row":"...","source_page":...}` and an empty corresponding array. Do not use an empty array to imply that the note was reviewed. Use `NOT_ASSESSED` where no conclusion can be supported.

## Regression coverage

- Complete eight-row schedule and all four maturity buckets.
- Partial and missing schedules; no fabricated zeros.
- Exact issuer, tracing number, document hash, period, unit and measurement-date matching.
- Duplicate/missing buckets, negative amounts and missing source references.
- EBITDA / finance-cost proxy and full-year-only free-cash-flow / debt-service proxy.
- No probability-weighted contingency total and no provision netting.
- Explicit none-disclosed versus not-assessed states.
- Per-item collateral coverage proxy with no portfolio-wide aggregation.
- Browser input attestation, local-only processing and service-worker cache wiring.

All outputs are review aids from unauthenticated user-entered evidence. They are not audit opinions, credit ratings, fair-value estimates, legal conclusions, buy/sell recommendations or trading authorization.
