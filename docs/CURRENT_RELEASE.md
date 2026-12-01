# Current verified release

Updated December 1, 2026 UTC. This supersedes earlier release summaries.

The active [continuous audit plan](CONTINUOUS_AUDIT_PLAN.md) covers interface, visual, audio, functional, accessibility, research and delivery reviews.

- Runtime: [2cd18c2ef55c6484e53767ea311637618d100f06](https://github.com/KnigguKniggu-droid/clearview/commit/2cd18c2ef55c6484e53767ea311637618d100f06).
- [Live app](https://clearview-brown.vercel.app/). Vercel `dpl_FYUREwG6fiAJiNcSBsSUUG8zsgco` is Ready.
- Reviewed financial changes now reject changed form, row and control context. Locate detects stale receipt and repair evidence before and after highlighting. Keyboard stale recovery reaches Rescan without overriding later user attention.
- Final local verification: 569 unit/deployment tests, lint, types and builds; 99 web tests plus the final changed-download test; 53 extension runtime, 39 fallback and 35 changing-page checks. Analyzer coverage: 98.22% lines and 95.23% branches.
- Local/public release checks passed: 38 served files, eight routes, three missing-resource 404s and two previous/current explicit-opt-in Apply/exact-captured-Restore flows.
- All 99 production browser tests passed. [Runtime CI 46638582487](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46638582487) completed SUCCESS, including the new isolated changing-page harness on Linux.

The native public installation guide displays `cv-6800f884cd8d0a56` and links the matching addressed download. The isolated extension keyboard failure was reproduced before correction: focus fell to BODY, and Rescan required ten forward Tabs. The final build focuses the visible 52px Rescan target directly, with a 3px outline. Rescan and Restore preserve the site's later financial choice. See [cycle29](GOAL_CYCLE_29.md) and [bound evidence](evidence/cycle29.json).

The extension payload changed: build `cv-6800f884cd8d0a56`, payload SHA-256 `6800f884cd8d0a5655b433532f97fa66d505cdd415244a5a8018c5a742a0b904`. Public ZIP: 457127 bytes, SHA-256 `0f8d71a45fd64b222689dbe1acf71de89c6b306227e903eec11eca7f1a1e2a0d`. Existing unpacked installations need the new files, an extension reload and a refresh of the inspected page. No permission expansion occurred. Next staging predecessor: `work/vercel-goal-cycle-29`.

The same Google AI conversation reviewed measured defects and actual recovery pixels. Its keyboard proposal led to the confirmed failure and fix. Model critique remains untrusted review input. One microtask checkpoint does not guarantee that a website will stop changing.

The accepted cycle22 film remains 121.4 seconds at 1080p60 with Liam and 37 caption cues. Cycle25's private caption comparison remains separate. No media changed in this cycle. Human listening, comprehension, AT speech, owner-installed final behavior, docked-panel zoom and full WCAG conformance remain UNKNOWN. Owner Chrome access denial remains binding. Public movie hosting and final Devpost submission need separate authorization and eligibility confirmation. The goal remains active.
