# Module 16 — restricted evidence retention audit (2026-12-20)

Scope: preservation only; no new source capture, deployment, paid infrastructure, financial approval or independent attestation.

Baseline: commit 510 `213c8d1613670272863b8b804634d08713a46a71`, PR #304 remains draft. All 19/19 baseline workflow runs succeeded. Compared GitHub Actions artifact API metadata with the existing [evidence manifest](evidence/2026-12-19/folad-evidence-manifest.json) for all 11 entries classified OWNER_OR_RESTRICTED_ARCHIVE_ONLY. Each was found, not expired, exact byte-size match and exact SHA-256 metadata digest match. No payload was downloaded in this audit; no new byte-level validation or private custody is claimed. Total: 5052640 bytes. Five public Git archives are outside this restricted-retention check.

## Owner preservation checklist

Download originals to an owner-controlled restricted archive before expiration. Links may require authenticated GitHub access. Do not copy restricted ZIP/PDF contents into public Git or public chat. Preserve original bytes and compare local SHA-256 with the manifest; record only non-sensitive custody confirmation. Maintain controlled access for the independent reviewer. All dates in the table are UTC on **2027-01-18**; earliest expiry is **07:31:40 UTC**. The first artifact's expiry was absent from the source manifest and is established by this API check.

| Workflow run | Artifact ID / download | Bytes | Expiry UTC | SHA-256 |
| --- | --- | ---: | --- | --- |
| 50460005779 | [17298458376](https://github.com/Raminhashemi1/sahamban/actions/runs/50460005779/artifacts/17298458376) | 3060964 | 07:31:40 | `672c29a469e32d500cd0259766cec9dff9ce3eb6132f8e66c45971ddc384c420` |
| 50470655526 | [17302534042](https://github.com/Raminhashemi1/sahamban/actions/runs/50470655526/artifacts/17302534042) | 76636 | 09:27:44 | `54a972abff43e7a02bb0d75d6e5a60146d521340e581f95ff9012183664d64f3` |
| 50471770549 | [17303531148](https://github.com/Raminhashemi1/sahamban/actions/runs/50471770549/artifacts/17303531148) | 14407 | 09:39:46 | `de5c2240958c6ad98a845406f90ddaeeb724b622da99d58b4bfde75e856c94f4` |
| 50473543558 | [17303464227](https://github.com/Raminhashemi1/sahamban/actions/runs/50473543558/artifacts/17303464227) | 492611 | 10:00:34 | `39dc13a67bbbc8445297da89dfd11b234c1bd8da001020c4f0125e9b3855d51f` |
| 50513508063 | [17320141092](https://github.com/Raminhashemi1/sahamban/actions/runs/50513508063/artifacts/17320141092) | 15352 | 16:52:33 | `e199b825b737ad19f9261a300b565a8261ee4bafae384f9bcea0a853c60556b4` |
| 50514774334 | [17320413199](https://github.com/Raminhashemi1/sahamban/actions/runs/50514774334/artifacts/17320413199) | 503989 | 17:05:24 | `9f6df8eea67d5b303582793aaaa9d9cfcd6f4cdbd1ce42d430e5ad27a691e74d` |
| 50518717449 | [17321832228](https://github.com/Raminhashemi1/sahamban/actions/runs/50518717449/artifacts/17321832228) | 25339 | 17:42:29 | `95e52187ee463d258dfbcd4332326bccd9ab27c2cf6478a1ef9900af70bd506b` |
| 50521037579 | [17322689095](https://github.com/Raminhashemi1/sahamban/actions/runs/50521037579/artifacts/17322689095) | 376179 | 18:05:20 | `5eefc3c673178e0f0c59071ff480c5e48def792dbfc5e85b587e9dcf9d95a0b8` |
| 50523062111 | [17323966691](https://github.com/Raminhashemi1/sahamban/actions/runs/50523062111/artifacts/17323966691) | 6270 | 18:23:46 | `b2429ee8933f297678420eaebb63f700d6f801277ad685bcaee7fa9be911e64f` |
| 50524317416 | [17324213202](https://github.com/Raminhashemi1/sahamban/actions/runs/50524317416/artifacts/17324213202) | 138110 | 18:35:28 | `b05662c2597d9e3d954311396d60e690965a9ff3084d1caa71e12c95090de1d5` |
| 50525275805 | [17324721569](https://github.com/Raminhashemi1/sahamban/actions/runs/50525275805/artifacts/17324721569) | 342783 | 18:44:43 | `cf817ca1831623dbf9b82b0c572e444a1920cb4448de6900e7882894c2267f2c` |

## Reviewer and acceptance boundary

Existing evidence supports 23/23 adjustment amount matches, including 21 direct and two indirect amount matches; original decisions for 2009 and 2010 remain missing. This is not a verified historical effective-date series. The 27-window diagnostic (16 exact, 24 within less than one rial) is not an authoritative exchange method or a shareholder total-return proof. Reviewer must independently evaluate the underlying documents, effective dates, event order, dividend handling, rights subscriptions and rounding policy. The Ed25519 trust registry remains NOT_CONFIGURED until an authorized independent reviewer is identified and their key is approved through the existing process. Do not substitute self-attestation or alter acceptance gates.

Module 11 still requires the Liara upload failure diagnostic and new evidence before another paid deployment. Existing gates remain closed. No infrastructure action was taken.
