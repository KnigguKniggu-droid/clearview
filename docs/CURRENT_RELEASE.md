# Current verified release — December 1, 2026

This record supersedes earlier release summaries. The [continuous audit plan](CONTINUOUS_AUDIT_PLAN.md) covers interface, visual, audio, functional, accessibility, research and delivery work.

- Runtime: [7b22280cab45bd620cfdd0e891f3ac1c99b10fa4](https://github.com/KnigguKniggu-droid/clearview/commit/7b22280cab45bd620cfdd0e891f3ac1c99b10fa4).
- [Live app](https://clearview-brown.vercel.app/). Vercel `dpl_3nQiBsa7EzaoMUvbgiskr6ZXRiMY` is Ready.
- Findings now use qualified issue labels. “No issues found in these checks” can appear beside identified charges without implying that no charges were found. Financial totals, source binding, financial opt-in and conflict-aware Restore remain unchanged.
- Verification: **685 unit/deployment tests**, lint, types and builds; **102 local and 102 production web tests**; **166 actual extension checks** across five suites.
- Local/public release checks: **38 byte-matched files**, eight routes, three missing-resource 404s and two previous/current explicit-opt-in Apply/Restore flows.
- [Runtime CI 46673379332](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46673379332) completed **SUCCESS** on the exact runtime above.

All four focused native reports match the baseline after removing only timestamps. The 360px panel has no horizontal overflow; measured source and filter targets meet 44px. See [cycle38](GOAL_CYCLE_38.md), [actual before/after](evidence/cycle38/issue-counts-before-after.jpg), [native evidence](evidence/cycle38/native-checks.json) and [publication evidence](evidence/cycle38/publication.json).

The native public guide shows build `cv-861638a01939fd3a` and its matching addressed download. Existing unpacked installations need updated files, an extension reload and an inspected-page refresh. No permissions expanded. Next staging predecessor: `work/vercel-goal-cycle-38`.

Extension payload SHA-256: `861638a01939fd3a3016ff47069c3e1366f9adfd7f9b6dd045375637d406bc13`. Public ZIP: 460070 bytes, SHA-256 `9fdb6d0e4e997dd1c1d3321cf855e5cd1bb41d716961d0a73963b8d50b4cd2e7`.

The [cycle36 performance measurements](GOAL_CYCLE_36.md) remain tied to that build. Cycle37 captured pending feedback before scan completion in the actual docked panel; it did not establish physical display timing or human perception. No scheduling change was made.

The same Google AI conversation reviewed the actual comparison. Its reading/control-only label suggestion was rejected because findings also cover financial choices and fees. Its subsequent image review found no visible contradiction or clipping. Model review does not establish correctness or comprehension.

Warm Civic Daylight and the accepted 121.4-second Liam 1080p60 film remain unchanged. The [cycle33 private player recovery](GOAL_CYCLE_33.md) and [cycle35 encoded opening review](evidence/cycle35/media-review.json) remain tied to their tested artifacts. No new listening-quality claim is made.

The initial Cycle38 verification failed on one obsolete test expectation. The corrected assertion and final full pass are recorded. Initial web-locator and native Enter-dispatch mistakes are preserved as test-method failures. Historical CI infrastructure and startup failures remain recorded in their cycle evidence.

Complex price layouts and clipping remain outside the bounded collector. Shadow roots and frames remain unscanned. Native fullscreen cause, human listening, comprehension, AT speech, owner-installed behavior and whole-WCAG conformance remain UNKNOWN. Owner Chrome and native-window access denials remain binding. Public film hosting and final submission require separate authorization and eligibility confirmation. The goal remains active.
