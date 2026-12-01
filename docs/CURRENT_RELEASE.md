# Current verified release — December 1, 2026

This record supersedes earlier release summaries. The [continuous audit plan](CONTINUOUS_AUDIT_PLAN.md) covers interface, visual, audio, functional, accessibility, research and delivery work.

- Runtime: [2e151bf6cfbd76c358e4100b420bfbc89558b0f8](https://github.com/KnigguKniggu-droid/clearview/commit/2e151bf6cfbd76c358e4100b420bfbc89558b0f8).
- [Live app](https://clearview-brown.vercel.app/). Vercel `dpl_GedkATdMx1Hx5s8QNrwnvTJyXKPr` is Ready.
- Price collection reuses exact-element visibility and clipping results within one read-only pass. Later classification and later scans read current state. Source binding, financial opt-in and conflict-aware Restore remain intact.
- Verification: **683 unit/deployment tests**, lint, types and builds; **365 analyzer tests** with **98.27% line / 95.18% branch coverage**; **100 local and 100 production web tests**; **172 actual extension checks**; **26 independent full-report/source/repair holdout checks**.
- Local/public release checks: **38 byte-matched files**, eight routes, three missing-resource 404s and two previous/current explicit-opt-in Apply/Restore flows.
- [Runtime CI 46668715152](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46668715152) completed **SUCCESS** on the exact runtime above.

Two synthetic timing batches measured split 1,000-row extraction medians of 446.1→423.9 ms and 455.1→427.1 ms. All 224 warmup/measured outcomes preserved financial/source digests. Ranges overlap; one plain 1,000-row extraction batch regressed 4.9 ms. Full-scan deltas exceed extractor deltas and cannot be attributed entirely to the cache. The large fixture still takes roughly 0.7 seconds. This is not a universal speedup, INP or human-latency result. See [cycle36](GOAL_CYCLE_36.md), [timing evidence](evidence/cycle36/performance.json), [extension checks](evidence/cycle36/extension.json) and [publication evidence](evidence/cycle36/publication.json).

The native public guide shows build `cv-91d9823c622474b7` and its matching addressed download. Existing unpacked installations need updated files, an extension reload and an inspected-page refresh. No permissions expanded. Next staging predecessor: `work/vercel-goal-cycle-36`.

Extension payload SHA-256: `91d9823c622474b79ea96eba139dfa16ec7398e7bc0fcca79695c674ef9f7781`. Public ZIP: 460045 bytes, SHA-256 `83779ace0851603d9bc29a28be646d6de65a0c439f39aff68cdd14ddc4b6260a`.

Warm Civic Daylight and the accepted 121.4-second Liam 1080p60 film remain unchanged. The [cycle33 private player recovery](GOAL_CYCLE_33.md) and [cycle35 encoded opening review](evidence/cycle35/media-review.json) remain bound to their prior tested artifacts. Signal or frame checks do not establish human listening quality.

The same Google AI conversation reviewed the measured evidence. Its proposed normal MutationObserver interruption inside the synchronous read-only collector was rejected against the platform execution model. The actual source-ID custom-element callback boundary is tested. Its subsequent review found no concrete acceptance flaw; model review does not establish correctness.

The prior final source CI46666005975 first failed during Ubuntu font dependency downloads before browser tests. Attempt2 completed SUCCESS on the same source; both the infrastructure failure and retry are preserved privately; it does not replace the exact runtime CI result above. Previous first-panel timeout46662982779 and its corrected successful source run46664757693 also remain recorded.

Complex price layouts and clipping remain outside the bounded collector. Shadow roots and frames remain unscanned. Native fullscreen cause, human listening, comprehension, AT speech, owner-installed behavior and whole-WCAG conformance remain UNKNOWN. Owner Chrome and native-window access denials remain binding. Public film hosting and final submission require separate authorization and eligibility confirmation. The goal remains active.
