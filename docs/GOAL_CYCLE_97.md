# Cycle 97: show report-export feedback beside Save

## Reproduced baseline

The extension's export error and success message render above its report. Save report JSON renders below the report. A controlled browser test confirmed that this separation hides feedback from a keyboard user at Save.

The actual extension build was `cv-656fb647b9b3d0cd`. The fresh, owned Chromium inspector used a 420 × 900 viewport and a fictional page that produced a long real analyzer report. The toolbar opened the source-bound fallback inspector after a disclosed, one-use side-panel-open rejection. Trusted Tab and Enter inputs scanned once and saved twice. One `createObjectURL` call deliberately failed; the original method restored before throwing.

The error's rectangle ended at **−6515.3125 px**, above the viewport. Save remained focused, fully visible and center-hit, at **757.75–805.75 px**. The screenshot confirms no visible error near Save. The next Save produced one completed JSON download that matched the actual Scan response. Its success message also remained above the viewport.

The baseline returned `REPRODUCED_OFFSCREEN_EXPORT_ERROR`, expected exit 1, with `normalComplete: true`. Runtime guards passed. All three direct children exited with their expected codes. Chrome and the loopback server closed. Source state, financial choices and all bound inputs remained unchanged. No Review, Apply, Restore or Locate action occurred.

Private evidence: `work/goal-cycle-97/browser/native-run/export-guarded-2026-12-02T19-03-26.875156Z`. Frozen baseline binding SHA-256: `d3798fce6107819cb50fbd4331d17a77bc7689014b6f99ee3955281594fc4063`.

## Candidate work

The first candidate placed export-only feedback immediately before Save and passed 1,041 automated checks, lint, type checks, builds and packaging. Its separate native check rejected it: the error became fully visible at 757.5625–886.75 px, but pushed the focused Save button below the 900 px viewport, to 900.75–948.75 px. The check stopped after one Save, before recovery. The first source revision, build verification and native failure remain preserved. Its adapter and aggregate recorded exit 2. The runtime summary was FAIL because the visibility assertion failed; this is not evidence of a resource-limit violation. Bound inputs stayed unchanged, and cleanup reported no errors.

The second revision adds a one-shot reveal of the feedback and Save group while the same Save control still has focus and the report, context and export attempt remain current. User departure cancels the reveal. Oversized feedback keeps Save visible without claiming the whole message fits. An export-only six-pixel inset accounts for the focus ring. Locate retains its previous geometry behavior.

The second revision passed all 254 focused side-panel tests, then the complete 1,061-check verification: 594 analyzer, 59 reporting, 379 extension and 29 deployment checks, plus lint, types, builds and packaging. The focused run overlaps the full suite; these are not 1,315 distinct checks. The full verification used one Vitest worker at a time; no checks or assertions were removed. The generated extension is `cv-447792b735b664b1`.

## Verified native candidate

The second candidate passed the same controlled 420 × 900 fallback-inspector flow in installed headless Chromium. Trusted Tab and Enter reached the real Scan and Save controls. The run recorded one toolbar activation, one Scan, two Save activations and no Review, Apply, Restore, Locate or form action. The one-use side-panel rejection and export exception remained explicit test conditions.

After the failed Save, the full error occupied 702.5625–831.75 px and Save occupied 845.75–893.75 px. After retry, the full success message occupied 702.5625–752.15625 px and Save occupied 766.15625–814.15625 px. Both observations retained keyboard focus on the enabled Save button. The message boxes, all text lines and Save passed viewport and hit-target checks. The harness performed no corrective scroll or focus action between failure and retry. Root separately inspected both actual screenshots and found the text and focused Save visible.

The scan contained 17 findings and $10 in identified monthly charges. The financial proposal stayed unselected, while the website's original $10/month checkbox stayed checked. The captured source state remained exactly equal, with no recorded source events. The entire report matched the baseline except its timestamp. Retry completed one 10,597-byte JSON download; its report matched the actual Scan response. The one-use export fault was consumed once and restored its original method. Export feedback had one populated local live region and no duplicate global export message; this DOM check does not verify assistive-technology speech.

The aggregate returned `PASS_CANDIDATE_EXPORT_FEEDBACK`, exit 0, with `normalComplete: true`. All 25 built extension files and all bound inputs remained unchanged. The resource guard passed. All three direct children exited 0. All 15 observed process members closed, with zero active or terminated members and no cleanup errors. Chrome and the loopback server closed normally. See [native verification evidence](evidence/goal-cycle-97/native-export-feedback.json).

## Publication status and limits

The verified candidate was published as runtime source `2dd90ae66e6ed5a0e6db37ed5001eeb8621045e4` and extension `cv-447792b735b664b1`. Exact-source CI passed all 21 reported steps. Local and public release gates each passed 40 file checks, eight routes, three expected missing routes and two current/predecessor financial opt-in and Restore flows. Both gates verified the new installation build label and content-addressed ZIP link. Each closed all seven owned process members. See [release evidence](evidence/goal-cycle-97/release.json) and [current release](CURRENT_RELEASE.md). Download verification does not establish that an owner's unpacked extension has been updated.

The existing Google AI conversation reviewed the supplied measured failure. It suggested cancellation and oversized-viewport checks. Its asynchronous-export premise does not describe the synchronous local handler. Its video advice was to retain a complete card and full Apply scope at a consistent scale. No new images or video were uploaded for this review. Feedback remains untrusted review input, not independent execution.

This controlled failure does not establish the frequency of natural download errors. It does not verify the owner's installed Chrome extension, native side-panel behavior, assistive-technology speech or whole-WCAG conformance.
