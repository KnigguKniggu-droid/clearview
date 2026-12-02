# Current release — Cycle83 inspector recovery

The latest verified [ClearView app](https://clearview-brown.vercel.app/) release is source [61bc64c](https://github.com/KnigguKniggu-droid/clearview/commit/61bc64c28937a77770de8c7209931584f55f7889). Production deployment `dpl_F9gRjLc8Eof6NbqRuETatSSba6tj` is Ready. Its [immutable deployment](https://clearview-l7lyftnu9-kartikeya-lathi.vercel.app) contains the same release. The strict public verification completed on December 2, 2026. This release updates extension inspector recovery. The web interface retains the Cycle82 behavior.

## What changed

After an extension worker restart, the fallback toolbar action now rediscovers and validates the existing inspector for that exact source. It reuses that inspector instead of creating a duplicate. Its report, open Review and unchecked financial choice remain intact in the installed-extension regression. Failed discovery does not authorize another inspector or a popup. Permissions are unchanged.

The earlier report-import fix remains: a delayed invalid report import preserves the reader's attention after wheel scrolling. Without intervening input, normal focus recovery returns to Open another. The saved report remains read-only.

The earlier Find recovery remains: a hidden source receives a complete instruction beside its initiating button. Delayed extension responses respect wheel or scroll-key input. A background scan retains the instruction only while the source and hidden state still match.

The earlier proposed-field-name checks remain. Both Review interfaces show the exact proposed name. The analyzer rejects changed source context or changed proposals. Financial changes remain default-off until explicitly selected. Apply remains separate from Review. Restore preserves later conflicting page changes. Imported reports remain read-only.

See [Cycle83](GOAL_CYCLE_83.md), [Cycle82](GOAL_CYCLE_82.md), [Cycle79](GOAL_CYCLE_79.md), [Cycle80](GOAL_CYCLE_80.md) and the historical [Cycle76 label release](GOAL_CYCLE_76.md).

## Verification boundary

- Cycle83 passed 1,004 unit/deployment tests, lint, type checking, build and packaging. All 67 background tests passed.
- The installed-extension baseline created two source-bound inspectors after a proven worker execution reset. The candidate kept the exact original inspector, report, Review, unchecked financial proposal and source state. Before/after screenshots matched byte for byte.
- The worker probe used actual CDP stop/absence/start, a later execution time origin, loss of the old sentinel and the real ready action listener. Only the side-panel capability rejection was simulated to exercise fallback behavior.
- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46883666424) passed all 21 steps, including the full web and extension checks.
- Local and public release checks each passed 40 exact files, eight routes, three expected missing-asset responses, and two current/C82-predecessor opt-in, Apply and exact Restore cases. Each release check closed all seven owned processes with no cleanup errors.
- Product, build and verification inputs remained bound and unchanged. The initial memory admission denial and the earlier verifier assumption failure remain preserved separately from the genuine product regression.

The new regression loads the actual extension in isolated headless Chromium. It does not establish natural worker-idle frequency, discarded-tab recovery, owner Chrome, cross-window behavior or arbitrary-site compatibility. The earlier six-site matrix remains incomplete. Screen-reader speech, human comprehension and whole-WCAG conformance remain unverified.

See [candidate evidence](evidence/goal-cycle-83/verified-candidate.json), [release evidence](evidence/goal-cycle-83/release-verification.json) and the earlier [extension attention evidence](evidence/goal-cycle-80/attention-verification.json). The release waited for natural memory recovery before running its unchanged guards. No unrelated process was stopped. No account, permission or resource policy changed.

## Extension download

The verified [extension download](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is **cv-b4c935a96a093566**: **465,122 bytes**, SHA-256 `cd6b4b7ba5055953e9a5f2592a95c3edfc8aeb0db33c4b35d0f5c24c056aa05a`. Its 25 payload files match the installed test build. The local archive ZIP has different container bytes but the same payload.

Downloading does not update an existing unpacked installation. Follow the [installation guide](https://clearview-brown.vercel.app/?view=install). Replace the installation's files, select Reload on Chrome's extension page, then refresh the inspected page. Compare Installed build with Download build. No extension permission expanded. Scanning does not apply repairs.

The frozen source archive contains 1,480 files from runtime source `61bc64c`. It is 102,054,666 bytes with SHA-256 `eae4fc56d38c75f8474e4812a549f484cd642c759490aad1ae7a2c330911ddaf`. Its documents describe the candidate snapshot before deployment closure. This current-release page supersedes older release labels. The next staging predecessor is the outer workspace's `work/vercel-goal-cycle-83`.

## Private demo and next work

The latest private review copy is [Cycle80](GOAL_CYCLE_80.md): 121.4 seconds, 1920×1080, output 60 fps, 83 captions and Liam narration. Its SHA-256 is `4162cba0112f4f4024d0d140b9cf7e58cec75afbc96dbb358ac99c0fe1261277`. It integrates the reviewed opening, mechanism and longer medical Apply shot. Full technical checks and independent inspection of 492 selected encoded frames passed. A separate QA-only continuation completed extraction after the original memory-guard stop; both records remain preserved. See [final bounded media verification](evidence/goal-cycle-80/media-verification.json). Cycle76 and earlier films remain preserved. Historical captures remain labeled; they do not demonstrate every later feature.

[Cycle81](GOAL_CYCLE_81.md) adds a separate quieter-music audio candidate. Its dry Liam recording, timing and 83 caption cues are unchanged. Encoded levels, exact duration and decoded clipping checks passed. The wider audit still found 14 ASR word spans below the 20 dB pre-master target. Listening quality and final source separation remain unverified. This candidate has not replaced the C80 movie audio.

The original Google AI audit conversation was recovered in Cycle83 and received a new focused critique. Its advice remains untrusted review input, not test evidence. The browser tool still blocks the installed extension's internal URL. Figma's tool-call quota remains unresolved. Human listening, continuous video playback and full workflow acceptance remain open. Public video hosting and final submission require separate authorization and eligibility confirmation. The deadline has passed; no submission is claimed. The goal remains active.
