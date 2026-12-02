# Current release - Cycle 103 restricted-page recovery

The [ClearView app](https://clearview-brown.vercel.app/) serves runtime source [`ff1b7de`](https://github.com/KnigguKniggu-droid/clearview/commit/ff1b7de12657754bb6a60c3a667600b4980cde3c). Deployment `dpl_CFVSxUuqX21b53Atjbayw6Zsg47A` is Ready in production. The [immutable deployment](https://clearview-4dat5zz19-kartikeya-lathi.vercel.app) contains the same release. The extension build is **cv-f260b345e2f79733**.

A recognized `extensions gallery` rejection now explains that the browser cannot check that page. It directs the user to a regular webpage and its ClearView toolbar icon. Temporary permission recovery, source binding, explicit Scan, financial opt-in and Restore behavior remain unchanged.

## Verification

- The candidate passed **1,062 tests**, lint, types and build/package verification with one Vitest worker. The controlled regression first failed its intended copy assertion; its safety and explicit recovery checks passed. The existing temporary-permission control also passed.
- The serialized verification command exited 0, but its wrapper then failed because it incorrectly treated the generated extension ZIP as immutable input. Separate reconciliation verified the expected ZIP change and all **215 unchanged inputs**. The original wrapper failure and earlier parallel owned-memory stop remain preserved.
- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46966602114), job `143769192173`, completed successfully. All **22 steps** succeeded for the exact runtime commit.
- Local and public release gates each passed **40 file checks, 8 routes, 3 expected 404s and 2 current/C97-predecessor flows**. Both flows started with financial removal unselected, explicitly applied selected changes and verified exact captured-source Restore. Install build labels and download links matched. Each gate closed all **7 owned members**, with none active or terminated and no cleanup errors. Inputs and HEAD remained unchanged. Public mode started no local server.

The first deployment returned “Not authorized.” Identity, project and team reads succeeded; deployment with explicit team scope then succeeded. The cause of the first failure remains UNKNOWN. See [Cycle 103](GOAL_CYCLE_103.md), [candidate evidence](evidence/goal-cycle-103/verified-candidate.json) and [release evidence](evidence/goal-cycle-103/release.json).

The gallery rejection is controlled component evidence. Actual current Chrome-gallery error wording, native message fit, owner-Chrome installation, assistive-technology speech, human comprehension and full WCAG conformance remain unestablished. The earlier [C97 native export check](evidence/goal-cycle-97/native-export-feedback.json) and [C100 Linux browser regression](evidence/goal-cycle-100/ci-export-feedback.json) retain their dated scope; they are not new native gallery tests.

## Download and manual update

The [extension download](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is **466,102 bytes**, SHA-256 `8d9e5684bfc61dc012898193b5e5b5da5cf8c6049fe988488a407d443e39eb67`. Its 25 payload files match the released extension build.

For an existing unpacked installation:

1. Restore existing page changes before updating, where possible.
2. Download and extract the new ZIP. Replace files in the same permanent extension folder, with `manifest.json` at its top level.
3. Open `chrome://extensions` and select **Reload** on ClearView's card.
4. Reopen the inspector. Compare **Installed build** with **Download build** in the [installation guide](https://clearview-brown.vercel.app/?view=install).
5. Refresh the inspected webpage and run a fresh scan. Reload can end a repair session; do not rely on its previous report or Restore state.

The website does not install or update the extension automatically. An update in the owner's Chrome is not claimed.

## Archives

- ClearView-Source-v1.0.0.zip: 102,599,122 bytes, SHA-256 `86f3e4aff8890c185f67ede2fe0ed9fa188234720d12047b8eccc1c58a1ab72a`.
- ClearView-Extension-v1.0.0.zip: 462,996 bytes, SHA-256 `8abb60ec0fd822aa459954f5caca9f6c12e73c1396501d70b1e0f0a85dfbd27d`.

The source archive contains **1,522 exact-HEAD files**, including committed memory and documentation. Only local changes to `CURRENT_STATE.md` and `LESSONS.md` were excluded from the dirty-tree gate and recorded by hash; they did not replace committed archive bytes. ZIP containers differ while verified extension payloads match. Archive QA covers the application/source release, not a film. The next stage predecessor is outer `work/vercel-goal-cycle-103`, runtime `ff1b7de`. Later documentation-only closure does not change this runtime or require redeployment.

## Separate media scope

C106 is the latest private full-film review candidate. Earlier C90/C96 films remain preserved. The candidate integrates the corrected C103 internet comparison and the C105 two-card crop. Its fixed timeline is **121.4 seconds / 7,284 frames at 1920×1080/60fps**, with all 83 caption cues unchanged. The source partition is 6,634 preserved frames, 525 exact C103 frames and 125 exact crop frames. All frames decoded at exact timestamps. Output at 60fps does not establish native 60fps capture.

All 5,692 original Liam AAC packets and the full 46,617,600-byte decoded PCM matched. All 13 sequential media commands and unchanged resource guards passed. Root inspected nine actual encoded transition pairs, including both crop boundaries, focus and opt-in changes, the C103 outer cuts and the Before/After comparison. No new blocking picture issue appeared in that sample. The prior comparison-label concern was corrected before integration.

The candidate SHA256 is `931eba5e7fc590990ae438f2331afddbcbd36d1bdcaacbbb0145cf0d6d20c317`. Local evidence is in `work/goal-cycle-106/FILM_RESULT.md`. Known holds, scale changes, continuous playback, human listening, reading comfort and full workflow acceptance remain open. The existing Google conversation reviewed the earlier crop proof; its new full-film image upload awaits browser permission and has no new critique result. No public film was hosted. This documentation update does not change the deployed application or authorize final submission.
