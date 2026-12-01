# Cycle 32: player controls at actual browser zoom

The private caption comparison player was audited at actual 200% and 400% browser zoom. The tested caption controls, seeking and transcript navigation passed. Native fullscreen failed at all tested factors, including 100%. Chrome's overflow menu partly clipped its first row at 400%. This is a bounded result, not a full accessibility or audio-quality certification.

[Compact evidence receipt](receipt.json) records measurements, hashes, outcomes and limits. It contains no browser profiles or local filesystem paths.

## Method

The audit used fresh isolated profiles in headed Chromium 159.0.8154.6. Playwright used `viewport:null`. An unchanged ClearView extension provided only the `chrome.tabs.setZoom/getZoom` API host. Automatic/per-tab zoom was reapplied and confirmed after navigation. The audit did not use the owner's Chrome profile.

| Actual factor | Inner CSS dimensions | Outer window | DPR | Document scroll/client width |
| --- | --- | --- | --- | --- |
| 2 | 632 × 432 | 1280 × 960 | 2 | 624 / 624 |
| 3.9999999999999996 | 316 × 216 | 1280 × 960 | 4 | 312 / 312 |

The 400% case was narrower than 320 CSS pixels. This was browser zoom, not a viewport-emulation substitute. Direct CDP captures produced valid 1264 × 865 images. Ordinary Playwright captures were blank at enlarged zoom and were excluded from visual conclusions. The two published copies below scale the complete captures to 640 × 438. They contain no crops or UI edits.

## Observed results

- At 65.2 seconds, the caption “The separate renewal rate remains visible.” wrapped within the page at both zoom levels.
- Keyboard caption Off → Original → On → Candidate preserved the exact paused position, volume, mute and playback speed. Each source loaded 37 real cues. A changed cue boundary confirmed that the source actually changed.
- Enter accepted manual seeking. An invalid 999-second entry preserved playback and showed the range error. A valid entry recovered. The Cue 22 button paused and sought 68.1 seconds.
- Native keyboard Play/Pause, volume, mute, time scrubbing and overflow-menu open/Escape worked. The audit inspected the native focus sequence. It did not activate every overflow-menu item.
- Read transcript and Back to video moved keyboard focus to their targets and preserved paused playback. Transcript text wrapped without horizontal overflow.

Focus was seeded at named controls before the key sequences. This was not an unassisted first-visit keyboard journey or a screen-reader user test.

![Caption at actual 400% zoom, scaled copy](400-caption.jpg)

## Recorded limits

Native fullscreen produced a trusted `fullscreenerror` at 100%, 200% and 400%. The document had focus and reported `fullscreenEnabled=true`. Playback remained paused at 65.2 seconds. The player's readable fallback offered inline playback or the transcript. That fallback is application text, not a technical exception message. The browser supplied no specific rejection reason in the collected log. The cause remains **UNKNOWN**. The evidence does not establish that zoom caused the failure.

At 400%, the settled native menu placed part of its first Download row above the viewport at the tested scroll position. The other rows remained readable. Chrome ellipsized the caption-track subtitle. The separate page caption selector remained readable and operable. Recovery of every native-menu item by repositioning the page was not tested.

![Native menu at actual 400% zoom, with first-row clipping](400-native-menu.jpg)

Human listening, audio quality, continuous playback, readability of all 37 cues, user comprehension, assistive-technology usability and full WCAG conformance remain **UNKNOWN**. A visible caption and a functioning control do not establish these outcomes.

## Media preservation

The accepted film remains 1920 × 1080 at 60 fps, with the existing Liam narration. Its SHA256 remains `07842858f84020ad8b3746f1fcb4d54852dcb49069858b5306e78cb592ce811c`. The narration timeline, original captions and comparison captions retain their recorded hashes in the receipt. The audit did not change or re-encode the film, audio, captions or player.

The final functional audit, native follow-up and evidence consistency check exited 0. Those exit codes mean that the bounded checks completed. They do not convert fullscreen failure or menu clipping into passes. No media recut is justified by this interface evidence alone. The full movie, audio and browser profiles are not part of this evidence folder.
