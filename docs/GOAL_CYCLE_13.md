# Cycle 13 — readable controls and report focus recovery

## Objective

Keep enabled controls readable while their state changes. Preserve a useful keyboard position after report actions and view navigation.

## Evidence and implementation

The extension's selected filter text reached 1:1 while its background interpolated. Deselected filter text reached 2.0030:1 and 1.4319:1. Re-enabling Apply reached 1.2381:1. The web Apply button and empty-report opener independently reproduced 1.2381:1. These were measured animation frames, not inferred CSS failures.

The affected controls now change foreground and background together. Border and movement feedback remain. Five new extension assertions and two new web tests drive actual state changes and sample fully visible, enabled controls. Disabled samples remain separate. The web import test uses a controlled 400-millisecond file-read delay; it is not a native file-performance measurement.

Keyboard journeys at 320, 768 and 1440 pixels found focus on the document body after export, successful import and error dismissal. Footer view navigation retained focus and scroll at the footer. Export now returns focus to its persistent summary. Import and explicit navigation focus the rendered content heading. Error recovery returns to a connected, enabled opener or a logical current control. Sequence and user-intent guards prevent a delayed import from taking focus after later interaction or replacing newer navigation.

Financial selection, source binding and repair ownership are unchanged. No report import can apply changes to a live page. Warm Civic Daylight remains.

## Verification

- Final local gate: 434 tests, lint, type checking and builds pass.
- Browser suite: 55 tests pass locally in 60.0 seconds and on production in 1.2 minutes.
- Extension: 49 runtime checks, 39 fallback checks and 13 contrast groups pass.
- Web re-enable measurements: both controls remain at least 8.8567:1. The final built local suite records 117 fully visible enabled samples across the two new cases. [Web evidence](evidence/control-transition-web-cycle13.json).
- Extension filter selection remains at least 12.3885:1; deselection at least 17.7397:1; Apply re-enable at least 8.8567:1. The final receipt binds the source and all 25 distribution files. [Extension evidence](evidence/control-transition-extension-cycle13.json).
- Six new focus tests and eight existing import/report tests pass. Three-width post-fix journeys recover the expected visible focus. Root and the worker reviewed the actual [export capture](evidence/report-focus-320-export-cycle13.png) and [saved-report capture](evidence/report-focus-320-import-cycle13.png). [Focus evidence and limits](evidence/report-focus-cycle13.json).
- Independent scoped review found no introduced blocker in async focus, navigation cancellation, connected-opener recovery or financial/source/Restore preservation.
- Production: 36 current/retained files, eight routes/headers, three missing-resource responses and two previous/current-document opt-in/Apply/Restore flows pass. The downloaded extension matches all 25 tested files. [Public identity](evidence/production-cycle13.json).

Runtime `11288db75fd1a72d71b50271a73808d976da11d8` is deployed at [ClearView](https://clearview-brown.vercel.app/). Vercel `dpl_68oxPpHMwm1DdttGdD9Wen9y7mAu` is Ready. [Runtime CI46575530096](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46575530096) completed successfully for the exact runtime.

The public extension ZIP is 455501 bytes, SHA-256 `39d29359067d5813f120f49cefa488770d8609807ac19c584513dab27f2b3013`. Refresh the web page. Replace the unpacked extension files, reload the extension and refresh the inspected page. The next staging predecessor is `parentwork/vercel-goal-cycle-13`.

## Google review and research

The same **Audit Clearview Accessibility Copy** Google AI Mode conversation received measured failures, corrections and the two actual 320-pixel captures. It reported no concrete visible blocker. Root corrected its unsupported exact focus-ring measurements and distinguished a heading from a keyboard Tab stop. Its opinion is not proof of conformance.

[W3C focus-order guidance](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) supports an order that preserves meaning and operation; it does not mandate one specific heading destination. [W3C keyboard-interface guidance](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/) describes restoring visible focus when a focused element disappears and keeping keyboard order aligned with reading order. It advises against positive tabindex ordering. These sources inform the recovery design and next audit.

## Remaining work and limits

On narrow layouts, Tab after Export still jumps to Open sample below the assistant. The patch fixes immediate focus recovery; it does not fix that existing DOM/visual-order mismatch. The next bounded audit will record Tab and Shift+Tab by focusable control and section at 320/768/1440 pixels. Pointer-only and background-window focus paths need dedicated tests. Native OS file-picker operation and human screen-reader results remain unverified.

The 17-file R15 delivery, Liam narration and 1080p60 master are unchanged. Previous measured audio and decode evidence remains in [video verification](VIDEO_VERIFICATION.md). This cycle makes no new human-listening, perceptual-sync or audience-comprehension claim. Native Chrome fullscreen rejection remains unexplained; the local player retains its verified recovery notice and transcript.

Full WCAG AAA conformance, docked-panel zoom and owner-installed final Apply/Restore remain UNKNOWN. Public film hosting and final Devpost submission require separate authorization and eligibility confirmation. The improvement goal remains active.
