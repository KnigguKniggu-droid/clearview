# Cycle 93: preserve attention when a report finishes in the background

A saved-report import could move focus inside an inactive app tab. Successful import moved BODY focus to the report heading. Invalid JSON moved it to **Open another**. Both changes remained after returning to the tab. The test did not show browser-window activation or a scroll jump.

Import completion now checks a separate document-departure generation before either ordinary focus recovery or removed-control recovery. Window blur or becoming hidden cancels that import's focus permission. Returning does not restore it. The generation is captured after a file arrives, so earlier picker-opening blur does not invalidate the new request. Valid reports still open and invalid reports still show their error. Navigation, report contents, source authority, financial consent, and the extension are unchanged.

## Verification

- The native baseline used four fresh, sequential owned headless Chromium sessions at 420 × 900 CSS pixels. Both foreground controls passed. Both background cases failed after positively observing the original document hidden and unfocused. All 59 owned process members closed.
- The candidate passed the same four native cases. Background completion kept BODY focus during the hidden interval and after return. Foreground success still focused the report heading; foreground rejection still focused the enabled opener. The separate page remained foreground until the explicit return. Measured outer and inner scroll stayed at zero. All 60 owned process members closed.
- Each native case preserved real `File.text()` bytes and delayed only delivery. Invalid JSON reached the actual parser. The saved report remained read-only, with its checked $149.00 immediate and $29.99 monthly amounts. No Scan, Apply, Restore, or Locate action occurred in this attention probe. Inputs stayed unchanged and every completed native runtime passed its unchanged resource guard.
- Two durable tests first failed at the expected BODY-versus-BUTTON/H1 assertions. The complete 17-test report-focus suite then passed with no skipped, flaky, or unexpected cases. These two tests deliberately use synthetic departure-and-return events under regular Playwright focus emulation. They verify cancellation logic separately from the native evidence.
- Full verification exited 0: 1,040 checks (594 analyzer, 59 reporting, 358 extension, 29 deployment), plus lint, types, build, and extension packaging.
- Independent source review and candidate native receipt/image review found no blocker for this bounded fix. Feedback from the existing Google AI conversation raised no evidence-supported blocker. That feedback reviewed supplied evidence; it is not another execution or proof of correctness.

The initial native V1 attempt used a contradictory fictional price fixture and failed before the attention experiment. Its 22 owned process members closed; that result is not a focus-defect reproduction. A separate regression-wrapper syntax error stopped before jobs started. Both failures and their distinct corrections remain preserved.

## Publication and limits

Runtime source `c5b305600e24e97d245f987b5db6947313c6836d` is deployed Ready as `dpl_FcFsZkrFJ9obxV3q1rsmg8mbgaPh` at the [stable app](https://clearview-brown.vercel.app) and [immutable deployment](https://clearview-77xollnn6-kartikeya-lathi.vercel.app). Local and public release gates each passed 41 file checks, 8 routes, 3 expected 404s, and current/C92-predecessor financial flows. Each flow kept financial changes unselected by default and restored the exact captured source after explicit Apply. Each gate closed all 7 owned members.

The extension remains `cv-656fb647b9b3d0cd`. [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46933902304) passed all 21 steps with no annotations. See [verified candidate evidence](evidence/goal-cycle-93/verified-candidate.json).

File-chooser interception and `setFiles` do not establish physical OS-picker dismissal ordering. These checks do not establish the owner's browser state, screen-reader speech, human comprehension, continuous listening, or full WCAG conformance. They establish the measured import-focus behavior in the controlled runtime. Media files and their separate acceptance limits are unchanged.
