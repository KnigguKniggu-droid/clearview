# Cycle 06: reachable Restore and native film integration

## Extension change

The active summary places Restore Original Page and its conflict warning before the existing keyboard and screen-reader guidance. Financial scope, checkout instructions and the non-cancellation warning remain above Restore. The guidance remains visible. No analyzer, repair handler, financial selection or source-binding logic changed.

Measured in the same medical fixture, from the top of the whole panel:

| Viewport | Previous button top | New button top | Less scrolling to reveal bottom |
| --- | ---: | ---: | ---: |
| 320 x 568 | 1165.03 px | 903.06 px | 261.97 px |
| 320 x 640 | 1165.03 px | 903.06 px | 261.97 px |
| 420 x 640 | 969.16 px | 781.58 px | 187.58 px |

The button is 52 px tall. It still requires scrolling from the document top. At 320 x 568, two Tab presses from Scan bring Restore completely into view; Enter restores the explicitly changed checkbox. This is isolated unpacked Chromium evidence, not a human or owner-profile test.

## Verification

- The initial Restore change passed 293 tests, lint, type checks and builds. The package correction passes 302 tests plus lint, type checks and builds.
- 46 local browser tests passed in 41.4 seconds for Restore. After the package correction, all 46 passed again in 41.2 seconds, including exact download-to-build comparison.
- 40 real unpacked extension checks passed, including measured Restore reach and keyboard undo.
- 39 forced-fallback checks passed. The simulated missing capability is recorded separately from native browser support.
- Existing calibrated 7:1 text checks passed in initial, review and active states. This does not establish full WCAG conformance.
- The first new keyboard test omitted the Enter character from its CDP event and timed out. Adding the character, as in the existing keyboard tests, passed on both the previous and revised builds. The failed evidence is preserved locally.

See [whole-panel measurements](evidence/restore-reach-cycle06.json) and [extension runtime receipt](evidence/extension-browser-receipt.json).

## Download correction

The first cycle06 deployment at source `3545662` still served the previous extension ZIP. Its static-file check passed because it compared the public response with the same stale staged archive. The previous browser test checked that the ZIP was usable, not that it matched the tested build. These checks did not establish delivery of the revised extension.

An independent browser comparison reproduced the problem: the public archive contained `assets/index-BWsOXyHz.js`; the tested extension contained `assets/index-n6sC4d9q.js`. The failure and trace are preserved. The correction automates archive generation in the root build, checks every entry against the extension build during staging, and independently compares the browser download with the tested files. The real stale archive was rejected before a stage directory was created. All 25 rebuilt extension files match the interaction-tested build. The new deterministic ZIP is 453487 bytes, SHA-256 `d6547d957074fbf08a079493a81023b2b07093352b79bf5885eaab3ecc96c05f`.

Corrected source `1a87fd8ea7c7496af264ff5ae665de31d03070ab` is live through Ready deployment `dpl_854CDBb7RuCVkzP4ZNA8YCJmMKej`. All34 public files, eight route/header checks and three missing-resource404 checks pass. The actual browser download matches all25 tested files (1.8 seconds). Both previous/current documents pass explicit opt-in, Apply and exact source Restore. This [final production receipt](evidence/production-cycle06-final.json) supersedes the first deployment's limited [static-file receipt](evidence/production-cycle06.json).

## Ongoing review and media

The existing Google AI Mode ClearView conversation received the real revised 320 px screenshot and measured before/after results. It identified repeated outcome text, which the code audit confirmed. Only the upper copy is a live status region; duplicate speech has not been observed. A future bounded change should preserve skipped, failed, conflicting and Restore outcomes. Advice remains untrusted review input. No replacement conversation was created.

Source check: [W3C status-message guidance](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) addresses programmatic notification without receiving focus. [APG landmark guidance](https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/) addresses page structure and navigation. Neither establishes a blanket prohibition on repeated paragraphs. These limits were returned to the same Google conversation.

The native wrapper passed 94 source bindings and 46 exact pixel comparisons, including seven archived R14 anchors. Three encoded boundary proofs total 144 frames. The editor inspected 41 encoded samples and three native frames; root and independent review accepted the sampled boundaries. The exit proof did not launch: available memory was 3.863 GiB, below the unchanged 4 GiB launch guard. No unrelated process was stopped. The two task-owned preview servers were paused; only the required test preview will be restarted for release verification.

Full-film rendering, complete final audio verification and final readable-footage coverage remain pending. R14 remains the complete delivered film. Liam audio, subtitle timing, historical source labels and 1080p60 remain required. See [the bounded media checkpoint](evidence/video-v13-assembly-checkpoint.json).

## Open limits

Human listening, continuous film viewing, screen-reader use, actual browser zoom, participant comprehension and owner-installed final Apply/Restore remain UNKNOWN. Public video hosting and final Devpost submission require separate authorization and eligibility confirmation. The continuous-improvement goal remains active.
