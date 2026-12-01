# Current verified release

Updated December 1, 2026 UTC. This supersedes earlier release summaries.

- Runtime: [210974ee144bbad6a433b9ba0069f7cb11fca291](https://github.com/KnigguKniggu-droid/clearview/commit/210974ee144bbad6a433b9ba0069f7cb11fca291).
- [Live app](https://clearview-brown.vercel.app/). Vercel `dpl_3xWLL43F26Jv7Ggzuwgz8rfirSkd` is Ready.
- Verification: 522 tests (240 analyzer, 52 reporting, 201 extension, 29 deployment), lint, types and build; 84 local browser tests; 53 extension runtime, 39 fallback and 23 headed window-movement checks; all exit 0.
- Production browser suite: 84 passed, exit 0.
- Local and public release checks: 37 files, eight routes, three missing-resource 404s and two old/current flows passed explicit opt-in, Apply and exact captured-source Restore.
- [Runtime CI 46621488612](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46621488612) completed SUCCESS for the exact runtime at 09:59:05 UTC.

The update reveals the correct source/inspector window on explicit actions, preserves deliberate attention movement and separates reveal failures from successful page inspection. See [cycle 24](GOAL_CYCLE_24.md) and its [bound evidence](evidence/cycle24.json). No new extension permission was added.

Compare **Download build** and **Installed build**: `cv-2f52989d0ec56da2`. Public extension ZIP: 25 files, 456855 bytes, SHA-256 `ae88f277067962f96b00056044d91e721bb8c53774849a822acd09f5de6c3fbf`. Payload digest: `2f52989d0ec56da2248b1381d578a4f5b3e77b230d65341500a55639cf4a5b95`. These identify content; they are not publisher signatures. Use workspace `work/vercel-goal-cycle-24` as the next staging predecessor.

Follow **Already installed? Update ClearView**, reload the unpacked extension and refresh the inspected page. A website deployment does not update an installed copy. Native in-app browser inspection confirmed the current download identity and update instructions.

The accepted [cycle 22 local film](GOAL_CYCLE_22.md) remains unchanged: 121.4 seconds, 1080p60, Liam narration and 37 captions. Cycle 24's separate six-cue timing candidate is private and awaits timed visual review. Cue 4 remains pending. Human listening and comprehension remain UNKNOWN.

Owner-installed final Apply/Restore, human screen-reader use, unassisted installation, docked-panel zoom and full WCAG conformance remain UNKNOWN. The owner Chrome access denial was not bypassed. Kartikeya Lathi is the supplied participant name. Eligibility, public video hosting and final Devpost submission remain pending. The full improvement goal stays active.
