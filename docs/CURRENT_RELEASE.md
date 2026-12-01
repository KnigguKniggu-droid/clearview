# Current verified release — December 1, 2026

ClearView now recognizes supported image-based control names and form labels, excludes plaintext-only editable text from findings and prices, and refuses an old finding's source action when its element or name changes. The recovery panel labels previous results and requests a fresh scan. Warm Civic Daylight, financial opt-in, source binding and conflict-aware Restore remain intact.

- [Live app](https://clearview-brown.vercel.app/). Deployment `dpl_HmBgiVvPR51DjGwXfUd4PzNWdqqr` is READY.
- Runtime source: [3077852](https://github.com/KnigguKniggu-droid/clearview/commit/3077852ec9ef206d8c872a834adb31e360f62488).
- Verification: **745 unit/deployment tests**, lint, types and build; **102 local and 102 production web tests**; **235 actual extension checks** across six bounded suites.
- Actual browser accessibility comparisons passed **26 name cases and six form-label cases**. These are controlled fixtures, not a live-site accuracy rate or full AccName implementation.
- Local/public release checks passed **41 byte-matched files**, eight routes, three missing-resource 404s and two previous/current explicit-opt-in Apply/Restore flows.
- [Runtime CI 46685301383](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46685301383) completed **SUCCESS** on the exact runtime above.

See [Cycle 43](GOAL_CYCLE_43.md), [Cycle 44](GOAL_CYCLE_44.md), [actual stale recovery](evidence/cycle43/extension-stale-panel.png) and [publication evidence](evidence/cycle43/publication.json). The current public project brief retains the truthful December 1 captures and their original build caption.

The separate [Cycle45 public-site audit](GOAL_CYCLE_45.md) passed applicable checks on five pages. Wikipedia Locate now succeeded. Best Buy rendered but missed the navigation readiness deadline, so no scan ran there and the matrix remains **INCOMPLETE**. Finding counts are not certified defects; changing public content prevents a causal before/after accuracy claim.

The native public install guide shows **cv-b7ccd4161985d657** and its matching addressed download. Existing unpacked installations need updated files, extension Reload and inspected-page refresh. No permissions expanded. Next staging predecessor: `work/vercel-goal-cycle-43`.

Extension payload SHA-256: `b7ccd4161985d657c7166db8278c00410b6de2cf7017fe2baff1f791f380a305`. Public ZIP: 460360 bytes, SHA-256 `afdea5c223ca0206d425704aaa0d6fc1ff3344d1c6354b69c541af4c05d2fee3`.

The same Google AI conversation proposed testing changes to external label references. Both measured text and image-alt cases rejected stale Locate, then recovered after explicit Rescan. Google also reviewed the actual recovery screenshot and reported no visible misleading state or clipping. Root independently inspected it. A model's pixel-based claims about exact CSS size or document overflow are not measurements and are not adopted.

Earlier failures remain recorded: Cycle42's obsolete screenshot assertion and first-reference-panel timeout, and Cycle43's accepted stale name before the fix. The reference harness now waits for its installed toolbar listener; the earlier CI timeout's cause remains UNKNOWN. No failed workflow was silently retried.

The accepted **121.4-second Liam 1080p60 film** remains unchanged. Previous encoded-frame and private-player checks remain bound to their artifacts; this release makes no new listening-quality claim.

This is bounded prototype evidence. Complex price layouts, unscanned shadow roots/frames, the incomplete public-site matrix, native fullscreen cause, owner-installed operation, human listening/comprehension/AT speech and whole-WCAG conformance remain unresolved or UNKNOWN. Public video hosting and final submission require separate authorization and eligibility confirmation. Owner-browser access denials remain binding. The [continuous audit plan](CONTINUOUS_AUDIT_PLAN.md) and goal remain active.
