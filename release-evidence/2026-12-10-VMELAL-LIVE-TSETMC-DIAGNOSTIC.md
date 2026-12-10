# وملل — read-only TSETMC identity and history diagnostic

Date: 2026-12-10  
Workflow commit: `8f58a05abfc2b89632b47704e12328e5eb61afda`  
Source: `https://cdn.tsetmc.com/api`  
Artifact: `sahamban-live-market-v111-outcome`

## Result

| Field | Observed value |
|---|---|
| Symbol | وملل |
| Diagnostic status | `UNVERIFIED_OUTSIDE_SESSION` |
| Tehran date at check | 2026-12-10 |
| Tehran time at check | 14:58:48 |
| Latest available market date | 2026-12-09 |
| Last closing price | 4,840 IRR |
| Daily history rows | 32 |
| Last trade time reported | 12:17:41 |

The read-only diagnostic found a quote/history match for one exact-symbol candidate. Two other candidate quote-information requests returned HTTP 500. The diagnostic therefore did not establish a fresh in-session quote; its final status correctly remained `UNVERIFIED_OUTSIDE_SESSION`.

## Interpretation and safety

- This confirms that the public TSETMC endpoint returned a usable quote and a matching daily history for one candidate at the time of the check.
- It does **not** establish that the candidate is the unique instrument identity when other exact candidates could not be checked.
- It does **not** establish a current or executable price: the check ran outside the regular Tehran trading session and the market date was the prior day.
- It does not validate any fundamental statement, audit opinion, valuation, or buy/sell signal.
- No user holdings, saved instrument mappings, or portfolio settings were read or modified by this public-symbol diagnostic.

## Follow-up

The portfolio live-quote and historical-series paths must fail closed if multiple exact candidates exist and any candidate verification request fails. That safeguard is tracked separately in PR #252 (`fix-instrument-candidate-failclosed-v61`). Until that guard is merged and independently verified, this diagnostic result must not be used to select an instrument automatically.
