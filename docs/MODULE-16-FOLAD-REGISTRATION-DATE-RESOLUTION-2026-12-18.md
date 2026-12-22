# Folad 1401 capital-registration and market-action resolution — 18 December 2026

## Executive disposition

The 81% retained-earnings capital increase is established as a shareholder-approved corporate action. A prior 2026-12-15 live packet contains normalized TSETMC event rows for the 2022-08-03 price adjustment and 2022-08-09 share-count change; its raw upstream JSON body was not retained. The exact legal registration date remains **unverified**. Therefore 1401/05/18 must not be relabelled as the legal registration date or ex-date.

Final classification:
- SHAREHOLDER_APPROVAL_CONFIRMED_FROM_CAPTURED_CODAL_BYTES
- PRIMARY_TSETMC_NORMALIZED_SHARE_COUNT_EVENT_DATE=1401/05/18
- BOURSEYE_SECONDARY_CROSSCHECK=1401/05/18
- LEGAL_REGISTRATION_DATE_UNRESOLVED
- CASH_DIVIDEND_FACTOR_MATHEMATICALLY_CONSISTENT
- PRIMARY_TSETMC_EVENT_ROWS_CAPTURED_NORMALIZED_RAW_BODY_NOT_RETAINED
- PRIMARY_TSETMC_PRICE_CAUSE_ATTRIBUTION_PENDING
- SECONDARY_DELAY_NOTICE_CANDIDATE=944069; 1401/07/16
- SECONDARY_REGISTRATION_NOTICE_CANDIDATE=948692; 1401/07/30
- SECONDARY_CANDIDATE_REGISTRATION_WINDOW=1401/07/16..1401/07/30
- PRIMARY_OFFICIAL_REGISTRATION_NOTICE_BYTES_NOT_CAPTURED
- PRICE_ADJUSTMENT_ALLOWED=false
- TOTAL_RETURN_APPROVED=false

## 1. Corporate action being resolved

The captured CODAL filing 921899 and its assembly minutes identify an extraordinary general meeting on 1401/05/11 at 09:00. The decision increases registered capital from 293,000,000 million rial to 530,000,000 million rial, an increase of 237,000,000 million rial from retained earnings. The filing reports 81%; the arithmetic from the capital amounts is approximately 80.887%. The regulator permission cited in the secondary relay is DPM-IOP-01A-036 dated 1401/04/08.

The meeting minutes say the increase would not be registered before the annual general meeting. The annual meeting is recorded for 10:00 that morning; its completion time is not stated. That wording is not itself a registry notice and does not establish the date on which the registry completed the filing.

The exact timing clause is on page 2 of the locally captured main report (`codal-921904-main-report.pdf`, content-resolved to tracking number 921899; SHA-256 `86c437f5dbf91c06dee593115928c6005dd2aa80f227703ffcb03e9e0175462d`). The referenced annual meeting is tracking number 921904 at 1401/05/11 10:00. The clause establishes only that registration was not to occur before that meeting; it does not supply the actual registration date.

Sources:
- Captured filing identity and bytes: tests/fixtures/codal-original-candidate-capture-audit-v1.json.
- CODAL360 archive copy of filing 921899: https://t.me/s/Codal360_ir?after=172474
- Secondary relay of regulator permission DPM-IOP-01A-036: https://t.me/s/afzayeshs/8105?q=%23%D9%81%D9%88%D9%84%D8%A7%D8%AF
- Contemporary company/press report of the 11 Mordad meetings and 80.88% approval: https://tejaratgardan.ir/%D8%A7%D9%81%D8%B2%D8%A7%DB%8C%D8%B4-%D8%B3%D8%B1%D9%85%D8%A7%DB%8C%D9%87-%DB%B8%DB%B0-%DB%B8%DB%B8-%D8%AF%D8%B1%D8%B5%D8%AF%DB%8C-%D8%A7%D8%B2-%D9%85%D8%AD%D9%84-%D8%B3%D9%88%D8%AF-%D8%A7%D9%86%D8%A8/

## 2. What 1401/05/18 actually establishes

The 2026-12-15 live Module 3 packet (workflow run 49573025960, artifact 16896636815) contains a normalized row from `TSETMC_INSTRUMENT_SHARE_CHANGE`: 2022-08-09, 293,000,000,000 to 530,000,000,000 shares, ratio 0.5528301886792453. This confirms the TSETMC market-event date. BourseEye independently cross-checks 1401/05/18 and labels its field “تاریخ تغییر تعداد سهام”.

