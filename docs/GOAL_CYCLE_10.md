# Cycle 10: honest contrast results and reliable style restoration

## Objective and evidence

This cycle addresses two independently reproduced browser failures. Runtime `15a58c8ff500cf32cfdf2b33963c5ba7df841327` is pushed and live. Vercel `dpl_Ef7qVnzj9GRtBg1oocZbsj2z4KBH` is Ready.

The contrast analyzer treated unsupported background syntax as transparent and eventually assumed white. A controlled Chromium fixture rendered white text on modern black `color(srgb ...)` and `oklch(...)` backgrounds at 21:1, but the old analyzer produced a repairable 1:1 warning. RGB controls established the bounded false positive. This does not explain the earlier Wikipedia count difference, whose cause remains UNKNOWN.

The new actual-extension regression exposed a second failure. Applying two supported contrast repairs changed both inline styles but returned zero applied and two conflicts. Restore disappeared. A detached-only CSS round-trip did not reproduce the mismatch. The connected-page probe then showed that Chromium grouped normal declarations before `!important` declarations, while the detached plan retained their mixed order. Property values and priorities were unchanged.

## Implementation

Unknown contributing background colors now produce an unmeasured result. They do not produce a fabricated ratio, a contrast warning, or a contrast repair. An opaque supported foreground layer may cover an unknown background at that stage. The ancestor walk still evaluates later opacity and existing image/filter/blending restrictions. Supported transparent and alpha composition remain covered. The report explicitly states that skipped colors need manual review. No warning is not proof of readable text or conformance.

Style repairs prepare the intended write on a detached element with normal declarations first and important declarations second. Relative order within each group is preserved. Live ownership and source signatures remain strict. The exact original inline string is retained. Later host edits to any part of an owned style cause Restore to preserve that complete edited attribute. Other still-owned targets can restore. The repair does not adopt arbitrary live changes as its own expected state.

Financial selection stays opt-in. Source binding, Warm Civic Daylight and the existing report limitations remain in place. The new actual-extension regression is part of CI after the web suite.

## Verification

Final local verification passes 434 tests (219 analyzer, 52 reporting, 145 extension, 18 deployment), lint, types and builds. The actual unpacked extension passes 49 runtime checks and 39 forced-fallback checks. All 46 local web browser tests pass in 40.2 seconds.

The new actual-extension regression passes six grouped assertions: exact supported findings, unknown-color exclusion, stale Apply rejection, two-target Apply, exact Restore, and later-host-edit conflict preservation. All 25 build files remain unchanged during the test. The 320-pixel view has no horizontal overflow and source buttons at least 44 pixels high. Root inspected the repaired-state, narrow findings and source-applied captures. See [bounded browser evidence](evidence/contrast-cycle10.json).

Independent source review found no blocking safety issue. The worker preserved a six-failure baseline and passed 75 repair/safety cases. Failed browser captures and rejected hypotheses remain under `work/goal-cycle-10`. Linux CI [46566222085](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46566222085) completed successfully for the exact runtime. All 46 production browser tests pass in 59.3 seconds. Public verification matches 35 files, eight routes/headers and three missing-resource responses. The downloaded ZIP matches all 25 tested extension files. Previous/current documents pass explicit opt-in, Apply and exact Restore. See [production evidence](evidence/production-cycle10.json).

## Google review and primary research

The same **Audit Clearview Accessibility Copy** conversation was reused. Google suggested opaque-child/unknown-ancestor tests and unknown-foreground coverage. Root rejected an unconditional early stop at an opaque layer because later group opacity can matter. Google also proposed per-property partial Restore; root retained the existing complete-style conflict policy. The same conversation reviewed actual repaired-state and narrow findings captures and found no blocking readability issue in those scrolled views. Review advice remains untrusted input, not proof of correctness.

[CSS Color 4 serialization](https://www.w3.org/TR/css-color-4/#serializing-color-values) explains preservation of modern color functions. [Compositing and Blending](https://www.w3.org/TR/compositing-1/#simplealphacompositing) describes source-over alpha composition. These draft specifications inform the model; browser fixtures establish the observed cases. [CSSOM's serialization draft](https://drafts.csswg.org/cssom/#serialize-a-css-declaration-block) also accounts for intermixed logical and physical properties. This supports preserving within-priority order rather than sorting declarations alphabetically. ClearView does not implement a complete CSS renderer.

## Media and interface audit

A separate R15 audit checked all 37 SRT cues, the full shot map, all 17 delivery hashes, current product claims and selected existing encoded frames. It found no new medical amount or caption/proof contradiction. The 39.60–47.20 second result view contains 7.08 seconds of captions and speech through 46.78. It is visually quiet, not a 7.6-second audio silence. Extending captions to fill that interval is not justified.

The MP4 contains video and audio but no subtitle stream. Full captions require the supplied sidecar to be loaded. A separate local caption player now loads all 37 WebVTT cues. The first visual audit found native captions covering the bill at phone width. The next iteration places captions below the video in normal view and uses native captions in fullscreen. Root verified four timed cues, click/Space toggling, muted playback, actual fullscreen API transitions, a 375-pixel layout with no horizontal overflow, a 44.39-pixel caption button and a bounded axe scan with zero violations. Five opaque token pairs exceed 8.85:1. Root viewed desktop, mobile and fullscreen samples. The native fullscreen button and native CC menu were not exercised. These checks do not establish continuous playback or listening.

Independent checks verify all 17 frozen R15 files, all 11 player output files, five build inputs and exact cue text, line breaks and timing. Twenty-seven static/controller/server checks and six live HTTP checks pass. The server binds to localhost and uses fixed routes. The player remains local-only. See [bounded caption-player checks](evidence/caption-player-cycle10.json). The frozen R15 movie, Liam narration and native 1080p60 remain unchanged.

Historical extension footage uses more definite language than current “items to review” copy. Its six-repair result is supported for the labeled earlier recording, not established for today's build. A future current-release recapture must use genuine current counts and matching narration. No UI count or spoken claim will be altered to manufacture a result.

## Remaining limits

Unmeasured colors can still contain accessibility defects. The actual-extension fixture is a controlled local page, not a universal public-site guarantee or proof of the owner's installed Chrome version. Human screen-reader use, actual browser zoom, continuous listening/playback and audience comprehension remain UNKNOWN. Public video hosting and final Devpost submission still need separate authorization and eligibility confirmation. The improvement goal stays active.

Google reviewed actual desktop and mobile caption-player captures in the same conversation. It found no blocking strip issue and noted duplicated editorial/subtitle text. The duplicate remains a disclosed consequence of preserving the frozen movie. Root rejected a general above-the-fold claim because the mobile image is a950-pixel crop and shorter viewports may require scrolling. No listening or whole-film readability claim follows.
