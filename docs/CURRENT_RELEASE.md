# Current verified release

Updated November 30, 2026 (December 1 UTC). This page supersedes older release-status summaries.

- Runtime: [6457e135d7b997faf684e32430e02c090edb1bb4](https://github.com/KnigguKniggu-droid/clearview/commit/6457e135d7b997faf684e32430e02c090edb1bb4).
- Live app: https://clearview-brown.vercel.app/ . Vercel `dpl_Bq6KtAdMT8ReDNvmEWofR3HwEjbY`, Ready.
- Local: 434 tests, lint, types and build; 46 browser tests in 48.0 seconds; 49 actual extension runtime checks; 39 fallback checks; three controlled style-readiness cases with 320/420/768-pixel snapshot layouts.
- Production: 34 exact files, eight route/header checks, three missing-resource checks, 46 browser tests in 1.1 minutes and a download matching all 25 tested extension files. Previous/current documents pass explicit opt-in, Apply and exact Restore.
- Runtime CI: [46569064600](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46569064600), completed successfully for the exact runtime.

The extension now places its scan time and snapshot limitation directly below Scan. It does not claim continuous monitoring. Stale Apply still rejects changed evidence without writes. Prior contrast/Restore fixes, financial opt-in and Warm Civic Daylight remain in place. This cycle updates the extension, not the web sandbox's appearance. See [cycle 11 evidence and limits](GOAL_CYCLE_11.md).

The public ZIP is 455489 bytes, SHA-256 `bbc5eb883393de7b6cb551d1e9611ce7a736f9562d9821d3dc4aec98f1d2f368`. Use parentwork/vercel-goal-cycle-11 as the next staging predecessor. See [deployment evidence](evidence/production-cycle11.json). Replace the files and reload an existing unpacked extension, then refresh the inspected page.

R15 remains the unchanged local film: 121.4 seconds, 1080p60 and Liam narration. Master SHA-256 `e93581d93bba85554da1a1eddcea26c0ff2fbd7236ad1c673886c33bfd20895c`. The separate local review player now keeps its caption control consistent with Chrome's native menu. All 37 cues, native/no-JavaScript fallbacks, bounded browser behavior and selected visual samples pass. Native fullscreen-button behavior remains unresolved; the separate Fullscreen API path passes. See [video verification](VIDEO_VERIFICATION.md).

Human screen-reader use, actual zoom, participant comprehension, full listening/playback, native owner-installed final Apply/Restore and full WCAG conformance remain unverified. Kartikeya Lathi is the supplied participant name. Eligibility, public video hosting and final Devpost submission remain pending. The improvement goal stays active.