It is **not** an “آگهی ثبت افزایش سرمایه”, a direct extract from the Companies Registration Office, nor proof that the legal registry date or the exchange ex-date was exactly 1401/05/18.

Source: https://bourseeye.com/stocks/870/%D9%81%D9%88%D9%84%D8%A7%D8%AF-%D9%81%D9%88%D9%84%D8%A7%D8%AF-%D9%85%D8%A8%D8%A7%D8%B1%DA%A9%D9%87-%D8%A7%D8%B5%D9%81%D9%87%D8%A7%D9%86/capital-increases

## 3. The 1401/05/12 price adjustment is a separate cash-dividend clue

The 2026-12-15 TSETMC live packet contains a normalized `TSETMC_PRICE_ADJUST_LIST` row for 2022-08-03 with factor 0.8478066248880931. BourseEye independently lists the 1401/05/12 close change from 1,117 to 947 toman. The annual meeting filing 921904 establishes DPS of 1,700 rial, i.e. 170 toman per share.

The arithmetic is exact to the published four decimals:
- (1117 - 170) / 1117 = 0.8478066249
- 947 / 1117 = 0.8478066249
- Both round to 0.8478.

This makes the 12 Mordad factor mathematically consistent with the cash dividend, not the separate 18 Mordad share-count change. The TSETMC feed confirms the price-adjustment event and ratio but does not identify its economic cause. The raw TSETMC response body was not retained, so the cause remains a strong arithmetic attribution, not a primary-source causal attribution.

## 4. Later registered-capital cross-check

CODAL360's relay for tracking number 984139, a corrected monthly-activity report for the period ended 1401/06/31, was published on 1401/10/28 and displays registered capital of 530,000,000 million rial. Because the correction was published after the 1401/07/30 registration-notice candidate, the period-end label must not be read as proof that the increase was legally registered by 1401/06/31. It is only a later status cross-check and does not disclose the exact registry date.

Source: https://t.me/s/Codal360_ir/188941

A separate CodalPlus relay on 1401/06/06 says a portfolio report was corrected because of the completed Folad capital increase. This is additional secondary chronology only, not a substitute for the issuer's registration notice:
https://t.me/s/Codalplus_ir/162851

## 5. Primary-source retrieval and disposition

The direct CODAL decision page/PDF candidate for tracking number 984139 was attempted through the bounded read-only workflow; all 11 CODAL requests ended in CONNECT_TIMEOUT and no new official PDF bytes were captured. A separate 2026-12-18 TSETMC re-probe also timed out, but this does not erase the earlier 2026-12-15 live packet, which captured normalized TSETMC event rows (not the raw response body). The packet's CODAL search attempted 14 event windows, all failed with CODAL_WORKER_HTTP_502_CODAL_NETWORK_ERROR; it returned zero original-document candidates and its attestation status is NOT_ISSUED. Direct web retrieval of the CODAL and TSETMC endpoints also returned inaccessible/internal-error responses.

Public search located two additional secondary registration-chronology candidates: 944069 (delay-in-registration notice, 1401/07/16) and 948692 (registration notice, 1401/07/30). Their titles and publication dates are corroborated by the earlier TSETMC mirror event-window artifact and CodalPlus secondary metadata, but neither notice body nor the 948692 PDF bytes have yet been captured from official CODAL. A search miss or mirror candidate is not a primary legal date determination.

Primary endpoints still requiring a successful read:
- CODAL 984139 decision: https://codal.ir/Reports/Decision.aspx?LetterSerial=dF%2B38xjRdoEPJErCDuerhA%3D%3D&ct=0&ft=-1&let=58&rt=0
- CODAL 984139 PDF: https://codal.ir/DownloadFile.aspx?ft=1005&hs=dF%2B38xjRdoEPJErCDuerhA%3D%3D&let=58
- TSETMC price-adjustment feed: https://cdn.tsetmc.com/api/ClosingPrice/GetPriceAdjustList/46348559193224090
- TSETMC share-change feed: https://cdn.tsetmc.com/api/Instrument/GetInstrumentShareChange/46348559193224090

## 6. Data and product controls

