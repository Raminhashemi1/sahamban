# CODAL / TSETMC — source review and remaining acceptance gates (2026-12-10 Tehran)

## Confirmed technical results
- [PR #245](https://github.com/Raminhashemi1/sahamban/pull/245) merged at `1aaec038ca0cec375908784fc008bd96df81ad4c`: bounded response, diagnostic classifications, 13 successful PR workflows. Direct CODAL search and Excel connection remained unverified (DNS/connect timeout); deployed Worker returned 502 UPSTREAM_NETWORK_ERROR with no upstream HTTP response. This is not evidence that CODAL is universally unavailable.
- [PR #246](https://github.com/Raminhashemi1/sahamban/pull/246) remains a diagnostic draft. [Index run](https://github.com/Raminhashemi1/sahamban/actions/runs/48401280366) received 20 metadata rows from the exchange, including repeated filing IDs because of multiple attachments. [Attachment run](https://github.com/Raminhashemi1/sahamban/actions/runs/48401970213) downloaded two explicitly listed attachments after matching the tracing-number and main-row metadata routes. [Structural review](https://github.com/Raminhashemi1/sahamban/actions/runs/48402465054) confirmed both parse as PDFs. [Rendered sample / CORS header](https://github.com/Raminhashemi1/sahamban/actions/runs/48402932589) recorded index Access-Control-Allow-Origin: * and rendered the cover and PDF pages 2–16 of the second attachment.
- Issuer: بانک اقتصاد نوین, symbol ونوین, exact string InsCode 47302318535715632, tracing no. 1646290, main row 782795, exchange publication timestamp 2026-12-06T22:41:34 (timezone unspecified by response). This is a different filing from the earlier unverified 1602105.
- Public index description: six months ended 1405/06/31, labelled حسابرسی شده. **Do not infer a full audit from that title.** PDF page 3 of the second attachment states گزارش بررسی اجمالی حسابرس مستقل, standard 2410, scope limitations, and مبانی نتیجه‌گیری مشروط. Separate interim review from full audit in any future mapping. Do not mark as AUDITED on this basis.

## Exact attachment transport evidence
| Attachment ID | Filename as listed | Bytes | PDF pages | SHA-256 |
| --- | --- | ---: | ---: | --- |
| 693628 | گزارش تفسیری مدیریت(کدال) 14050631-O.pdf | 11403232 | 80 | 1cb75811df407bb3825bff9e70c5857d1fda78e3be48aa02c75f829386ca89fc |
| 693629 | نسخه نهایی افشا.pdf | 6899397 | 192 | 7b0acb078d130585e88fc9885cc4f9f135587b8a698adaea793d58ff1102609a |

Both delivered HTTP 200 application/pdf; bytes hashed and structurally parsed. This establishes transport and format only. It does not establish identity with the original CODAL file or permission to redistribute it. Raw PDFs were not committed. Rendered public sample artifact 16333838156 has limited retention.

## Visual source-row pilot (review only, no financial ingestion)
On attachment 693629, physical PDF page 10 (printed page 2), consolidated income statement for six months ended 1405/06/31, current-period column, amounts in **million IRR** except EPS:
- Net income (سود خالص): 147,916,346.
- Net income attributable to bank owners (مالکان بانک): 148,159,575.
- Non-controlling interests (منافع فاقد حق کنترل): -243,229.
- Reported total EPS (سود هر سهم): 514 IRR/share, not annualized; no weighted-average share denominator was independently verified.
- Arithmetic check: 148,159,575 - 243,229 = 147,916,346. These numbers are visual transcriptions of an exchange-delivered scan, not independently authenticated official data. Do not export them into the decision engine, infer an EPS denominator, or produce valuation from them.

## Staged UI and safety gates
- [PR #247](https://github.com/Raminhashemi1/sahamban/pull/247) is an isolated draft for opt-in exchange metadata search; exact instrument strings, strict dates, duplicate/conflict handling, bounded stream, source labels, no original-link inference and no trading signals. Prior head 58d992e5817d92f99107124df676da483b56abf3 passed all 13 PR workflows. Follow-up head 314772a09878a806205f8fc42357367502200eff explicitly executes the disclosure unit suite and adds a real isolated Chromium-origin read-only probe; [smoke run](https://github.com/Raminhashemi1/sahamban/actions/runs/48404064932) is the authoritative current test record.
- Existing calculation functions for EPS, DPS, ratios and P/E, P/B, P/S are review-only. They do not prove source authenticity; interim earnings must not silently become annual earnings. No changes were made to fundamental trading eligibility.
- Acceptance status: EXCHANGE_ATTACHMENTS_RECEIVED_UNVERIFIED / INSUFFICIENT_EVIDENCE. Official CODAL corroboration, independent row reconciliation, reliable extraction from scanned PDFs, and source-use authorization remain open. No full audit, fundamental entry signal, intrinsic valuation, commercial launch, paid service, or new Worker deployment is approved or implied. Keep staged feature separate until these gates and physical browser acceptance are addressed.
- Preserve the already accepted mobile/Chrome portfolio and decision-support version. No user holdings, credentials, alert settings or orders are included in this work.
