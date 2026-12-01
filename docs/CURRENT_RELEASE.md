# Current verified release — December 1, 2026

This record supersedes earlier release summaries. The [continuous audit plan](CONTINUOUS_AUDIT_PLAN.md) covers interface, visual, audio, functional, accessibility, research and delivery work.

- Runtime: [8e56a9d138856d925d9c9f535ed90ce64f6b489c](https://github.com/KnigguKniggu-droid/clearview/commit/8e56a9d138856d925d9c9f535ed90ce64f6b489c).
- [Live app](https://clearview-brown.vercel.app/). Vercel `dpl_NnPzwHgm2vnCY6bcKL2toHc73E68` is Ready.
- Large amounts retain readable cents and complete billing suffixes. Typography scales with real browser zoom. Extreme values wrap between comma groups when user text spacing requires it. Exact source quotes, financial opt-in, source binding and conflict-aware Restore remain intact.
- Verification: **604 unit/deployment tests**, lint, types and builds; **100 local and 100 production browser tests**; **152 local and 152 production receipt-zoom checks**; **49 final extension amount/zoom checks**. Analyzer source did not change; prior coverage is not presented as a new local measurement.
- Local/public release checks: **39 byte-matched files**, eight routes, three missing-resource 404s and two previous/current explicit-opt-in Apply/Restore flows.
- [Runtime CI 46653446026](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46653446026) completed **SUCCESS**, including both new actual-zoom regressions. Two earlier API retrievals returned HTTP504; a later successful fetch confirmed the exact runtime result.

The native public guide shows build `cv-a5280861959aeb4b` and its matching addressed download. Existing unpacked installations need updated files, an extension reload and an inspected-page refresh. No permissions expanded. Next staging predecessor: `work/vercel-goal-cycle-32`.

Extension payload SHA-256: `a5280861959aeb4b4bcee86e1470421e54c132c7bf3bb0a5e3741869c7c25d11`. Public ZIP: 457821 bytes, SHA-256 `d558dcbf09dc3b25f8fbb3e24bacdce798bce6f4c001142b616717bc6ab38efe`.

Actual tab zoom was measured through Chrome's zoom API, with per-tab scope and real effective viewport dimensions. Web 400% was 316×238 CSS pixels; extension inspector 400% was 316×226. Docked-panel and popup zoom remain UNKNOWN. The 67 complete extension sample workflows passed on the intermediate typography build; later row-only changes received the final 49-check regression. These scopes are deliberately distinguished. See [cycle32](GOAL_CYCLE_32.md) and [publication evidence](evidence/cycle32/publication.json).

The same Google AI conversation reviewed actual amount comparisons and player frames. A suggested concern about a partly visible card was separated from ordinary vertical scrolling and tested keyboard navigation. Model advice is not verification or comprehension evidence.

The accepted film remains 121.4 seconds at 1080p60 with Liam and 37 captions. The private caption player passed its stated 200%/400% control checks. Native fullscreen failed at all tested zoom levels, and the native menu partly clipped at 400%; the causes and broader compatibility remain unresolved. Human listening, comprehension, AT speech, owner-installed final behavior and whole-WCAG conformance remain UNKNOWN. Owner Chrome access denial remains binding. Public movie hosting and final submission require separate authorization and eligibility confirmation. The goal remains active.
