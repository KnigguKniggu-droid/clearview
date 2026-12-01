# Cycle 22 — clearer saved-report context and demo opening

The saved-report improvement is deployed and passes local and production checks. The complete demo candidate passes technical verification and independent sampled visual review for its opening repair. The corrected local player also passes its package, HTTP and short native interaction checks. The full improvement goal remains active.

## Saved reports: dates and source near the heading

Saved reports now show **Scanned**, **Exported** and **Recorded source** directly below the report title. Scanned uses the stored scan timestamp; Exported uses the original export-envelope timestamp. The detailed evidence card also uses Scanned. A missing origin says **Website address not recorded**. The source remains plain recorded data, without an authentication badge or navigation link.

This addresses measured placement. Before the change, a saved report at 320 × 800 placed its source and scan date roughly 4,000 CSS pixels below the document top. The updated native preview places Scanned at approximately 423–447px and Recorded source at 513–537px, within the first viewport. The development preview checks at 320px and 1440px showed 16px metadata and no horizontal overflow. Tab from the heading reached **Open another** with the existing 3px focus outline.

The imported values, detailed evidence card, assistant-first mobile order and read-only behavior remain intact. No analyzer, schema or extension behavior changed. Exporting an imported report preserves its original evidence and timestamps; it does not scan the source again.

| Verification | Result |
| --- | --- |
| `npm run verify` | Passed, exit 0; 458 tests, lint, types and build |
| Complete local browser suite | 81 passed, exit 0 |
| Complete production browser suite | 81 passed, exit 0 |
| Local and public release checks | 38 files, eight HTML routes, three missing-resource 404s; two old/current document flows pass explicit opt-in, Apply and exact captured-source Restore |
| New saved-report checks | Distinct dates, long/missing origins, wrapping, keyboard focus, no live-page controls and unchanged JSON reexport |
| Native preview | 320 × 800 and 1440 × 900 placement, focus and stored-value checks |
| Metadata contrast calculation | #374151 on #F6F5F1: 9.45:1; #111827 on #F6F5F1: 16.26:1 |

A native production recheck at 320 × 800 reproduced the same metadata positions and exact timestamp attributes. Its heading-to-Open-another keyboard step retained the 3px focus outline.

