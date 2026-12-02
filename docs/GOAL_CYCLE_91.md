# Cycle 91 — find the update guide from extension Help

ClearView’s existing installation page already explains extraction, same-folder replacement, Chrome Reload, build comparison, target-page refresh and a fresh Scan. The extension’s Help panel now links directly to that guide. This improves access to existing instructions; it does not diagnose the owner’s installed build or update extensions automatically.

The native **Install or update ClearView** link opens the public guide in a new tab. Its visible new-tab notice is also its accessible description. Nearby text explains that downloading alone does not update an unpacked extension. No Scan, financial, source-binding, repair or Restore handler changed. The link sends no inspected-page data in its URL and uses `noopener noreferrer`.

## Verification

Build `cv-a9641833fc164b7d` passed **1,026 checks**: 594 analyzer, 59 reporting, 344 extension and 29 deployment. Lint, type checking, build and packaging passed. The first panel-only run had 218 passes and one failure because its old presentation assertion prohibited every anchor in Help. The updated existing assertion permits exactly the isolated guide link while retaining no Help action controls, no automatic Scan and no injection checks. The first failure is preserved.

Actual installed-extension checks passed at **320px and 420px**. Trusted Tab focused the link. Its measured height was 48px, type was 16px, focus outline was 3px, and opaque text contrast was 8.8567:1. Both the link and new-tab notice were fully visible. The browser accessibility tree reported the expected link name and description. Trusted Enter opened exactly one tab at the real public guide. Source controls/events and the bound source stayed unchanged; no Scan or repair command occurred.

The original two-case batch remains incomplete: 320px passed, then 420px stopped before launch at the unchanged memory admission threshold. After memory recovered, a separate continuation ran only 420px with the same case function, assertions, bindings and guards. The 320px pass was not repeated. Each successful case closed its server and browser, all direct children exited zero, and all owned browser-job members closed normally. Direct and job counts overlap.

![320px focused update guide link](evidence/goal-cycle-91/help-link-focused-320.png)

![420px focused update guide link](evidence/goal-cycle-91/help-link-focused-420.png)

See [candidate evidence](evidence/goal-cycle-91/verified-candidate.json). This is installed headless Chromium with simulated side-panel capability rejection. It does not establish owner-profile Chrome behavior, screen-reader speech, human comprehension or whole-WCAG conformance. Publication is pending at this candidate checkpoint; [Current release](CURRENT_RELEASE.md) identifies the latest verified public build.

## Public release closure — December 2, 2026

This closure supersedes the publication-pending candidate checkpoint above. Exact source [`d9f720212b803a6d2fd42f6a600f34a9624c72e0`](https://github.com/KnigguKniggu-droid/clearview/commit/d9f720212b803a6d2fd42f6a600f34a9624c72e0) is deployed Ready as `dpl_6uZFL5AxqvK5RZycV67mcwjFTn1r`. The [immutable deployment](https://clearview-diuwij1gt-kartikeya-lathi.vercel.app) is the production target. The public release check passed against the [stable app](https://clearview-brown.vercel.app/). [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46927490815) completed successfully with all 21 steps successful and no saved annotations.

Both local and public gates passed 40 exact served files (39 current and one retained download), eight routes, three expected missing-resource 404s and two interaction cases. The cases use the current document and the selected C86 predecessor source `2d95da5251de861fb7c23dc29b4637d3ab26520e`. Financial opt-in began off. Explicitly selected sample changes applied, and Restore returned the exact captured source state in both cases. The predecessor case supplies one saved predecessor HTML document; it does not establish compatibility with all older sessions.

The local run was `local-guarded-20261202T164915.987288Z`. The public run was `public-guarded-20261202T164953.575910Z`. Each exited zero, closed its browser and all seven observed owned Job members, and retained unchanged bound inputs and HEAD. The local server closed. The public run started no local server. These checks use isolated automated Chromium, not owner-installed Chrome.

The public ZIP remains **cv-a9641833fc164b7d**, **465,589 bytes**, SHA-256 `35e205709235126927e185be5297fe815d60d69619e4c59788186bf2afd9bfe7`. Archive QA verified all 25 payload files against the local distribution and public ZIP. The local extension ZIP is 462,491 bytes, SHA-256 `128b59ae336f6d0b5ac36f56a5296b1b31a6558755bc5613e063c46bea63ff18`; only its container bytes differ. The source archive contains 1,498 exact-source files, is 102,517,319 bytes and has SHA-256 `dc92592a5790ecd2b1a63144eb6d79df78a3572276d26c5e1b0123b63b01f966`.

Archive QA retained its original candidate-only scope. It separately verified the unchanged historical C76 movie hash. That check does not establish C90 media acceptance, playback, listening or a house-motion pass. The earlier test and native admission failures remain preserved. See [release evidence](evidence/goal-cycle-91/release.json) and [Current release](CURRENT_RELEASE.md).

The original Google AI audit conversation reviewed both actual Help captures. It reported no concrete visual/copy regression and retained discoverability as an unmeasured hypothesis. Root returned the successful public-release results to that same conversation. External model critique does not replace the local measurements or establish participant comprehension.
