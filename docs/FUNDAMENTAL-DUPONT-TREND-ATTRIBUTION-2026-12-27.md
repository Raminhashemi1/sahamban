# DuPont multi-period trend attribution — 2026-12-27

## Scope
Extend the existing CODAL evidence-backed multi-period trend engine to compare the three DuPont factors across matched year-over-year periods.

## Method
- Retain the existing same-symbol, same-statement-basis, same-currency, same-duration prior-year matching and audit/assurance consistency gates.
- Expose each period's already-calculated DuPont evidence snapshot with its statement basis, dated average balances, ROE reconciliation status, and existing source-row provenance.
- Compare profit margin in percentage points, asset turnover as a multiple, and the equity multiplier as a multiple only when both periods have a full DuPont decomposition and direct-ROE reconciliation.
- Allocate the change in DuPont ROE across the three factors using the order-independent three-factor Shapley method (average marginal contribution across all six factor-change orders).
- Verify that the three contributions sum to the change in DuPont ROE within a strict floating-point tolerance.
- Withhold the attribution if either period lacks a complete/reconciled DuPont decomposition, or if the matched periods fail the existing audit/assurance gate.

## Interpretation and limitations
The Shapley bridge is a mathematical accounting attribution, not proof of causality. It does not annualize interim returns, forecast results, provide valuation, or generate a buy/sell signal. The output remains READY_FOR_REVIEW only; CODAL document authenticity and underlying amounts still require independent human verification.

## Validation
Synthetic regression coverage includes standalone and consolidated statements, parent-attributable consolidated earnings/equity, missing opening balances, and contribution reconciliation. Browser UI coverage checks Persian labels and the non-causal limitation.
