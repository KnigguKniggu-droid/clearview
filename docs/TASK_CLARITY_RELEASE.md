# Task clarity update — November 29, 2026

The sandbox and extension distinguish three actions: locate a source, select a proposed change, and apply the reviewed selection. Source controls now say Find on Page and explain that locating does not remove or dispute a charge. Persistent confirmations remain after the temporary pulse. The sandbox returns keyboard focus to the exact control that opened the source, with a truthful fallback if it disappears.

The review explicitly says that checked boxes are pending proposals. Financial removal still starts unchecked. Nonvisual label and keyboard changes have an explanation. The receipt explains how to compare the identified amounts with the site's checkout or payment summary, including recurring charges.

Opening a web review now scans synchronously. A captured review previously could use an observer result recorded during a screenshot's temporary caret styling; the engine correctly rejected the stale inputs afterward. The fix refreshes the review boundary without relaxing evidence checks. Apply still receives the exact reviewed report.

## Evidence

- The two new cognitive walkthrough regressions first failed on the previous interface.
- Integrated verification passes 138 tests: 59 analyzer, 52 reporting, 27 extension; lint, types, and builds also pass.
- All 29 local browser tests pass. They cover financial consent, exact restore, source focus, import/export, responsive layouts, keyboard interaction, reduced motion, text size, target size, and calibrated 7:1 text checks.
- The isolated unpacked Chromium extension passes 30 recorded checks. The source confirmation survives the temporary pulse. See `evidence/extension-browser-receipt.json`.
- Production runtime `112c7982164afeae5e91f5733dd5a8269509fb93` is live at https://clearview-brown.vercel.app/. All 34 deployed static files match the build. The deployed 29-test browser suite passes in 53.1 seconds. GitHub Actions run [46284084517](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46284084517) passes. See `evidence/task-clarity-deployment.json`.
- The updated public screenshots show actual 1440×1000 sample states. Opening review leaves the membership selected at $29.99. Explicit removal produces $0 monthly and keeps $334 one-time. Restore returns $29.99.

The initial integrated run failed on a test cleanup timer; the second failed on an unsupported matcher. Both are fixed. A first browser run passed 27/29: one stale focus expectation was updated and the screenshot freshness issue above was fixed. The successful rerun is separate from those failures.

## Limits

This is an interaction improvement, not a participant study or expert endorsement. Human comprehension, screen-reader participant testing, and switch/voice usability remain UNKNOWN. The page-first, per-change-undo alternative is a future prototype described in `COGNITIVE_WALKTHROUGH.md`. No complete WCAG AAA claim follows from automated contrast checks.

The R9 demo film preserves earlier source recordings. These new interaction labels are not shown in that footage. Private correspondence stays outside the public repository.
