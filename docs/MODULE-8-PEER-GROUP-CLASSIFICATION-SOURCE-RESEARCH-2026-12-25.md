# Module 8 — peer-group classification source research (2026-12-25)

## Decision

**Peer comparisons and industry rankings remain disabled.** A candidate official exchange listing source has been identified, but its current availability, schema, update cadence, historical validity and reuse terms have not been independently established. No issuer-to-industry mapping is bundled into the application.

## Candidate primary source

The Tehran Securities Exchange's official Telegram channel identifies `new.tse.ir/listing.html` as the page for looking up listed-company information by industry and symbol. The post is old (the channel archive context is from 2019), and the direct page could not be retrieved in this research pass. It is therefore a source lead, not yet an ingestion approval.

- Official channel: `https://t.me/s/tse_co_ir?before=242`
- Candidate listing page: `https://new.tse.ir/listing.html`
- Exchange main domain referenced by the channel: `https://www.tse.ir/`

Before use, manually confirm the listing page is still operated by the exchange, record its visible publication/update date, and establish whether it exposes stable issuer identifiers (ISIN/company code), industry/sub-industry codes, effective dates, and a downloadable or reproducible snapshot. Obtain and record the applicable reuse/automation terms. A current page without a historical effective date is insufficient for backdated peer analysis.

## Secondary technical lead — not authoritative evidence

Third-party TSETMC client/schema material describes instrument identity fields such as industry code/name and sub-industry code/name. This is useful only as an implementation lead. It does not establish an official data contract, source availability, permission for automated reuse, or historical classification correctness. Do not treat a library field dictionary or unofficial mirror as the authority for peer assignment.

## Required issuer-classification evidence record

A future classification record must include:

- `issuer_id`: stable issuer identity, preferably company ISIN/company code; never ticker alone.
- `symbol`, `market`, and `instrument_id`: security-level identifiers, retained separately from issuer identity.
- `classification_authority`: explicit approved authority identifier.
- `industry_code` and `industry_name`; `subindustry_code` and `subindustry_name` when supplied by the authority.
- `effective_from` and `effective_to` or an explicit as-of date.
- `retrieved_at`, source page/document URL, and SHA-256 of the retained source snapshot.
- `mapping_review_status` and reviewer note for any manual issuer-to-security resolution.

A record is not accepted merely because its JSON schema is valid. The source must be from an approved official domain and the issuer/security identity must be reconciled against the source. Classification changes must be time-aware; today's sector must not be retroactively applied to old periods without evidence.

## Peer-cohort eligibility rules

A future peer cohort must satisfy all of the following before any statistic is displayed:

1. Same approved industry/sub-industry code and classification effective date covering the financial period being compared.
2. Same issuer type and business model; banks, insurers, investment funds, holding companies and operating manufacturers must not be mixed into one generic cohort.
3. Same statement basis (standalone or consolidated), currency normalization, accounting period type and comparable duration.
4. Financial periods with end dates inside an explicitly disclosed tolerance; interim cumulative periods must never be treated as standalone quarters.
5. Compatible audit/assurance basis and consistent metric definitions.
6. Required metric values must independently pass the existing financial-evidence checks; missing, stale or non-positive denominator data are excluded per metric and counted in the disclosure.

The initial statistical display should be descriptive only (peer count, median, interquartile range and sample range), not a rank or recommendation. A minimum of five eligible peers excluding the subject issuer is a conservative proposed launch gate; fewer peers should produce `INSUFFICIENT_PEER_SAMPLE`. Every metric must disclose its own sample count and exclusions. No composite score is permitted until its methodology is separately specified, tested and approved.

## Data and privacy boundary

The proposed first implementation is a local, user-supplied classification snapshot with provenance metadata. No new live TSETMC/CODAL calls, backend route, Worker, D1 write, user-data persistence, credential, payment or Production deployment is authorized by this design note.

## Acceptance checklist before enabling peer comparisons

- [ ] Owner approves the exact official source and its permitted use.
- [ ] Current source page is accessible and its publisher is authenticated.
- [ ] Source exposes stable issuer identifiers and industry/sub-industry codes.
- [ ] Snapshot date, effective date, schema/version and hash are retained.
- [ ] Historical classification changes can be handled without look-ahead bias.
- [ ] Financial-company and holding-company cohort exclusions are documented.
- [ ] Peer cohort tests cover duplicate issuers, multiple share classes, ticker changes, delistings, sector changes, period mismatch, mixed statement basis and insufficient sample size.
- [ ] UI displays the source, as-of date, peer count, exclusions and methodology.
- [ ] No buy/sell signal or automatic valuation conclusion is derived from peer statistics.

Until all required items are met, peer comparison status remains `OWNER/LIVE-EVIDENCE REQUIRED`.
