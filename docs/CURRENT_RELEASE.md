# Current release — clearer extension installation and updates

Source [`3e79020d`](https://github.com/KnigguKniggu-droid/clearview/commit/3e79020d0121ea1a9dbd86e54d79e07df5c6eeec) is deployed at [ClearView](https://clearview-brown.vercel.app/). Vercel deployment `dpl_9c6zMKh6GBZ2kuE4NizPAXuRVJi6` is READY production. Public HTTP/package checks matched **42 files, eight routes and three expected 404s**. See [C237 release evidence](evidence/goal-cycle-237/release.json).

## What changed

The extension now links directly to the [update guide](https://clearview-brown.vercel.app/?view=install&setup=update). It opens and focuses the update instructions before the first-install steps. Download metadata and copy completion do not reopen the disclosure or take focus back. The guide distinguishes matching, mismatched and unavailable build identifiers. It explains how to identify the loaded folder and how to recover when the folder or installed copy is unclear.

The guide keeps the same-folder replacement and Chrome Reload steps explicit. It warns that Reload can end an active repair session. It asks the reader to refresh the target page and scan again after confirming the new build. Chrome command text is 16 px. Financial changes still require explicit selection; downloading or scanning never selects them.

## Verification

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47525352241), job `145690599865`, passed all 29 steps:

- **1,675 workspace tests:** 945 analyzer, 68 reporting, 553 extension and 109 web.
- **250 deployment tests** and **197 browser E2E tests**.
- **24 native focus cases** and **two native report-reading cases**, counted separately.

The first candidate failed because command text was below 16 px. The corrected candidate passed. Four-width onboarding screenshots and independent review found no scoped blocker. The published update route was also checked in the native in-app browser: correct build, initial disclosure focus, Return to collapse, Space to expand and retained focus. This is a scoped browser observation, not full accessibility certification.

A separate [controlled same-folder update](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47529231467) passed 31 checks and three keyboard adapter tests. It replaced the admitted C235 build with C237, activated the actual Chrome settings Reload control, retained one extension ID and folder, showed the new build and performed a genuine fresh Scan after page refresh. Medical source choices and $334.00/$29.99 totals remained unchanged. Optional financial changes stayed unselected. Browser/server cleanup passed.

That update test explicitly activated the measured panel target when native focus was absent. This is test setup; automatic toolbar focus remains unproven. The observed predecessor was C235, not a direct C236-to-C237 transition. Earlier failures remain recorded. Source comparisons exclude scanner identity-marker bookkeeping.

## Install or update

Build **cv-6c01123409f543aa** is available in the [installation guide](https://clearview-brown.vercel.app/?view=install) and [extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip). The ZIP is **472,016 bytes**, SHA-256 `45ebb3d20da31dc1e333d945dc4320ff3fe6f77988506885b1bad89dff7860a0`. Payload SHA-256: `6c01123409f543aa272667d111e9e67f49028d4a586974d7bb088e59aa35e65c`.

Restore page changes where possible. Follow the update guide to replace files in the existing loaded folder. Select Reload in Chrome. Reopen ClearView and compare Installed build with Download build. Refresh the webpage and scan again. A website deployment does not update an unpacked extension automatically.

## Remaining limits

Owner-installed Chrome, Windows extraction/picker usability, update of an active repair session, docked-panel zoom, assistive-technology speech and human comprehension remain unverified. Controlled checks do not establish full WCAG AAA conformance, arbitrary-site reliability, actual financial liability or cancellation of server-side subscriptions. Imported reports remain read-only.

No fresh Google AI critique was obtained. The original conversation remains the review source. General public current/predecessor-document workflows remain separate from the scoped native guide check.

The private visual recut retains Liam, 84 caption timings and 7,460 frames at 1920 × 1080 / 60 fps. It improves the introduction framing, medical qualifier and extension-panel composition. Technical and sampled visual checks passed. Full-speed playback and perceptual listening remain unperformed. The source recordings are not native 60 fps, some footage shows older runtime versions, and the 124.333333-second film remains 25.666667 seconds below the specification's approximate 2:30 target. Public video hosting, final Devpost submission, eligibility and late-entry acceptance remain separately pending.
