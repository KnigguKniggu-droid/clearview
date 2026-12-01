# Cycle 36 â€” reduce repeated price visibility checks

Large pages with prices split across inline elements require substantial synchronous work. This update reuses the result of an elementâ€™s visibility and clipping checks only during the read-only price collector. It discards those results before source IDs are assigned and before later classification. The UI, financial choices, source binding and Restore behavior stay unchanged.

## Evidence

The baseline is the complete, correct parser at `3de17e4c3051de0ac0a6b80bc75aa11d5ef68cee`. The old parser that omitted split prices is not a valid performance alternative. A CPU profile and separate call-count probes found repeated visibility work. Instrumented phase times overlap and include probe overhead; they are not added together. Computed-style reads are not automatically described as forced layout.

Two uninstrumented batches used identical synthetic fixtures, fresh DOMs, two warmups and five measured invocations per version. Baseline/candidate order alternated. The [performance evidence](evidence/cycle36/performance.json) includes every paired timing and range.

| Operation, 1,000 split-price rows | Batch 1 median | Batch 2 median |
|---|---:|---:|
| Extraction | 446.1 â†’ 423.9 ms | 455.1 â†’ 427.1 ms |
| Full scan | 830.3 â†’ 675.5 ms | 780.8 â†’ 702.1 ms |

Eight of ten paired extraction samples improved. All 224 operations preserved complete financial fields and cited original nodes. Ranges overlap. Plain 1,000-row extraction regressed 4.9 ms in the first batch and improved in the second. Full-scan changes exceed extraction changes, so the entire difference cannot be attributed to this optimization. These results do not establish a universal speed percentage, INP, tail latency, low-end-device performance or perceived responsiveness. The large fixture still takes roughly 0.7 seconds.

## Correctness

All 365 analyzer tests pass with 98.27% line and 95.18% branch coverage. Three new boundary tests also pass on the baseline. They verify fresh visibility on later calls, changed ancestor clipping, and a real custom-element callback that changes later price opacity when a source ID is assigned. The later classification still sees that changed opacity. This performance change does not require an invented failing correctness baseline.

An independent browser holdout passes 26/26 checks across five stages. It compares complete semantic reports, ordering and original source nodes. It includes current/future/previous prices, checked and unchecked choices, clipped copies, visible aria-hidden content and editable boundaries. Host edits are reflected on the next scan. Only explicitly selected choice A changes during Apply. Restore and event counts match the baseline. No choice events occur before Apply. Independent static review found no introduced blocker within this cache boundary.

Full verification passes 683 unit/deployment tests, lint, types and builds. The frozen extension passes 172 actual docked-panel checks: 70 fragmented-price, 37 reference-price, 30 choice-association and 35 changing-page checks. [Extension evidence](evidence/cycle36/extension.json) records exact receipt hashes. All 100 local web checks also pass. All 100 production web checks also pass. Local/public release checks pass 38 files, eight routes, three missing-resource 404s and two previous/current flows. Exact runtime CI passes. See [current release](CURRENT_RELEASE.md) for deployment identity and [publication evidence](evidence/cycle36/publication.json).

## Review and limits

The existing Google AI Mode conversation, `etcMa4HAC72mmtkPnLLmiAQ`, proposed a mid-pass MutationObserver/slot adversary. The native collector has no writes, event dispatch, callback or await. [DOM mutation observers](https://dom.spec.whatwg.org/#mutation-observers) queue notifications as microtasks; [HTML script cleanup](https://html.spec.whatwg.org/multipage/webappapis.html#clean-up-after-running-script) runs a checkpoint when the execution stack empties. A normal observer does not interrupt this collector. Shadow roots, slots and generated content remain outside the scan scope. An arbitrary same-realm overridden getter is a separate unproven condition, not an observed production bug. The actual source-ID callback boundary is tested. Google advice is untrusted review input. The subsequent review found no concrete flaw in the bounded acceptance reasoning; it did not independently measure these results.

[Main-thread guidance](https://web.dev/articles/optimize-long-tasks/) supports further investigation of large-page work. Scheduling/yield changes need a separate consistency design; this release does not add them. Warm Civic Daylight, Liam narration and the accepted 1080p60 film remain unchanged. The prior encoded-frame audit found no new actionable visual issue; human listening, comprehension and whole-WCAG conformance remain UNKNOWN. Public video hosting and final submission remain pending separate authorization and eligibility confirmation.
