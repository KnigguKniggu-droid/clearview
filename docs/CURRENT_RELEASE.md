# Current verified release

Updated December 1, 2026 UTC. This supersedes earlier release summaries.

- Runtime: [1db18fbe169fcb7e84ff789487cdb9286345e863](https://github.com/KnigguKniggu-droid/clearview/commit/1db18fbe169fcb7e84ff789487cdb9286345e863).
- [Live app](https://clearview-brown.vercel.app/). Vercel `dpl_DJ97hQQPXrdEiAETY2JdmJW1HK8t` is Ready.
- Local: 458 tests, lint, types and build; 79 browser tests; 16 focused report tests.
- Production: 79 browser tests; 39 current/retained files; eight HTML routes; three missing-resource 404s. Old and current documents pass explicit opt-in, Apply and exact captured-source Restore.
- Fresh controlled extension checks: 52 runtime, 39 fallback, 13 contrast groups and 34 focused export checks.
- [Runtime CI 46592723310](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46592723310) passed for the exact runtime.

Repeated report exports now show distinct attempt feedback. Success says **report prepared** and directs users to browser downloads. The extension preserves changed-page warnings across export failure and retry. Web status text is 16px; six measured feedback states have no horizontal overflow and text contrast above 7:1. See [cycle 20](GOAL_CYCLE_20.md) and [evidence](evidence/export-cycle20.json). DOM mutation evidence does not establish screen-reader speech or user comprehension.

Compare **Download build** and **Installed build**: `cv-9b3334451a4cae16`. Public extension ZIP: 25 files, 455808 bytes, SHA-256 `a15d199f30e0cb2dce5b590ab3c22bf22ae93b744066b33b110dc00587604adc`. Payload digest: `9b3334451a4cae165c8771f55c30f345a37105afd5d9f6cf14f989e9704c2bac`. These identify content; they are not publisher signatures. Use workspace `work/vercel-goal-cycle-20` as the next staging predecessor.

This cycle changes the extension. Follow **Already installed? Update ClearView**: replace the unpacked files, reload the extension and refresh the inspected page. A website deployment does not update an installed copy.

The app runtime is unchanged by the [cycle 21 local review candidate](GOAL_CYCLE_21.md). That complete 121.4-second 1080p60 film improves the closing scene and preserves the original Liam audio. Its technical checks and sampled visual review pass; opening clipping and other limits remain explicit. R15 remains preserved. The [cycle 18 audit](GOAL_CYCLE_18.md) retains earlier scoped audio evidence and a rejected transition proof. See [video verification](VIDEO_VERIFICATION.md). No human listening or continuous-playback result is claimed.

Owner-installed final Apply/Restore, human screen-reader use, unassisted installation, docked-panel zoom and full WCAG conformance remain UNKNOWN. The owner Chrome access denial was not bypassed. Kartikeya Lathi is the supplied participant name. Eligibility, public video hosting and final Devpost submission remain pending. The full improvement goal stays active.
