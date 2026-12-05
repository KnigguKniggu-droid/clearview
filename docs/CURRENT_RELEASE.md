# Current release — steadier extension focus

Source [`7e42090`](https://github.com/KnigguKniggu-droid/clearview/commit/7e42090a9011e2168427717c9b548164f93c9151) is deployed at [ClearView](https://clearview-brown.vercel.app/). Deployment `dpl_6wfp7k3TTq8ToFUsSDFX5bPHELDw` is READY production. Public checks matched **40 files, eight routes and three expected 404s** at **11:13:56 UTC on December 5, 2026**. See [C234 evidence](evidence/goal-cycle-234/release.json).

## What changed

When a Scan or Rescan takes time, deliberate wheel or navigation-key scrolling now cancels its pending automatic focus recovery. The report can finish without pulling the reader back to the result heading. Existing Tab, pointer and attention guards remain in place.

If Apply or Restore fails during a page lookup before any page-change command is sent, ClearView can return focus to the original button. Recovery requires the same report, source and request; a connected, enabled button; a visible error; and no deliberate change of attention. It does not retry the command. Timeouts and failures after dispatch retain the existing stale-report recovery.

Warm Civic Daylight and the web sandbox layout remain unchanged. Financial changes still require explicit opt-in. Source binding and conflict-aware Restore remain intact.

## Verification

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47512270665), job `145650030123`, passed all **28 steps**: **1,633 workspace tests, 250 deployment tests and 196 Chromium browser tests**. The workspace count includes 515 extension tests. Repeated analyzer coverage runs are not additional unique tests. This evidence applies to the runtime source above; no separate release-record commit CI result is claimed here.

The new Scan regression reproduced eight failures before the fix and passed all ten cases afterward. The pre-dispatch regression reproduced four failures and passed all twenty cases after its fix. The first pre-dispatch baseline also exposed an incorrect test assumption about React reusing a button; the corrected test was frozen before the accepted red/green run. These are JSDOM focus checks. They do not prove native focus geometry or spoken announcements.

The current native runner does not cover the two exact new scenarios. Its full Scan recovery block is skipped by the CI `--help-only` mode. A read-only audit identified the genuine-response seam and the one-shot lookup fault hook needed for focused native regressions. Those regressions are planned, not passed. Other native workflow checks in the 28-step run passed their existing scopes.

Local and public HTTP gates verified the exact extension package and all staged files. The release uses the CI artifact; four stable text assets retain explicitly checked newline-equivalent predecessor bytes. Compiled runtime and extension files are CI-exact. One addressed predecessor ZIP remains available. Arbitrary older sessions are not covered.

## Install or update the extension

The new build is **cv-096e8304f293b246**. The [extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is **471,093 bytes**, SHA-256 `fdf6eedb4389fe636d4212011a6cf0540265e1a9468917c88c71799be7464383`. Payload SHA-256: `096e8304f293b2468f09a0ae255b1ca02d9219381193278456fb82b9aa7faa31`.

Follow the [installation guide](https://clearview-brown.vercel.app/?view=install). Restore page changes where possible. Replace the files in the permanent unpacked-extension folder. Select **Reload** in Chrome and reopen ClearView. At the end of **How to use ClearView**, confirm **Installed build cv-096e8304f293b246**. Refresh the webpage and scan again. Reload can end the previous repair session. A website deployment or ZIP download does not update an unpacked extension automatically.

## Remaining limits

No new owner-Chrome check or installed-extension update is claimed. [C233](evidence/goal-cycle-233/release.json) preserves the earlier public Chrome spot check and its scope. Controlled CI receipt runners use actual `chrome.tabs.setZoom/getZoom`; owner-Chrome docked-panel zoom, screen-reader speech, participant comprehension and full WCAG AAA remain unverified. There is no fresh Google AI critique for this release. The original conversation remains the review source.

ClearView does not confirm actual financial liability or cancel server-side subscriptions. Imported reports stay read-only. [C217](evidence/goal-cycle-217/release.json) and [C218](evidence/goal-cycle-218/diagnostic.json) retain distinct public-site loading failures. This release does not establish arbitrary-site reliability.

The private Liam film remains 124.333333 seconds, 7,460 frames, 1920×1080 at 60fps, with 84 captions. Technical checks and sampled picture joins passed their recorded scope. Full-speed playback and perceptual listening remain unperformed. The documented C224/C232 captures do not show the later C233/C234 fixes. The film is 25.666667 seconds shorter than the master specification's approximate 2:30 target. No new event-rules or submission-compliance claim is made. Public hosting, final Devpost submission, eligibility and late-entry acceptance remain pending.
