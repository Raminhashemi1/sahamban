# Folad 2022 CODAL metadata cross-check
Date: 2026-12-18
Scope: secondary archive metadata only; not an official-document attestation.

## 1. Records found in the Codal360 archive

The archive's public channel pages list the following three tracking IDs for Folad around the meetings of 1401/05/11.

| Tracking ID | Archive publication timestamp | Filing subject | Meeting date/time | Key summary |
|---|---|---|---|---|
| 921899 | 1401/05/11 23:09:47 | Extraordinary general assembly decisions | 1401/05/11 09:00 | 81% capital increase; current capital 293,000,000 million rial; increase 237,000,000 million rial; source: retained earnings |
| 921904 | 1401/05/11 23:39:48 | Annual general assembly decisions for FY ending 1400/12/29 | 1401/05/11 10:00 | EPS 2,868 rial; DPS 1,700 rial; registered capital 293,000,000 million rial; retained earnings 1,098,364,923 million rial |
| 922050 | 1401/05/12 16:14:46 | Annual general assembly decisions for the same FY | 1401/05/11 10:00 | Same displayed EPS 2,868, DPS 1,700, registered capital and retained-earnings figures as 921904 |

Archive evidence:
- Codal360 public channel page, lines around 249–290: https://t.me/s/Codal360_ir?after=172465
- Codal360 public post for tracking ID 922050, lines around 493–517: https://t.me/s/Codal360_ir/172558

## 2. Important interpretation

### 2.1 921899 is a separate capital-action filing

The archive describes 921899 as the extraordinary-assembly decision and says the meeting was at 09:00 on 1401/05/11. The annual-assembly decision 921904 is separately listed for 10:00 that day. These are separate meetings and separate corporate actions, not two descriptions of one meeting.

### 2.2 921904 and 922050 have matching displayed summary fields

The two annual-assembly archive entries share:
- issuer and fiscal-year description;
- meeting date/time (1401/05/11 10:00);
- registered capital (293,000,000 million rial);
- EPS (2,868 rial);
- DPS (1,700 rial);
- retained earnings (1,098,364,923 million rial).

But the archive publication timestamps and tracking IDs differ by about 16 hours 35 minutes. Both listings show a PDF and an attachment labelled as the annual general meeting minutes dated 1401/05/11.

**Classification:** `SAME_DISPLAYED_SUMMARY / SECOND_TRACKING_ID / POSSIBLE_REPUBLICATION_OR_SUPPLEMENT`.

Do not label 922050 as a correction, replacement, or legally controlling version without comparing the official CODAL metadata, LetterSerial, original PDF bytes, attachment bytes, and any explicit correction/revision relationship. Matching summary values alone do not prove identical documents.

### 2.3 LetterSerials and official originals

The archive links resolve to the following official CODAL identifiers:
- 921899: `mrtzW2jwxRIc2tDPLpJVxg==`
- 921904: `8YIDClFbo3ePgKAywImC5A==`
- 922050: `dUFz+szGGVoQmQ1nCyQYxw==`

The current web retrieval route returned an internal/access error for the official CODAL decision pages and download endpoints. No original PDF bytes or attachments were captured in this verification. These LetterSerial strings are therefore recorded as archive-linked identifiers, not as verified CODAL originals.

## 3. Relationship to the TSEDB price observations

This metadata cross-check does **not** prove that either TSEDB price transition (3359→2604 or 2604→2549) is caused by the 81% capital increase or the 1,700-rial DPS. No effective date, ex-date, exchange adjustment formula, or official price-action record was captured here.

The capital action and cash dividend must remain separate event classes. A later second tracking ID for the same AGM summary must not be counted as a second dividend event.

## 4. Disposition

- 921899: capital-action metadata supported by secondary archive; official original not captured.
- 921904: annual AGM/DPS metadata supported by secondary archive.
- 922050: same displayed AGM/DPS summary under a second tracking ID, published the next day; correction/republication relationship unresolved.
- Official CODAL PDFs/attachments and their SHA-256: NOT CAPTURED.
- Official correction chain: NOT VERIFIED.
- Legal effective date / ex-date: NOT VERIFIED.
- TSEDB price-transition attribution: NOT VERIFIED.
- No dividend/capital adjustment factor authorized.
- Total-return series and trading signals remain disabled pending original evidence and independent attestation.

## 5. Safety

This is a secondary-source metadata cross-check. It does not replace CODAL originals, legal filings, exchange notices, or independent financial review.
