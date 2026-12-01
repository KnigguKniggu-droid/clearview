# Cycle 11: clear scan snapshots and consistent caption controls

## Objective and evidence

Runtime `6457e135d7b997faf684e32430e02c090edb1bb4` is live at https://clearview-brown.vercel.app/ . Vercel `dpl_Bq6KtAdMT8ReDNvmEWofR3HwEjbY` is Ready. This cycle addresses uncertainty about report currentness and an observed disagreement between the local video's caption button and Chrome's native caption menu.

Three controlled actual-extension cases distinguish display drift from unsafe writes. First, a CSSOM rule changed a previously failing target to readable text after review opened. Apply returned `STALE_REPORT` and wrote no inline styles. Second, a clean report remained displayed after CSSOM changed its source to failing contrast; explicit rescan found the issue. Third, a late external stylesheet produced the same snapshot behavior. These cases do not establish the cause of the earlier Wikipedia finding-count difference. That cause remains UNKNOWN.

## Implementation

The extension places the scan time and a clear notice directly below Scan: **This report does not update automatically. Scan again after the page changes.** Applied-result counts also describe the last scan. After failed or stale operations, the panel says the page's current state is unknown. A timeout does not prove that the page changed. Existing full-document preflight and per-target rule rechecks remain in place. No automatic monitoring or new permission is introduced.

The local caption player previously used a hidden text track for its separate strip. Chrome consequently reported captions Off while the custom control reported On. Enabled captions now keep the track showing. Native inline painting is suppressed only while the loaded, connected strip is available. Fullscreen, loading, errors and a missing strip retain native fallback behavior. The movie, Liam narration, all 37 cues and their timing remain unchanged.

Financial changes remain opt-in. Source binding, complete-style conflict-aware Restore and Warm Civic Daylight remain unchanged.

## Verification

- Local release gate: 434 tests (219 analyzer, 52 reporting, 145 extension, 18 deployment), lint, types and builds pass.
- Actual unpacked extension: 49 runtime checks and 39 fallback checks pass.
- Controlled readiness probe: three behavioral cases pass. The snapshot appears below Scan at 320, 420 and 768 pixels, without horizontal overflow; the text is 16 pixels and Scan is at least 44 pixels high. [Probe evidence](evidence/style-readiness-cycle11.json), [320-pixel capture](evidence/snapshot-320-cycle11.png).
- Local web suite: 46 tests pass in 48.0 seconds. Production suite: 46 tests pass in 1.1 minutes, including a downloaded extension matching all 25 tested files.
- Production identity: 34 files, eight routes/headers and three missing-resource responses pass. Previous/current documents both pass opt-in, Apply and exact Restore. [Production evidence](evidence/production-cycle11.json).
- [Runtime CI 46569064600](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46569064600) completed successfully for the exact runtime.

The snapshot fix changes the extension. It does not redesign the already-published web sandbox. The public ZIP is 455489 bytes, SHA-256 `bbc5eb883393de7b6cb551d1e9611ce7a736f9562d9821d3dc4aec98f1d2f368`. Replace an unpacked installation's files, reload it and refresh the inspected page to use this version.

## Visual, caption and audio audit

Twenty-four controller/server checks pass. Independent identity review confirms all 17 frozen R15 files, 11 player outputs, five build inputs and 37 exact cues. Actual Chromium checks cover four timed captions, click/Space toggling, muted clock advancement, Fullscreen API entry/exit, 375-pixel layout and a bounded axe scan with zero reported violations. Root viewed a desktop frame, a native-caption fullscreen frame and the top 1000 pixels of the mobile capture. This is sampled evidence, not continuous film review. [Caption evidence](evidence/caption-player-cycle11.json), [desktop](evidence/caption-player-desktop-cycle11.png), [mobile crop](evidence/caption-player-mobile-cycle11.png), [fullscreen API sample](evidence/caption-player-fullscreen-cycle11.png).

Actual Chrome native-menu clicks now agree with the custom control: English/On, Off/disabled, and English/showing. Real no-JavaScript and missing-VTT checks preserve native controls or the complete transcript without stale caption text. [Fallback evidence](evidence/caption-fallbacks-cycle11.json).

The native fullscreen button produced no observed transition through computer use in Chrome and the in-app browser. Its cause remains UNKNOWN. The passing isolated Fullscreen API check does not resolve that native-button path. Human listening, continuous playback, perceptual synchronization and comprehension remain UNKNOWN. Earlier full-decode, audio-identity and loudness measurements remain valid for the unchanged movie; no new listening result is claimed. See [video verification](VIDEO_VERIFICATION.md).

## Google review and research

The same **Audit Clearview Accessibility Copy** conversation supplied test suggestions and reviewed actual 320-pixel snapshot and desktop caption captures. It identified no new blocking issue in those two images. Root independently verified the proposed changes and retained the limits above. No replacement conversation was created. Google advice is untrusted input, not proof.

[WHATWG's text-track model](https://html.spec.whatwg.org/multipage/media.html#text-track-model) distinguishes hidden and showing tracks. [W3C WebVTT cue styling](https://www.w3.org/TR/webvtt1/#the-cue-pseudo-element) permits visibility styling. These references informed the change; actual browser checks established native-menu and painting behavior within the tested scope.

## Remaining work

Human screen-reader use, actual zoom, owner-installed final Apply/Restore, full-film listening and audience comprehension remain unverified. A future current-release extension recording must measure its own results; the film's historical counts cannot be reused as current evidence. Public film hosting and final Devpost submission remain pending separate authorization and eligibility confirmation. The improvement goal stays active.
