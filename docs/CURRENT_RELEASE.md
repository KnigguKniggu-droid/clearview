# Current verified release — December 1, 2026

This record supersedes earlier release summaries. The [continuous audit plan](CONTINUOUS_AUDIT_PLAN.md) covers interface, visual, audio, functional, accessibility, research and delivery work.

- Runtime: [c2037147ab37c2154457b7196d0d918999655468](https://github.com/KnigguKniggu-droid/clearview/commit/c2037147ab37c2154457b7196d0d918999655468).
- [Live app](https://clearview-brown.vercel.app/). Vercel `dpl_AmeGjzCPkGSu6EJLLwezWfdUeXkh` is Ready.
- Previous prices stay visible as source evidence but no longer inflate current totals. A crossed-out $99/month beside a current $55/month now contributes $55, with the $99 listed separately and explained. This is not a verified bill or cancellation claim.
- Verification: **637 unit/deployment tests**, lint, types and builds; **100 local and 100 production web tests**; **37 actual docked-panel reference-price checks**; **35 changing-page extension checks**. All 319 analyzer tests pass; line coverage is 97.80% and branch coverage is 95.38%.
- Local/public release checks: **38 byte-matched files**, eight routes, three missing-resource 404s and two previous/current explicit-opt-in Apply/Restore flows.
- [Runtime CI 46658708581](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46658708581) completed **SUCCESS**, including the new reference-price regression and the existing actual-zoom checks.

The native public guide shows build `cv-4c34b80f0193da67` and its matching addressed download. Existing unpacked installations need updated files, an extension reload and an inspected-page refresh. No permissions expanded. Next staging predecessor: `work/vercel-goal-cycle-34`.

Extension payload SHA-256: `4c34b80f0193da674a5350cb5f4bd6ce68eeb8c6952556f6c8a3910a19593b1b`. Public ZIP: 458257 bytes, SHA-256 `4b2abed8db3fdb92dff267d9ca314a3dfeeff6921ee0b517ee3f020a6cdb6e4a`.

See [cycle 34](GOAL_CYCLE_34.md), [reference-price evidence](evidence/cycle34/reference-prices.json) and [publication evidence](evidence/cycle34/publication.json). The earlier [actual zoom evidence](GOAL_CYCLE_32.md) remains bound to its tested build. This release changes extraction, not typography; it does not relabel the earlier zoom checks as fresh measurements. Docked-panel and popup zoom remain UNKNOWN.

The separate [cycle 33 private player](GOAL_CYCLE_33.md) now returns from the transcript to the video and reveals fullscreen failure feedback without taking focus. Its 28 focused browser assertions and 49 existing controller/server tests pass. Original players, captions and the accepted 121.4-second Liam 1080p60 film remain unchanged.

The same Google AI conversation reviewed actual comparisons. Its claims were checked against local evidence; it mislabeled a 400% player comparison as 100%. Model advice is not verification or comprehension evidence.

Fullscreen rejection remains unresolved. Split-token prices and open-shadow/frame scan coverage remain separate leads. Human listening, comprehension, AT speech, owner-installed final behavior and whole-WCAG conformance remain UNKNOWN. Owner Chrome access denial and the native-window URL-verification denial remain binding. Public movie hosting and final submission require separate authorization and eligibility confirmation. The goal remains active.
