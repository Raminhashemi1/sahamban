# Run 26: read-only Liara upload boundary audit — 2026-12-20

Baseline PR304 HEAD b9869e2fe7a6d3c014b7a02182c3a74c813912fe (509), 19/19 pull_request workflows completed success, smoke run 50614752502. No deployment, dispatch, retry, secret access or gate change.

## Direct log comparison

| Run | CLI | Archive | Result | Cleanup |
| --- | --- | --- | --- | --- |
| [25](https://github.com/Raminhashemi1/sahamban/actions/runs/50588083046/job/156095712754) | 9.7.0 | 17.18KB at 05:52:24.566 UTC | Build finished at 05:52:31.175 UTC (capture later incomplete) | scale=0 |
| [26](https://github.com/Raminhashemi1/sahamban/actions/runs/50611167226/job/156167635194) | 9.7.0 | 17.82KB at 10:05:47.002 UTC | Upload failed at 10:07:57.971 UTC, exit 2, capture skipped | scale=0 |

Both deploy commands specify Docker, port 8080, build location Iran. Approximate interval between archive size log and upload failure: 131 seconds; not proof of a timeout. No evidence that small size difference caused failure.

## Version-specific source review

Read exact public tag v9.7.0 using GitHub:
- https://github.com/liara-cloud/cli/blob/v9.7.0/src/commands/deploy.ts#L475-L534 : archive size guard precedes upload; sourceID must return before createRelease POST.
- https://github.com/liara-cloud/cli/blob/v9.7.0/src/commands/deploy.ts#L1026-L1059 : the upload progress handler awaits a JSON response; its catch prints the generic failure and rethrows. Thus HTTP failure, transport or response parsing remain possible, not distinguishable from the observed message. No evidence that the CLI reached the subsequent createRelease call. The upload could still have reached the server; do not infer server-side absence without provider logs.
- https://github.com/liara-cloud/cli/blob/v9.7.0/src/services/upload.ts : multipart source file POST to v2/projects/{project}/sources, explicit request timeout undefined in this call. Do not equate elapsed time with a CLI timeout or exclude other timeouts.
- debug can disclose response bodies and source response data; do not enable raw debug in a public repo. No auth tokens or headers collected.

Provider status page https://liara.online/ did not expose incident history to the web reader. npm lists 9.7.0; no reason established to change CLI or build region. Exact root cause remains UNKNOWN.

## Next bounded action (owner, read-only)

Inspect older events in Liara app sahamban-codal-relay around 2026-12-20 13:35–13:38 Tehran (10:05–10:08 UTC), or ask Liara support to inspect the POST sources failure: HTTP status, server-side error category, request/correlation ID if safely shareable, whether source was stored, and whether a release was created. Do not disclose API token, relay token, signed URL or raw HTTP headers. Do not retry until new evidence or a justified diagnostic change and separate cost authorization. Historical capture mode RUN_FOLAD_FOLLOWUP_20261220 remains unexecuted at capture stage; not a current-session acceptance mode.

Module 16 unchanged: 23/23 amount corroboration, 21/23 direct, 12/12 share changes with related documents; two original decisions and independent reviewer/trust registry remain. All five acceptance gates remain false. This is diagnostic documentation only, not a deployment fix or independent attestation.
