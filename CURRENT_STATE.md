# Current state

## November 29 task-clarity update

The current source clarifies Find on Page versus Apply, adds persistent locate-only confirmation, returns focus to the source opener, explains pending selections and nonvisual repairs, and gives concrete checkout-total checks. Opening Review takes a fresh synchronous scan; Apply still uses that exact report. Financial opt-in and stale-target protections remain unchanged.

Verification: 138 tests, lint, types and builds pass. The browser suite passes 29/29 locally and 29/29 against the production site. The isolated unpacked Chromium extension passes 30 runtime checks. Three actual screenshots and the byte-verified extension ZIP are refreshed. Web assets: `index-rcTO6xpn.js` / `index-C9mGMROC.css`. Extension assets: `index-R5-_IMdE.js` / `index-CMDlYujY.css`. Runtime `112c7982164afeae5e91f5733dd5a8269509fb93` is on GitHub and live at https://clearview-brown.vercel.app/. All 34 deployed files match the build. GitHub Actions run 46284084517 passes. The older release details below are historical.

See docs/TASK_CLARITY_RELEASE.md and docs/COGNITIVE_WALKTHROUGH.md. Private expert correspondence remains outside this repository. Participant comprehension and human screen-reader testing remain UNKNOWN. The R9 film preserves earlier source recordings and does not show these new labels.

## Objective

Build ClearView as a consumer protection and accessibility prototype. The Warm Civic Daylight direction remains active. Research now prioritizes clear choice, predictable review, source evidence, and reversible changes. It does not treat older age, disability, literacy, and temporary stress as one user profile.

## Published runtime and visual access

The published runtime is `33d9ac60803c9775182b5b2e45b9ada12aba8c6c`. The public sandbox is https://clearview-brown.vercel.app/. The public expert brief is https://clearview-brown.vercel.app/review/. It includes the verified Code for Change context, project explanation, actual November 28 screenshots, walkthrough, and limitations. No sign-in is required. The extension ZIP is available from the sandbox installation view.

Web assets: `index-C7WHG3fi.js` / `index-BDzfqFmG.css`. Extension assets: `index-CPfuUct-.js` / `index-DRf4m67Y.css`; content script 28.11 kB. All 34 deployed static files exactly match the local production build. A later Vite development-route fix does not change those production assets.

Both interfaces now use Review Suggested Changes to open review without mutation, then Apply Selected Changes to act on the reviewed selection. Optional financial changes remain unselected by default. The extension focuses its review region and returns focus to Restore after success. Web status describes selected or partial changes instead of a whole-page safety guarantee. Charges We Could Identify states that the result is not a complete bill. A report with no included charges no longer implies a verified zero bill.

## Verification

November 28 integrated `npm run verify` passed:134 tests (59 analyzer, 52 reporting, 23 extension), lint, types, and production builds. The final local browser suite passed 27/27 in 27.0 seconds. The deployed browser suite passed 27/27 in 39.2 seconds. The isolated unpacked Chromium extension harness passed 29 recorded checks. Evidence: docs/evidence/inclusive-review-verification.json, extension-browser-receipt.json, and deployment-check.json.

Capturing the review exposed a narrow freshness mismatch: screenshot caret handling changed absent inline styles into empty style attributes. The analyzer skipped three valid actions, including the selected add-on. The fingerprint now treats only absent and exactly empty styles as equivalent; substantive style, price, selection, context, and node-identity changes remain guarded. Unit and actual screenshot regressions passed. The sample now reports 9 changed nodes, 0 skipped actions, and $0.00 monthly after explicit membership removal; restore returns the original state.

The initial GitHub CI for 33d9ac6 passed25 sandbox tests but failed2 new review-page tests because Vite's development SPA fallback served the sandbox for /review/. A narrowly scoped development middleware now resolves /review/index.html before the fallback. Both review-page tests pass against the development server. Check the latest GitHub run for final remote status; the first failure is recorded in docs/VERIFICATION.md.

## Research and limits

docs/INCLUSIVE_DESIGN_RESEARCH.md synthesizes primary research and W3C guidance. Its observations distinguish the baseline from implementation follow-through. The private research and outreach working files stay outside the public repository.

High contrast and automated browser checks do not establish full WCAG AAA conformance. Actual browser zoom, human screen-reader use, switch/voice operation, and participant comprehension remain UNKNOWN. No participant study, financial saving, cancellation, eligibility, or expert endorsement is claimed. The sample portals intentionally contain detectable problems.

Visible multi-site testing in the owner's installed Chrome remains pending. The computer-use tool blocks chrome://extensions and forbids workarounds. Loading the unpacked build requires the owner's manual step. The isolated automated Chromium result is separate evidence.

## Publication and operations

GitHub and Vercel publication authorization persists. No further permission is needed for verified project updates. No video upload or Devpost submission is authorized. The 157.3-second earlier film documents 86676fa and is historical; it does not show Warm Civic Daylight.

Repository: outputs/clearview. User deliverables: parent outputs directory. Intermediate work: parent work and repo work. The local preview at http://127.0.0.1:4173 serves built dist files; rebuild before judging changes. Do not copy staging environment files or private outreach records into source or archives.

Next product work: participant-tested comprehension, actual browser zoom, screen-reader source/return orientation, and the owner's visible Chrome extension checks. Preserve explicit financial choice and conflict-aware rollback.
