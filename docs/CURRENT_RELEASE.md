# Current release - Cycle 95 export-error recovery

The [ClearView app](https://clearview-brown.vercel.app/) serves runtime source [`7c2117f`](https://github.com/KnigguKniggu-droid/clearview/commit/7c2117fbbd3eb1c123a4c6250fe21c68c05b72ce). Deployment `dpl_8FS8XtK3bE5t4ntXKQk3M2QEsCwD` is Ready in production. The [immutable deployment](https://clearview-adc6unr1y-kartikeya-lathi.vercel.app) contains the same release.

A report-export failure no longer disables Restore when the applied snapshot remains valid. Export errors are separate from operational errors. Successful export does not clear a scan error. Existing source binding, financial opt-in, conflict-aware Restore and C93 focus rules remain unchanged. The extension remains **cv-656fb647b9b3d0cd**.

## Verification

- Full verification passed **1,040 checks**, lint, types, builds and packaging. All **19 report-focus cases** passed without skips or retries.
- The C93 baseline failed the intended Restore assertion. Its 9 owned members closed after explicit cleanup. The candidate's 27 members closed. The new cases kept financial removal unselected and the source membership checked at $29.99/month. Keyboard Restore returned the exact source without dismissing the export error. Operational-error coexistence remained guarded until explicit recovery.
- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46939493548) and its verify job completed successfully, with no annotations. Step-detail status is **INCOMPLETE_API_RESPONSE**. The saved direct job response retains its exact step observations; no complete step-count claim is made from an incomplete API response.
- Local and public gates each passed **40 file checks, 8 routes, 3 expected 404s and 2 current/C93-predecessor financial flows**. These separate release flows explicitly selected financial removal and verified exact Restore. Each gate closed all 7 owned members with none active or terminated. Inputs and source bindings remained unchanged.

Three earlier strict public attempts remain preserved: two stopped at resource admission before children, and one timed out on the extension ZIP after 14 file checks and before any browser case. Separate HTTP-only attempts remain incomplete: the first completed 10 responses before a partial JavaScript timeout; the continuation completed two additional responses before a partial ZIP timeout. Neither HTTP attempt substitutes for the later complete strict public gate. The controlled faults do not establish a naturally occurring browser failure. Earlier responsive $0 screenshots reflect explicit financial opt-in; they are not the new $29.99 interaction. No owner-browser, physical-picker, assistive-technology or whole-WCAG claim is made. See [Cycle 95](GOAL_CYCLE_95.md), [candidate evidence](evidence/goal-cycle-95/verified-candidate.json) and [release evidence](evidence/goal-cycle-95/release.json).

## Download and archives

The [extension download](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) remains **465,703 bytes**, SHA-256 `103a39fc516a623932d2e7d2e46da933e5ce5b16404670100735d9c01eb9d9de`. Its 25 payload files match the unchanged extension build. This web-only change does not require an extension update.

- ClearView-Source-v1.0.0.zip: 102,557,656 bytes, SHA-256 `b5e1a79b84d20442d5626ff1e4481ebd3f972bdf017190093534bd26902a2ba0`.
- ClearView-Extension-v1.0.0.zip: 462,595 bytes, SHA-256 `d884e14910f7e6d7325cdead5a402de8cb683b37530f0c2527666b954f0bcf16`.

The source archive contains 1,510 exact-HEAD files. Its documentation is the runtime commit's checkpoint. ZIP containers can differ while verified payloads match. Historical C76 movie integrity in archive QA does not establish C90/C96 media acceptance. The next stage predecessor is outer `work/vercel-goal-cycle-95`, runtime `7c2117f`.

## Separate media scope

C90 remains the current private film. C96 is a separate private full-film review candidate. Its completed technical checks and 345 encoded samples across 58 contact sheets passed bounded review. The known 95-frame hold and following Apply scale change with upper-interface cropping remain. Full playback, human listening, reading comfort and house-motion acceptance are not established. C96 is not promoted by this application release. Public hosting and final submission remain outside this application release.
