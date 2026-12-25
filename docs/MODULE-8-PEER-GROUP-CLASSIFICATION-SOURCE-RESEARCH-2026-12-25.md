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

## Research addendum — current TSE source leads (2026-12-25)

This addendum records a second research pass against current public TSE communications. It does **not** approve ingestion or change the disabled state above.

### Candidate A — TSE Database (current official-domain platform)

The Tehran Stock Exchange's current company page on LinkedIn identifies `https://tse.ir/` as its website and promotes direct access to the TSE Database at:

- `https://www.tse.ir/tsedb/main-page`
- Official TSE company page: `https://ir.linkedin.com/company/tehransecuritiesexchange`
- A TSE data-management executive's public profile also repeats the official-domain database URL and describes more than 2,300 variables across six data groups, available at market, sub-market, industry, symbol, broker and regional levels: `https://ir.linkedin.com/in/milad-shahrazi`

**What this establishes:** the exchange is publicly promoting a current database product on its own domain, and its published description includes an industry data dimension.

**What it does not establish:** that the platform exposes a complete issuer-to-industry classification registry; that an industry-level time series can be joined safely to issuers; that industry/sub-industry codes, stable issuer identifiers, effective dates, historical changes, a versioned taxonomy, a reproducible export/API schema, or reuse/automation terms are available. The executive's description also notes that the platform is being developed; the available public description is not a data dictionary.

Direct retrieval of the TSE database page was not completed in this research environment. This is an access limitation of this research pass, not proof that the TSE site is offline. The platform is therefore a **strong current official-source lead, not yet an ingestion-approved classification source**.

### Candidate B — TSE issuer listing notices

The official TSE company page published a listing notice for Rasoul Isfahan Manufacturing & Industrial Company (symbol `سلیمان`). The visible notice identifies:
- issuer name and ticker;
- listing market/board;
- section `منسوجات`;
- class `تولید و فروش فرش و قالی`;
- the announced listing/offer date `۱۴۰۵/۰۹/۲۹`.

The same official post links to the TSE-domain news item `https://www.tse.ir/news/details/103097`. Public page evidence:
- `https://ir.linkedin.com/company/tehransecuritiesexchange` (see the TSE post for the Solomon listing).

**What this establishes:** official TSE listing communications can contain issuer-level section/class labels and a dated listing event. This is useful primary evidence for an individual issuer's listing classification.

**What it does not establish:** a complete machine-readable taxonomy, stable issuer identifier in the visible post, numeric section/class codes, effective-from/effective-to history, correction history, or whether the listing classification remains the correct peer classification throughout each financial period. The linked TSE news page itself could not be opened by this research tool, so its full content was not independently inspected.

Accordingly, an individual listing notice may support a manually reviewed, point-in-time record only after the underlying TSE notice and issuer identity are inspected. It cannot alone populate a complete market-wide registry.

### Candidate C — legacy listing directory

The official TSE Telegram channel's 15 January 2019 post points to `https://new.tse.ir/listing.html` for company information by industry and symbol:
- `https://t.me/s/tse_co_ir?before=242`

This is a historical official-channel reference, but it is seven years old. The page was not retrievable in this research pass. It remains a legacy lead and must not be treated as a current source without a fresh publisher, schema, version and terms check.

### Updated source assessment

| Candidate | Official-source evidence | Issuer-level section/class | Stable issuer ID | Effective/history dates | Machine-readable schema and terms | Decision |
|---|---|---:|---:|---:|---:|---|
| TSE Database `/tsedb/main-page` | Current official-domain platform promoted by TSE | Not established | Not established | Not established | Not inspected | Strong lead; no ingestion |
| TSE issuer listing notice | Official TSE company post and linked TSE-domain notice | Yes, for the visible Solomon example | Not visible in the post | Listing date visible; classification validity interval not established | Not inspected | Manual point-in-time evidence only after original notice review |
| `new.tse.ir/listing.html` | Official TSE Telegram reference from 2019 | Historically claimed | Unknown | Unknown | Not inspected | Legacy lead only |

### Registry design clarification

Before implementation, distinguish three identities that must never be conflated:

1. **Issuer identity:** stable legal issuer identifier (company national ID or another identifier explicitly published by the approved source).
2. **Security identity:** ISIN, market, instrument/security code and ticker. One issuer may have multiple securities/classes and a ticker can change.
3. **Classification identity:** versioned classification scheme, section/class (and industry/sub-industry only if the authority publishes them), code/name, and the interval during which the classification is valid.

The future auditable record should additionally preserve:
- `source_snapshot_id`, source publisher/authority, source URL and original document/page identifier;
- `retrieved_at`, `published_at` where present, `effective_from`, `effective_to`, and taxonomy/schema version;
- SHA-256 of the retained source snapshot (the snapshot itself must remain in an approved private/local evidence location, not the public repository);
- issuer-to-security resolution evidence and reviewer identity/status;
- explicit `source_status` and `mapping_review_status`.

A hash proves byte identity of a retained snapshot, not official origin or the truth of the classification. A ticker-only match, current sector label, third-party library field, or exchange-level aggregate is insufficient.

### Required manual verification to unblock implementation

1. Open the TSE Database from the TSE website's own navigation and record the visible publisher, page title, access date and any terms/licence.
2. Inspect the available data dictionary and one export at the industry and symbol levels. Determine whether the export is a classification master or only an aggregate time series.
3. Establish whether stable issuer IDs, section/class codes, classification version, effective dates and history are actually exposed.
4. Open the official TSE listing notice for Solomon and inspect its original page/document. Record only fields visible in that primary source; do not import a code found only in secondary coverage.
5. Obtain at least two additional official issuer notices with known classification changes or multiple securities to test issuer/security separation and temporal behavior.
6. Only after owner approval of the source and permitted use, create a versioned local snapshot and implement the registry validator. Until then, no issuer mapping, peer cohort, median, ranking, or valuation multiple comparison is enabled.

### Decision

The research has narrowed the source search: the current TSE Database is the preferred source to inspect first, and individual TSE listing notices provide a second official evidence path. Neither has yet met the required schema, historical-validity and reuse gates. Keep peer comparison at `OWNER/LIVE-EVIDENCE REQUIRED`; do not add guessed mappings or third-party-derived classifications.
