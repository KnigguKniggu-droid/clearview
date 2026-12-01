# Current verified release

Updated December 1, 2026 UTC. This supersedes earlier release summaries.

- Runtime: [08690aa46ff4d46753276763c61c0a5e93ba9d88](https://github.com/KnigguKniggu-droid/clearview/commit/08690aa46ff4d46753276763c61c0a5e93ba9d88).
- [Live app](https://clearview-brown.vercel.app/). Vercel `dpl_2QNkSB1e35NmxBnjdjL3HHwSWqvS` is Ready.
- Verification: 494 tests, lint, types and build; 84 local and 84 production browser tests; all exit 0.
- Extension: 53 runtime, 39 fallback and 13 contrast check groups passed. Actual unrelated-window activation retained the report and Restore.
- Local and public release checks: 38 files, eight routes, three missing-resource 404s and two old/current document flows passed explicit opt-in, Apply and exact captured-source Restore.
- [Runtime CI 46616792067](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46616792067) completed SUCCESS for the exact runtime at 09:32:39 UTC.

The update preserves reports across unrelated-window tab changes, preserves deliberate focus movement during Apply, protects newer host focus styles during Locate, and retires obsolete keyboard repairs. See [cycle 23](GOAL_CYCLE_23.md) and its [bound evidence](evidence/cycle23.json). The previous saved-report dates/source and export feedback remain in place.

Compare **Download build** and **Installed build**: `cv-6676b5259f88b1d5`. Public extension ZIP: 25 files, 456151 bytes, SHA-256 `791dc91a09e0ec36686e2594d75ae38d36d6b3f0a1fda3e49e8d9e8ea7c06377`. Payload digest: `6676b5259f88b1d5593ad91e7512374f724d2adc03cc3a96fe313353f03cf8a2`. These identify content; they are not publisher signatures. Use workspace `work/vercel-goal-cycle-23` as the next staging predecessor.

This release changes both the app analyzer and extension. Follow **Already installed? Update ClearView**, reload the unpacked extension and refresh the inspected page. A website deployment does not update an installed copy.

The [cycle 22 local video](GOAL_CYCLE_22.md) remains unchanged: 121.4 seconds, 1080p60, Liam narration and 37 captions. Its technical checks, sampled visual review and native full played range pass. Human listening, continuous perceptual review and comprehension remain UNKNOWN. See [video verification](VIDEO_VERIFICATION.md).

Owner-installed final Apply/Restore, tab movement between windows, human screen-reader use, unassisted installation, docked-panel zoom and full WCAG conformance remain UNKNOWN. The owner Chrome access denial was not bypassed. Kartikeya Lathi is the supplied participant name. Eligibility, public video hosting and final Devpost submission remain pending. The full improvement goal stays active.
