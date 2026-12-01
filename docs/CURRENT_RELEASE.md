# Current verified release

Updated November 30, 2026. This page supersedes older release-status summaries.

- Runtime: [09e61fba92cb9248e995ea834857503925270810](https://github.com/KnigguKniggu-droid/clearview/commit/09e61fba92cb9248e995ea834857503925270810).
- Live app: https://clearview-brown.vercel.app/ . Vercel `dpl_8FX7QRxHQBuVwqgquYbqVguyfgnT`, Ready.
- Local: 343 tests, lint, types and build; 46 browser tests in 40.9 seconds; 49 unpacked side-panel checks and 39 fallback checks.
- Production: 34 exact files, 8 route/header checks and 3 missing-resource 404 checks. The 1.6-second ZIP browser check matches all 25 tested extension files. Both selected previous/current documents pass explicit opt-in, Apply and exact source Restore.
- Only the extension download changed; 33 web files remain byte-identical. The previous full production UI suite remains historical evidence; this cycle reran the affected download and both document flows.
- Runtime CI: [46559360694](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46559360694), completed successfully.

The extension now offers **Scan this page again** beside a stale report. Keyboard recovery returns focus to the updated summary only if the user has not moved elsewhere. Detailed keyboard and screen-reader checking instructions are expandable. Immediate recovery, financial and Restore warnings stay visible. Financial opt-in, current-page scope and conflict-aware Restore remain unchanged. See [cycle08 evidence and limits](GOAL_CYCLE_08.md).

The public ZIP is 454559 bytes, SHA-256 `3fd2035202f74f6c6590d50ccc237bab08957ab64580707a5e76e5bf02b4e214`. Use parentwork/vercel-goal-cycle-08 as the next staging predecessor. See [deployment evidence](evidence/production-cycle08.json).

R15 is the complete local review film: 121.4 seconds, 1080p60, unchanged Liam narration and full captions. Master SHA-256 `e93581d93bba85554da1a1eddcea26c0ff2fbd7236ad1c673886c33bfd20895c`. Complete decode, packet identity, measured audio and independent sampled visual checks pass. Readable footage is 60.997%, excluding all 229 explicit holds. The medical action/fee/result framing is improved. Historical captures, quiet result pacing and small peripheral text remain disclosed. See [video verification](VIDEO_VERIFICATION.md). Human listening and continuous playback remain UNKNOWN.

Human screen-reader use, actual zoom, participant comprehension, native owner-installed final Apply/Restore, and full WCAG conformance remain unverified. Kartikeya Lathi is the supplied participant name. Eligibility, public video hosting and final Devpost submission remain pending.
