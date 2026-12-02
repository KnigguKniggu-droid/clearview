# Cycle 84 — Preserve attention when the source disappears

Candidate build `cv-0ef6d6fc9817487c` restores focus after the bound source closes or navigates while Review owns focus. It respects a later user action and keeps Help before changing messages. This records a verified candidate, not a published release. C83 remains public at this verification point.

## Evidence and change

The previous source already removed the report, Review, Apply and export authority before the source lookup settled. It left focus on BODY after removing the focused Review control. The original component RED had 2 failures and 2 passes. The expanded RED had 4 failures and 10 passes, with 201 unrelated tests unselected. The extra failing positive cases covered zero-delta wheel input and lookup timeout; cancellation controls passed against the baseline.

The correction captures a separate focus intent before Review unmounts. It waits for enabled Retry after closure or Scan after navigation. It checks the lookup epoch, foreground state, current focus and cancellation before focusing. Later Help, blur, hidden state, nonzero wheel, scroll-key, Tab, pointer or source-switch activity cancels this intent. Explicit Retry behavior remains outside this narrow change. Source authority and financial consent rules remain intact.

The installed-runtime baseline also exposed a layout defect. Closed-Help retained exact SUMMARY focus but ended at y=920.46875–968.46875 in a 900-pixel viewport. Its pending y=740.078125–788.078125 measurement preceded the trusted click; the immediate pre-release record has no rectangle. The full displacement is not an isolated measurement of error height. Moving the unchanged Help disclosure directly after Scan removes the changing snapshots, errors, notices and intro content above it. This uses normal DOM order and adds no scripted scroll correction.

## Candidate verification

All 215 sidepanel tests passed. `npm run verify` exited 0: 594 analyzer, 59 reporting, 336 extension and 29 deployment checks passed, totaling 1,018. Lint, type checks, build and packaging passed.

The same four-case installed-extension adapter passed in Playwright-installed headless Chromium. Source removal/navigation and input were real. The harness simulated only the `sidePanel.open` rejection and controlled one real `tabs.get` invocation's latency; it preserved the real result or error.

| Case | Candidate result |
| --- | --- |
| Source closed; attention retained | Exact enabled Retry receives focus and is fully visible. |
| Source navigated; attention retained | Exact enabled Scan receives focus and is fully visible. |
| Source closed; user chose Help | The same Help summary keeps focus and remains fully visible at y=397.90625–445.90625. |
| Source navigated; user chose Help | The same Help summary keeps focus and remains fully visible at y=373.109375–421.109375. |

All four target centers passed hit testing. Each case sent only its initial Scan command. Financial proposals remained off; no Apply, Restore, Locate or export ran. The report, Review, Apply and export authority cleared before the held lookup completed. Source state matched before transition and no source-field events were observed. Closed-tab DOM is unavailable after removal; navigation checks use the actual new fictional document. Independent review inspected all four baseline and all four candidate screenshots.

All 41 adapter/dependency bindings, 29 product-source entries and 25 distribution files matched. Product entries overlap the adapter inventory. The browser and server closed. The Windows Job recorded 20 total members, zero active and zero terminated; 18 were observed and two short-lived individual OS peaks remain UNKNOWN. The unchanged resource guard passed without cleanup errors.

## Scope and artifact

This is not an owner-profile, physical-window, assistive-technology speech, all-width, broad WCAG or media verification. Native diversion covers Help; the other cancellation and timeout cases are component tests. No new publication is claimed here.

Candidate download ZIP: 465,325 bytes, SHA-256 `5f184247d76902a43f121ffb2833b1909984d9923b3e039d933b5ac2f6b9f0fc`. The sanitized [candidate evidence](evidence/goal-cycle-84/verified-candidate.json) has SHA-256 `dd8801998d560ab3470b6630b1a7e7ece631560f6f3c79f10555f9ffebdf2b41`. Original failures and intermediate proposals remain preserved in private evidence.
