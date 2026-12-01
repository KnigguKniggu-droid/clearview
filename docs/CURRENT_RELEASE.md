# Current verified release

Updated December 1, 2026 UTC. This supersedes earlier release summaries.

- Runtime: [bc06b889c90692d8f3b340cf524e892c21604c63](https://github.com/KnigguKniggu-droid/clearview/commit/bc06b889c90692d8f3b340cf524e892c21604c63).
- [Live app](https://clearview-brown.vercel.app/). Vercel `dpl_DcCJqa2HpXCV5ASe84Sgmgxxwi7s` is Ready.
- Local: 451 tests, lint, types and build; 71 browser tests; final eight report tests after coverage tightening.
- Production: 71 final browser tests; 37 current/retained files; eight HTML routes; three missing-resource 404s. Old and current documents pass explicit opt-in, Apply and exact captured source Restore.
- [Runtime CI 46589014038](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46589014038) passed for the exact runtime.

Failed report exports no longer retain an old download confirmation. Successful retries clear the old error and restore access to Restore Original Page. Post-retry keyboard Restore passes at 320px and 1440px. See [cycle 19](GOAL_CYCLE_19.md) and [evidence](evidence/export-cycle19.json). Repeated-message screen-reader announcements remain a separate open test.

The installation guide shows **Download build**. The inspector shows **Installed build**. Compare `cv-573256c1b903a6a5`. The public extension ZIP is unchanged: 25 files, 455709 bytes, SHA-256 `e58bc63a6a58866fd72176075428f35c89d09e2123229542b9afd78877c5440e`. Its payload digest is `573256c1b903a6a520e7010d245079afb67309f9d22ebbca9515ed4b9c1cee63`. These identify content; they are not publisher signatures. Prior 52 controlled runtime and 39 fallback checks are retained evidence, not new local runs. Use workspace `work/vercel-goal-cycle-19` as the next staging predecessor.

If an installed inspector has no identifier or a different one, follow **Already installed? Update ClearView**. An unpacked extension requires replacing files, reloading the extension and refreshing the inspected page. A website deployment does not update that installed copy. This cycle changes only the web app and does not require reinstalling the unchanged extension.

R15 remains the unchanged local film: 121.4 seconds, 1080p60 and Liam narration. Its player includes caption recovery and a source-checked visual walkthrough. The [cycle 18 audit](GOAL_CYCLE_18.md) records scoped audio evidence and a rejected transition proof. See [video verification](VIDEO_VERIFICATION.md). No new human listening or continuous-playback result is claimed.

The browser tool denied owner Chrome extension-page access; no workaround was used. Owner-installed final Apply/Restore, human screen-reader use, unassisted installation, docked-panel zoom and full WCAG conformance remain UNKNOWN. Kartikeya Lathi is the supplied participant name. Eligibility, public video hosting and final Devpost submission remain pending. The full improvement goal stays active.
