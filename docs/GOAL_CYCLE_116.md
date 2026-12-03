# Goal cycle 116 — recovery at browser zoom

ClearView's existing recovery behavior now has tests at actual Chrome zoom of 200% and 400%. The app and extension code remain unchanged from published runtime `3444f8c`. The public index still matches that release. This cycle does not require an extension update or a new app deployment.

## Evidence

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47039114522) at `f327ca0abff12721b73c0bb520e82f927b116e1b` passed all 23 steps. The web receipt-zoom runner passed 236 checks. All eight new recovery cases passed:

| Browser zoom and spacing | Recovery cases |
|---|---|
| 200%, natural spacing | Removed opener; newer focus |
| 400%, natural spacing | Removed opener; newer focus |
| 400%, increased text spacing | Removed opener; newer focus; controlled newer scroll; changed source price |

The runner uses `chrome.tabs.setZoom` and reads back the zoom setting. It verifies viewport reflow, device-pixel ratio and unchanged outer-window dimensions. It does not emulate a narrower viewport for these cases. The text-spacing override reaches the toolbar and status message as well as the receipt.

Positive recovery requires the Rescan button and its complete three-pixel focus ring to be visible. When the button and message fit together, every initial message character must be visible. Separate bounded scrolling checks verify complete text reachability. The original viewport is saved before that helper scrolls. Negative cases preserve the user's newer focus or deliberate scroll.

Each journey retains the exact source-identity checks and unchanged financial controls. A background scan preserves the message. Enter on Rescan replaces it. A fresh Find on Page request resolves only the current source and restores its original style after the pulse. The existing ten controlled overlap cases remain in the browser suite through a shared probe.

The downloaded browser artifact matched its run, source, ID, size and SHA-256 digest. See [machine-readable evidence](evidence/goal-cycle-116/verification.json).

## Retained failure and test correction

The first run, `47038005450`, remains failed: 235 of 237 receipt-zoom checks passed, and seven of the eight new journeys completed. The remaining case stopped because the padded status box ended at 240.04296875 CSS pixels in a 240-pixel viewport. Its text and complete focus ring were visible in the retained screenshot. The box included blank bottom padding.

The correction preserves those measurements and checks the initially visible text fragments instead of requiring strict containment of the padded box. Exact text, complete character coverage, focus-ring bounds, source identity and financial checks remain. No app behavior changed to address this test assertion. The fresh run completed the previously unreached persistence, keyboard Rescan and fresh-request checks.

## Limits

One usability limit remains. At 400% zoom with increased text spacing, the connected changed-price error has zero initially visible text fragments. All 71 fragments become reachable after one helper scroll. The large receipt button and its message do not fit together in the initial viewport. This case proves message persistence and reachability, not automatic visibility. It needs a separate layout review.

These tests use isolated headless Chromium with actual browser zoom. Initial clicks and callback ordering are controlled. The newer-scroll case uses an untrusted wheel event and an explicit scroll. Physical wheel input, native window switching, actual assistive-technology speech, human comprehension and full WCAG/AAA conformance remain unverified. Character geometry and screenshots are bounded evidence, not certification.

The original Google AI conversation was not replaced. Native browser control reached a mandatory URL-verification stop before Tab Search or prompt entry. No new Google critique was received.

## Video checkpoint

A private 230-frame opening proof rendered at 1920×1080 and 60fps. It replaces a 170-frame interval where the narration mentioned Review but the previous picture did not show Review. The proposal card, empty selection checkbox, local explanation and historical label are visible. The proof preserves 60 neighboring source frames and all 230 caption images. Its 184,000 stereo PCM samples match the original Liam slice exactly. All six owned media processes exited successfully.

Two bounded visual reviews found no blocking defect in the introductory Review detail. Continuous playback, listening, complete reading time and the natural hold remain separate checks. This proof is not the full film. Full-film integration is prepared and source-reviewed, with 228 direct input bindings verified. It has not launched because recent resource readings were below its unchanged admission thresholds. The existing full film remains unchanged.

The later extension Locate result remains a presentation issue: it appears for only 0.7 seconds. Older recordings establish real DOM interaction with controlled capture timing, but selected frames do not yet establish a clear replacement with readable result context and consistent historical state. Controlled timing alone is not a reason to reject deterministic demo footage. Public video hosting and final Devpost submission remain pending separate authorization and eligibility confirmation.
