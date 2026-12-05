# ClearView

ClearView inspects a page for low-visibility charges, selected recurring options, pressure language, and common accessibility defects. It links each finding to its source element. You review the proposed changes before applying them. Rollback restores changes ClearView still owns and preserves later host changes as conflicts.

The project contains a browser sandbox and a Chrome side-panel extension. Both use the same deterministic TypeScript analyzer. Runtime analysis requires no account, paid LLM API, or remote scraping service.

**Live sandbox:** [clearview-brown.vercel.app](https://clearview-brown.vercel.app).

**Source:** [KnigguKniggu-droid/clearview](https://github.com/KnigguKniggu-droid/clearview). See [current release evidence](docs/CURRENT_RELEASE.md) for the deployed source, extension package, measured checks and remaining limits. Older verification reports describe their dated releases.

The current direction is **Warm Civic Daylight**: readable Inter text, plain explanations, explicit choices, and local reports. Both interfaces separate **Review Suggested Changes** from **Apply Selected Changes**. Identified charges are not presented as a verified bill. See [project context and actual screenshots](https://clearview-brown.vercel.app/review/), [the inclusive-design research](docs/INCLUSIVE_DESIGN_RESEARCH.md), and [verification boundaries](docs/VERIFICATION.md).

The [cycle 38 wording update](docs/GOAL_CYCLE_38.md) distinguishes possible issues from identified charges in live and saved reports. Actual panel screenshots and regression results are recorded.

**Release status:** The [current release record](docs/CURRENT_RELEASE.md) is the authority for the deployed source, extension build, measured checks and remaining limits. Follow the [installation guide](https://clearview-brown.vercel.app/?view=install) for installation, updates and troubleshooting.

The [cycle 36 scan update](docs/GOAL_CYCLE_36.md) reduces repeated price visibility checks within a bounded read-only pass. Synthetic timing limits and correctness evidence are recorded. The [cycle 35 update](docs/GOAL_CYCLE_35.md) identifies supported prices split across inline elements, retains their visible source, and states shadow/frame scan limits. The [cycle 34 reference-price safeguards](docs/GOAL_CYCLE_34.md) remain intact. The [cycle 32 amount readability improvements](docs/GOAL_CYCLE_32.md) and [price-choice safeguards](docs/GOAL_CYCLE_30.md) remain intact. Compare the running build with the installation guide; update and reload an unpacked installation only if its build is older.

For the latest private demo, use the [current release and media record](docs/CURRENT_RELEASE.md). It distinguishes the current private film from newer review candidates and lists their remaining checks. The current film work uses Liam narration, captions and 1080p60 output. Output frame rate does not establish native capture cadence or playback comfort.

Earlier films and their evidence remain preserved, including [cycle 22](docs/GOAL_CYCLE_22.md), [Cycle74](docs/GOAL_CYCLE_74.md) and [Cycle76](docs/GOAL_CYCLE_76.md). Historical private-player blank-picture observations remain documented; they are not resolved by an encoded-file check. Human listening, sustained viewing comfort and full accessibility conformance remain UNKNOWN. No public video upload or Devpost submission has been made.

## Run locally

Use Node.js 22 to match the verified CI toolchain. Run these commands from the repository root:

```sh
npm ci
npm test
npm run dev
```

Open the local URL printed by Vite. The repository includes a lockfile. Its declared Node engine range starts at 20; the complete CI workflow uses Node 22.

```sh
npm run typecheck
npm run build
npm run verify
npx playwright install chromium
npm run test:e2e
npm run test:extension-stale
npm run test:extension-export-feedback
npm run test:coverage -w @clearview/analyzer
```

`npm test` runs the analyzer, reporting, extension, and deployment suites. `npm run verify` runs tests, lint, workspace type checks, and production builds. Playwright checks real browser interactions separately. A successful command is evidence only for that check; it does not establish complete browser compatibility or WCAG conformance. The maintained `test:extension-export-feedback` command passed its first Linux CI execution. Its [downloaded evidence](docs/evidence/goal-cycle-100/ci-export-feedback.json) verifies visible failure/recovery feedback, retained Save focus, the actual report download and unchanged source state. This is additional browser coverage, separate from the C97 release evidence.

## Judge walkthrough

The portals use simulated organizations, transactions, and charges. They are not affiliated with any real medical provider, telecom provider, or tax service. Use sample values only. Senior Tax Form represents a fictional commercial service; it makes no tax eligibility or government benefit claims.

1. Open **Medical Bill**. Locate the facility-fee finding. Compare the page text with the receipt entry.
2. Select **Review Suggested Changes** to open the review. Add-on removal starts unchecked. Select it explicitly to clear the membership on this page. Apply the reviewed actions. Check that the fee becomes readable and the unlabeled controls receive names.
3. Use the repaired payment control with the keyboard. The sandbox must show a simulated result; it must not send a payment.
4. Select **Restore Original Page**. Compare the selection, styles, labels, and keyboard attributes with the initial state. Later host changes can be preserved rather than overwritten.
5. Open **Internet Checkout**. Compare the selected monthly items with the future promotional renewal disclosure.
6. Open **Senior Tax Form**. Inspect the $39 review and $49 processing fee separately from the optional $14.99 monthly membership.
7. Export JSON, then open it through **Open report**. The imported report is read-only. If a file cannot open, follow the recovery message to choose a ClearView JSON export or save a fresh report. A rejected replacement keeps the report already open. Export Markdown to retain a readable evidence summary. Files are processed locally.

The current daylight workflow checks cover the expected fixture arithmetic below:

| Scenario | Initial fixed charges | After supported add-ons are unchecked | Charges outside those totals |
| --- | --- | --- | --- |
| Medical Bill | $334.00 one-time; $29.99/month optional membership | $334.00 one-time; $0.00/month optional membership | Any unshown insurance adjustment is unknown |
| Internet Checkout | $84.98/month from $55.00 + $19.99 + $9.99 | $55.00/month | $89.99/month future base-plan renewal after 12 months |
| Senior Tax Form | $88.00 one-time; $14.99/month optional support | $88.00 one-time; $0.00/month optional support | Fictional service; no real filing or payment |

These numbers describe the specified sample data. They are not measured savings or claims about a real bill. A fee remains payable when a readability change only makes it readable.

The legacy utility fixture remains available at `?standalone=utility`. It separates the $0.28/kWh usage rate from its $19.50 monthly option.

To test the extension against an isolated sample, select **Open sample** above the portal. This opens the portal without the inspector, so the extension does not audit a second copy of its own financial receipt.

## Load the Chrome extension

For the packaged preview, select **Get extension** on [the live sandbox](https://clearview-brown.vercel.app/). Download and extract the ZIP. Keep the extracted folder in a permanent location. Follow the installation guide, then use the fictional medical sample for the first scan. The folder selected in **Load unpacked** must contain `manifest.json`.

For an existing installation, open the [update guide](https://clearview-brown.vercel.app/?view=install&setup=update):

1. Restore page changes where possible. Reload can end the previous repair session.
2. In `chrome://extensions`, select **Details** on the existing **ClearView — Page Guard** card. Look under **Source** for **Loaded from**. If a folder path is shown, it identifies the existing folder; selecting it can open the file manager. If the path is absent or several cards remain ambiguous, stop and get help identifying the loaded copy before replacing files or removing any card.
3. Replace the files in that same folder with the extracted ZIP contents. Keep `manifest.json` at the top level. Use **Reload** on the existing card, not another **Load unpacked**.
4. Reopen the inspector. Its **Installed build** must match this guide's **Download build**. A matching ordinary version, such as `1.0.0`, is insufficient. If the build differs, recheck the loaded folder and card. If either build is unavailable, refresh the guide and reopen the inspector; keep the update unverified until both are available and match.
5. Refresh the webpage and run a fresh scan. Do not rely on an old report or Restore after an update. Downloading the ZIP alone does not update the extension.

To build the extension from source:

1. Run `npm run build` from the repository root.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode**.
4. Select **Load unpacked**.
5. Select `apps/extension/dist`, which must contain the built `manifest.json`.
6. Open a normal HTTP or HTTPS page.
7. Select ClearView's toolbar action to open its side panel. If the browser rejects side panels, ClearView attempts an inspector tab bound to that page. If it also rejects new tabs or opening times out, click ClearView again to try the compact popup. Select **Scan active tab** or **Scan this page**, whichever is shown. A popup closes when you return to the page; reopen and rescan to continue or restore changes. Support for these surfaces varies by browser host.
8. Scan the page. Locate the evidence, review the proposed changes, then apply only the selected actions. If the page changed after review, rescan before trying again.
9. Export a JSON report. Open it in the web workspace to review its saved evidence. Exported origins omit paths, queries, and credentials. Reports can still contain visible page text; review their contents before sharing.

**If Find on Page does not reveal the item:** Check that you are viewing the page named in the report. If the website has collapsed that section, open it with the website's own controls, then select **Find on Page** again. A matching source can still be hidden or covered by the website. Find does not apply repairs, remove fees, or change your choices.

After rebuilding, select **Reload** on the extension card and refresh the inspected tab. Chrome restricts script injection on internal pages and some protected pages. See [Chrome's official unpacked-extension instructions](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world).

Visible multi-site testing of this rebuild in the owner's installed Chrome is pending. Earlier automated Chromium tests are separate evidence and do not establish that check.

The updated extension passed 38 real side-panel checks and 39 fallback/popup checks at the November 29 onboarding release. Its refreshed ZIP contains 25 files that match the checked build. Coverage includes 320/420/620px extension layouts, expanded help, calibrated 7:1 text contrast, explicit add-on consent, Cancel Review, apply/restore, navigation reuse, and recovery after stalled opening requests. Capability failures are deliberately simulated for fallback tests; the extension UI and page operations are real Chromium operations. A separate native app attempt on an earlier traced build opened the inspector and scanned the medical sample; native Apply/Restore remains unverified. This is limited automated evidence, not full AAA conformance. See [release verification](docs/ONBOARDING_RELEASE_2026-11-29.md), [baseline commands](docs/LOCAL_SANDBOX_VERIFICATION_2026-11-29.md), [native observation](docs/NATIVE_OPENING_FOLLOWUP_2026-11-29.md), and [runtime receipt](docs/evidence/extension-browser-receipt.json).

The release ZIP is a distribution of the same built directory. Extract it before selecting **Load unpacked**. A ZIP is not a Chrome Web Store listing.

## Deploy the sandbox to Vercel

The owner's GitHub and signed-in Vercel publication authorization persists for this rebuild. Complete the current release checks before publishing. Use the [verified staging workflow](docs/DEPLOYMENT.md) for the existing `clearview-brown.vercel.app` project. It keeps the selected predecessor's assets available during an alias switch, verifies hashes, and returns404 for missing assets. Refresh the extension download before the final web build. Record the exact source commit and verify both old and current asset URLs afterward.

For a separate new Vercel project that builds directly from Git, import the full repository with these settings:

| Setting | Value |
| --- | --- |
| Framework | Vite |
| Root Directory | `apps/web-sandbox` |
| Include source files outside the Root Directory | Enabled |
| Install Command | `cd ../.. && npm ci` |
| Build Command | `cd ../.. && npm run build -w @clearview/web-sandbox` |
| Output Directory | `dist` |

Keep the root `package-lock.json` and workspace manifests in the repository. The web build imports `@clearview/analyzer` from the shared workspace. Configure the project from the full monorepo, not a copy of the app folder. See [Vercel's monorepo guidance](https://vercel.com/docs/monorepos) and [outside-root source setting](https://vercel.com/docs/monorepos/monorepo-faq).

Validate the deployed URL with all three scenarios, Review Suggested Changes, explicit opt-in, Apply Selected Changes, Restore Original Page, a fresh page load, and a narrow viewport. Record the URL and source revision in the release evidence.

## Project structure

```text
packages/analyzer/       Pure TypeScript analysis, receipts, repair, and tests
packages/reporting/      Bounded JSON validation and readable Markdown exports
apps/web-sandbox/        React sandbox and simulated portals
apps/extension/          Manifest V3 service worker, content script, and side panel
docs/                   Architecture, privacy, submission, and ECC workflow
```

Read `docs/ARCHITECTURE.md` for contracts and limits. Read `docs/PRIVACY.md` before using the extension on sensitive pages. Read `docs/SUBMISSION.md` for the verified event facts and release checklist.

Read `docs/DEPENDENCY_REVIEW.md` for the known development-tool advisories retained by the specified Vitest 2 major version. The last recorded production dependency audit was clean; the full development audit was not. The latest integrated verification is separate from a dependency audit.

## What the results mean

Scores summarize the implemented rules. They do not certify a page as safe, accessible, lawful, or free of hidden charges. A timer or selected checkbox is evidence to inspect, not proof of deceptive intent. The receipt summarizes visible DOM evidence; it cannot verify a merchant's contract, future tax, usage bill, or server-side checkout state.

The daylight palette targets at least 7:1 for specified body-text pairs. The final calibrated web check found zero violations and zero incomplete checks across four views at 375/768/1440 px; native Tab checks also covered focused review choices at those widths. See [the web evidence](docs/evidence/daylight-ui-audit.json). This does not establish full AAA conformance. Automated axe checks cover only their measured states. Human screen-reader speech remains UNKNOWN. Recorded web and separate extension inspector-tab workflows include actual 200%/400% browser-zoom checks; docked-panel and popup zoom remain UNKNOWN. See [cycle 32 evidence and its build-specific limits](docs/GOAL_CYCLE_32.md). Finding counts can refer to the same element more than once. A selected-extras subtotal requires a live checkbox-to-price relationship; it is not money at risk or guaranteed savings.

Applying selected changes updates the current page in memory. The page may replace those elements, reject synthetic events, or recompute its own state. A repaired button still invokes the website's action when you activate it. Always check the site's actual order summary before making a commitment.