These results establish tested behavior and placement, not reader comprehension or complete accessibility conformance. The same Google AI conversation reviewed the actual updated 320px screenshot and reported no specific visible blocker. Its criticism remains supplemental evidence. [W3C's important-information placement guidance](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o2p04-page-important/) supports this design direction; the prior layout was not classified as a normative WCAG failure.

![Actual encoded opening at frame 299](evidence/video-cycle22-opening-299.png)

The [compact evidence record](evidence/cycle22.json) binds the movie, technical report, reviews, player and verification logs.

## Verified opening proof

The new opening keeps the complete **Review Suggested Changes** control visible. It reuses real recorded frames of the cycle 20 app in the existing composition. The assistant stays fixed while the simulated medical portal scrolls. Membership remains selected; no change or payment occurs. The opening shows a review summary and the selected $29.99 monthly extra. The visible $185 amount is a copay, not the total due.

A static comparison preceded a 360-frame, six-second silent proof at 1920 × 1080 and 60fps. The first 300 frames contain the proposed opening. The following 60 frames preserve the historical scene. Metadata, frame timestamps, full decode and unchanged-tail comparisons passed. Root and independent reviewers accepted sampled native and 640px views, including both sides of the cut.

The proof movie SHA-256 is `964198d62561c59b46cc5ed1a5a086a9f53c72691d6622b2a1ca7850e859a196`. Its receipt SHA-256 is `51ac680f8e0fb5d594b65eb43c36f2382033be41921ba31725ef9dbc643d7541`.

The changed opening receives a fresh sampled classification of readable principal product information. Final encoded review supports 300 newly classified frames plus 4,143 retained frames: 4,443/7,284, or 60.9967%. The ending remains excluded. Fine source prose and the small button label remain limited at 640px; the separate full-bleed target and universal readability are not claimed. This is the project's disclosed sampled classification, not an accessibility standard or every-frame readability result.

The original 37 caption cues remain fixed. A short native proof-player check showed cue 2 continuing across the 5.000-second historical cut. The proof is silent; this does not establish listening or audio synchronization. The same Google conversation reviewed actual proof images and final encoded frame 299 at native and 640px sizes. It found no specific visible integration regression. It recommended an independent unpaused listening check, especially across the five-second cut; this remains pending. The existing FigJam board retains the plan and visual comparison.

## Full-film recovery and final sampled review

The full encode completed all 7,284 frames and passed 300 opening plus 6,984 unchanged-frame comparisons. A subsequent available-memory admission check stopped finalization before muxing and final media QA. The original failed receipt remains preserved; owned child processes closed.

A separately reviewed finalize-only recovery completed with exit 0 under unchanged resource limits. It reused the retained encode; no frames were rerendered. The result is 1920 × 1080 at 60fps, 7,284 frames and 121.4 seconds, with complete decode and metadata checks passed. All 7,284 video packets from the retained encode and 5,692 approved AAC packets remain identical. Fresh analysis of the preserved Liam mix measured −14.17 LUFS, −1.37 dBTP and 4.00 LU range; these are measurements, not a listening result.

The 40,105,555-byte `ClearView-Cycle22-Candidate-1080p60.mp4` has SHA-256 `07842858f84020ad8b3746f1fcb4d54852dcb49069858b5306e78cb592ce811c`. The recovery report has SHA-256 `2ecbef865cde033bad43bb10efeda687461435c03e2a3f516470cb47ed446667`.

Independent final review accepted the scoped opening repair after inspecting 21 contact sheets and 27 standalone native/640px images. It independently verified all 300 opening and 6,984 retained pre-encode hashes. Root inspected three contacts and two opening anchors and accepted the scoped fix. The review report has SHA-256 `8c145828d12b2e2777886c10d74ff9083aebf6fa98a7cbc8efcca1729b99f802`. The complete opening control and accepted ending remain visible in inspected samples. Historical small text, peripheral clipping, layout changes and fades remain disclosed limits. The [cycle 21 candidate](GOAL_CYCLE_21.md) and frozen R15 remain preserved.

## Local review player

The player was built with the original 37 caption cues, verbatim narration and controls. Eleven built checks and 30 mock controller/server checks passed. Its first package also passed nine HTTP file checks and two media range requests. Native inspection then found a stale context line describing only the closing recording as newer. That wording was corrected to cover the opening and closing previews; the package was rebuilt and all 11 built checks passed again.

The corrected package passed nine served-file hash checks, two media ranges, HEAD and missing-route checks. Native browser reload confirmed the corrected context. Keyboard play/pause, captions off/on and paused seeks across the opening cut worked without a media error. At 4.856 seconds the original student-hackathon cue was visible; at 6.07 seconds the following cue was visible. This short check does not establish continuous perceptual playback or human listening. The local delivery contains 12 verified files; all 17 frozen R15 files still match.

## Release and remaining limits

Runtime [332913fba64eac6b6cca01c9b7dea05140dc7372](https://github.com/KnigguKniggu-droid/clearview/commit/332913fba64eac6b6cca01c9b7dea05140dc7372) is pushed and deployed at the [live app](https://clearview-brown.vercel.app/). Vercel `dpl_7i49GCKkn9f5AoMC8CavkbF5WiPP` is Ready. [Runtime CI 46612357680](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46612357680) completed SUCCESS for the exact runtime on December 1, 2026 at 09:05:16 UTC. See [current release](CURRENT_RELEASE.md).

This is a web-only change. The cycle 20 extension identity is unchanged and needs no reinstall for this update. Its earlier runtime checks remain historical evidence, not newly rerun extension tests. Use `work/vercel-goal-cycle-22` as the next staging predecessor.

Human listening, continuous perceptual playback, assistive-technology speech, comprehension, owner-installed final Chrome workflow and full accessibility conformance remain UNKNOWN. Public video hosting and final Devpost submission remain pending separate authorization and participant eligibility confirmation.