Until the primary registration notice is captured, the TSETMC raw response is retained or its normalized packet is independently attested, and the legal/event review is completed:
- Treat the 2026-12-15 normalized TSETMC event dates and ratios as captured market evidence, but note that the raw upstream JSON body is not retained and the packet attestation was not issued.
- Keep officialRegistrationNoticeCaptured=false.
- Keep effectiveExDateVerified=false.
- Leave legal_effective_date_jalali and ex_date_jalali blank in the ledger.
- Keep adjustment_factor_authorized=false, priceAdjustmentAllowed=false, and total_return_approved=false.
- Do not use 1401/05/18 as a legal registration date or ex-date.
- Do not use the 0.8478 cash-dividend-consistent factor as authorization to build a total-return series.
- Keep the raw TSEDB price basis separate from any adjusted-price or total-return series.

No main-branch, production, worker, or trading-signal changes are authorized by this evidence review. The next required evidence is a primary CODAL/Companies Registration Office notice establishing the legal registration date, plus retention/revalidation of the raw read-only TSETMC event responses and an independent attestation. The normalized TSETMC event dates and ratios are already present in the 2026-12-15 live packet.

## 7. Integrity record for the 15 December TSETMC packet

The GitHub Actions artifact was downloaded and checked locally on 18 December 2026:
- ZIP: 4,668 bytes; SHA-256 `aeaa9eb3d511a981b107a40a5381bc9092b5d6359ee7f265044108895f10cce3`.
- Extracted JSON: `module-3-live-attestation-v164.json`, 49,616 bytes; SHA-256 `825f19688f1ea78516b261efb253fd9b4504d40bd20b87509d049a48de76ac95`.
- Packet scope: read-only TSETMC history and CODAL reads through the exact-origin, allowlisted Cloudflare Worker proxy.
- TSETMC history: 1,667 normalized raw price rows; seven price-adjustment rows and seven share-change rows. The 2022 overlap contains the two events described above.
- Review packet: `REVIEW_REQUIRED`; CODAL search failed in 14/14 event windows; zero original-document candidates; no attestation issued. The raw upstream TSETMC JSON response body was not included in the artifact.

This hash record establishes integrity of the downloaded review packet, not an attestation of the upstream response or legal corporate-action identity.


## 8. PR304 fixed-candidate TSETMC mirror retrieval — 18 December 2026

A read-only PR304 run checked 32 fixed Folad tracing numbers across the fourteen TSETMC event windows. The prepared-data endpoint returned `NETWORK_ERROR`; all 32 attachment-metadata requests also returned `NETWORK_ERROR`. The run completed and preserved an artifact, but it returned zero prepared-data rows, zero event-window candidates and zero PDF files.

The candidate set included the 2022 chronology leads 944069 (capital-increase delay) and 948692 (capital-increase registration), as well as later registration candidates 1004878, 1168889, 1319725 and 1502666. Each remains unverified because no metadata or PDF bytes were retrieved. The artifact did not retain the underlying network error category, so DNS, connection timeout and other transport causes cannot be distinguished from this result.

- Workflow run: https://github.com/Raminhashemi1/sahamban/actions/runs/50366785796
- Artifact ID: `17258696526`; ZIP size: 1,597 bytes; SHA-256: `adb561601a6a77ce44fd88c7081aaa3d7db718e6ae39bb6b3d06129e05fad76b`.
- Extracted JSON: 11,616 bytes; SHA-256: `d705a29b593654a2662b13d4132e1f64a604ab1dd4b1a696fcfb907ea3d49790`.

This is a failed network retrieval, **not** a negative filing search. It does not show that the six registration candidates or any other filing are absent. Do not repeat this same GitHub-runner-to-TSETMC-CDN probe without a changed egress path. The exact legal registration date remains unresolved; no price-adjustment or total-return authorization changes.

## 8. دو سند ثبتی/نامزد ثبت که در بازبینی آرشیو پیدا شد

### افزایش سرمایه ۱۴۰۱: نامزد 948692، نه تاریخ ثبت تأییدشده

در discovery آرشیو TSETMC برای نماد فولاد، رهگیری 944069 با عنوان «اطلاع رسانی در خصوص علت تاخیر در ثبت افزایش سرمایه» و تاریخ انتشار 2022-10-08 / 1401/07/16 دیده می‌شود. چهارده روز بعد، رهگیری 948692 با عنوان «آگهی ثبت افزایش سرمایه» و تاریخ انتشار 2022-10-22 / 1401/07/30 و پرچم hasPdf=true در داده آماده‌شده آینه دیده می‌شود. این توالی با افزایش سرمایه 921899 (293 به 530 میلیارد سهم) سازگار است و احتمالاً نامزد آگهی ثبت همان رویداد است؛ اما چون PDF رهگیری 948692 هنوز دریافت نشده، پیوند حقوقی آن و تاریخ درج‌شده داخل آگهی تأیید نشده است. تاریخ انتشار CODAL برابر تاریخ ثبت حقوقی فرض نمی‌شود.

