# Current verified release — December 1, 2026

This record supersedes earlier release summaries. The [continuous audit plan](CONTINUOUS_AUDIT_PLAN.md) covers interface, visual, audio, functional, accessibility, research and delivery work.

- Runtime: [ea55bac10006d17b842d940271ad281c5aff4e3c](https://github.com/KnigguKniggu-droid/clearview/commit/ea55bac10006d17b842d940271ad281c5aff4e3c).
- [Live app](https://clearview-brown.vercel.app/). Vercel `dpl_C5eoTTYmAwfzHomKRVC2KxNYJ4yt` is Ready.
- Supported split currency/digit/cadence markup now contributes the visible amount once and keeps its original source. Fully clipped duplicates and editable content do not become current charges. Previous and future amounts retain their separate explanations. This is not a verified bill.
- Verification: **680 unit/deployment tests**, lint, types and builds; **100 local and 100 production web tests**; **70 actual docked-panel fragment checks**, **37 reference-price checks**, **30 price-choice checks** and **35 changing-page checks**. All 362 analyzer tests pass; coverage is 98.25% lines and 95.14% branches.
- Local/public release checks: **38 byte-matched files**, eight routes, three missing-resource 404s and two previous/current explicit-opt-in Apply/Restore flows.
- [Source verification CI 46664757693](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46664757693) completed **SUCCESS**, including the new fragment regression and existing zoom checks. Verified source: `19bc7941ec446a4eab9c9237175ffb347d8719ac`. Deployed application files remain the runtime above.

The first runtime CI46662982779 failed before its first scan while waiting for a side panel. The test triggered the toolbar without first awaiting the real extension worker and its action listener. A probe demonstrated that extension enumeration can precede readiness. The corrected harness waits for both and retains every behavioral assertion. The failing runner evidence is preserved. This does not establish the precise cause of that runner's scheduling.

The native public guide shows build `cv-e44d29409201eac2` and its matching addressed download. Existing unpacked installations need updated files, an extension reload and an inspected-page refresh. No permissions expanded. Next staging predecessor: `work/vercel-goal-cycle-35`.

Extension payload SHA-256: `e44d29409201eac213a77c2d92219d19f078c10d0d578d6eb4eccbdc246ee002`. Public ZIP: 460012 bytes, SHA-256 `9a7c9c2babd800262cc4eab5b5bcf58530711102af0964aac447b3a439da225c`.

See [cycle 35](GOAL_CYCLE_35.md), [fragment evidence](evidence/cycle35/receipt.json) and [publication evidence](evidence/cycle35/publication.json). Source/export limitations now state that checks do not enter shadow roots or embedded frames. This corrects the disclosure without expanding traversal or permissions. The earlier [zoom evidence](GOAL_CYCLE_32.md) remains bound to its tested build; docked-panel and popup zoom remain UNKNOWN.

The separate [cycle 33 private player](GOAL_CYCLE_33.md) returns from the transcript to the video and reveals fullscreen failure feedback without taking focus. Its 28 focused browser assertions and 49 existing controller/server tests pass. Original players, captions and the accepted 121.4-second Liam 1080p60 film remain unchanged.

The same Google AI conversation reviewed the actual comparison. Its initial advice conflated `aria-hidden` with visual hiding and treated phrasing content as sufficient join authority. Those suggestions were rejected and corrected against primary sources. Its final visual review reported no concrete blocker. Model advice does not establish correctness or comprehension.

Complex price layouts and clipping remain outside this bounded collector. Fullscreen rejection remains unresolved. Human listening, comprehension, AT speech, owner-installed final behavior and whole-WCAG conformance remain UNKNOWN. Owner Chrome access denial and the native-window URL-verification denial remain binding. Public movie hosting and final submission require separate authorization and eligibility confirmation. The goal remains active.
