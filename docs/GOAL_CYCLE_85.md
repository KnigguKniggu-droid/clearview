# Cycle 85 — Clear recovery instructions before a scan

Candidate build `cv-ee0bbceab82da282` gives one recovery instruction when ClearView cannot reach its original page. It hides the generic no-report intro while an error is present and distinguishes pending lookup from readiness. This is verified candidate evidence. C84 remains the public release at this verification point.

## Change and safety

The bound lookup alert now says: “ClearView could not reach the original page. If it is still open, select Try finding page again. If you closed it, open a webpage and select the ClearView toolbar icon.” It names the actual control, makes closure conditional and does not imply that the page was already scanned. Retry does not reopen a closed tab.

While lookup is pending, the intro says “Finding a page…” and explains that Scan is not available yet. A main error hides the generic intro when there is no report, including existing unsupported-page and missing-access errors. The existing specific messages remain. Ready and busy instructions remain aligned with the explicit Scan control.

Only two display paths change. Source identity, lookup deadlines, focus, Retry, Help placement, permissions, financial defaults and Restore behavior remain unchanged. The implementation adds no active-tab fallback, automatic Scan or new source authority.

## Verification

The tests-only focused RED failed all 11 selected cases, with 214 unselected. After the source change, all 225 tests in both files passed: 215 sidepanel and 10 target-tab checks. Independent review corrected one stale intro expectation across the existing active/bound/popup PAGE_NOT_READY cases. Exact Scan/Help labels, command counts, authority and explicit retry assertions remain. V3 changed only that test expectation; its product bytes match V2.

The installed C84 baseline completed all four native cases and the actual 320px Retry. All four inherited focus checks passed. Its copy failed in all four cases: 14 of 21 copy/geometry checks failed. This was a copy RED, not a focus regression.

The candidate passed all four cases and all 21 copy/geometry checks in Playwright-installed headless Chromium with the actual unpacked extension. Source removal/navigation and input were real. The harness simulated only a side-panel capability rejection and controlled one exact real lookup invocation's latency. It preserved the API result or error.

The complete recovery paragraph and Retry button fit at 420px and 320px, before and after the actual Retry. Text measured 16px; the button measured 48px high. All measured text lines and button centers passed hit testing, with no horizontal overflow. At 320px the paragraph ends at y=695.46875 and Retry spans y=707.46875–755.46875 in a 900px viewport. No corrective test scrolling exposed this copy or the Retry control.

The trusted Retry called the same removed source ID, received the real lookup error and kept exact Retry focus. It made no active-tab query or additional Scan. All four cases preserved unchecked financial proposals, removed stale report/Review/Apply/export authority and recorded no source-field events. No Apply, Restore, Locate or export ran. Closed-tab DOM is unavailable after removal; the evidence preserves the last live snapshot and events. Navigation checks the actual new fictional document.

Independent review inspected all five baseline and all five candidate screenshots. Expanded Help remains the user's chosen focus content; these cases do not claim that the error is simultaneously visible below expanded Help. The 44 adapter/dependency bindings, 30 overlapping product-source entries and 25 distribution files all matched.

`npm run verify` exited 0: 594 analyzer, 59 reporting, 337 extension and 29 deployment checks passed, totaling 1,019. Lint, type checks, build and packaging passed. The browser and server closed. All 20 Windows Job members were inactive; 19 were observed and one short-lived individual OS peak remains UNKNOWN. The unchanged guard passed with no cleanup error. Maximum sampled owned RSS was 1,311,813,632 bytes; this is not a continuous peak claim.

## Scope and artifact

The original Google conversation supplied a duplication hypothesis. The task rejected its assumed prior Scan and incorrect Retry label. That discussion is reasoning context, not measured comprehension or product verification.

This evidence does not establish owner-profile Chrome behavior, physical-window focus, screen-reader speech, every viewport/zoom, broad WCAG/full AAA conformance or media quality. Transient rejection and timeout cases use component-test simulations rather than this closed-source native fixture. C85 publication remains pending.

Candidate download ZIP: 465,373 bytes, SHA-256 `d484ef65eb1c7131a9f36dc0951599b4f0ad0558ab82650274efb36b52f28e1d`. The sanitized [candidate evidence](evidence/goal-cycle-85/verified-candidate.json) has SHA-256 `7c8ea6e0f4df2747b33bb8c4088612d3c3c2a5d7b190ca24f59f83392591548b`. Baseline failures and earlier proposals remain preserved.
