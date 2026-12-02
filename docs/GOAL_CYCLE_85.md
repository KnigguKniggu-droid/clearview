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

## Release closure — 2 December 2026

This section supersedes only the earlier publication-pending status. The candidate evidence above remains the original verification record. Source `549f88a8421405c6ced02690aa0e6ffe02a37b71` and build `cv-ee0bbceab82da282` are now deployed and passed the bounded public release gate. Exact CI run `46893752793` completed successfully with all 21 steps.

The stage and archive checks passed. The source archive contains 1,486 files and 102,081,653 bytes; SHA-256 `db13d5a0d9fef7ded12de2818102c82faee7d68e9d89d77d09cdd25b2799a6c7`. The local extension archive is 462,271 bytes with SHA-256 `05d8d11fb1c863337d54a8297d91d24537aaf1b493ca12da6dcfff479e5575f5`. The public download remains 465,373 bytes with SHA-256 `d484ef65eb1c7131a9f36dc0951599b4f0ad0558ab82650274efb36b52f28e1d`. These ZIP containers differ; their 25 extracted extension payloads match the tested distribution. The source archive binds the committed runtime source, not this later documentation append.

The saved Vercel inspection reports deployment `dpl_8SGDkRWoaAiJhqPMxFrx61eBjrko` Ready at [the immutable deployment](https://clearview-i3vfffn0j-kartikeya-lathi.vercel.app), with [the production alias](https://clearview-brown.vercel.app). Deployment exited 0.

The local gate and the final public gate each passed 40 files, 8 routes, 3 missing-resource checks and 2 current/C84 predecessor interaction cases. The 40 files comprise 39 current files and one retained predecessor download. Both cases verified default-off financial proposals, explicit selection before Apply, no source change from opening Review or selecting a proposal, and exact captured source restoration. They recorded no console or resource failures.

The first public attempt stopped before child launch because available RAM was 2,648,997,888 bytes, below the unchanged 4 GiB admission floor. It was a resource admission failure, not a product failure. A separate 40-file HTTP-only check then passed; it did not test interaction or replace the public gate. Both records remain preserved.

After natural memory recovery, the same frozen public gate passed at `2026-12-02T15:31:55.325245Z`. All 113 payload and 7 dependency hashes still matched, and HEAD remained unchanged. All seven owned Windows Job members were observed and closed with exit 0; none remained active or was terminated. Browser closure and empty cleanup errors are recorded. No local server was started for the public HTTPS origin. Minimum available RAM was 4,762,234,880 bytes; maximum sampled owned RSS was 576,753,664 bytes. Remote offload was not used.

This verifies the named release and one selected predecessor in isolated automated Chromium. It does not extend the earlier owner-browser, assistive-technology, conformance or media claims. The sanitized [release evidence](evidence/goal-cycle-85/release-verification.json) has SHA-256 `31c3cd7ac700065aaa53586ff16807d78a02ad6d732244604a6b100fdb9cfd43`.