برای بازیابی مجدد، یک probe محدود 32 نامزد در 2026-12-18 اجرا شد؛ هر 32 درخواست metadata به دو میزبان cdn.tsetmc.com و cdn10.tsetmc.com با NETWORK_ERROR پایان یافتند و هیچ PDF جدیدی دریافت نشد. بنابراین 948692 همچنان candidate-only است. گزارش علت تأخیر 944069 نیز در این بررسی PDF قابل‌دسترسی نداشت. آگهی ثبت 2022 را نمی‌توان با تاریخ 1401/07/30 قطعی کرد.

### افزایش سرمایه ۱۴۰۵: محتوای آگهی ثبت 1502666

در artifact آینه TSETMC از run 49591322117 (artifact 16905471832)، فایل codal-mirror-1502666-row-1.pdf دریافت و بررسی شد. این PDF یک‌صفحه‌ای، 320,515 بایت، SHA-256 برابر 6ac9c398b83cbb1a6ba66c913a7f3949849ea4bf97ce3f73239d367645cd1eed دارد. متن سند نام اداره ثبت شرکت‌ها و موسسات غیرتجاری اصفهان را نشان می‌دهد، تاریخ وصول مدارک و صدور را 1404/12/24 (ساعت صدور 12:35) ثبت می‌کند و افزایش سرمایه از 1,500,000 به 1,935,000 میلیارد ریال را بر اساس صورتجلسه 1404/12/23 اعلام می‌کند.

بنابراین برای رویداد ۱۴۰۵ یک **تاریخ درج‌شده در آگهی ثبت** برابر 1404/12/24 در اختیار داریم؛ این تاریخ 17 روز پیش از تاریخ تغییر تعداد سهام TSETMC یعنی 1405/01/10 است. بااین‌حال فایل از آینه TSETMC آمده و تأیید الکترونیکی آن از My.SSAA/سامانه ثبت شرکت‌ها انجام نشده؛ پس registryOriginIndependentlyVerified=false باقی می‌ماند. این سند مربوط به افزایش سرمایه ۱۴۰۵ است و هیچ دلیلی برای انتساب آن به افزایش سرمایه ۱۴۰۱ وجود ندارد.

حکم تفکیکی: 2022 legalRegistrationDate=UNRESOLVED؛ 2022 registrationNoticeCandidate=948692 (publication date 1401/07/30, PDF missing)؛ 2026 documentStatedLegalRegistrationDate=1404/12/24 (registry-origin authentication pending).

## ۹. Secondary delay/registration notice candidates — 18 December 2026

The earlier TSETMC mirror event-window artifact from workflow run `49591322117` (artifact `16905471832`; extracted metadata JSON SHA-256 `6926677cade5460689ab06c278449d7ea19460cd50997bbf300743b0804f82ea`) contains two important candidate rows:

| TracingNo | Title | Published | Mirror metadata | Interpretation |
|---|---|---|---|---|
| 944069 | اطلاع رسانی در خصوص علت تاخیر در ثبت افزایش سرمایه | 2022-10-08 / 1401/07/16 | PDF=false; HTML=false; 60 days after the 2022-08-09 share-change event | Delay-notice candidate only; the page/attachment body is not captured. |
| 948692 | آگهی ثبت افزایش سرمایه | 2022-10-22 / 1401/07/30 | PDF=true; HTML=true; found 148 days before the 2023-03-19 share-change event, outside the earlier 60-day window | Highest-priority registration-notice candidate; its PDF bytes are not captured. |

CodalPlus separately lists the 944069 item on 1401/07/16 at 09:06:30 with the attachment label `دلایل عدم ثبت افزایش سرمایه`: https://t.me/s/Codalplus_ir/168306. This is secondary chronology, not the underlying notice body.

Together, these titles suggest a **secondary candidate window**: the increase was still described as delayed on 1401/07/16, and a registration notice was published by 1401/07/30. The notice publication date is not necessarily the actual registry date; the exact date may be stated inside the 948692 PDF. The 1401/05/18 TSETMC share-count event therefore must not be used as the legal registration date.

### Prepared official capture path

