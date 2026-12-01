# Cycle60 — audio evidence and listening limits

The accepted Liam film remains unchanged: 121.4 seconds, 1920 × 1080, 60 fps. This cycle reviewed the evidence for the mechanism passage at 70.6–75.4 seconds. It did not replace the narration, adjust the mix or produce a new film.

The audit checked 16 existing file hashes and traced the accepted soundtrack to its mix recipe, stems and recorded measurements. The existing pre-master analysis contains 847 eligible speech windows. Their minimum voice-to-music separation is 18.049999 dB; median separation is 24.400957 dB. None falls below the workflow's 18 dB target. Thirty-three of those existing windows lie entirely within the selected passage; their minimum is 18.049999 dB and median is 24.407476 dB. These are reused measurements, not new signal analysis.

Each window lasts 0.4 seconds, advances by 0.1 seconds and qualifies only when voice RMS exceeds −36 dBFS and its center lies within an ASR word interval. The check does not cover every speech sample. The final mastering pass used dynamic loudness normalization, despite the recipe requesting linear normalization. A shared gain/limiter trace was not saved, so exact separation of the final mastered and AAC-encoded components remains **UNKNOWN**. The [FFmpeg loudnorm documentation](https://ffmpeg.org/ffmpeg-filters.html#loudnorm) describes the distinction between linear and dynamic normalization.

Existing final-mix measurements remain separate: −14.17 LUFS integrated loudness, −1.37 dBTP true peak and 4.00 LU loudness range. They were not rerun in this evidence review. They do not establish pronunciation, narration fluidity or intelligibility.

Two private 4.8-second listening excerpts were extracted from the accepted film. A model audio-input attempt explicitly returned `audio content omitted because you do not support audio input`. No listening result followed. The higher-fidelity excerpt preserves the decoded original 48 kHz stereo mix without gain or tempo changes. Neither excerpt is a replacement soundtrack or a public upload.

No new measured defect justified changing the accepted media. Human listening, pronunciation, fluency, masking and comprehension remain **UNKNOWN**. The existing Google audit conversation remains reserved for follow-up after the Chrome connector update. No replacement conversation or external audio upload was used. Public film hosting and final submission remain pending separate authorization and eligibility confirmation.

Accepted movie SHA-256: `07842858f84020ad8b3746f1fcb4d54852dcb49069858b5306e78cb592ce811c`. The private audit retains the input hashes, original measurements, extraction logs and provenance receipt. See [current release evidence](CURRENT_RELEASE.md) for the separate app and video status.
