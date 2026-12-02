# Cycle 74: wider demo views and corrected captions

This cycle improves the private demonstration. Runtime source remains `d98419b4d5a8cbe190e3542162cecbe07992ca85`; the extension remains `cv-05e0afd2170e545c`. No product code or production deployment changed.

## Caption corrections

The opening, report-menu and closing captions had two concrete timing problems: a 0.7-second cue ran at about 31 characters per second, and a qualification appeared before its measured words. The inherited extension captions also included short isolated words. Separate revisions preserve every spoken word while regrouping those cues. Result text now follows the matching Apply and Restore pictures.

The merged track contains 83 cues. Independent checks passed exact source wording, section offsets, canonical frame duration, character rate, line length, font bounds and nonoverlap. SRT and VTT preserve the same text and nearest-millisecond timing. Two unchanged 50-frame medical cues serialize to 833 milliseconds; this rounding does not alter their canonical video timing. Liam's source audio remains unchanged.

These timing limits are project rules. They are not WCAG certification or measured human comprehension. W3C advises synchronized, accurate captions, clear language, pauses between topics and readable text. Its guidance does not establish our numerical cue limits. [W3C caption guidance](https://www.w3.org/WAI/media/av/captions/) and [audio/video content guidance](https://www.w3.org/WAI/media/av/av-content/).

## Wider real-product views

The new framing uses actual native browser zoom and real document/pane scrolling. It shows the sample page and ClearView Assistant together. Separate views preserve the full provider-comparison and non-cancellation paragraphs. The actual report menu demonstrates available export options; no completed export is claimed.

All 77 tracked source attributes and form-control values stayed unchanged. The sample remained at $334 one-time and $29.99 monthly with its original membership selected. No financial selection, Apply, Restore or payment ran. All 167 bound runtime/helper files stayed unchanged. The capture closed all 17 owned browser processes.

The native recording is AV1, 1920×1080, 51.215267 seconds, with 266 strictly increasing variable-rate frame timestamps. Complete decoding preserved every index and timestamp. The independent critic inspected all 59 selected native samples; root inspected 29. Native constant 60 fps is not claimed.

The prepared edit maps 2,460 output frames to seven original-speed intervals from that recording. It binds 124 native images. All 107 composition proofs preserve source pixels above the caption area. The independent critic inspected all 107; root inspected 29 and independently reproduced every proof's pre-encode image hash. The complete live address remains in the caption area through the final frame.

## Coverage and remaining checks

The reviewed source mapping supports a conservative 4,720-frame readable-product lower bound and 2,322 coherent wide-view frames in the 7,284-frame film. These exceed the project's numerical 60% and 30% thresholds. They are source-composition measures, not measurements of human reading or comprehension.

The medical chapter retains its edited 40-second input/action/result block. Its uninterrupted Find task reaches the source at approximately 24.57 seconds in the full timeline. This does not make the entire repair sequence an uncut take. The previous interpretation incorrectly added a separate strict-readable duration requirement to the core-block rule; this cycle corrects that interpretation without deleting its historical record.

## Encoded verification

The first full encode completed all 7,284 frames. Its encoder and two probes exited successfully. The checker then raised `KeyError('color_transfer')`. Independent inspection found unspecified transfer and primary tags in the H.264 stream and no MP4 color box, despite the requested output flags. The failed report and original movie remain preserved. All three owned children closed without cleanup errors.

A separate stream-copy correction added explicit limited BT.709 color tags. This operation did not re-encode the picture or audio. Both files decoded into identical 7,284-frame YUV sequences. All 5,692 AAC packet hashes, timing, priming and initialization data also matched. The original full encode uses the unchanged Liam source mix with AAC encoding; the subsequent metadata correction copies that encoded audio exactly. The [official FFmpeg bitstream-filter documentation](https://www.ffmpeg.org/ffmpeg-bitstream-filters.html#h264_005fmetadata) documents the metadata operation.

The corrected private candidate is 121.4 seconds, 1920×1080, 60 fps and 15,985,268 bytes. SHA-256: `62783800c3bdee4430d80fa205fa9397268caad4d7319af489d530f43b9a1ec7`. Every frame timestamp equals its index divided by 60. Full decoding passed. Audio measured −14.18 LUFS, −1.30 dBTP and 3.8 LU loudness range. No black interval met the 0.1-second detector threshold. All 585 bound inputs stayed unchanged. All ten continuation children exited zero with no cleanup errors.

The final extraction contains 147 exactly bound encoded samples. The independent critic inspected all 147 samples across 25 contact sheets and checked an additional native-size view. Root inspected 39 samples across seven contact sheets. No new caption, source or temporal-label blocker was found. The exact source ledger and encoded review retain the conservative readable/wide-view allocation above. These are bounded reviews, not continuous-playback or human-listening acceptance. See [sanitized verification evidence](evidence/goal-cycle-74/media-verification.json).

## Remaining visual work

The bounded visual audit found two supported polish issues: the medical sequence sustains close-up framing, and some wide totals views partially crop an incidental payment control at the caption boundary. A future reorientation shot must come from a genuine matching applied state. The existing wide original-state footage cannot substitute for that state. A different wide framing geometry needs a measured proof before adoption. No new dark-background or generic-font defect was supported.

Same-scale shot repetition remains an editorial limitation. The audit did not establish that it causes a comprehension failure. Motion quality, continuous-playback comfort, human listening and whole-workflow acceptance remain open. Public video hosting and final submission remain separate authorization and eligibility steps. The same Google AI review conversation remains reserved while connector recovery is pending; no replacement conversation was created.