The isolated Iran relay now supports an exact `tracingNo` filter. Its manual-only workflow is prepared to:
1. query official CODAL metadata for 944069 and 948692 in the bounded 1401/07/01–1401/07/30 window;
2. extract the LetterSerial and LetterType from the official 948692 search result (never hard-code or guess them);
3. capture the official 948692 PDF through the Iran relay and retain transport headers, byte count and SHA-256;
4. preserve the 944069 delay-notice metadata alongside the registration PDF.

The workflow requires a pre-created Iran-region Liara Docker app, the two repository secrets `LIARA_API_TOKEN` and `CODAL_RELAY_TOKEN`, repository variable `LIARA_APP_NAME`, and the explicit workflow approval phrase `RUN_TEMPORARY_CODAL_IRAN_EGRESS_TEST`. No app was started and no paid resource was used in this turn.

Until the 948692 PDF is captured and its body read, keep `legalRegistrationDateVerified=false`, `effectiveExDateVerified=false`, `priceAdjustmentAllowed=false` and `totalReturnApproved=false`.


A second PR synchronization run (`50368305999`, artifact `17259016757`) repeated the same direct GitHub-runner-to-TSETMC-CDN path and returned the identical outcome: prepared-data `NETWORK_ERROR`, 32/32 attachment metadata requests `NETWORK_ERROR`, zero candidates and zero PDFs. Its ZIP is 1,598 bytes (SHA-256 `83eaada2f281b2254314b48a115f9d3f7b9bb0c03659d5d29e93180a2b84f7cf`); extracted JSON is 11,616 bytes (SHA-256 `3380ee81f0fdb5850f1443f314b977a1bc5ca016882f1c3b6ba3d69092fdffd7`).

After the two unchanged network attempts, the PR-triggered probe was restored to **manual-only**. Ordinary PR synchronization now runs offline regressions and skips the live mirror probe. A separate Iran-region CODAL relay workflow is also manual-only and requires a pre-created Liara app, repository secrets and explicit approval; it was not started, and no paid resource was created. Do not retry either network route until the egress path changes.

## 10. Issuer-attributed registration-date corroboration — 19 December 2026

A contemporaneous Tejarat Gardan report (published 1401/08/04, 16:20; article 210262), attributed to the public relations office of Mobarakeh Steel, reports that the company's deputy for economic and financial affairs said the increase approved on 1401/05/11 was registered on 1401/07/30, from 293,000 to 530,000 billion rial. This is issuer-attributed press corroboration of the candidate registration date, not the original CODAL filing or registry document and not independent official verification. It is consistent with the previously captured secondary publication date for tracing number 948692. No official PDF or raw upstream response was obtained by this search.

Source: https://tejaratgardan.ir/%D8%AD%D9%81%D8%B8-%D8%B1%D9%88%D9%86%D8%AF-%D8%B3%D9%88%D8%AF%D8%A2%D9%88%D8%B1%DB%8C-%D9%88-%D9%81%D8%B1%D9%88%D8%B4-%D8%AF%D8%B1-%D8%B4%D8%B1%DA%A9%D8%AA-%D8%B9%D8%B8%DB%8C%D9%85-%D9%81%D9%88%D9%84/

Evidence class: ISSUER_ATTRIBUTED_PRESS_CORROBORATION_ONLY. Candidate date: 1401/07/30 (2022-10-22). Legal registration date independently verified: false. Next required evidence remains official 948692 metadata and original document bytes, followed by content review. No ex-date, price-adjustment, total-return or trading gate is changed.

## 11. Independent registry-notice discovery via Gazette archive — 19 December 2026

A third-party archive of Iranian Official Gazette notices exposes a matching changes notice: https://iran-gazette.com/en/n/qtbyn68767x9 . Company national ID 10260289464; registration no. 7841; registry tracking number 140130402085015950; archive publication date 2022-10-25 / 1401/08/03. The reproduced text identifies the extraordinary general meeting of 1401/05/11, an increase from 293,000 to 530,000 billion rial from retained earnings and new shares, and amended article 5 (530 billion ordinary shares, 1,000 rial nominal value). It also references the securities regulator's letter dated 1401/07/18. These facts distinguish this event from the next increase to 800,000 billion rial (separate Gazette notice: https://iran-gazette.com/en/n/c7naiibmwkth , registry tracking number 140130402085028102, publication 1402/01/16, meeting 1401/12/24).

