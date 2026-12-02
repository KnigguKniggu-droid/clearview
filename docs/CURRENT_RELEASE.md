# Current release — Cycle 86 unavailable Scan state

The latest verified [ClearView app](https://clearview-brown.vercel.app/) release is source [`2d95da5`](https://github.com/KnigguKniggu-droid/clearview/commit/2d95da5251de861fb7c23dc29b4637d3ab26520e). Production deployment `dpl_65qZERnT43bAJWCLsunyqnnodasD` is Ready. The [immutable deployment](https://clearview-hygak65yo-kartikeya-lathi.vercel.app) contains the same release. Public interaction verification passed on December 2, 2026. This release changes the extension Scan label and disabled appearance. The web interface retains the Cycle 82 behavior.

## What changed

When no page is ready, the disabled control now says **Scan unavailable**. Its neutral border appears immediately, with no transition from the active border. Busy state keeps **Checking this page…**. Ready and previously scanned states keep **Scan this page** and **Scan this page again**.

The Cycle 85 recovery instructions and Cycle 84 focus/Help behavior remain. Retry targets the original bound page. No automatic Scan, source activation, financial action or permission was added. Financial proposals remain off until selected. Review and Apply remain separate. Restore preserves later conflicting changes. Imported reports remain read-only.

See [Cycle 86](GOAL_CYCLE_86.md), [Cycle 85](GOAL_CYCLE_85.md) and [Cycle 84](GOAL_CYCLE_84.md).

## Verification boundary

- All 1,023 unit/deployment checks passed, together with lint, types, build and packaging. The private panel/target component proof passed 229 cases.
- The installed-extension candidate passed four independent fresh sessions, 18 Scan checks and 21 copy/geometry checks. Disabled text and accessibility names agree, with native disabled state and a neutral border. Opaque CSS text contrast measured 8.3252:1. Full recovery text and Retry fit at 420 and 320 pixels in the retained-attention case. Later Help keeps its visible focus; this does not claim the error is simultaneously visible below expanded Help.
- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46918988059) passed all 21 steps, including web and extension checks.
- Local and public release checks each passed 40 exact files, eight routes, three expected missing-resource responses and two current/C85-predecessor opt-in, Apply and exact Restore cases. The public run was `public-guarded-20261202T155453.868102Z`.
- All seven observed owned Job members closed after the public check. The browser closed. Release inputs and HEAD stayed unchanged. The earlier local admission failure remains preserved; no child started during that failure.

The installed regression uses Playwright-installed headless Chromium with a controlled real lookup delay and simulated side-panel capability rejection. It does not prove owner-profile Chrome behavior, screen-reader speech, human comprehension, arbitrary-site compatibility or whole-WCAG conformance. Four fresh sessions do not establish one persistent browser completing all four cases or lower product memory use. The earlier RSS/transition failure remains failed.

See [candidate evidence](evidence/goal-cycle-86/verified-candidate.json) and [release evidence](evidence/goal-cycle-86/release-verification.json).

## Extension download

The verified [extension download](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is **cv-c67dcef6724e7a3b**: **465,367 bytes**, SHA-256 `69e0ba8e314de7c7f7c25bc50175fe832989098597fccf1a7016ffd2310bf149`. Its 25 payload files match the installed test build. The local archive ZIP has different container bytes but the same payload.

Downloading does not update an unpacked installation. Follow the [installation guide](https://clearview-brown.vercel.app/?view=install). Replace its files, select Reload on Chrome's extension page, and refresh the inspected page. Compare Installed build with Download build. Scanning does not apply repairs.

The source archive contains 1,489 files from runtime source `2d95da5`. It is 102,094,852 bytes with SHA-256 `0c433b54fc7561c1280d45f7403810e2af4713f58025cdb7c7648f3338876e87`. Its documents describe the candidate before release closure. This page supersedes older release labels. The next staging predecessor is the outer workspace's `work/vercel-goal-cycle-86`.

## Private demo and remaining limits

The latest private full movie remains [Cycle 80](GOAL_CYCLE_80.md): 121.4 seconds, 1920×1080, output 60 fps, 83 captions and Liam narration. SHA-256: `4162cba0112f4f4024d0d140b9cf7e58cec75afbc96dbb358ac99c0fe1261277`. Technical checks and independent inspection of 492 selected encoded frames passed. Continuous viewing, listening and complete workflow acceptance remain open. Historical product captures remain labeled.

[Cycle 81](GOAL_CYCLE_81.md) is a separate quieter-music audio candidate. Its bounded signal checks passed. It has not replaced the C80 movie audio. Perceptual comparison remains required.

The original Google AI conversation supplied the disabled-Scan appearance hypothesis. The C86 source and runtime checks now provide the bounded evidence above; Google advice itself is not proof. The recorded Figma Starter tool-call quota remains a separate workflow limit. Public video hosting and final submission remain separately unauthorized; eligibility is unresolved and the deadline has passed. The goal remains active.
