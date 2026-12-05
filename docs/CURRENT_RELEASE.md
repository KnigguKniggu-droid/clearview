# Current release — clearer extension panel and truthful Restore feedback

Source [`085b7201`](https://github.com/KnigguKniggu-droid/clearview/commit/085b720145f5b046d3f709609dcfcacd807e6388) is deployed at [ClearView](https://clearview-brown.vercel.app/). Vercel deployment `dpl_HkPeQZrDuDU4N6azmNJqx55LvaBt` is READY production. Public HTTP/package checks matched **40 files, eight routes and three expected 404s**. See [C238 release evidence](evidence/goal-cycle-238/release.json).

## What changed

The extension has a more compact header and shorter fresh-scan guidance. It retains the inspected page identity, readable text, caution about missed problems and separate Review and Apply actions. The scan notice now says: “Scan complete. Scanning did not apply changes.” The issue count appears in the report heading.

Restore now returns an explicit result when no recorded changes remain. It no longer falls back to a Scan-success notice. If an Apply or Restore response lacks a confirmed outcome, the inspector says that the action could not be confirmed and asks the reader to check the page and scan again. Existing source checks and conflict-aware restoration remain in place.

## Verification

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47531307239), job `145708896304`, passed all 29 steps:

- **1,681 workspace tests:** 945 analyzer, 68 reporting, 559 extension and 109 web.
- **250 deployment tests** and **197 browser E2E tests**.
- **26 native focus/clarity cases** and **six native report-reading cases**, counted separately.

Independent review inspected ten clarity screenshots and twelve reading screenshots from that exact CI artifact. At 360×800, the fresh report shows the full Review button. At 320×568, native Tab scrolls the full button and its 3px focus ring into view. Text wraps without horizontal clipping. The financial proposal remains off, and scanning preserves the sample page choices, source events, $334 due today and $29.99 monthly. The checkbox state is recorded DOM evidence; it sits below the initial review screenshot.

All six reading cases retain their original connected findings and text anchors. Maximum measured movement is 0.59375px. The expanded 24-row list stays expanded. All 32 cases completed cleanup. These are controlled Chromium observations, not full accessibility certification.

The staged and public update guides also passed native in-app browser checks: correct build, initial disclosure focus, Return to collapse, Space to expand and retained focus. These checks cover the guide. The earlier same-folder update study covered C235 to C237; an actual update to C238 remains unverified.

## Install or update

Build **cv-d27f446ab59b4531** is available through the [update guide](https://clearview-brown.vercel.app/?view=install&setup=update) and [extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip). The ZIP is **471,911 bytes**, SHA-256 `27ac4355226e7a30d2bce3cfb09587fefdb9672ad4d3db19c2d74d54515e112a`. Payload SHA-256: `d27f446ab59b4531ef25f9251252ca26ddaae14796cbb30da28a702d0500928c`.

Restore page changes where possible. Follow the update guide to replace files in the existing loaded folder. Select Reload in Chrome. Reopen ClearView and compare Installed build with Download build. Refresh the webpage and scan again. A website deployment does not update an unpacked extension automatically.

## Remaining limits

Owner-installed Chrome, Windows extraction/picker usability, update of an active repair session, docked-panel zoom, assistive-technology speech and human comprehension remain unverified. Controlled checks do not establish full WCAG AAA conformance, arbitrary-site reliability, actual financial liability or cancellation of server-side subscriptions. Imported reports remain read-only.

No fresh Google AI critique was obtained. The original conversation remains the review source. General public current/predecessor-document workflows remain separate from the scoped native guide check.

The private visual recut retains Liam, 84 caption timings and 7,460 frames at 1920×1080 / 60 fps. Normal-speed muted playback completed at 1× with four browser-reported dropped frames, no waiting events and no media errors. The reviewer inspected discrete screenshots, not every moving frame. Perceptual listening remains unperformed. Five measured internal pauses span chapter transitions. A shorter-pause preview is prepared but unrendered; the full film remains unchanged.

The source recordings are not native 60 fps, some footage shows older runtime versions, and the 124.333333-second film remains below the specification’s approximate 2:30 target. Public video hosting, final Devpost submission, eligibility and late-entry acceptance remain separately pending.
