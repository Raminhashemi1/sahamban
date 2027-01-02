# Module 8 — matched-period financial trend analysis (2026-12-25)

## Scope

This increment adds a local, review-only multi-period analysis path to the fundamental-analysis module. It accepts 2–12 independently traceable financial evidence documents for one issuer and computes same-duration year-over-year comparisons.

## Input format

The UI accepts either a JSON array of existing financial evidence documents, or this envelope:

```json
{
  "schema": "sahamban.fundamental.period-series.v1",
  "symbol": "نماد",
  "periods": [
    {
      "symbol": "نماد",
      "tracing_no": "12345",
      "letter_serial": "12345",
      "report_url": "https://www.codal.ir/Reports/Decision.aspx?LetterSerial=12345",
      "publication_date": "1404/04/15",
      "period_start": "1404/01/01",
      "period_end": "1404/03/31",
      "unit": "MILLION_IRR",
      "audit_status": "UNAUDITED",
      "assurance_conclusion": "UNKNOWN",
      "statement_basis": "STANDALONE",
      "document_sha256": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "original_document_read": true,
      "fields": {
        "revenue": {
          "amount": 800,
          "source_row": "درآمدهای عملیاتی",
          "source_page": 4
        }
      }
    }
  ]
}
```

The example is illustrative only. Each period must independently satisfy the existing `checkFinancialEvidence` schema, including either PDF page references or exact XLSX worksheet/cell coordinates for every financial row. The start and end dates must be valid Persian-calendar dates and start must not be after end.

## Comparison rules

- All documents must use the same normalized symbol, currency unit, and standalone/consolidated basis.
- Duplicate periods are rejected after normalizing Persian and Latin digits.
- A prior-year pair is accepted only when both start and end dates shift by 364–367 days and covered duration differs by no more than one day.
- Audit status and assurance conclusion must match within a pair; otherwise the comparison is withheld.
- Flow metrics (revenue, operating profit, net income, parent-attributable net income, operating cash flow, normalized PPE capital expenditure, derived free cash flow and weighted-average shares) are compared only for matched-duration periods.
- Balance-sheet metrics are compared as point-in-time values at matched reporting dates.
- Monetary values are normalized to IRR; share counts remain SHARES.
- Missing fields are never treated as zero. Percentage changes are withheld when the prior value is zero or negative; absolute changes and an explicit interpretation remain available.
- Ratio deltas are shown in percentage points for percentage ratios and in multiples for ratio multiples.

## Free-cash-flow definition

The narrow free-cash-flow calculation is operating cash flow minus purchases of tangible property, plant and equipment. The PPE capex row must retain the original signed reported amount and explicitly declare `sign_convention: OUTFLOW_POSITIVE`; the normalized `amount` is the positive outflow magnitude and must equal the absolute reported amount. Missing capex evidence withholds free cash flow rather than treating capex as zero. This narrow definition excludes intangible-asset purchases, acquisitions, lease principal and financial investments; it is not interchangeable with every issuer's published FCF measure.

## Earnings-quality indicators

The descriptive earnings-quality panel adds an accrual-intensity proxy:

`(net_income - operating_cash_flow) / average(beginning_total_assets, ending_total_assets) × 100`.

All earnings-quality calculations require the explicit `net_income` field. `net_income_attributable_to_parent` is not substituted: in consolidated filings it may exclude non-controlling interests while operating cash flow and total assets include them. If `net_income` is absent, accrual intensity, operating-cash-flow conversion and free-cash-flow conversion remain unavailable.

The opening-asset row must carry a traceable source row/page or worksheet/cell locator, positive amount, and `measurement_date` equal to the report's valid `period_start`. The closing asset amount is the traceable `total_assets` row at `period_end`. Opening-equity evidence is separately captured as `beginning_equity` for standalone statements and `beginning_equity_attributable_to_parent` for consolidated statements. Each opening-equity row must preserve its signed amount (negative equity is valid), source locator, and `measurement_date` equal to `period_start`; the corresponding closing `equity` or `equity_attributable_to_parent` is taken from the same statement basis at `period_end`.

ROA is total `net_income` divided by average beginning and ending total assets. Standalone ROE is total `net_income` divided by average beginning and ending total equity. Consolidated ROE is `net_income_attributable_to_parent` divided by average beginning and ending parent-attributable equity. Parent-attributable income is never substituted for total net income in ROA, net margin, or group-wide earnings-quality measures. Missing inputs, a date mismatch, or a non-positive average denominator withholds the relevant return; no opening balance is inferred, and returns are not annualized. The accrual-intensity proxy is also withheld if either asset balance or operating cash flow/net income is missing. Positive accruals mean accounting net income exceeds operating cash flow; negative accruals mean operating cash flow exceeds net income. These are descriptive measures, not findings of manipulation or fraud.

The panel also reports operating-cash-flow-to-net-income and, when all required rows exist, free-cash-flow-to-net-income. These ratios are only displayed with positive net income. No universal threshold or quality score is assigned; interpretation requires matched periods and industry context.

Peer comparison remains withheld until a versioned, authoritative issuer-to-industry classification source and a reviewable mapping policy are identified. Industry membership must not be inferred from ticker text, names, or financial similarity.

## Explicit non-goals and safeguards

- No quarter-on-quarter comparison is made from cumulative interim statements.
- No subtraction of six-month or nine-month cumulative reports to invent standalone quarters.
- No annualization of ROE/ROA, seasonality adjustment, peer ranking, forecast, DCF, intrinsic valuation, or buy/sell signal.
- A valid schema, user attestation or SHA-256 digest does not independently authenticate CODAL origin or the truth of reported amounts.
- This analysis is a descriptive review aid, not a credit rating, solvency opinion or investment recommendation.

## Tests

Twenty trend regression tests cover matched-period arithmetic, average-balance ROA/ROE, opening-equity date and source provenance, derived free cash flow, accrual-intensity and FCF-conversion trend changes, cumulative-period mismatch, missing period start, duplicate periods, mixed units/bases, audit-basis changes, missing values, negative earnings, ambiguous prior-year matches, symbol binding and period-count bounds.

## Runtime and privacy

The analyzer runs locally in the PWA. The selected file is read in the browser; the result displays each filing's tracing number, LetterSerial, report URL, SHA-256, audit/assurance status and source row/page or worksheet/cell locator. this feature adds no network request, Worker route, D1 write, user-data persistence, secret, payment or Checkout path. The Service Worker cache generation is advanced to ensure the new asset is available offline.


## Related peer-group research

See [Module 8 peer-group classification source research](./MODULE-8-PEER-GROUP-CLASSIFICATION-SOURCE-RESEARCH-2026-12-25.md).
## Browser UI integration correction

The review-only trend engine is wired to the Module 8 panel through `fundamental-trend-ui-v151.js`, loaded after the evidence and trend engines and included in the Service Worker pre-cache. The panel requires the explicit original-document attestation, accepts either a 2–12 document JSON array (symbol derived from the first report) or the versioned `sahamban.fundamental.period-series.v1` envelope, and enforces the existing 512 KiB file limit before reading. It uses the browser's local `File.text()` API, writes output with `textContent`, clears stale results on file changes/errors, and does not use network, localStorage or sessionStorage. The result remains descriptive and review-only; this UI does not authenticate CODAL origin or create a trading signal.
