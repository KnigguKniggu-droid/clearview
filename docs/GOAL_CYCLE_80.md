# Cycle 80: attention regression and demo integration

Goal ACTIVE. This cycle verifies the released extension's delayed Find behavior and integrates three source-backed picture improvements into a private demo. The runtime remains `1e6683df687b38f33c253203ff6f54d7fc9952e9`, extension `cv-bbba3ff383673026`, at https://clearview-brown.vercel.app/. No product source, permission or financial authority changed.

## Verified extension behavior

The single bounded run passed in Playwright-installed headless Chromium 159.0.8154.6 with the actual MV3 extension loaded. This is not the owner's Google Chrome window. Earlier shorthand such as “installed Chrome” must not be read as evidence of a physical native-window test.

The fixture genuinely hid the exact source. The content script returned `SOURCE_CLIPPED`. A test-only transport gate held that real response and returned it unchanged. Trusted CDP wheel and PageUp input occurred while the response was pending.

| Case | Observed result |
|---|---|
| No intervening input | Focus returned to the exact initiating Find button. The complete adjacent error remained visible. |
| Wheel | One trusted −400 event moved the panel from y=2015 to y=1615. The delayed response preserved that position and BODY focus identity. |
| PageUp | One trusted PageUp moved the panel from y=2015 to y=1228. The delayed response preserved that position and BODY focus identity. |
| Source expanded | The original report recovered successfully. The target outline appeared and cleaned up. |

Each delayed case has eight state snapshots. The last snapshots fall before 600 ms. The continuous passive event log covers the remaining interval and records no focus/scroll event in the diverted cases' first 600 ms. This is not continuous state sampling or physical input.

The visible message uses 16 px text. The initiating button measures 44.390625 CSS px high. The unchanged input and distribution checks passed. The fixture's financial receipt is empty; no new nonzero-charge claim follows from this run.

The unchanged resource guard passed. Maximum sampled owned RSS was 1,066,356,736 bytes against a 1,342,177,280-byte limit. Windows Job accounting ended with 17 total, zero active and zero terminated members. Sixteen members have retained observations. One short-lived member's individual OS peak remains UNKNOWN. All directly monitored children exited 0. No cleanup error was recorded.

Evidence: [attention-verification.json](evidence/goal-cycle-80/attention-verification.json), SHA-256 `45d34a4423b684f6e312367c91c57a20f17c16582abd7d1df0a29bd3bbcd758d`.

## Private video iteration

The private C80 review copy passed technical and sampled encoded review. It replaces the opening [0,600), medical Apply [2091,2175), and mechanism [4104,4524). It preserves 6,180 other C76 source-composition frames. The opening and mechanism contribute 1,020 previously reviewed RGB frames. The 84 medical frames use exact existing recorded pixels with the unchanged caption composition.

The medical Apply shot rises from 0.85 to 1.4 seconds. The complete count, page-only scope and control appear for 49 frames before the first visible focus change, versus 16 previously. The full prior membership opt-in remains. The fee result appears at its original caption onset. This is an editorial improvement to control recognition, not a proven reading threshold or an uncut-flow claim.

The 121.4-second full movie was encoded. All 7,284 timestamps, full decoding, limited BT.709 metadata, 5,692 AAC packets, complete decoded PCM and 83 caption sidecars passed the completed checks. The encoded audio measures −14.18 LUFS and −1.30 dBTP. Independent inspection confirmed that the full 46,617,600-byte PCM files match.

The exact audio reference is the accepted C74 film. C74 previously re-encoded the original C68 M4A. C80 preserves the accepted C74 track; it does not claim bit-exact original-M4A-to-C80 identity.

The original run remains **FAIL**. The unchanged resource guard stopped QA extraction when available RAM stayed below 2 GiB for 500 ms. Twelve children exited 0; the thirteenth extraction child exited 1. All children reached terminal exit codes and cleanup errors were empty. That attempt produced only 106 of 492 required QA images. The unchanged movie's SHA-256 is `4162cba0112f4f4024d0d140b9cf7e58cec75afbc96dbb358ac99c0fe1261277`.

A separate continuation passed after available memory recovered. It extracted all 492 frames with explicit decoder, filter and PNG thread limits. Its single child exited 0. All 1,148 runtime input hashes, including the original 1,001 bindings, matched. The movie and audio remained unchanged. The guard passed with 7,397,138,432 bytes minimum available memory and 128,348,160 bytes maximum sampled owned RSS. No limit was reduced. Candidate A, the first B preparation and the failed B run remain preserved.

Two independent reviewers inspected all 492 selected frames in 82 contact sheets. Root inspected 31 distinct frames, including the new joins. No new sampled visual blocker was found. The first visible medical success is frame 2143; frame 2142 still shows the focused Apply control. Conservative source-range allocation gives 4,475 strict readable-product frames and 2,307 coherent-workspace frames. All 492 sampled images contain product pixels; no full-duration presence metric is inferred. These are paused-scale and source-range checks, not comprehension measurements.

The review copy is saved locally as `outputs/ClearView-C80-review/ClearView-C80-1080p60.mp4` in the outer workspace. Known holds, dense reading intervals, continuous playback, human listening and full-workflow acceptance remain open. No public video hosting occurred. See [final bounded media verification](evidence/goal-cycle-80/media-verification.json), SHA-256 `3817bc8f3e13dde07fd24235083bf2c4c13fff9376ce5dad5601b2834b38eae9`. It supersedes the pending-QA state in the preserved [earlier checkpoint](evidence/goal-cycle-80/media-checkpoint.json).

## Research and remaining limits

[W3C media guidance](https://www.w3.org/WAI/media/av/av-content/) recommends time to process information and low background audio. [W3C cognitive guidance](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o4p07-step-instructions/) recommends clear, complete instructions near the activity. Neither source sets a minimum duration for this Apply shot. The observed extension and source-video evidence remains separate from these recommendations.

The saved pre-master mix analysis has 97 of 847 overlapping eligible windows below 20 dB speech/background separation. Its minimum is 18.049999 dB. The analysis excludes quiet speech and gaps under its stated method. Final dynamic mastering means these stem measurements do not establish final encoded separation. The exact dry Liam and post-envelope music stems remain available. A separate 3 dB music-reduction proof is proposed; it has not run. No new voice was generated. Overall loudness alone does not prove separation or listening comfort. SC 1.4.7 itself addresses prerecorded audio-only content; this finding is not an automatic SC failure for the video or a full AAA verdict.

The original Google AI conversation `etcMa4HAC72mmtkPnLLmiAQ` remains reserved. Inventory found it, but tab selection returned `Debugger unattached`. A native read then stopped Computer Use because the current URL could not be verified as allowed. No replacement conversation or bypass was used. Figma's MCP tool-call quota remains unresolved.

Other scroll keys, the shorter post-commit focus-effect window, screen-reader speech, human comprehension, real-time video playback and full workflow acceptance remain outside this cycle's verified scope. Public video hosting and final submission remain pending separate authorization and eligibility confirmation. The event deadline has passed; no final submission is claimed.
