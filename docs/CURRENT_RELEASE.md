# Current verified release

Updated November 30, 2026 (December 1 UTC). This supersedes earlier release-status summaries.

- Runtime: [11288db75fd1a72d71b50271a73808d976da11d8](https://github.com/KnigguKniggu-droid/clearview/commit/11288db75fd1a72d71b50271a73808d976da11d8).
- Live app: https://clearview-brown.vercel.app/ . Vercel `dpl_68oxPpHMwm1DdttGdD9Wen9y7mAu`, Ready.
- Local: 434 tests, lint, types and build; 55 browser tests in 60.0 seconds; 49 extension runtime and 39 fallback checks; 13 contrast groups.
- Production: 55 browser tests in 1.2 minutes; 36 current/retained files; 8 routes/headers; 3 missing-resource checks. Downloaded ZIP matches 25 tested extension files. Previous/current documents pass opt-in, Apply and exact Restore.
- Runtime CI: [46575530096](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46575530096), completed successfully for the exact runtime.

Both interfaces now keep the affected filters and re-enabled action controls readable. Report export, import, error-dismissal and view navigation restore visible keyboard focus. Delayed imports respect later user intent and navigation. Three-width recovery checks pass. The known narrow-layout Tab-order jump remains separate and unresolved. See [cycle 13 evidence and limits](GOAL_CYCLE_13.md).

The public ZIP is 455501 bytes, SHA-256 `39d29359067d5813f120f49cefa488770d8609807ac19c584513dab27f2b3013`. Use parentwork/vercel-goal-cycle-13 as the next staging predecessor. See [public-file evidence](evidence/production-cycle13.json). Refresh the web page. Replace and reload an unpacked extension, then refresh the inspected page.

R15 remains the unchanged local film: 121.4 seconds, 1080p60 and Liam narration. Its separate captioned player provides a fullscreen-error notice and transcript recovery. The native Chrome fullscreen cause remains UNKNOWN. Prior technical audio measurements remain applicable to the unchanged file; this cycle claims no new human listening, continuous playback or comprehension result. See [video verification](VIDEO_VERIFICATION.md).

Human screen-reader use, docked-panel zoom, owner-installed final Apply/Restore and full WCAG conformance remain unverified. Kartikeya Lathi is the supplied participant name. Eligibility, public video hosting and final Devpost submission remain pending. The improvement goal stays active.
