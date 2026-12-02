# Cycle 92: keep the user's focus after Retry

When **Try finding page again** waits for a browser response, a person can move to **How to use ClearView**. The old completion handler moved focus back to Scan or Retry anyway. The new handler recovers focus only for its current request and only while the person has retained attention on that operation.

The intent cancels after later focus, pointer, Tab, keyboard scrolling, nonzero wheel, window blur, hidden state or source-tab activation. A later source lookup or disposed panel cannot reuse it. The actual lookup assigns the request epoch. Source selection, scanning, financial consent, repair and Restore behavior do not change.

## Evidence

- The component baseline failed both delayed Help cases and passed both untouched controls.
- The changed component passed all 233 panel cases. Full verification passed 1,040 checks: 594 analyzer, 59 reporting, 358 extension and 29 deployment. Lint, types, build and extension packaging passed.
- Four independent installed Chromium sessions reproduced the baseline: untouched success/rejection passed; both later-Help cases failed. The candidate passed all four with the same assertions and input sequence. Trusted keyboard input reached and activated Retry. Help retained its exact element identity and visible focus after either result.
- Both native batches sent zero Scan, repair, Locate or export commands. Source identity and controls stayed unchanged. All 57 baseline and 59 candidate owned process members closed; none remained active or required termination. Bindings stayed unchanged.
- Independent static review accepted the bounded production change and native adapter. Actual-image and final evidence review are recorded in the private cycle notes.

The first native adapter omitted Enter's generated carriage return. It recorded key events without activating Retry and stopped before a product result. That failed attempt remains preserved. A separately reviewed adapter corrected only the key fields and failed-attempt accounting. It did not relax product assertions or resource guards.

## Limits

These native checks use installed headless Chromium at 420 CSS pixels, with disclosed side-panel capability, initial lookup failure and delayed response simulations. They do not establish natural failure frequency, the owner's current loaded extension, screen-reader speech, comprehension, or full WCAG conformance. The current owner-browser attempt failed in CUA input geometry before toolbar or Scan; it did not establish an extension failure.

The existing Google AI conversation reviewed the design after its page became responsive. Its comments remain untrusted review input. Button removal/body focus and keyboard scrolling are already covered. Its Escape suggestion does not identify an existing dismissal action in this flow and is not treated as a proven defect. Assistive-technology attention remains an open evaluation limit.

Build: `cv-656fb647b9b3d0cd`. The verified candidate evidence is [verified-candidate.json](evidence/goal-cycle-92/verified-candidate.json). Exact-source CI46931918489 passed all21steps with no annotations. Runtime source34637340fa12e6705a2c098c95c0600f39241cf9 is deployed Ready at the existing alias. Local and public gates each passed40files/8routes/3expected404s/2current-C91 financial flows, with all7owned members closed and inputs unchanged. See [release evidence](evidence/goal-cycle-92/release.json). C90 media remains unchanged. Public video hosting and final submission remain pending separate authorization.
