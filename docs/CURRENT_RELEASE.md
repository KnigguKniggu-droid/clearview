# Current verified release

Updated December 1, 2026 UTC. This supersedes earlier release summaries.

- Runtime: [332913fba64eac6b6cca01c9b7dea05140dc7372](https://github.com/KnigguKniggu-droid/clearview/commit/332913fba64eac6b6cca01c9b7dea05140dc7372).
- [Live app](https://clearview-brown.vercel.app/). Vercel `dpl_7i49GCKkn9f5AoMC8CavkbF5WiPP` is Ready.
- Local: 458 tests, lint, types and build; 81 browser tests, exit 0.
- Production: 81 browser tests, exit 0. Local and public release checks pass for 38 current/retained files, eight HTML routes, three missing-resource 404s and two old/current document flows with explicit opt-in, Apply and exact captured-source Restore.
- [Runtime CI 46612357680](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46612357680) completed SUCCESS for the exact runtime on December 1, 2026 at 09:05:16 UTC.
- Unchanged extension: cycle 20 historical checks passed 52 runtime, 39 fallback, 13 contrast groups and 34 focused export checks. They were not rerun for this web-only update.

Saved reports now show **Scanned**, **Exported** and **Recorded source** beside the heading. The dates retain their distinct stored meanings. Missing origins say **Website address not recorded**. Native 320px and 1440px checks show 16px metadata, no horizontal overflow and preserved keyboard focus. Long/missing-origin and reexport-fidelity regressions pass. The detailed evidence card and read-only behavior remain intact. See [cycle 22](GOAL_CYCLE_22.md). These results do not establish reader comprehension or assistive-technology speech.

The previous [cycle 20 export feedback](GOAL_CYCLE_20.md) remains in place: success says **report prepared**, directs users to browser downloads and preserves the extension's changed-page warning across export failure and retry.

Compare **Download build** and **Installed build**: `cv-9b3334451a4cae16`. Public extension ZIP: 25 files, 455808 bytes, SHA-256 `a15d199f30e0cb2dce5b590ab3c22bf22ae93b744066b33b110dc00587604adc`. Payload digest: `9b3334451a4cae165c8771f55c30f345a37105afd5d9f6cf14f989e9704c2bac`. These identify content; they are not publisher signatures. Use workspace `work/vercel-goal-cycle-22` as the next staging predecessor.

This release changes the web app only. The extension is unchanged; no reinstall is required for this update. Users on an older extension build can still follow **Already installed? Update ClearView**. A website deployment does not update an installed copy.

The [cycle 22 local review candidate](GOAL_CYCLE_22.md) is a complete 121.4-second 1080p60 film. It keeps the opening Review control complete, retains the accepted closing improvement and preserves the original Liam audio. Technical checks and independent sampled visual review pass. Its readable-principal-information classification is 4,443/7,284 frames with no ending credit; fine text and historical footage limits remain explicit. The corrected player passes 11 built checks, 30 mock checks, nine HTTP file identities, two range requests and short native keyboard playback/caption checks. R15 and the cycle 21 candidate remain preserved. See [video verification](VIDEO_VERIFICATION.md). No human listening or continuous perceptual playback result is claimed.

Owner-installed final Apply/Restore, human screen-reader use, unassisted installation, docked-panel zoom and full WCAG conformance remain UNKNOWN. The owner Chrome access denial was not bypassed. Kartikeya Lathi is the supplied participant name. Eligibility, public video hosting and final Devpost submission remain pending. The full improvement goal stays active.
