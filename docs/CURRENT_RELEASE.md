# Current verified release

Updated November 30, 2026. This page supersedes release-status summaries in older dated reports.

- Runtime: [`1a87fd8ea7c7496af264ff5ae665de31d03070ab`](https://github.com/KnigguKniggu-droid/clearview/commit/1a87fd8ea7c7496af264ff5ae665de31d03070ab).
- Live app: https://clearview-brown.vercel.app/.
- Vercel deployment: `dpl_854CDBb7RuCVkzP4ZNA8YCJmMKej`, Ready.
- Local verification: 302 tests, lint, types, builds; 46 browser tests in 41.2 seconds.
- Production verification: 34 exact static files, 8 route/header checks, 3 missing-resource 404 checks; the browser download matches every tested extension file. The unchanged web interface retains the preceding full production-suite evidence; cycle06 reran the affected download and two document interaction checks.
- Controlled previous-document test: the initial cycle06 and corrected documents both pass explicit opt-in, Apply, and exact source Restore through live resources. This is one selected predecessor, not universal deployment continuity.
- GitHub runtime CI: [46552355838](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46552355838), success.
- Extension: all 25 rebuilt files match the interaction-tested build and the public ZIP. It passed 40 real unpacked side-panel checks and 39 fallback checks in isolated Chromium.

This release moves Restore before the long accessibility guidance. At 320 px it appears 261.97 px earlier; it still needs scrolling from the document top. Keyboard focus brings the 52 px button into view, and Enter restores the selected checkbox. Financial caveats remain visible.

The release also fixes a stale-download gap: the root build now creates the ZIP automatically; staging and the browser test compare all entries with the tested extension. The public ZIP is 453487 bytes, SHA-256 `d6547d957074fbf08a079493a81023b2b07093352b79bf5885eaab3ecc96c05f`. The initial cycle06 deployment's archive was stale and is superseded. See [cycle06 evidence and limits](GOAL_CYCLE_06.md) and [deployment procedure](DEPLOYMENT.md).

R14 remains the latest complete rendered film: 121.4 seconds, 1080p60, Liam. The revised 14.5-second medical candidate improves framing and review text. A native full-film wrapper passed 94 source bindings, 46 pixel comparisons and three short boundary proofs. The exit proof and full render remain pending the 4 GiB free-memory gate; the last attempt had 3.863 GiB. Continuous viewing/listening and final readable-footage coverage remain UNKNOWN. These proofs are not a new complete film. See [video evidence](VIDEO_VERIFICATION.md).

Native owner-installed final Apply/Restore, human screen-reader use, actual browser zoom, participant comprehension, and complete WCAG conformance remain unverified. Kartikeya Lathi is the supplied participant name. Eligibility confirmation, public video hosting, and final Devpost submission remain pending.
