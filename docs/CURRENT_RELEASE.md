# Current release — Cycle76 proposed field names

The [live ClearView app](https://clearview-brown.vercel.app/) serves source [f9fd86a](https://github.com/KnigguKniggu-droid/clearview/commit/f9fd86a5413370c0116d6d9ef3c347b02b948920). Deployment dpl_DBLfMpBCPRs99yYdytXdtQxpbL86 is Ready. The [immutable deployment](https://clearview-7cv0bw7ol-kartikeya-lathi.vercel.app) contains the same release. Publication used the existing authorization and Vercel session; no account change occurred.

## What changed

Both Review interfaces now show the exact proposed screen-reader name for a missing-label repair. The analyzer binds that name to its reviewed source context. If the source or displayed proposal changes, the old proposal cannot authorize a different name. A fresh scan and review can authorize the current proposal. Existing meaningful names, entered values, financial opt-in and conflict-aware Restore retain their existing behavior. Imported reports remain read-only.

The earlier report-title, source-location, download and keyboard-focus fixes remain. See [Cycle76](GOAL_CYCLE_76.md) and the [previous release report](GOAL_CYCLE_75.md).

## Verification boundary

- Local verification passed 926 unit/deployment tests, lint, types, build and packaging.
- Analyzer coverage passed: 98.56% statements/lines, 95.61% branches and 97.79% functions.
- All 117 built-app browser tests passed without retries or skips.
- The actual installed MV3 fixture passed 48 checks. Its stale Apply returned STALE_REPORT; fresh review applied exactly one label; Restore removed the owned label. Financial choices, entered value and source events were preserved.
- Independent review inspected three web and four extension screenshots. The 200-character proposal wrapped at 320px and 420px. These were renderer viewport sizes, not physical monitor or browser-zoom measurements.
- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46848707124) passed all 21 steps.
- Both stage and public verification passed 42 exact files, eight routes, three expected 404s, and current/C75-predecessor financial opt-in/Apply/exact Restore cases.

All three feature-specific public UI tests subsequently passed after memory recovered. They used the unchanged verified build and public entry assets, with zero retries, failures or skips. The owned job closed with zero active processes. The earlier prelaunch memory-admission failure is preserved as historical evidence; it launched no browser and was not a product failure. No resource limit changed.

See [label evidence](evidence/goal-cycle-76/label-preview-verification.json) and [public release verification](evidence/goal-cycle-76/release-verification.json). This is bounded automated evidence. Owner-installed Chrome behavior, arbitrary public sites, human screen-reader speech and whole-WCAG conformance remain outside these results. The earlier six-site matrix remains incomplete.

## Extension download

The [current download](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is **cv-e39ee5923ad01041**: **463,451 bytes**, SHA-256 `f7ff990bd0911ffd83aa50a63b2de09ccd5a741cd93a282836d6364341d3d4a5`. The archived extension ZIP can differ in container bytes while its 25-file payload matches the build exactly.

Downloading does not update an existing unpacked installation. Replace its files, select Reload in Chrome's extension page, then refresh the inspected page. No extension permission expanded. Scanning makes no page repair; financial changes remain explicit opt-in.

The next staging predecessor is the outer workspace's work/vercel-goal-cycle-76. Runtime source and the frozen source archive remain f9fd86a even if a later documentation-only commit records these results.

## Private demo and next work

The Cycle76 private full-film candidate adds the accepted wider medical applied-state shot. It is 121.4 seconds at 1920×1080 and 60fps, SHA-256 `0545b260580872c30ae92226e79a45e81fed6dc80fe6842cdfb969b03bb11e5f`. Full decoding, all 7,284 timestamps, color tags and independent review of 160 selected encoded images passed. All 5,692 Liam AAC packets and 83 captions remain unchanged. See [media evidence](evidence/goal-cycle-76/media-verification.json).

This film predates the new label-preview feature. It does not demonstrate that change. Output 60fps does not establish constant native 60fps or human playback comfort. Cycle77 produced a separate ten-second opening proof that brings genuine navigation and original bill amounts forward. Its 600 video frames, original audio prefix and 137 sampled images passed bounded checks. Mechanism v2 also passed 16 static composition proofs. Neither replaces the accepted full film. Known static holds, human listening, continuous playback and full-workflow acceptance remain open. See [Cycle77 evidence](GOAL_CYCLE_77.md).

The same Google AI conversation remains reserved while connector recovery is pending. Figma tool-call capacity remains unresolved. Public video hosting and final Devpost submission require separate authorization and eligibility confirmation. The goal remains active.
