# Folad 1401 capital-registration and market-action resolution — 18 December 2026

## Executive disposition

The 81% retained-earnings capital increase is established as a shareholder-approved corporate action, and the later market share-count change is corroborated by a secondary market-history source. The exact legal registration date and the primary TSETMC event payload have **not** been verified. Therefore 1401/05/18 must not be relabelled as the legal registration date or ex-date.

Final classification:
- SHAREHOLDER_APPROVAL_CONFIRMED_FROM_CAPTURED_CODAL_BYTES
- SECONDARY_SHARE_COUNT_CHANGE_DATE=1401/05/18
- LEGAL_REGISTRATION_DATE_UNRESOLVED
- CASH_DIVIDEND_FACTOR_MATHEMATICALLY_CONSISTENT
- PRIMARY_TSETMC_ATTRIBUTION_PENDING
- PRICE_ADJUSTMENT_ALLOWED=false
- TOTAL_RETURN_APPROVED=false

## 1. Corporate action being resolved

The captured CODAL filing 921899 and its assembly minutes identify an extraordinary general meeting on 1401/05/11 at 09:00. The decision increases registered capital from 293,000,000 million rial to 530,000,000 million rial, an increase of 237,000,000 million rial from retained earnings. The filing reports 81%; the arithmetic from the capital amounts is approximately 80.887%. The regulator permission cited in the secondary relay is DPM-IOP-01A-036 dated 1401/04/08.

The meeting minutes say the increase would not be registered before the annual general meeting. The annual meeting was held later that morning at 10:00. That wording is not itself a registry notice and does not establish the date on which the registry completed the filing.

Sources:
- Captured filing identity and bytes: tests/fixtures/codal-original-candidate-capture-audit-v1.json.
- CODAL360 archive copy of filing 921899: https://t.me/s/Codal360_ir?after=172474
- Secondary relay of regulator permission DPM-IOP-01A-036: https://t.me/s/afzayeshs/8105?q=%23%D9%81%D9%88%D9%84%D8%A7%D8%AF
- Contemporary company/press report of the 11 Mordad meetings and 80.88% approval: https://tejaratgardan.ir/%D8%A7%D9%81%D8%B2%D8%A7%DB%8C%D8%B4-%D8%B3%D8%B1%D9%85%D8%A7%DB%8C%D9%87-%DB%B8%DB%B0-%DB%B8%DB%B8-%D8%AF%D8%B1%D8%B5%D8%AF%DB%8C-%D8%A7%D8%B2-%D9%85%D8%AD%D9%84-%D8%B3%D9%88%D8%AF-%D8%A7%D9%86%D8%A8/

## 2. What 1401/05/18 actually establishes

The Bourseeye capital-history page lists a change in share count on 1401/05/18 from 293,000,000,000 to 530,000,000,000 shares (80.89%). Its field is explicitly labelled “تاریخ تغییر تعداد سهام”. This is a useful secondary market-data date and corroborates when the share count was reflected in the market history.

It is **not** an “آگهی ثبت افزایش سرمایه”, a direct extract from the Companies Registration Office, nor proof that the legal registry date or the exchange ex-date was exactly 1401/05/18.

Source: https://bourseeye.com/stocks/870/%D9%81%D9%88%D9%84%D8%A7%D8%AF-%D9%81%D9%88%D9%84%D8%A7%D8%AF-%D9%85%D8%A8%D8%A7%D8%B1%DA%A9%D9%87-%D8%A7%D8%B5%D9%81%D9%87%D8%A7%D9%86/capital-increases

## 3. The 1401/05/12 price adjustment is a separate cash-dividend clue

The same secondary market-history page lists a price adjustment on 1401/05/12 from 1,117 toman to 947 toman with a factor of 0.8478. The annual meeting filing 921904 establishes DPS of 1,700 rial, i.e. 170 toman per share.

The arithmetic is exact to the published four decimals:
- (1117 - 170) / 1117 = 0.8478066249
- 947 / 1117 = 0.8478066249
- Both round to 0.8478.

This makes the 12 Mordad factor mathematically consistent with the cash dividend, not the separate 18 Mordad share-count change. The source does not identify the adjustment cause, and the direct TSETMC price-adjustment payload was not retrieved. This remains a strong arithmetic attribution, not primary-source event attribution.

## 4. Later registered-capital cross-check

CODAL360's relay for tracking number 984139, published 1401/10/28, reports registered capital of 530,000,000 million rial in the issuer's monthly-activity report for the period ended 1401/06/31. This supports that the post-increase capital was being reported by that period. It does not disclose the exact registry registration date.

Source: https://t.me/s/Codal360_ir/188941

A separate CodalPlus relay on 1401/06/06 says a portfolio report was corrected because of the completed Folad capital increase. This is additional secondary chronology only, not a substitute for the issuer's registration notice:
https://t.me/s/Codalplus_ir/162851

## 5. Primary-source retrieval and disposition

The direct CODAL decision page/PDF candidate for tracking number 984139 and the direct TSETMC endpoints were previously attempted through the repository's bounded, read-only capture workflow. The 11 CODAL requests and both TSETMC requests ended in CONNECT_TIMEOUT; zero new official PDF bytes and zero TSETMC payloads were captured. Direct web retrieval of the same CODAL and TSETMC endpoints also returned inaccessible/internal-error responses.

Public search located the secondary share-count history and later registered-capital cross-check, but did not return a primary 1401 registration notice for the 293-to-530 increase. A search miss is not proof that no notice exists.

Primary endpoints still requiring a successful read:
- CODAL 984139 decision: https://codal.ir/Reports/Decision.aspx?LetterSerial=dF%2B38xjRdoEPJErCDuerhA%3D%3D&ct=0&ft=-1&let=58&rt=0
- CODAL 984139 PDF: https://codal.ir/DownloadFile.aspx?ft=1005&hs=dF%2B38xjRdoEPJErCDuerhA%3D%3D&let=58
- TSETMC price-adjustment feed: https://cdn.tsetmc.com/api/ClosingPrice/GetPriceAdjustList/46348559193224090
- TSETMC share-change feed: https://cdn.tsetmc.com/api/Instrument/GetInstrumentShareChange/46348559193224090

## 6. Data and product controls

Until a primary registration notice and the relevant official exchange event data are captured and independently checked:
- Keep officialRegistrationNoticeCaptured=false.
- Keep effectiveExDateVerified=false.
- Leave legal_effective_date_jalali and ex_date_jalali blank in the ledger.
- Keep adjustment_factor_authorized=false, priceAdjustmentAllowed=false, and total_return_approved=false.
- Do not use 1401/05/18 as a legal registration date or ex-date.
- Do not use the 0.8478 cash-dividend-consistent factor as authorization to build a total-return series.
- Keep the raw TSEDB price basis separate from any adjusted-price or total-return series.

No main-branch, production, worker, or trading-signal changes are authorized by this evidence review. The next required evidence is a primary CODAL/Companies Registration Office notice establishing the registration date, plus successful read-only TSETMC event payloads for the share-count and price-adjustment records.