# Cycle 24 — reveal the right browser window

ClearView now brings the bound source window forward after explicit **Find on Page**. Reopening an existing fallback inspector brings that inspector window forward. The helpers match this behavior. The Warm Civic Daylight design, explicit financial opt-in and repair ownership rules remain in place.

Attention changes cancel reveal commands that have not been dispatched. A successful Locate remains successful if the browser cannot reveal its window. The report and Restore remain available. Navigation detected during activation marks the source report stale. A failed activation or reveal retains the verified inspector instead of creating duplicates. Already-dispatched Chrome commands cannot be withdrawn.

## Evidence

Actual tabs.move tests used isolated unpacked Chromium, fictional localhost pages and a real toolbar grant. Ordinary side panels reset to the remaining active tab when the source leaves their window. Returning the source and rescanning recovered Restore. A source-bound fallback retained its source across movement. Movement alone issued no page command. Default repairs preserved the monthly membership. Restore returned the exact captured properties.

Headless Chromium reported two windows focused simultaneously. Its initial cached-reopen pass was therefore inconclusive. The headed baseline reproduced both reveal failures with an exactly-one-focused-window criterion. The final headed run passed all 23 checks. This does not establish behavior in the owner's installed Google Chrome or with assistive technology.

Independent review found a duplicate-inspector path and attention movement forgotten during a pending sidePanel.open call. Three regressions reproduced these before correction. The side-panel tests also cover canceled attention, source navigation, mismatched identity, absent/rejected/timed-out window APIs and normal-panel behavior.

Final local verification: 522 tests (240 analyzer, 52 reporting, 201 extension, 29 deployment), lint, types and build; 84 local browser tests; 53 extension runtime, 39 fallback and 23 headed window-movement checks. Production results and exact runtime are in [current release](CURRENT_RELEASE.md). [Window-movement evidence](evidence/extension-window-movement-cycle24.json) records focused windows, source-state hashes and command targets. Run `npm run test:extension-windows` with a desktop session for this headed check. It creates a fresh test profile and does not use an owner profile.

## Visual, research and media audit

The existing Google AI Mode conversation reviewed the measured failure, corrected results and actual source/inspector screenshots. Root reviewed both captures. The concrete copy issue was the outdated instruction to manually select the source tab; the new helper says Find on Page brings its tab forward when possible. No additional visible blocker was identified in these captures. Model advice is not evidence of correctness or comprehension.

The implementation follows Chrome's distinction between [active tabs](https://developer.chrome.com/docs/extensions/reference/api/tabs#method-update) and [focused windows](https://developer.chrome.com/docs/extensions/reference/api/windows#method-update). [WAI-ARIA focus guidance](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/) informs predictability, not the exact asynchronous policy.

A separate reel-method audit found seven of 37 accepted captions below the installed workflow's 0.30 seconds per displayed word guideline. All 37 still meet the existing 20 cps / 42-character-line / no-overlap checks. Six timing-only adjustments fit without new picture-cut crossings. A private SRT/VTT candidate and deterministic validation are ready; all 37 texts and wraps remain exact. Cue 4needs a broader decision. The candidate has not replaced the accepted player or film. The guideline is a house criterion, not a WCAG result.

The accepted cycle 22 film remains 121.4 seconds, 1080p60, with Liam unchanged. Human listening, continuous perceptual playback, caption comprehension, screen-reader speech, native docked-panel zoom and owner-installed final operation remain UNKNOWN. Public video hosting and final Devpost submission remain pending separate authorization and eligibility confirmation. The overall goal remains active.
