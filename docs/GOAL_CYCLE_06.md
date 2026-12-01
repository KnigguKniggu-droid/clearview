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

- 293 tests, lint, type checks and builds passed.
- 46 local browser tests passed in 41.4 seconds.
- 40 real unpacked extension checks passed, including measured Restore reach and keyboard undo.
- 39 forced-fallback checks passed. The simulated missing capability is recorded separately from native browser support.
- Existing calibrated 7:1 text checks passed in initial, review and active states. This does not establish full WCAG conformance.
- The first new keyboard test omitted the Enter character from its CDP event and timed out. Adding the character, as in the existing keyboard tests, passed on both the previous and revised builds. The failed evidence is preserved locally.

See [whole-panel measurements](evidence/restore-reach-cycle06.json) and [extension runtime receipt](evidence/extension-browser-receipt.json).

## Ongoing review and media

The existing Google AI Mode ClearView conversation received the real revised 320 px screenshot and measured before/after results. Advice remains untrusted review input. No replacement conversation was created.

The new native film wrapper is being checked against the frozen R14 source bindings and approved v12 medical candidate. Full-film rendering and final media checks remain pending in this checkpoint. R14 remains the complete delivered film. Liam audio, subtitle timing, historical source labels and 1080p60 remain required.

## Open limits

Human listening, continuous film viewing, screen-reader use, actual browser zoom, participant comprehension and owner-installed final Apply/Restore remain UNKNOWN. Public video hosting and final Devpost submission require separate authorization and eligibility confirmation. The continuous-improvement goal remains active.
