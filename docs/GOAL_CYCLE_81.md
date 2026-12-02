# Cycle 81: separate Liam audio proof

Goal ACTIVE. This cycle produced a separate audio candidate with the saved music stem reduced by 3 dB. The bounded technical proof passed. The candidate has not replaced any film audio. Human listening and final adoption remain pending. No product source, permissions or financial authority changed.

The latest private movie remains the [C80 review copy](GOAL_CYCLE_80.md), SHA-256 `4162cba0112f4f4024d0d140b9cf7e58cec75afbc96dbb358ac99c0fe1261277`. Its accepted C74-derived audio is unchanged. The new candidate instead uses the original saved dry Liam and post-envelope music stems. This is a new mix and AAC encode, not a bit-exact copy of the C74/C80 track.

## Verified proof

The run copied dry Liam byte-for-byte and compared both saved stereo channels with the original mono timeline. It preserved all 5,827,200 sample frames at 48 kHz and the bound 83 caption cues. Only music received `10**(-3/20)` before summation. No new voice, timing change, ducking envelope or separate sound effect was introduced.

The new pre-master could not reach −14 LUFS through constant shared gain while meeting the peak ceiling. That gain predicted +6.37 dBTP. The run therefore used the disclosed dynamic loudnorm route. Final AAC measured −14.18 LUFS, −1.35 dBTP and LRA 3.9. The full decode contained exactly 5,827,200 frames and zero full-scale samples. These measurements do not establish listening quality.

The candidate is `music-minus3-proof.m4a`, 3,894,854 bytes, SHA-256 `756f30ce71c2482b6c38ba7bbf5bfcaaaa5e3384460f22fae1b474ea6b7ded4a`. Its stream starts at PTS 0 and lasts 121.4 seconds. All 5,692 packet intervals are contiguous. The first packet has 1,024 priming samples to skip; the last packet has duration 640 and discard padding 384. The saved decode contains no extra trailing frames.

The unchanged resource guard passed. All seven sequential children exited 0, with no cleanup errors. Minimum available memory was 7,290,482,688 bytes. Maximum sampled simultaneous owned RSS was 110,858,240 bytes. Independent review matched all 24 runtime input hashes and all 22 recorded output hashes and sizes.

## Wider measurement exposes remaining limits

The old eligible-window minimum increased from 18.0500 to 21.0500 dB. The same 847 eligible windows now have zero results below 20 dB, versus 97 previously. The audit also retained all 1,211 timeline windows, including quiet speech and gaps that the earlier eligible set excluded.

| Pre-master set | Count | Below 20 dB | Minimum |
| --- | ---: | ---: | ---: |
| Original eligible windows | 847 | 0 | 21.0500 dB |
| Quiet word-center windows | 64 | 49 | −19.5747 dB |
| Outside-word-center windows above the measurement floor | 242 of 300 | 177 | −64.4939 dB |
| Positive-duration ASR word spans | 301 | 14 | 7.1113 dB |

All 58 outside-word-center rows at the measurement floor remain in the evidence. They are excluded from that row's minimum and below-threshold count. Gap measurements are not speech-failure evidence. Overlapping windows do not represent additive durations. ASR word boundaries are estimates; zero-duration record 46 remains unmeasurable.

These are the exact 14 word spans below 20 dB. The evidence receipt retains full-precision measurements.

| Word index | Text | Span, seconds | Separation |
| --- | --- | --- | ---: |
| 2 | a | 1.40–1.50 | 7.1113 dB |
| 6 | for | 2.28–2.50 | 19.6310 dB |
| 13 | impact. | 4.44–4.92 | 19.7709 dB |
| 38 | them. | 13.34–13.54 | 14.5665 dB |
| 66 | so | 24.32–24.84 | 17.5208 dB |
| 110 | from | 41.24–41.50 | 19.3033 dB |
| 115 | The | 44.02–45.02 | 19.8190 dB |
| 165 | visible. | 66.20–66.54 | 18.8661 dB |
| 192 | extension. | 77.24–77.76 | 17.8421 dB |
| 201 | page. | 81.66–82.00 | 19.8360 dB |
| 214 | to | 85.82–85.94 | 14.7103 dB |
| 264 | the | 105.92–106.10 | 18.1770 dB |
| 270 | terms. | 107.80–108.26 | 16.6166 dB |
| 301 | agree. | 118.86–119.14 | 18.0460 dB |

Six spans are also below the house 18 dB level under this short-span method. The spans for “for”, “from” and “the” at indices 6, 110 and 264 have average voice levels above −36 dBFS. They cannot all be dismissed as silence. The worst quiet grid windows occur near chapter starts at 14.4, 54.4, 68.4, 75.4 and 99.4 seconds. Their very low voice levels suggest possible onset-silence or ASR-boundary effects. That explanation remains unverified. The measurements alone do not prove masking or unintelligibility.

## Adoption remains separate

[W3C media guidance](https://www.w3.org/WAI/media/av/av-content/) recommends low background audio, including 20 dB separation from speech. [SC 1.4.7](https://www.w3.org/WAI/WCAG22/Understanding/low-or-no-background-audio.html) specifically addresses prerecorded audio-only content. This video audit is not an automatic SC failure or a full AAA verdict.

The candidate is a measured improvement on the original eligible set. It does not establish all-speech 20 dB separation. Dynamic mastering and lossy AAC also leave final isolated-source separation UNMEASURED. Overall LUFS does not resolve that limit.

Before adoption, review the listed spans and chapter onsets against unchanged dry Liam and the candidate. Preserve exceptions and distinguish actual voice from onset silence. The evidence receipt includes proposed listening windows; no listening has occurred. A blind second global-gain render is not justified. No new film, public audio/video hosting or final submission is claimed.

Evidence: [audio-verification.json](evidence/goal-cycle-81/audio-verification.json), SHA-256 `65b0e0ff3b426c79fc4f600d798f597925e3a54cbbfd368c4bf22d1bbc7dec46`.
