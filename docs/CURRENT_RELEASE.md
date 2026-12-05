# Current release — keep expanded findings while Scan finishes

Source [`223d4170`](https://github.com/KnigguKniggu-droid/clearview/commit/223d4170f9a22d03e163b2f381e666281fd688fd) is deployed at [ClearView](https://clearview-brown.vercel.app/). Vercel deployment `dpl_7qPPZze4PGsZTZph7nAnNA3dbipV` is READY production, with provider URL [clearview-8j932ap3k](https://clearview-8j932ap3k-kartikeya-lathi.vercel.app). Public HTTP/package checks matched **40 files, eight routes and three expected 404s** at **13:10:05 UTC on December 5, 2026**. See [C236 release evidence](evidence/goal-cycle-236/release.json).

## What changed

A Scan on the same page now keeps the expanded findings and “Other prices” lists open. ClearView refreshes the report while retaining the number of rows the reader chose to show. The tab, URL and document token must still match. Source changes reset the lists. Reading-position recovery continues to track original visible text and respect later user input.

Display preferences remain separate from consent. Every refreshed report closes the change review and resets its selections. Optional financial removals remain off until the user selects them. Warm Civic Daylight, exact source binding and conflict-aware Restore remain in place.

The native baseline exposed a concrete failure: Scan reduced 24 rendered findings to 12 and removed finding 13 from the page, although the fresh report still contained it. In the candidate, the same original finding-13 node remains connected, with 24 findings before and after Scan. Its three original text anchors move **0.59375 px vertically and 0 px horizontally**. Finding 2 also remains connected, within **0.40625 px**. Both meet the unchanged 2 px tolerance. Independent review checked the measurements and actual before/after images.

These lower-report cases use a nonfinancial fixture. They establish reading continuity for the measured findings, not financial consent or the geometry of “Other prices” rows.

## Verification

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47521873540), job `145679805105`, passed **all 29 steps**:

- **1,671 workspace tests:** 945 analyzer, 68 reporting, 553 extension and 105 web tests.
- **250 deployment tests** and **196 browser E2E tests**.
- **24 native focus cases** and **two native lower-report reading cases**, recorded separately from the E2E count.

Repeated analyzer coverage execution is not added to these totals. The native suites use the actual unpacked extension in controlled Chromium. The focus cases cover retained and moved attention during Scan/Rescan and one-shot lookup failures before Apply/Restore dispatch. The separate medical cases retain populated choices and totals and verify optional financial changes stay off. All 26 native cases and cleanup checks passed.

The [first candidate CI failure](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47521452728) remains recorded. An obsolete browser assertion expected Rescan to collapse the expanded list. The assertion was updated to require retained rows, with an explicit filter reset before the independent pagination check. The later exact-source run above passed. Native focus and reading steps were skipped in the failed run; they are not counted as observed there.

The release uses the successful CI artifact. Four stable text assets retain explicitly checked newline-equivalent predecessor bytes; compiled runtime and extension files remain CI-exact. Local and public HTTP gates verified package bytes and staged files. The addressed C235 package remains available. These gates do not establish native current/predecessor-document interaction on the public site.

## Install or update the extension

Build **cv-f0abf6d3f39cce30** is available from the [installation guide](https://clearview-brown.vercel.app/?view=install) and [extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip).

The ZIP is **472,003 bytes**, SHA-256 `1e84096e7a345deb7aed67ce520bfc6faaaff467645f42b34c2892cac7112d38`. Payload SHA-256: `f0abf6d3f39cce3058aacb1c234411e99a407b114bed793d294d7b423fb870bb`.

Restore page changes where possible. Replace the files in the permanent unpacked-extension folder. Select **Reload** in Chrome and reopen ClearView. Under **How to use ClearView**, confirm **Installed build cv-f0abf6d3f39cce30**. Refresh the webpage and scan again. Reload can end the previous repair session. Downloading a ZIP or deploying the website does not update an unpacked extension automatically.

## Remaining limits

Native reading measurements cover summary text and two finding rows at controlled viewports. They do not establish amount-row geometry, every changed report, or every zoom level. The user’s installed Chrome copy, docked-panel zoom, screen-reader speech and participant comprehension remain unverified. The earlier [C233 public Chrome spot check](evidence/goal-cycle-233/release.json) retains its original scope. Controlled CI checks do not establish full WCAG AAA conformance or arbitrary-site reliability.

There is no fresh Google AI critique. The original conversation remains the review source. ClearView does not confirm actual financial liability or cancel server-side subscriptions. Imported reports remain read-only. Earlier public-site loading limits remain documented in [C217](evidence/goal-cycle-217/release.json) and [C218](evidence/goal-cycle-218/diagnostic.json).

The private Liam film remains 124.333333 seconds, 7,460 frames, 1920×1080 at 60fps, with 84 captions. Technical checks and sampled picture joins passed their recorded scope. Full-speed playback and perceptual listening remain unperformed. Its C224/C232 captures do not show the later fixes. It remains 25.666667 seconds shorter than the master specification’s approximate 2:30 target. Public video hosting, final Devpost submission, eligibility and late-entry acceptance remain pending separate authorization or confirmation.