Evidence class: THIRD_PARTY_GAZETTE_TEXT_TRANSCRIPTION. The archive explicitly warns automated extraction may contain errors. Its official source link led to the RRK open-data page, which was inaccessible in the tested environment; no official Gazette document bytes, Gazette issue/page for the first notice, or authenticated registry date were retrieved. The 1401/08/03 date is the archive's publication date, not the legal registration date. The registry tracking number is distinct from CODAL tracing number 948692. The issuer-attributed press report supports candidate registration date 1401/07/30, but the reproduced Gazette text does not state that exact registry date. The next steps are to obtain the official registry notice by tracking number 140130402085015950 and/or official CODAL 948692 PDF, compare their content, and retain provenance and hashes. Do not promote the candidate date, authorize adjustment, total return, or trading, or treat a blocked RRK link as evidence that the official notice does not exist.

## 12. Official CODAL capture and reviewed registration date — 19 December 2026

**This section supersedes the earlier missing-document/candidate-date statements for the 1401 event only.** Owner authorized and dispatched the existing dedicated Iran-region Liara pilot on PR304 commit `171aa244bed5f203f39be463bc1ced6d699defbb`. Workflow run [50460005779](https://github.com/Raminhashemi1/sahamban/actions/runs/50460005779), job 155697213527, completed successfully. Logs report official CODAL search HTTP 200 with 20 filing rows, both exact tracing-number searches, all seven PDF captures and final Liara scale=0. Artifact [17298458376](https://github.com/Raminhashemi1/sahamban/actions/runs/50460005779/artifacts/17298458376), `sahamban-codal-iran-original-documents-v1`, was downloaded by the owner and supplied for local review. ZIP SHA-256 `672c29a469e32d500cd0259766cec9dff9ce3eb6132f8e66c45971ddc384c420`; ZIP CRC checks passed. All seven PDF byte counts, SHA-256 values and signatures independently matched the bundled capture manifests; registration PDF hash also matched the workflow log. Six distinct PDF byte streams (one duplicate attachment pair). Original ZIP member names are retained.

### Exact official registration evidence

Tracing number 948692, official search metadata: issuer فولاد مبارکه اصفهان, symbol فولاد, title آگهی ثبت افزایش سرمایه, letter code ن-۶۷, published 1401/07/30 14:03:30. The response advertised HasPdf=true and PdfUrl; standalone LetterSerial and LetterType were absent. This validates the compatibility fix rather than relying on a guessed serial. Official PDF: https://codal.ir/DownloadFile.aspx?hs=LypcDTg2GUw9509DN7ZBHw%3d%3d&ft=1005&let=28 . One page; 36,292 bytes; SHA-256 `833068927920cbfc320181a0335f832c3b7ce83af27023d2f097f0456156d62d`. The page was rendered and read, and extracted text cross-checked against the visual.

The issuer's official filing explicitly states registration with the companies registry on **1401/07/30 (2022-10-22)**. Permit DPM-IOP-01A-036 dated 1401/04/08; extraordinary meeting 1401/05/11; prior capital 293,000,000 million rial; new capital 530,000,000 million rial; increment 237,000,000 million rial entirely from retained earnings (237/293 = 80.88737%, rounded 81%). This establishes the legal registration date *as stated by the issuer in the original official CODAL filing*. It is not a separately authenticated certificate issued by the registry. The 944069 delay metadata is now official (1401/07/16 09:06:30; HasPdf=false, HasAttachment=true), but its attachment body remains uncaptured. Legal registration date is distinct from the TSETMC market events 1401/05/12 and 1401/05/18. No ex-date is inferred.

### Verified bundle inventory and financial cross-check

| ZIP PDF basename | Bytes | SHA-256 | Reviewed identity / role |
|---|---:|---|---|
| codal-948692-registration-notice.pdf | 36292 | 833068927920cbfc320181a0335f832c3b7ce83af27023d2f097f0456156d62d | 948692 registration notice, p1 |
| codal-921899-main-report.pdf | 45543 | ace74dd6680c72c945fa7b24dc7a38780948cd9cae9d77e180ecbd61bffc984b | body tracing 921904, annual meeting; p3 DPS |
| codal-921899-assembly-minutes.pdf | 977483 | dd93068fb070f5808a3ba07ba9c7e36cea6f56b638b0e17a71414a21d993b803 | attachment, duplicate bytes with 922050 minutes |
| codal-921904-main-report.pdf | 52183 | 5633e76189dbb9a94f4358cefd9d8da83928a9c312929726216f8485a272e65d | body tracing 921899, extraordinary meeting; p2 capital |
| codal-921904-assembly-minutes.pdf | 1202066 | bc51a4b8c9dc2a0cd7ca5a9b43658bce0e0e00e61485de2e107dbfc91e0598f0 | attachment |
| codal-922050-main-report.pdf | 45602 | a6d6c0c4a5c43a8dd678b1579d1159149b1a5a687d7e835ad2a7040a50bde710 | body tracing 922050, annual meeting; p3 DPS |
| codal-922050-assembly-minutes.pdf | 977483 | dd93068fb070f5808a3ba07ba9c7e36cea6f56b638b0e17a71414a21d993b803 | attachment, duplicate bytes |

The previously known swapped labels recur in the official downloads. Use body tracking numbers, not filenames, for main-report identity. Both annual-report bodies show the same 1401/05/11 10:00 meeting, fiscal year ending 1400/12/29, capital 293,000,000 million rial, DPS 1,700 rial, EPS 2,868 rial, approved total distribution 498,100,000 million rial. Arithmetic reconciles 293 billion shares x 1,700 rial = 498.1 trillion rial. The reports differ in board attendance compensation and other narrative; correction precedence remains unverified. Count one dividend event, not two. Extraordinary report body confirms the 237,000,000 million rial retained-earnings increase and 81% rounded figure. Main-report text and key financial pages were inspected; the scanned minutes were hash-verified, not newly reviewed page by page in this turn.

### Acceptance boundary

For this specific 1401 registration notice, official-origin transport and issuer-declared legal registration date evidence are now obtained and reviewed. Do not edit the historical capture-time flags in the original manifests, and do not promote project-wide verification gates from a single filing. The full correction chain, independent registry-origin evidence if required, precise effective ex-date, earlier corporate actions, 1502666 official capture, independent adjustment/total-return methodology, and Module 11 official live market acceptance remain open. No price adjustment, attestation, trading or production authorization is granted. Do not repeat this successful seven-document pilot merely to obtain the same bytes. Retain the owner ZIP outside the expiring Actions artifact; this commit records evidence, not PDF binaries or credentials. No further Liara deployment in this turn.


## 13. دو آگهی ثبت قدیمی فولاد — capture رسمی و حل تفکیکی تاریخ‌ها (۲۲ دسامبر ۲۰۲۶)

این بخش وضعیت دو رویداد قدیمی را از «نامزد PDF» به «PDF رسمی دریافت و متن‌خوانی ماشینی‌شده» ارتقا می‌دهد؛ اما بازبینی بصری اصل فایل‌ها و تأیید مستقل تاریخ‌های حقوقی هنوز انجام نشده است.

| رهگیری CODAL | رویداد مرتبط | تاریخ انتشار | بایت PDF | SHA-256 | تاریخ‌های استخراج‌شده از متن |
|---|---|---|---:|---|---|
| 203229 | تعهد 176310؛ افزایش سرمایه 36 به 50 میلیارد سهم | 1393/12/23 10:59:02 | 31,070 | `66f1b8473e3eccec4d25a3a09ee658b64ab0384bcc0d0a65e57ecbdb205d36a3` | فقط 1393/05/12، تاریخ جلسه مجمع؛ تاریخ ثبت/اثر در خروجی پالایش‌شده شناسایی نشد. |
| 256562 | تعهد 232739؛ افزایش سرمایه 50 به 75 میلیارد سهم | 1395/02/05 08:17:45 | 31,422 | `86ab49029658f67f706f16a37e531932553135474aca3e326b01ad16d2cad2cc` | فقط 1394/07/20، تاریخ جلسه مجمع؛ تاریخ ثبت/اثر در خروجی پالایش‌شده شناسایی نشد. |

منبع capture: workflow run `51094723815`، artifact `17561912681`. هر دو PDF از URL رسمی CODAL دریافت شده‌اند؛ منشأ relay، PDF signature، byte count و SHA-256 تأیید شده است. هر دو یک صفحه و دارای لایه متن بوده‌اند؛ OCR لازم نشده است. Artifact فقط `capture.json` پالایش‌شده را نگه می‌دارد و PDF خام/متن کامل در آن موجود نیست.

### تاریخ 256562 — قرینه ثانویه

بازنشر عمومی متن آگهی ثبت افزایش سرمایه فولاد، سرمایه را از 50,000,000 به 75,000,000 میلیون ریال و تاریخ ثبت در مرجع ثبت شرکت‌ها را **1395/02/04** اعلام می‌کند. این قرینه با انتشار CODAL در روز بعد (1395/02/05) سازگار است. منبع، بازنشر کانال کارگزاری است، نه فایل اصلی گواهی اداره ثبت؛ بنابراین در این پرونده فقط `SECONDARY_ISSUER_NOTICE_CORROBORATION` محسوب می‌شود و به `legalRegistrationDatesVerified=true` ارتقا نمی‌یابد.

منبع: https://telegram.me/s/edbibroker?q=%23%D8%B3%DA%A9%D8%A7%D8%B1%D9%88%D9%86

### تاریخ 203229 — حل‌نشده

برای 203229، جست‌وجوی عمومی تکمیلی در این نوبت منبع ثانویه قابل اتکایی برای تاریخ ثبت پیدا نکرد. تاریخ 1393/05/12 صرفاً تاریخ جلسه مجمع است؛ تاریخ انتشار CODAL در 1393/12/23 نیز تاریخ ثبت حقوقی محسوب نمی‌شود. تاریخ ثبت و تاریخ مؤثر/بدون‌سود همچنان باز هستند.

### حکم نهایی این دو رویداد

- 203229: `OFFICIAL_PDF_CAPTURED`; `REGISTRATION_DATE_UNRESOLVED`.
- 256562: `OFFICIAL_PDF_CAPTURED`; `SECONDARY_REGISTRATION_DATE_CANDIDATE=1395/02/04`; تأیید حقوقی مستقل همچنان باز.
- تاریخ‌های جلسه، انتشار CODAL، ثبت شرکت و ex-date باید در فیلدهای جدا نگه داشته شوند.
- بازدانلود همان دو PDF لازم نیست. اگر بازبینی بصری اصل سند لازم باشد، فایل‌های خام باید از آرشیو خصوصی مالک یا بارگذاری مستقیم در گفتگو فراهم شوند؛ artifact عمومی عمداً بایت PDF را نگه نمی‌دارد.
- هیچ‌یک از این دو سند، به‌تنهایی تاریخ ex-date، روش تعدیل، بازده کل یا مجوز بازنویسی سری قیمت را اثبات نمی‌کند.

گیت‌های `legalEffectiveDatesVerified`، `effectiveExDateVerified`، `priceAdjustmentAllowed` و `totalReturnApproved` بسته می‌مانند.


## 14. تفکیک تاریخ رویداد بازار از تاریخ ثبت حقوقی — cross-check ثانویه (۲۲ دسامبر ۲۰۲۶)

صفحه تاریخچه افزایش سرمایه Bourseeye، ردیف‌های تغییر تعداد سهام را چنین نشان می‌دهد:
- **1393/05/15:** تعداد سهام 36,000,000,000 به 50,000,000,000.
- **1394/07/26:** تعداد سهام 50,000,000,000 به 75,000,000,000.

این تاریخ‌ها در منبع زیر ذیل «تغییرهای تعداد سهام» آمده‌اند؛ آن‌ها را نباید به‌جای تاریخ ثبت در مرجع ثبت شرکت‌ها یا ex-date حقوقی استفاده کرد:
https://bourseeye.com/stocks/870/%D9%81%D9%88%D9%84%D8%A7%D8%AF-%D9%81%D9%88%D9%84%D8%A7%D8%AF-%D9%85%D8%A8%D8%A7%D8%B1%DA%A9%D9%87-%D8%A7%D8%B5%D9%81%D9%87%D8%A7%D9%86/capital-increases

برای 256562، تاریخ بازار 1394/07/26 با تاریخ جلسه 1394/07/20 هم‌دوره است، درحالی‌که بازنشر آگهی ثبت در کانال کارگزاری تمدن، ثبت حقوقی را 1395/02/04 اعلام می‌کند و آگهی CODAL در 1395/02/05 منتشر شده است. این سه تاریخ سه مفهوم متفاوت‌اند و باید جدا بمانند.

برای 203229 نیز تاریخ بازار 1393/05/15 و تاریخ جلسه 1393/05/12 صرفاً زمان‌بندی رویداد/مجمع را نشان می‌دهند؛ تاریخ انتشار CODAL برابر 1393/12/23 است؛ هیچ‌کدام به‌تنهایی تاریخ ثبت حقوقی را ثابت نمی‌کنند. تاریخ ثبت 203229 همچنان `UNRESOLVED` است.
