# Current release — Cycle82 report reading position

The latest verified [ClearView app](https://clearview-brown.vercel.app/) release is source [b8a5dbe](https://github.com/KnigguKniggu-droid/clearview/commit/b8a5dbeec2d6270424e2cf69848070466351a4f5). Production deployment `dpl_4yY8jmN3oiTGSKyViZjX2TDBeLVw` is Ready. Its [immutable deployment](https://clearview-dvyojkvgg-kartikeya-lathi.vercel.app) contains the same release. The strict public verification completed on December 2, 2026. This release changes the web report-import attention behavior. The extension payload is unchanged.

## What changed

A delayed invalid report import now preserves the reader's attention after wheel scrolling. It no longer pulls the page back to Open another. Without intervening input, normal focus recovery still returns to that button. The saved report's amounts and findings remain unchanged and read-only.

The earlier Find recovery remains: a hidden source receives a complete instruction beside its initiating button. Delayed extension responses respect wheel or scroll-key input. A background scan retains the instruction only while the source and hidden state still match.

The earlier proposed-field-name checks remain. Both Review interfaces show the exact proposed name. The analyzer rejects changed source context or changed proposals. Financial changes remain default-off until explicitly selected. Apply remains separate from Review. Restore preserves later conflicting page changes. Imported reports remain read-only.

See [Cycle82](GOAL_CYCLE_82.md), [Cycle79](GOAL_CYCLE_79.md), [Cycle80](GOAL_CYCLE_80.md) and the historical [Cycle76 label release](GOAL_CYCLE_76.md).

## Verification boundary

- Cycle82 passed 990 unit/deployment tests, lint, type checking, build and packaging.
- All 125 full built-app browser tests passed without retries, skips or flakes, including both new delayed-import cases and the existing keyboard recovery cases.
- The regression first failed against the old build: wheel scrolling reached y700, then completion focused Open another and returned to y354. The fixed build keeps the prior focus and visible reading position. Numeric scrollY changes with error insertion; an identical value is not claimed.
- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46878569597) passed all 21 steps.
- Local and public release checks each passed 40 exact files, eight routes, three expected missing-asset responses, and current/C79-predecessor opt-in, Apply and exact Restore cases.
- The unchanged extension retains its prior Cycle79 and Cycle80 installed-extension fixture evidence. Those tests were not rerun or relabeled as new owner-Chrome verification.

The new browser regression uses Playwright-managed headless Chromium. Earlier extension fixtures loaded the actual extension in isolated Chromium. Neither is the owner's native Chrome window, physical input or proof of arbitrary-site compatibility. The earlier six-site matrix remains incomplete. Screen-reader speech, human comprehension and whole-WCAG conformance remain unverified.

See [candidate evidence](evidence/goal-cycle-82/verified-candidate.json), [release evidence](evidence/goal-cycle-82/release-verification.json) and the earlier [extension attention evidence](evidence/goal-cycle-80/attention-verification.json). The first deployment attempt returned Not authorized. The existing sign-in and project association were valid. Retrying from the staged directory with the explicit existing workspace succeeded. No account or permission change occurred. The failed attempt remains preserved. No resource limit was reduced.

## Extension download

The verified [extension download](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is **cv-bbba3ff383673026**: **464,969 bytes**, SHA-256 `e37a306720b0b01079f9249fc4c95f818c0423aa0ccf6f291d5ef48dcf84f165`. Its 25 payload files match the installed test build. The local archive ZIP has different container bytes but the same payload.

Downloading does not update an existing unpacked installation. Follow the [installation guide](https://clearview-brown.vercel.app/?view=install). Replace the installation's files, select Reload on Chrome's extension page, then refresh the inspected page. Compare Installed build with Download build. No extension permission expanded. Scanning does not apply repairs.

The frozen source archive contains 1,477 files from runtime source `b8a5dbe`. It is 102,039,736 bytes with SHA-256 `ec39b6981a3d6eb6c95ca198063bcd06faa1142c982c25bc05f9c5cb41b8093b`. Its documents describe the candidate snapshot before deployment closure. This current-release page supersedes older release labels. The next staging predecessor is the outer workspace's `work/vercel-goal-cycle-82`.

## Private demo and next work

The latest private review copy is [Cycle80](GOAL_CYCLE_80.md): 121.4 seconds, 1920×1080, output 60 fps, 83 captions and Liam narration. Its SHA-256 is `4162cba0112f4f4024d0d140b9cf7e58cec75afbc96dbb358ac99c0fe1261277`. It integrates the reviewed opening, mechanism and longer medical Apply shot. Full technical checks and independent inspection of 492 selected encoded frames passed. A separate QA-only continuation completed extraction after the original memory-guard stop; both records remain preserved. See [final bounded media verification](evidence/goal-cycle-80/media-verification.json). Cycle76 and earlier films remain preserved. Historical captures remain labeled; they do not demonstrate every later feature.

[Cycle81](GOAL_CYCLE_81.md) adds a separate quieter-music audio candidate. Its dry Liam recording, timing and 83 caption cues are unchanged. Encoded levels, exact duration and decoded clipping checks passed. The wider audit still found 14 ASR word spans below the 20 dB pre-master target. Listening quality and final source separation remain unverified. This candidate has not replaced the C80 movie audio.

The original Google AI audit conversation was recovered in Cycle83 and received a new focused critique. Its advice remains untrusted review input, not test evidence. The browser tool still blocks the installed extension's internal URL. Figma's tool-call quota remains unresolved. Human listening, continuous video playback and full workflow acceptance remain open. Public video hosting and final submission require separate authorization and eligibility confirmation. The deadline has passed; no submission is claimed. The goal remains active.
