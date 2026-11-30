# First-use and recovery release

## Changes

The header now exposes Get extension. The installation page covers extraction, the permanent extension folder, Chrome Developer mode, Load unpacked, pinning, the simulated sample, toolbar access, scanning, source inspection, review, explicit Apply, and Restore. Update and troubleshooting instructions are optional disclosures. Clipboard failure provides a manual alternative. The page does not claim to detect installation or provide a Chrome Web Store release.

The extension retains a keyboard-operable How to use ClearView disclosure after scanning. Instructions distinguish a normal side panel from an inspector bound to the original tab and a popup. Cancel Review closes the review without changing the source or clearing explicit choices. Stale review uses Close Review because closing cannot cancel an already dispatched operation.

Failed initial page lookup previously left Scan disabled with no retry. Try finding page again now repeats the same scoped lookup, without scanning or injecting. Successful retry focuses Scan; repeated failure returns focus to Retry. Late lookup results cannot replace a newer source.

Navigating away from a pending report import previously left the file input populated. The same file could then fail to trigger a new native change event. Navigation now clears that input while preserving the asynchronous sequence guard.

## Verification

- Integrated verification: 240 tests (84 analyzer, 52 reporting, 104 extension), lint, types, and builds pass. Focused extension checks include 14 new first-use, help, retry, and cancellation tests.
- Final local web suite: 34/34 pass in 43.4 seconds. This includes the first-use handoff, clipboard success/failure, keyboard disclosures, saved reports, consent, restore, and navigation during delayed import.
- Actual unpacked Chromium extension: 38 checks pass. Expanded first-use help passes the calibrated 7:1 text check at 320/420/620px. Keyboard help and cancellation leave the source unchanged.
- Fallback/popup suite: 39 checks pass. It tests source binding, recovery after opening failures/timeouts, explicit apply, popup reopen, and restore. Capability failures are simulated; the rendered extension and source interactions are real.
- Header and expanded installation fit 320/661/1281/1440px. Broader accessibility checks cover workspace, review, saved report, and expanded installation at 375/768/1440px.
- All 25 extension ZIP files match the build. The hash receipt and actual production-build screenshots are in `docs/evidence/onboarding-2026-11-29/`.

Full logs remain local under `work/onboarding-*`. The implementation-time initial onboarding run had two missing-control failures while the new view was still being written; a later four-test run passes. The separate report-import baseline fails with `Received: C:\\fakepath\\audit.json` instead of an empty file input; the final suite passes its regression. The read-only audit reproduced initial lookup failure in both normal and bound modes before the fix.

## Boundaries

This is a manually installed prototype for desktop Chrome. It does not certify accessibility, verify bills, cancel subscriptions, or prove deception. Automated results do not establish user comprehension or full WCAG AAA conformance. Current installed native app Apply/Restore, actual browser zoom, and human screen-reader testing remain UNKNOWN. The installed extension must be reloaded to run this build.

Runtime `aad848bcef575d4e42d9f0b555b3a4c69dcff5d6` is published on GitHub and Vercel. Deployment `dpl_8PdMojTQuAvKL5EVSBUawR46gc1D` is READY at https://clearview-brown.vercel.app/. All 34 deployed files match and five route/header checks pass. All 34 production browser tests pass in 57.1 seconds. GitHub Actions run `46350052799` completed successfully. Receipts: `docs/evidence/onboarding-deployment-2026-11-29.json` and `docs/evidence/onboarding-ci-2026-11-29.json`.

The existing in-app browser tab was reloaded. Its visible Get extension button opened the new installation screen and focused its heading. Native extension actions were not tested by that observation. The video revision is a separate work stream; no video upload or Devpost submission is implied by this app release.
