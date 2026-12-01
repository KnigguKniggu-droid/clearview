# Current verified release

Updated December 1, 2026 UTC. This supersedes earlier release summaries.

- Runtime: [249538b970f6a1edf7c45671dacfa1475f1b1530](https://github.com/KnigguKniggu-droid/clearview/commit/249538b970f6a1edf7c45671dacfa1475f1b1530).
- [Live app](https://clearview-brown.vercel.app/). Vercel `dpl_AV6S2EsTRkDHeXV3U8tB2yctZLBa` is Ready.
- Local: 451 tests, lint, types and build; 69 browser tests; 52 controlled extension runtime checks and 39 fallback checks.
- Production: 69 browser tests; 38 current/retained files; eight HTML routes; three missing-resource 404s. Old and current documents pass explicit opt-in, Apply and exact captured source Restore.
- [Runtime CI 46584128978](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46584128978) completed successfully for the exact runtime.

The installation guide now shows **Download build**. The inspector shows **Installed build**. Compare `cv-573256c1b903a6a5`. If your inspector has no identifier or shows a different one, follow **Already installed? Update ClearView** in the guide. Refresh the guide before comparison. An unpacked extension needs its files replaced, its extension reloaded and the inspected page refreshed; a website deployment does not update that installed copy.

The guide uses metadata-bound addressed downloads, gives honest metadata-failure recovery and fits the 305-pixel content area of a 320-pixel Windows window. It now scopes no-payment wording to the fictional sample. See [cycle 17](GOAL_CYCLE_17.md), [public identity](evidence/production-cycle17.json) and [visual review](evidence/onboarding-cycle17.json).

The public ZIP has 25 tested files, 455709 bytes and SHA-256 `e58bc63a6a58866fd72176075428f35c89d09e2123229542b9afd78877c5440e`. The payload digest is `573256c1b903a6a520e7010d245079afb67309f9d22ebbca9515ed4b9c1cee63`. These identify content; they are not publisher signatures. Use the workspace's `work/vercel-goal-cycle-17b` as the next staging predecessor. Its selected predecessor is cycle 14. The brief first cycle 17 deployment used identical app and extension files; the final deployment corrects only the ZIP response header.

R15 remains the unchanged local film: 121.4 seconds, 1080p60 and Liam narration. Its player includes caption recovery and a source-checked visual walkthrough. The [cycle 18 audit](GOAL_CYCLE_18.md) adds scoped audio evidence and a rejected transition proof. See [video verification](VIDEO_VERIFICATION.md). This release adds no human listening, continuous-playback or comprehension result.

The browser tool denied owner Chrome extension-page access. No workaround was used. Owner-installed final Apply/Restore, human screen-reader use, unassisted installation, docked-panel zoom and full WCAG conformance remain UNKNOWN. Kartikeya Lathi is the supplied participant name. Eligibility, public video hosting and final Devpost submission remain pending. The improvement goal stays active.
