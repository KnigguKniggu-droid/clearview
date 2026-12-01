# Cycle 12: readable transitions, real zoom and video recovery

## Objective and evidence

Runtime `28ddb391bd8cb71dfe6366f7d4a842ea0a4d751f` is live at https://clearview-brown.vercel.app/ . Vercel `dpl_H5r3VU2vSHyEgzJdcw7h4uGN6iWB` is Ready. This release fixes brief low-contrast text during Review/Restore state changes in both the sandbox and extension.

Root's visual review found a web Restore frame measuring 5.57:1. Actual animation-frame measurements reproduced the cause: the text changed immediately while the background interpolated. Apply-to-Restore fell to 2.2526:1; Restore-to-Review reached 1:1. The extension's actual 360-pixel side panel reproduced enabled text at 1.0166:1. Settled-state tests had missed these failures.

## Implementation

The state-switching primary actions now change text and background together. Border and movement feedback remain. Both regressions drive real Apply and Restore interactions with normal motion and measure actual computed colors on animation frames. They do not merely inspect CSS declarations. Warm Civic Daylight, financial opt-in, source binding and conflict-aware Restore remain unchanged.

The separate local video player now explains fullscreen failures and points to the complete transcript. It preserves native playback controls and caption choices. This is recovery; it does not fix or diagnose the native Chrome rejection.

## Verification

- Final local release gate: 434 tests, lint, types and builds pass.
- Web browser suite: 47 tests pass locally in 45.0 seconds and on production in 1.1 minutes. The production download matches all 25 tested extension files.
- Actual extension: 49 runtime checks and 39 fallback checks pass. The existing CI contrast fixture passes eight groups, including the two new transition checks.
- Web transition regression: all 146 recorded frames are at least 7.68:1. [Red/green evidence](evidence/transition-web-cycle12.json).
- Extension transition regression: 139 enabled, viewport-intersecting result-state frames pass. Apply-to-Restore measures at least 11.3084:1; Restore-to-Review at least 8.8567:1. A separate medical flow records 626 frames with no enabled-visible failures and exact source Restore. Disabled states are recorded separately. [Evidence](evidence/transition-extension-cycle12.json).
- Keyboard: two consecutive review/apply/restore cycles under each motion setting pass. Across 344 frames, text stays at least 7.68:1. The static 3-pixel focus outline has at least 8.4076:1 contrast against the measured adjacent flat backgrounds. Six screenshot pixel samples agree. Optional financial changes stay unselected. [Evidence and limits](evidence/transition-keyboard-cycle12.json).
- Production identity: 36 current/retained files, eight routes/headers and three missing-resource responses pass. Previous/current documents both pass opt-in, Apply and exact Restore. [Public identity evidence](evidence/production-cycle12.json).
- [Runtime CI 46573090751](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46573090751): completed successfully for the exact runtime.

The public ZIP is 455502 bytes, SHA-256 `dd03707d1c2fe7ad40c6166b0d7cffeba0d5bac4ccbeb47e3777c0a39b34d9cb`. Refresh the web page to use its new assets. Replace the files in an unpacked extension installation, reload it in Chrome and refresh the inspected page.

## Actual zoom and visual audit

The final packaged build passes six inspector-tab cases at 100/200/400% and two medical web cases at 200/400%. Owned Chromium uses actual `chrome.tabs.setZoom/getZoom`, with no CSS scaling or viewport emulation. Its 1280-pixel content viewport becomes 640 pixels at 200% and 320 pixels at 400%. Native keyboard actions, optional opt-in, no horizontal overflow and exact source restoration pass. [Zoom evidence](evidence/zoom-cycle12.json), [corrected web Restore capture](evidence/zoom-web-400-restore-cycle12.png).

Root and the independent reviewer inspected selected final captures. Vertical scrolling remains necessary. Scrolled images clip preceding context; they do not establish comprehension or simultaneous visibility of every warning. Inspector-tab zoom does not establish docked side-panel zoom or the owner's installed Chrome. Initial blank screenshots and a redirect-observer harness error remain preserved separately as unsuccessful evidence attempts.

## Video and audio audit

Thirty controller/server checks and eight static checks pass. A real request denied by Permissions Policy produces the new notice without changing paused time, volume, mute, playback rate or the active caption. The notice fits 320/768/1440-pixel layouts. Keyboard use reaches the transcript. Root reviewed 320/1440 samples. A separate actual successful Fullscreen API entry clears a synthetically seeded stale notice. The known native Chrome button still fails, but the recovery notice now appears. [Recovery evidence](evidence/caption-recovery-cycle12.json), [320-pixel sample](evidence/caption-recovery-320-cycle12.png).

All 17 frozen film files and 11 player outputs match their manifests. Liam narration, all 37 captions and the 121.4-second 1080p60 master are unchanged. Previous full decode, packet-identity and measured −14.17 LUFS/−1.37 dBTP evidence remains applicable. No new human listening or continuous perceptual review is claimed. See [video verification](VIDEO_VERIFICATION.md).

## Google review and research

The existing **Audit Clearview Accessibility Copy** conversation reviewed actual images and the measured results. No replacement conversation was created. Root corrected an initial complete-caveat-legibility overclaim. Root later found the transition failure independently in another web image. Google's suggested keyboard check found no animated focus-ring defect. Its final review reported no concrete visible blocker in the corrected 400% web capture. These are review opinions; independent measurements establish the bounded results above.

[W3C Contrast Enhanced](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html) describes the 7:1 normal-text threshold and user-agent color measurement without rounding a failing ratio upward. [W3C Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) explains the 1280-pixel viewport at 400% equivalence to 320 CSS pixels. These references informed the tests; they do not certify the app.

## Remaining limits

Human screen-reader use, full-film listening, continuous playback, audience comprehension, docked-panel zoom and owner-installed final Apply/Restore remain UNKNOWN. Native Chrome fullscreen rejection remains unexplained. The film's historical counts remain historical. Public film hosting and final Devpost submission need separate authorization and eligibility confirmation. The improvement goal stays active.
