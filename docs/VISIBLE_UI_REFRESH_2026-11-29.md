# Visible interface refresh — November 29, 2026

## Observed problem

The owner reported that the interface looked unchanged. Inspection of the open in-app browser confirmed it was serving the published `index-DCOOKyu0.js` bundle. The previous release had reached the browser. Its label and row refinements were too subtle to change the overall composition.

## Changes

- Separate the assistant overview, charges, and findings into distinct sections on the warm canvas.
- Use a pale blue assistant heading and compact, larger count displays.
- Give one-time and monthly identified amounts separate panels. Put the amounts before their explanation, with the bill-scope caveat immediately below.
- Group each finding with its category icon and visible source quotation.
- Remove the redundant initial demo instruction. Keep the live status element for action results.
- Use the same tonal header, count panels, and amount panels in the extension.

The repair engine, financial arithmetic, opt-in add-on choice, and separate Review and Apply actions are unchanged.

## Review and corrections

The first visual iteration pushed the two identified totals below the initial 1000px viewport at 661px width. That iteration was rejected. Compact counts, removal of an extra action frame, and the new receipt order bring the totals' lower edge to 935.4375px. At 1440px, their lower edge is 854.046875px.

The first full browser run passed 26/29 tests. Three accessibility cases caught the new “From the page” label at 14px where the body-text check requires 16px. The label was raised to 16px. The next full browser run passed 29/29 in 33.8 seconds. Logs: `work/visible-refresh-web.log` and `work/visible-refresh-final-web.log`.

Google AI received actual before and after 661px screenshots in the same audit conversation. It found no visible release blocker. It noted that the blue assistant heading could resemble an expandable control. That is a participant-testing question; the heading has no pointer interaction or expand icon. The model did not inspect interactive behavior and did not establish conformance or comprehension. The screenshot review preceded the final 16px source-label adjustment, which is below the shown initial viewport.

## Verification

- Integrated verification: 226 tests, lint, types, and builds passed during the iteration (`work/visible-refresh-verify.log`).
- Final lint/type checks and production build passed. The final CSS-label correction also passed a fresh production build (`work/visible-refresh-final-build.log`).
- Final local web tests: 29/29 passed in 33.8 seconds.
- Extension side-panel checks: 33 passed; fallback/popup checks: 39 passed. These exercise isolated Chromium, not the owner's native app installation.
- All 25 files in the extension download match the build. ZIP SHA-256: `B8FE9E42AB5E832E51B67C123AB68FA28F808D1192BBADCAB33CEFA11A21A79C`.
- Final assets: `index-CRydTJMG.js` and `index-CCYt1jdp.css`.

The final focused review passed 56/56 checks after the typography correction. Its six-width measurements and actual before/after captures are in [the visual evidence folder](evidence/visible-ui-refresh-2026-11-29/README.md).

## Publication

Runtime `ce9bfdb7005248035d00f9680d72de68f19111e4` is published on GitHub and at https://clearview-brown.vercel.app/. Vercel deployment `dpl_3nBzXD78JgAFxk9XEFf1dFTMMRnX` is READY. All 34 deployed files match the build, and five route/header checks pass. The first comparison encountered a mismatch for `review/capture.json`; the unchanged rerun matched all files. The cause of that transient response difference is UNKNOWN. The first receipt is preserved in `work/visible-refresh-deployment-first-attempt.json`.

All 29 production browser tests pass in 45.9 seconds (`work/visible-refresh-production-web.log`). See [the deployed-byte receipt](evidence/visible-refresh-deployment-2026-11-29.json). The owner's existing in-app tab was reloaded and observed on `index-CRydTJMG.js`, with two count panels, two amount panels, and the blue assistant heading. This is a visible web-page observation, not native extension verification.

GitHub Actions run [46340031472](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46340031472) completed successfully for this runtime, including clean installation, integrated checks, coverage, and browser tests. The [CI receipt](evidence/visible-refresh-ci-2026-11-29.json) records the exact revision.

Native Apply/Restore, human screen-reader use, actual browser zoom, and participant comprehension remain unverified.
