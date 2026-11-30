# Local sandbox verification — November 29, 2026

## Result

The updated source passes the local engineering gate and real unpacked-extension checks in isolated Chromium. A subsequent native app follow-up opened the installed inspector and scanned the medical sample. Native Review / Apply / Restore and repeatable host compatibility remain unverified. See [the later native observation](NATIVE_OPENING_FOLLOWUP_2026-11-29.md); the unsuccessful earlier attempt below remains historical evidence.

The local sandbox is available while its development server runs at http://127.0.0.1:4173/. Its isolated medical page is http://127.0.0.1:4173/?standalone=medical. All forms use simulated data and process no payment.

## Fixes made during this iteration

1. Added a third opening route. Normal Chrome still attempts its side panel first. If both that route and an inspector tab reject, ClearView configures a popup for the original source tab. The next toolbar click opens it and supplies the normal activeTab grant. No broad host permissions or new manifest permissions were added. This uses the documented [Chrome action popup API](https://developer.chrome.com/docs/extensions/reference/api/action), without requiring the newer `openPopup()` API.
2. Made failure reporting independent. A failed badge update cannot prevent the title update or produce an unhandled rejection. Successful opening resets the old error state.
3. Added a 15-second request deadline. A timeout releases the busy state and requires a fresh scan. Apply and restore are never automatically replayed. The message explains that an operation already sent to the page may still be finishing.
4. Separated missing page access from restricted browser pages. Missing URL permission now tells the user to click ClearView on the intended page.
5. Fixed a real keyboard regression exposed by the web browser suite. The detector had treated React's delegated click handler outside the scoped portal as a nested action owner. Property-only inference now respects the Element audit boundary. Explicit native/semantic/attribute evidence still protects against nested repairs. Document-wide scans remain conservative.
6. Added repeatable fallback and public-site runners. A 100-finding fixture verifies pagination and source preservation. Per-run evidence folders prevent partial runs from replacing a successful receipt. The local extension ZIP contains the tested build.
7. Bounded opening API calls to five seconds and popup/status calls to 1.5 seconds. Repeated clicks share one pending source attempt. An uncertain side-panel timeout prepares the popup for a second explicit click instead of automatically creating another inspector. Late promise responses cannot resume the timed-out controller. Already-sent native operations remain uncancellable.
8. Preserved the existing inspector across source navigation. Navigation invalidates the old opening attempt; source removal also clears the inspector cache. A pending creation can be reused by a new explicit click without starting a duplicate.
9. Fixed a source-title race found by the browser runner. A late title-only event updates the page identity without discarding the current report, review, or selected choices. Unrelated tab-title events are ignored.

## Verification

| Check | Final result | Evidence |
| --- | --- | --- |
| Root `npm run verify` | PASS; 226 tests: 84 analyzer, 52 reporting, 90 extension. Lint, types, and builds also pass. | `work/opening-recovery-final-verify.log` |
| Web UI browser suite | Earlier PASS; 29/29 on the unchanged web UI, including keyboard Enter/Space repair, explicit consent, apply/restore, text spacing, 375/768/1440px layouts, and local-only request checks. | `work/local-web-final.log` |
| Real side-panel runtime | PASS; 33 checks. | [Latest runtime receipt](evidence/extension-browser-receipt.json) |
| Tab fallback and popup runtime | PASS; 39 checks on unchanged build hashes. | `work/extension-fallback/2026-11-30T01-06-53.863Z/receipt.json` |
| Analyzer coverage | 98.11% lines; 92.63% branches. | `work/keyboard-boundary-coverage.log` |
| Updated extension download | All 25 ZIP files match the built extension by SHA-256; browser download test passes. The HTTP-served ZIP has the same hash. | `work/opening-recovery-download.log` |

The extension runtime uses Chromium `159.0.8154.6` and an actual unpacked Manifest V3 extension. CDP invokes a toolbar action, then the tests operate the real extension UI and source page. The fallback runner **deliberately simulates rejection of side-panel and tab-creation capabilities**. It then verifies real popup display, scanning, review, explicit optional-choice removal, closing/reopening, rescan, and exact restoration of captured properties. This proves fallback logic in Chromium, not support in every embedded browser.

The side-panel checks measured no horizontal overflow at 320, 420, and 620 CSS pixels. Initial instructions, expanded review, and active repair states passed the calibrated 7:1 text-contrast rule with no incomplete contrast results. The rendered review passed the selected automated WCAG A/AA rules. All 44 measured visible review action targets met 44 by 44 CSS pixels. Human screen-reader testing, actual browser zoom, participant comprehension, and full AAA conformance remain UNKNOWN.

The popup's actual host viewport was 435 by 510px despite the requested CSS height of 560px. Scan fit within the initial viewport. After Apply, Restore received keyboard focus and remained fully visible at y229–281px without a test scroll. Keyboard Enter on Show next focused the first newly revealed finding. An earlier screenshot had been explicitly scrolled to the top by the harness; the final screenshot preserves the actual focus position.

The new timeout scenario used a real clock and three real toolbar events. Only one simulated stalled side-panel call ran. The popup was configured after 5,023 ms; no inspector-tab creation was requested. Resolving the old promise afterward left popup/title/badge state unchanged. Restoring the native APIs and clicking the toolbar again opened a working popup that scanned the correct medical source. These are isolated Chromium observations, not measurements of the app host.

## Public-site observations

The read-only matrix completed four scans. It applied no repairs or transactions. Counts describe the currently loaded page at one viewport and point in time; they are not validated defect counts or a false-positive-rate measurement.

| Page | Result | Findings shown by the new detector |
| --- | --- | --- |
| https://www.nhs.uk/ | PASS; source binding and report completed | 0 |
| https://www.gov.uk/ | PASS; source binding and report completed | 1 contrast item |
| https://www.bestbuy.com/ | PASS; source binding and report completed | 12: 9 contrast, 1 keyboard order, 2 control names |
| https://www.w3.org/WAI/demos/bad/after/home.html | PASS; source binding and report completed | 0 |
| https://en.wikipedia.org/wiki/Web_accessibility | Unavailable; HTTP 429 | No scan claimed |

The matrix exits nonzero when a page cannot be tested. It recorded `INCOMPLETE`, not an all-sites pass. Evidence: `work/extension-sites/2026-11-30T00-30-22.163Z/receipt.json` and `work/local-sites-matrix.log`. Its full-Document detector behavior is unaffected by the later Element-boundary fix. The earlier native scans used a different build, browser surface, page state, and viewport; do not present their count differences as a controlled accuracy measurement.

## Recorded failures and repairs

- First web run: 28 passed / 1 failed. The repaired payment control remained generic. The new boundary regression tests reproduced it; the complete web suite passed after the detector fix.
- Request/popup UI red baseline: 4 failures. The deadline, late-response, missing-permission, and popup-help cases now pass.
- Popup background red baseline: 9 failures and 3 unhandled rejections. The implementation corrected those paths.
- One expanded runtime run failed writing an existing PNG with Node error `UNKNOWN`. Free disk space was about 46 GB. The underlying filesystem cause is UNKNOWN. Per-run evidence paths avoided shared-file replacement; the final expanded run passed.
- One fallback run passed its 30 functional checks but correctly failed the new artifact-stability check because a build ran concurrently. The frozen-build rerun passed all 31 checks. Keep the failed receipt as evidence of that test invalidation.
- The next hardening run stopped after 12 passing checks because the inspector retained a temporary URL title after navigation. `work/source-title-red.log` reproduced the missing title update with 1 failed / 25 passed tests. The fix passed 26 focused tests, followed by the final 39-check fallback run.
- Opening deadline regressions first produced 17 failed / 22 passed focused tests. Navigation-cache regressions produced 2 failed / 40 passed tests. The final background suite passes 42/42. Logs: `work/opening-deadlines-red.log`, `work/opening-navigation-cache-red.log`, and `work/opening-deadlines-tests-final.log`.

## Earlier native app follow-up and remaining limits

The installed extension manager displayed `Reloaded` after the final build. The owned local medical page loaded in the app browser. Toolbar attempts did not produce a visibly confirmed inspector. The worker console showed no messages at the time inspected. That observation does not identify whether the action was dispatched or whether the host displayed the requested surface. It does not erase the earlier captured `Owl extension-created tab was blocked before presentation` error.

The compact route is tested in isolated Chromium. A later native toolbar attempt opened the full inspector tab and scanned successfully; native compact-popup presentation remains UNKNOWN. See [the dated follow-up](NATIVE_OPENING_FOLLOWUP_2026-11-29.md). Existing owner-profile Google Chrome end-to-end testing is also separate and unverified in this pass. The public Vercel deployment and public download have not been updated. Changes and the refreshed download are local.

## Repeat the local workflow

Start the sandbox from the repository root:

```powershell
npm run dev -- --host 127.0.0.1 --port 4173 --strictPort
```

In another terminal, run the gates in this order. Keep the build unchanged during browser runs:

```powershell
npm run verify
npm run test:e2e
npm run test:extension-runtime
npm run test:extension-fallback
npm run test:extension-sites
```

The public-site matrix depends on external availability. It is separate from deterministic local regression checks. Inspect receipts and exit codes before describing any run as successful.

Current local extension assets: `index-Cl8Rdxbe.js` / `index-DRN0F76k.css`. Background SHA-256: `5642C75277C1DC31A210517FCF27E0B637FEC2EC2AFE04AF69E82C4A776AC43F`. Current web assets remain `index-DdD9g2SD.js` / `index-C9mGMROC.css`. Local extension ZIP SHA-256: `C8609FE0C676442D735417DEBA82403CFDF53D80E63A99A513F36B8E91FCA378`. The latest build is verified in isolated Chromium. The successful native app observation used the immediately preceding traced build; do not merge these scopes.
