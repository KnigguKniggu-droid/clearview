# Current verified release

Updated November 30, 2026 (December 1 UTC). This supersedes earlier release-status summaries.

- Runtime: [28ddb391bd8cb71dfe6366f7d4a842ea0a4d751f](https://github.com/KnigguKniggu-droid/clearview/commit/28ddb391bd8cb71dfe6366f7d4a842ea0a4d751f).
- Live app: https://clearview-brown.vercel.app/ . Vercel `dpl_H5r3VU2vSHyEgzJdcw7h4uGN6iWB`, Ready.
- Local: 434 tests, lint, types and build; 47 browser tests in 45.0 seconds; 49 extension runtime and 39 fallback checks.
- Production: 47 browser tests in 1.1 minutes; 36 current/retained files; eight routes/headers; three missing-resource checks; downloaded ZIP matches all 25 tested extension files. Previous/current documents pass opt-in, Apply and exact Restore.
- Runtime CI: [46573090751](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46573090751), completed successfully for the exact runtime.

Both interfaces now keep primary-action text readable during Apply/Restore state changes. Actual browser regressions reproduce the old transient failures and pass after removing background interpolation. Keyboard focus and explicit financial choices remain intact. Actual browser zoom passes the bounded inspector-tab and medical-web workflows at 200/400%. This does not establish whole-app AAA conformance or docked-panel zoom. See [cycle 12 evidence and limits](GOAL_CYCLE_12.md).

The public ZIP is 455502 bytes, SHA-256 `dd03707d1c2fe7ad40c6166b0d7cffeba0d5bac4ccbeb47e3777c0a39b34d9cb`. Use parentwork/vercel-goal-cycle-12 as the next staging predecessor. See [public-file evidence](evidence/production-cycle12.json). Refresh the web page. Replace and reload an unpacked extension, then refresh the inspected page.

R15 remains the unchanged local film: 121.4 seconds, 1080p60 and Liam narration. Its separate captioned player now provides a fullscreen-error notice and transcript recovery. The native Chrome fullscreen cause remains UNKNOWN. Media identity and prior technical audio checks pass; human listening, continuous playback and comprehension remain UNKNOWN. See [video verification](VIDEO_VERIFICATION.md).

Human screen-reader use, actual docked-panel zoom, owner-installed final Apply/Restore and full WCAG conformance remain unverified. Kartikeya Lathi is the supplied participant name. Eligibility, public video hosting and final Devpost submission remain pending. The improvement goal stays active.
