# Native extension opening follow-up — November 29, 2026

## Observed result

The app browser opened ClearView's installed extension inspector after a fresh reload. The inspector scanned the owned medical sample successfully. This observation supersedes the earlier statement that no inspector could be visibly confirmed. It does not establish reliable opening across every attempt or browser.

The test used the native app's existing extension manager and toolbar. It did not use a simulated toolbar event or the isolated Chromium harness.

1. The extension manager displayed `Reloaded`.
2. The original source tab showed `http://127.0.0.1:4173/?standalone=medical`.
3. Activating `Open ClearView for this page` created a visible `ClearView Page Guard` tab.
4. The inspector displayed `ClearView Assistant`, the source host `127.0.0.1`, and `Scan this page`.
5. Scanning displayed `10 items to review from the current page. No changes applied by scanning.`
6. The summary showed 2 charges/choices and 8 possible access issues. Identified totals were **$334.00 due now** and **$29.99 monthly**.
7. The screenshot showed the warm daylight inspector, the review button, the source-binding explanation, and the identified totals.

The installed extension ID was `ffjjfnbpckekaldfpkkgklihocmlaifp`. The opened URL bound the inspector to its original source through `index.html?targetTabId=1658399077`. The built background script SHA-256 at this observation was `1AFDD85E53543AE21A913DEBF032445B3E77680892E81C421E54E4BFA99F33F8`. The UI assets were `index-VjWX3ksl.js` and `index-DRN0F76k.css`.

## Limits

Native accessibility clicks on the review button returned `element 26179 is not available in cached app state for ChatGPT.exe`. A coordinate click did not produce a confirmed review state. The browser-tab automation interface then returned `Blocked browser navigation by Browser Use URL policy` for the extension URL. No alternate protocol was used to bypass that restriction.

Native **Review / Apply / Restore remain unverified in this follow-up**. Their separate isolated Chromium results are recorded in [the local verification report](LOCAL_SANDBOX_VERIFICATION_2026-11-29.md). No page repair, payment, form submission, or production-site mutation was performed in this native follow-up.

The prior host error, `Owl extension-created tab was blocked before presentation`, remains historical evidence. Its cause and the reason this later attempt succeeded are UNKNOWN. The only code change before this observation was opening-stage logging. Do not credit those logs with fixing browser presentation.

## Subsequent work

Opening deadlines and repeated-click handling are being tested separately. This native observation applies to the traced build identified above. A later build must not inherit a claim that its complete native workflow was tested.
