# Current verified release

Updated November 30, 2026 (December 1 UTC). This page supersedes older release-status summaries.

- Runtime: [15a58c8ff500cf32cfdf2b33963c5ba7df841327](https://github.com/KnigguKniggu-droid/clearview/commit/15a58c8ff500cf32cfdf2b33963c5ba7df841327).
- Live app: https://clearview-brown.vercel.app/ . Vercel `dpl_Ef7qVnzj9GRtBg1oocZbsj2z4KBH`, Ready.
- Local: 434 tests, lint, types and build; 46 browser tests in 40.2 seconds; 49 actual extension runtime checks; 39 fallback checks; six grouped contrast/repair browser assertions.
- Production: 35 exact files, eight route/header checks, three missing-resource checks, 46 browser tests in 59.3 seconds and a download matching all 25 tested extension files. Previous/current documents pass explicit opt-in, Apply and exact Restore.
- Runtime CI: [46566222085](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46566222085), completed successfully for the exact runtime.

Unsupported contributing background colors remain unmeasured instead of generating a false contrast ratio. Style repairs account for Chromium's declaration-priority ordering before writing. Apply counts and Restore remain correct while later host edits stay protected. Financial choices remain opt-in. The Warm Civic Daylight layout is preserved. See [cycle 10 evidence and limits](GOAL_CYCLE_10.md).

The public ZIP is 455392 bytes, SHA-256 `d338fe9c2bbeec64a4176cb9835c7361f5ee15f01691fe3301cc4afabcd9dad9`. Use parentwork/vercel-goal-cycle-10 as the next staging predecessor. See [deployment evidence](evidence/production-cycle10.json). Replace the files and reload an existing unpacked extension, then refresh the inspected page.

R15 remains the unchanged local film: 121.4 seconds, 1080p60 and Liam narration. Master SHA-256 `e93581d93bba85554da1a1eddcea26c0ff2fbd7236ad1c673886c33bfd20895c`. Full captions were supplied as an SRT sidecar; the MP4 itself has no subtitle stream. A separate local review player now loads all 37 cues, shows them below the video, and uses native captions in fullscreen. Movie and cue identity, bounded browser behavior, sampled visual layout and local-server checks pass. See [video verification](VIDEO_VERIFICATION.md). Historical footage, small peripheral text and complete listening/playback limits remain.

Human screen-reader use, actual zoom, participant comprehension, native owner-installed final Apply/Restore and full WCAG conformance remain unverified. Kartikeya Lathi is the supplied participant name. Eligibility, public video hosting and final Devpost submission remain pending. The improvement goal stays active.
