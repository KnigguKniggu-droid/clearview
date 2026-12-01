# Current verified release — December 1, 2026

ClearView's recovery instructions and technical-score explanations now use 16px text. These paragraphs previously used 14px. The update preserves Warm Civic Daylight, explicit financial opt-in, source binding and conflict-aware Restore. All application and extension JavaScript bytes match the previous release.

- [Live app](https://clearview-brown.vercel.app/). Deployment `dpl_5jzUt2AHPdRXmqdVH8jkp8iMPVDS` is READY.
- Runtime source: [0b6b646](https://github.com/KnigguKniggu-droid/clearview/commit/0b6b646e746852a76fadab8ef5c8353e9369236c).
- Verification: **745 unit/deployment tests**, lint, types and build; **102 local and 102 production web tests**; **25 focused interface checks**.
- Tested extension widths: 320/420 px. Tested web widths: 320/390 px. Corrected paragraphs measure 16 px. Minimum sampled text contrast is 7.5966:1. Sampled controls meet 44 px height. No document horizontal overflow appeared.
- Local/public release checks passed **42 byte-matched files**, eight routes, three missing-resource 404s and two previous/current explicit-opt-in Apply/Restore flows.
- [Runtime CI 46690011196](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46690011196) completed **SUCCESS** on the exact runtime above.

See [Cycle47](GOAL_CYCLE_47.md), [actual guidance capture](evidence/cycle47/extension-guidance-320.png), [technical explanation capture](evidence/cycle47/web-technical-disclosure-320.png) and [publication evidence](evidence/cycle47/publication.json). The independent worker, root and same Google AI conversation reviewed the actual narrow-panel image. Model critique is review input; computed style and browser evidence support the measurements.

The native public install guide shows **cv-8fe80dd4e808f264** and its matching download. Existing unpacked installations need updated files, extension Reload and inspected-page refresh. No permissions expanded. Extension payload SHA-256: `8fe80dd4e808f264d539a765308b734f5af53afcee7e524c7f8ae236efef5ffd`. Public ZIP: 460359 bytes, SHA-256 `e9688d1ce513f22c84c3642e759aff75e37bb7aa7576697c9541827077b64398`. Next staging predecessor: `work/vercel-goal-cycle-47`.

The previous [naming/stale-source](GOAL_CYCLE_43.md) and [editable-text](GOAL_CYCLE_44.md) corrections remain. Their original finite browser evidence is preserved; it is not relabeled as a fresh rerun. The separate [six-site audit](GOAL_CYCLE_45.md) remains historically **INCOMPLETE**. Later Best Buy diagnosis reached Scan but did not record a scan request; its specific cause remains unproven. A controlled local fixture reproduced a default script-injection wait that reaches the 15-second timeout. Explicit keyboard Rescan worked after the resource finished. This release does not fix that wait.

The accepted **121.4-second Liam 1080p60 film** remains unchanged. Existing final-film action/caption samples remain coherent. A native private-player check again showed a blank picture despite `readyState: 4` and no media error. One reload restored the picture. Short sampled playback then matched the review/Apply captions. The cause remains UNKNOWN. This does not establish a defective encoded film or a completed listening review.

These are bounded prototype results, not whole-WCAG conformance or guarantees about real financial liability. Complex price layouts, unscanned shadow roots/frames, owner-installed operation, human listening/comprehension/AT speech and full-film perceptual playback remain unresolved or UNKNOWN. Public film hosting and final submission remain pending separate authorization and eligibility confirmation. Owner-browser access denials remain binding. The [continuous audit plan](CONTINUOUS_AUDIT_PLAN.md) and goal remain active.
