# In-app extension opening fix — November 29, 2026

**Later status:** launch has varied across attempts. The native stress pass captured `Owl extension-created tab was blocked before presentation`. A subsequent fresh reload opened the inspector and scanned the medical sample. See [the latest native observation and limits](NATIVE_OPENING_FOLLOWUP_2026-11-29.md). This document preserves an earlier observation; it is not a claim of reliable app-browser compatibility.

## Observed failure

The owner loaded ClearView 1.0.0 from `apps/extension/dist` into the ChatGPT app browser. The app's Extensions menu showed ClearView enabled. Clicking its toolbar action did not open an interface. Native DevTools inspection displayed:

`ClearView could not open its side panel: Error: Side panel is not available in this window.`

A trial popup-window fallback exposed a second host limitation:

`ClearView could not open its inspector: Error: Creating browser windows from extensions is not supported in Owl.`

## Implemented behavior

Normal Chrome retains the side panel and the direct toolbar gesture needed for activeTab access. When the side panel fails or is absent, the extension opens `index.html?targetTabId=<source>` in an ordinary extension tab. Repeated clicks reuse that inspector only while its exact URL still matches. The inspector reads the original source with `chrome.tabs.get`, ignores unrelated tab activations, and clears its report when its source navigates or closes. Invalid target IDs fail closed. Existing document-token, report-ID, explicit-selection and stale-report checks remain intact. No permissions were added.

## Verification

- Failing baseline recorded in `work/extension-fallback-red.log`.
- Final `npm run verify`: exit 0; 154 tests (59 analyzer, 52 reporting, 43 extension), lint, type checks, all workspace builds. Log: `work/extension-fallback-verify.log`.
- Native app UI: reloaded the actual unpacked installation, clicked ClearView from Best Buy, observed the inspector open in an app tab, then clicked **Scan this page**.
- Observed report: Best Buy title and origin, 87 automated accessibility findings, 0 potential money traps, 27 other price disclosures, and no current fixed USD amount included in totals. These are output observations, not validated financial or accessibility conclusions.
- **Find on Page** returned a persistent source-location confirmation. The app kept the inspector selected despite the tab activation call. Switch to the original page manually when necessary.
- No repairs or transactions were applied to Best Buy. No new manifest permissions, account changes, publication or external messages occurred.

## Remaining limits

The repeated clickable-control findings may include false positives from inherited pointer styling or nested controls. Validate source DOM and keyboard behavior before treating them as defects. This fix addresses opening the extension, not analyzer accuracy. Native fallback Apply/Restore, normal-Chrome regression, and complete compatibility are UNKNOWN. The unit/integration tests cover source binding and source closure. Existing web and prior isolated Chromium receipts remain separate evidence.

Local extension assets: `index-N7ZPoLP2.js` and `index-CMDlYujY.css`. The public download remains the earlier release until explicitly updated.
