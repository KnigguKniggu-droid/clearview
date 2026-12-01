# Cycle 26 — recoverable setup navigation

The installation guide told people to refresh its instructions, but Reload returned to Medical Bill. The guide existed only in React state. ClearView now records workspace, installation and report views in the address. Setup survives Reload and direct links. Back and Forward follow visited views. Reset, scenario selection and successful report import use the same transition helper.

Only the view name enters the address. Imported reports and financial selections are not persisted. A reloaded report view presents the existing local file picker and workspace recovery control. Recognized standalone sample URLs retain precedence. Unrelated query parameters survive view changes. Unknown view values fall back to the workspace.

Native fragment history needs different handling from a view change. A reproduced regression cleared page feedback when Back followed the skip link. Same-view history now cancels stale file work without clearing feedback, repair ownership or focus. Full view changes retain the existing session cleanup. Delayed imports cannot override newer navigation.

## Evidence

The initial focused suite reproduced eight failures. Eleven final navigation regressions pass, including direct links, Reload, Back/Forward, duplicate history prevention, reset, report import, unknown routes, standalone precedence and delayed imports. Root's native in-app browser independently confirmed route persistence, destination focus and empty-report recovery. A further native Apply → skip link → Back → Restore flow preserved the checked paid add-on, retained Restore and restored all captured role/style/tabindex/checked properties exactly. These are prototype browser observations, not owner-installed extension or human assistive-technology results.

Independent review inspected the final source and test hashes. It found no remaining concrete blocker in scope. Final integrated results and deployment identity are recorded in [current release](CURRENT_RELEASE.md).

## Visual, audio and research decisions

The same Google AI Mode conversation reviewed an actual guide capture and measured outcomes. Root corrected two unsupported claims: the screenshot did not prove Reload behavior, and scenario buttons were not selected while setup was active. The current empty-report screen already offers recovery. No redesign was justified by those claims.

[W3C Focus Order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) concerns meaningful sequential order; it does not mandate heading focus for every navigation. [W3C clear-label guidance](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o4p06-clear-labels/) supports familiar visible labels and still requires user testing to establish usability. AI critique is review input, not proof.

A separate reel-method audit inspected 20 source frames and the bound Liam waveform around the 86.20-second Review cut. Eighteen available continuation frames add no new observed action. Delaying the cut to 86.50 seconds would reduce Review exposure from 1.50 to 1.20 seconds and still precede the measured quiet interval. The existing cut is retained. No movie or narration edit was justified. The accepted 121.4-second 1080p60 film and Liam remain unchanged. Cycle 25's improved private caption comparison remains available separately.

Human listening, comprehension, assistive-technology speech and full WCAG conformance remain UNKNOWN. Public movie hosting and final Devpost submission remain pending separate authorization and eligibility confirmation. The improvement goal remains active.
