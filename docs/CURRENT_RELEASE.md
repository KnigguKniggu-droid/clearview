# Current release — Cycle84 keyboard recovery

The latest verified [ClearView app](https://clearview-brown.vercel.app/) release is source [e234319](https://github.com/KnigguKniggu-droid/clearview/commit/e234319a89ee0004e043bfac0568668e9d350c60). Production deployment `dpl_7vvt1sxegZrrfrm5idqKp2XyBFxb` is Ready. Its [immutable deployment](https://clearview-hyfpvdmvf-kartikeya-lathi.vercel.app) contains the same release. The public interactive verification passed on December 2, 2026. This release updates extension keyboard recovery and Help placement. The web interface retains the Cycle82 behavior.

## What changed

When the inspected page closes or navigates, a removed Review now hands focus to the available recovery action only while the inspector still has the user's attention. Later focus, pointer, Tab, scroll input, blur, hidden state or source activation cancels that intent. Help now appears directly after Scan, before changing status content, so the tested recovery message does not push focused Help below the viewport.

The existing Retry handler is unchanged. No automatic scan, source activation, financial action or permission was added. The earlier worker-restart fix still reuses the validated inspector for the exact source. Financial choices remain unchecked until explicitly selected. Review and Apply remain separate. Restore preserves later conflicting changes. Imported reports remain read-only.

See [Cycle84](GOAL_CYCLE_84.md), [Cycle83](GOAL_CYCLE_83.md), [Cycle82](GOAL_CYCLE_82.md) and the historical [Cycle76 label release](GOAL_CYCLE_76.md).

## Verification boundary

- Cycle84 passed 1,018 unit/deployment tests, lint, types, build and packaging. All 215 panel tests passed.
- The installed-extension baseline failed three of four focus/visibility cases. The candidate passed all four unchanged cases: closure/navigation with retained attention or attention moved to Help. Each used one initial Scan and no later financial or source command.
- The native probe used real source events and a one-shot delay before the actual tab lookup. Only side-panel capability rejection was simulated to exercise fallback behavior. It did not substitute a tab lookup response.
- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46888187445) passed all 21 steps, including the full web and extension checks.
- Local and public release checks each passed 40 exact files, eight routes, three expected missing-asset responses, and two current/C83-predecessor opt-in, Apply and exact Restore cases. Both closed all seven owned processes with no cleanup errors.
- Product, build and verification inputs remained bound and unchanged. An earlier public attempt stopped before launching any child because memory was below its guard floor. It is preserved. A separate HTTP-only check passed 40 files but did not substitute for the later interactive gate.

The native regression uses isolated headless Chromium. It does not establish owner Chrome, screen-reader speech, cross-window behavior, all viewport sizes or arbitrary-site compatibility. A closed source cannot be inspected after removal. The earlier six-site matrix remains incomplete. Human comprehension and whole-WCAG conformance remain unverified.

See [candidate evidence](evidence/goal-cycle-84/verified-candidate.json) and [release evidence](evidence/goal-cycle-84/release-verification.json). Memory recovered before the unchanged browser guard admitted the successful run. No unrelated process was stopped and no resource policy changed.

## Extension download

The verified [extension download](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is **cv-0ef6d6fc9817487c**: **465,325 bytes**, SHA-256 `5f184247d76902a43f121ffb2833b1909984d9923b3e039d933b5ac2f6b9f0fc`. Its 25 payload files match the installed test build. The local archive ZIP has different container bytes but the same payload.

Downloading does not update an existing unpacked installation. Follow the [installation guide](https://clearview-brown.vercel.app/?view=install). Replace the installation's files, select Reload on Chrome's extension page, then refresh the inspected page. Compare Installed build with Download build. No extension permission expanded. Scanning does not apply repairs.

The frozen source archive contains 1,483 files from runtime source `e234319`. It is 102,068,415 bytes with SHA-256 `fdd31a4e8cb38621dbd9f1b4e3d4b6bdc587ea6dbe3a90567da87b482528cd0c`. Its documents describe the candidate snapshot before deployment closure. This current-release page supersedes older release labels. The next staging predecessor is the outer workspace's `work/vercel-goal-cycle-84`.

## Private demo and next work

The latest private review copy is [Cycle80](GOAL_CYCLE_80.md): 121.4 seconds, 1920×1080, output 60 fps, 83 captions and Liam narration. Its SHA-256 is `4162cba0112f4f4024d0d140b9cf7e58cec75afbc96dbb358ac99c0fe1261277`. It integrates the reviewed opening, mechanism and longer medical Apply shot. Full technical checks and independent inspection of 492 selected encoded frames passed. A separate QA-only continuation completed extraction after the original memory-guard stop; both records remain preserved. See [final bounded media verification](evidence/goal-cycle-80/media-verification.json). Cycle76 and earlier films remain preserved. Historical captures remain labeled; they do not demonstrate every later feature.

[Cycle81](GOAL_CYCLE_81.md) adds a separate quieter-music audio candidate. Its dry Liam recording, timing and 83 caption cues are unchanged. Encoded levels, exact duration and decoded clipping checks passed. The wider audit still found 14 ASR word spans below the 20 dB pre-master target. Listening quality and final source separation remain unverified. This candidate has not replaced the C80 movie audio.

The original Google AI audit conversation was recovered again for Cycle85. Its new critique informed a prepared recovery-copy proposal; that proposal is not part of this release and has not passed tests. Google advice remains untrusted review input. The browser tool still blocks the installed extension's internal URL. Figma's tool-call quota remains unresolved. Human listening, continuous video playback and full workflow acceptance remain open. Public video hosting and final submission require separate authorization and eligibility confirmation. The deadline has passed; no submission is claimed. The goal remains active.
