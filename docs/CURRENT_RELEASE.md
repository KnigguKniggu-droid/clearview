# Current release - Cycle 97 export feedback

The [ClearView app](https://clearview-brown.vercel.app/) serves runtime source [`2dd90ae`](https://github.com/KnigguKniggu-droid/clearview/commit/2dd90ae66e6ed5a0e6db37ed5001eeb8621045e4). Deployment `dpl_6TLuJfKALvKXPcQLquRuLxdZBE63` is Ready in production. The [immutable deployment](https://clearview-jf1h257w0-kartikeya-lathi.vercel.app) contains the same release. The extension build is **cv-447792b735b664b1**.

Extension export feedback now appears immediately before **Save report JSON**. A guarded reveal keeps the feedback and Save control visible while the same export attempt still owns focus. Later user attention cancels that reveal. Oversized messages retain a visible Save control; this does not guarantee that every message fits every viewport. Source binding, financial opt-in and Restore behavior remain unchanged.

## Verification

- Full verification passed **1,061 checks**, lint, types, builds and packaging. The 254 focused side-panel checks also passed; they overlap the full suite and are not an additional total.
- A controlled installed-Chromium check at **420×900** passed one toolbar opening, one Scan and two keyboard Save actions. The first export failed through a disclosed one-use fault. The complete error, later success message and same focused Save control remained visible. The downloaded JSON matched the actual Scan report. Financial removal stayed unselected, source state stayed unchanged, and no Apply or Restore action ran in this export test.
- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46955392349), job `143728131495`, completed successfully. All **21 steps** succeeded, with **0 annotations**.
- Local and public release gates each passed **40 file checks, 8 routes, 3 expected 404s and 2 current/C95-predecessor flows**. These separate flows explicitly selected financial removal and verified exact source Restore. Each gate closed all **7 owned members**, with none active or terminated. Inputs and source bindings remained unchanged. Public mode started no local server.

The reproduced baseline failure and the first candidate's Save-visibility failure remain preserved. Controlled faults do not establish natural failure frequency. These checks do not establish owner-Chrome installation, assistive-technology speech or whole-WCAG conformance. See [Cycle 97](GOAL_CYCLE_97.md), [native export evidence](evidence/goal-cycle-97/native-export-feedback.json) and [release evidence](evidence/goal-cycle-97/release.json).

The later maintained export-feedback regression passed in [CI run 46957868110](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46957868110) at source `f3e6c9e203e91644eb393912f406181dbe940a9b`. The actual Linux receipt, downloaded JSON and failure/recovery screenshots were inspected. All 28 feedback predicates passed, both financial defaults and source state stayed unchanged, and the owned context/server closed. This adds regression coverage; it does not replace the published C97 runtime or establish every reported CI step from incomplete step metadata. See [the C100 evidence](evidence/goal-cycle-100/ci-export-feedback.json).

## Download and manual update

The [extension download](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is **466,066 bytes**, SHA-256 `3486dac966d5ea7f47d35b40bee65dcd1bbb0402924326483a7694ce7b828459`. Its 25 payload files match the released extension build.

For an existing unpacked installation:

1. Restore existing page changes before updating, where possible.
2. Download and extract the new ZIP. Replace files in the same permanent extension folder, with `manifest.json` at its top level.
3. Open `chrome://extensions` and select **Reload** on ClearView's card.
4. Reopen the inspector. Compare **Installed build** with **Download build** in the [installation guide](https://clearview-brown.vercel.app/?view=install).
5. Refresh the inspected webpage and run a fresh scan. Reload can end a repair session; do not rely on its previous report or Restore state.

The website does not install or update the extension automatically. An update in the owner's Chrome is not claimed.

## Archives

- ClearView-Source-v1.0.0.zip: 102,576,472 bytes, SHA-256 `1971c80dff34e4cfa0bf5c962fd945689be96a7faced87db8e50256318b27d9d`.
- ClearView-Extension-v1.0.0.zip: 462,966 bytes, SHA-256 `1116005a10fb966882ad5abfc06516a2c40543337cc03210e3f051c39f451968`.

The source archive contains **1,515 exact-HEAD files**. Its documentation is the runtime commit's checkpoint. ZIP containers differ while verified extension payloads match. Archive QA's historical C76 movie-integrity check does not establish current media acceptance, and the source archive contains no film. The next stage predecessor is outer `work/vercel-goal-cycle-97`, runtime `2dd90ae`.

## Separate media scope

C90 remains the current private film. C96 remains a separate private full-film review candidate. Its technical checks and 345 encoded samples passed bounded review. The known 95-frame hold and following Apply scale change with upper-interface cropping remain. C98's second and third framing probes were rejected. Its fourth read-only probe passed narrow geometry checks, but image review still found clipped instructions, clipped amounts and missing product headers in other states. It does not establish a replacement sequence. No new film or narration was rendered for C98.

Full-film playback, human listening, reading comfort and house-motion acceptance remain unestablished. This application release does not promote C96, host a public video or authorize final submission.
