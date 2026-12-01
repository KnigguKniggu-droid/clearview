# Cycle 18 — audio evidence and a rejected visual proof

The current R15 film remains unchanged. A new 61-frame transition proof passed its technical checks but did not justify replacing the current edit. The proof makes supporting text smaller and retains a substantial layout change at the next shot. The lead, an independent reviewer and the existing Google AI conversation reached the same bounded editorial decision. This is not a measured motion-sensitivity result.

## Audio audit

The audit rechecked the original mixing inputs and reused measurements tied to the exact retained soundtrack. All 25 bound files remain unchanged. Recorded music samples match the reconstructed gain envelope. The complete pre-master equals the voice and music stems, with no separate effects bus.

| Check | Result | Scope |
| --- | --- | --- |
| Integrated loudness / true peak | −14.17 LUFS / −1.37 dBTP | Existing exact-mix analysis; passes the approved −1 dBTP ceiling, not the separate −1.5 dBTP render target. |
| Speech above music | Minimum 18.05 dB across 847 eligible windows | Pre-normalization, overlapping 400 ms windows with a word at the center and voice RMS above −36 dBFS. Not every quiet consonant or isolated final AAC component. |
| Short-term rise during speech | 1.57 LU above film average | Existing mixed-audio three-second windows; within the four-LU house limit. |
| Music fades | 0.6 seconds in; 1.5 seconds out | Reconstructed sample for sample. The last second contains no voice. An explicit whole-mix 0.3-second opening envelope is not established. |

These measurements do not establish voice naturalness or listening quality. No measured defect justified changing the approved Liam narration or soundtrack.

## Visual proof and decision

At frame 2832, the product width changes from 1,728 to 1,228 pixels. The candidate pulled back both complete outgoing panels over frames 2808–2831, between the adjacent spoken cues. It left the incoming historical footage unchanged. It used the raw source crops with one resample, rather than enlarging the encoded film.

Eight pure checks passed. The guarded 61-frame encode is 1920×1080 at 60 fps. All 61 baseline composition hashes matched the archived renderer records. The candidate retained 38 pre-encode frames exactly and changed only frames 2809–2831. This does not assert pixel equality after lossy encoding. All seven owned child processes exited successfully. No cleanup errors occurred.

The editor inspected eight native and eight 640-pixel samples. The lead inspected both contact sheets, the final 640-pixel frame and the native before/after pair. The independent reviewer checked source bindings and three small samples. The amounts and empty checkbox remain identifiable. The supporting copy becomes smaller, while the next shot still changes from roughly 572 to 796 pixels in height. We rejected the candidate without a full-film render. The silent proof does not test audio or continuous motion perception.

The existing [FigJam storyboard](https://www.figma.com/board/2FJPGxMNZ3biFW2hNAHpap/ClearView-Daylight-Demo-Storyboard?node-id=59-2) now contains the pre-proof criteria, actual encoded contact sheet, candidate hash and rejection. The connector reached its Starter-plan quota. The normal board interface worked; no account upgrade occurred. This is a bounded decision record, not a replacement for every storyboard scene.

## Research and limits

The same Google AI conversation reviewed the plan, three actual images and the final disposition. Its advice remains untrusted review input. We corrected its edge-speed calculation and its claim that every baseline disclaimer was crisp. Fine source text was already a limitation.

[W3C media guidance](https://www.w3.org/WAI/media/av/av-content/) supports processing time and attention to text size and contrast. It also recommends quieter background audio. The [1.4.7 criterion](https://www.w3.org/WAI/WCAG22/Understanding/low-or-no-background-audio.html) specifically covers audio-only content; its 20 dB option is distinct from the measured 18 dB production threshold. [Animation from interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) concerns user-triggered animation. These sources do not certify this film or prescribe a 640-pixel test threshold.

The reference reviewer checked all ten original reference receipt hashes and reviewed all 16 contact sheets, covering 96 half-second samples. This was sampled visual review with existing ASR evidence, not a new continuous or audio rewatch. VoiceStudio, existing Blender assets, source capture and FFmpeg provenance were traced without claiming new tool runs.

[Evidence identities and limits](evidence/video-cycle18.json). Human listening, continuous playback, comprehension, owner-installed Chrome behavior and full accessibility conformance remain UNKNOWN. The app and extension remain on the [cycle 17 release](CURRENT_RELEASE.md). Public video hosting and final submission remain separately gated. The full improvement goal stays active.
