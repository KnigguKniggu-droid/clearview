# Current release - Cycle 108 price parsing and report layout

The [ClearView app](https://clearview-brown.vercel.app/) serves runtime source [`cccd876`](https://github.com/KnigguKniggu-droid/clearview/commit/cccd876fed9b7169462b266a354ddd4ec7418539). Deployment `dpl_HBL1nou1W2EDE5MmXdHQHV96sCV8` is Ready in production. The [immutable deployment](https://clearview-9wbyi9f8m-kartikeya-lathi.vercel.app) contains the same release. The extension build is **cv-bd7091026d556bc1**.

The analyzer now rejects incomplete price matches. It no longer counts the beginning of unsupported amounts such as `$1.234,56` or `$1 234.56` as a smaller charge. Separate valid prices remain available, including a valid `$5/mo` split across neighboring elements. This does not add international number-format support. Unsupported amounts can be omitted; identified charges are not a verified bill.

This release also includes C107's imported-report layout fix. Long limitation references wrap inside the report at narrow and desktop widths. The text, totals and read-only report behavior remain intact. Financial changes still require explicit opt-in.

## Verification

- The candidate passed **1,081 checks**, lint, types and build/package verification. Separate analyzer coverage passed 612 tests with 98.55% line coverage and 95.69% branch coverage. The focused suite passed 142 tests.
- The complete verification commands exited 0, but their wrapper then reported FAIL because it incorrectly treated the generated extension ZIP as immutable input. Separate reconciliation verified the expected ZIP change, all **221 unchanged inputs**, and all **25 rebuilt payload files**. The original failure remains preserved.
- The rebuilt extension passed **97 checks across 15 controlled Chromium cases**. New cases cover unsupported numeric formats, cross-element prefix fallback and an independent valid split-price neighbor. Source binding and default-OFF financial changes remained intact.
- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46987426228), job `143844870797`, completed successfully. All **22 steps** succeeded for the exact runtime commit.
- Local and public release gates each passed **42 file checks, 8 routes, 3 expected 404s and 2 current/C103-predecessor flows**. Both flows started with financial removal unselected, explicitly applied selected changes and verified exact captured-source Restore. Install build labels and download links matched. Each gate closed all **7 owned members**, with none active or terminated and no cleanup errors. Inputs and HEAD remained unchanged. Public mode started no local server.

Two earlier local release attempts failed their unchanged resource guards before launching a child. Both failures remain recorded. Later resource recovery allowed the bound local gate, production deployment and public gate to complete. No unrelated process was stopped. See [Cycle 108](GOAL_CYCLE_108.md), [Cycle 107](GOAL_CYCLE_107.md) and [release evidence](evidence/goal-cycle-108/release.json).

These checks do not establish behavior on all websites, an update in the owner's Chrome, assistive-technology speech, human comprehension or full WCAG conformance. The C109 attempt to reuse the original Google AI review conversation stalled before prompt submission. No new critique or review approval is claimed.

## Download and manual update

The [extension download](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is **466,333 bytes**, SHA-256 `2bb39739d4278598a64a4b7fe4f092f8534743906d87f358fb18b24e212b41fc`. Its 25 payload files match the released extension build.

For an existing unpacked installation:

1. Restore existing page changes before updating, where possible.
2. Download and extract the new ZIP. Replace files in the same permanent extension folder, with `manifest.json` at its top level.
3. Open `chrome://extensions` and select **Reload** on ClearView's card.
4. Reopen the inspector. Compare **Installed build** with **Download build** in the [installation guide](https://clearview-brown.vercel.app/?view=install).
5. Refresh the inspected webpage and run a fresh scan. Reload can end a repair session; do not rely on its previous report or Restore state.

The website does not install or update the extension automatically. An update in the owner's Chrome is not claimed.

## Archives

- ClearView-Source-v1.0.0.zip: 102,624,101 bytes, SHA-256 `74ac52fafe3aabc945c9e2793beca942dcc7cf2695299d29bdb5584322ffaf45`.
- ClearView-Extension-v1.0.0.zip: 463,208 bytes, SHA-256 `5b86b936f134efa7a2229a1742b71b51505b242f64348fb43917d2ae3a26344a`.

The source archive contains **1,528 exact-runtime-commit files**, including committed memory and documentation. The archive integrity gate verified all source blobs against `cccd876`; later documentation closure is not part of those frozen bytes. ZIP containers differ while verified extension payloads match. Archive QA covers the application/source release, not a film. The next stage predecessor is outer `work/vercel-goal-cycle-108`, runtime `cccd876`. Documentation-only closure does not change this runtime or require redeployment.

## Separate media scope

C106 is the latest private full-film review candidate. Earlier C90/C96 films remain preserved. The candidate integrates the corrected C103 internet comparison and the C105 two-card crop. Its fixed timeline is **121.4 seconds / 7,284 frames at 1920×1080/60fps**, with all 83 caption cues unchanged. The source partition is 6,634 preserved frames, 525 exact C103 frames and 125 exact crop frames. All frames decoded at exact timestamps. Output at 60fps does not establish native 60fps capture.

All 5,692 original Liam AAC packets and the full 46,617,600-byte decoded PCM matched. All 13 sequential media commands and unchanged resource guards passed. Root inspected nine actual encoded transition pairs, including both crop boundaries, focus and opt-in changes, the C103 outer cuts and the Before/After comparison. No new blocking picture issue appeared in that sample. The prior comparison-label concern was corrected before integration.

The candidate SHA256 is `931eba5e7fc590990ae438f2331afddbcbd36d1bdcaacbbb0145cf0d6d20c317`. Local evidence is in `work/goal-cycle-106/FILM_RESULT.md`. Known holds, scale changes, continuous playback, human listening, reading comfort and full workflow acceptance remain open. The existing Google conversation reviewed the earlier crop proof; its new full-film image upload awaits browser permission and has no new critique result. No public film was hosted. This documentation update does not change the deployed application or authorize final submission.
