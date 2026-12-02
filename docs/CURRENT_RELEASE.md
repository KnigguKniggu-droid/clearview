# Current release — Cycle85 page recovery guidance

The latest verified [ClearView app](https://clearview-brown.vercel.app/) release is source [549f88a](https://github.com/KnigguKniggu-droid/clearview/commit/549f88a8421405c6ced02690aa0e6ffe02a37b71). Production deployment `dpl_8SGDkRWoaAiJhqPMxFrx61eBjrko` is Ready. Its [immutable deployment](https://clearview-i3vfffn0j-kartikeya-lathi.vercel.app) contains the same release. Public interaction verification passed on December 2, 2026. This release improves extension recovery instructions. The web interface retains the Cycle82 behavior.

## What changed

When ClearView cannot reach the original page, it now explains two distinct next steps. If the page remains open, use **Try finding page again**. If it was closed, open a webpage and select the ClearView toolbar icon. An arbitrary lookup failure no longer implies permanent closure. The generic introduction is hidden while this error is shown. Pending lookup displays **Finding a page…** and explains that Scan is not available yet.

The Cycle84 keyboard recovery and stable Help position remain. Retry still targets the original bound page. No automatic scan, source activation, financial action or permission was added. Financial choices remain unchecked until selected. Review and Apply remain separate. Restore preserves later conflicting changes. Imported reports remain read-only.

See [Cycle85](GOAL_CYCLE_85.md), [Cycle84](GOAL_CYCLE_84.md) and [Cycle83](GOAL_CYCLE_83.md).

## Verification boundary

- All 225 panel/target tests and 1,019 unit/deployment tests passed, together with lint, types, build and packaging.
- The installed-extension candidate passed four recovery cases and 21 copy/geometry checks. These include the full error paragraph and Retry at 420 and 320 pixels, plus an actual same-bound Retry. The baseline's copy failures remain recorded.
- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46893752793) passed all 21 steps, including full web and extension checks.
- Local and public release checks each passed 40 exact files, eight routes, three expected missing-resource responses and two current/C84-predecessor opt-in, Apply and exact Restore cases. The public run was `public-guarded-20261202T153155.325245Z`.
- All seven owned processes closed after the public check. The browser closed; release inputs and HEAD remained unchanged. Earlier admission failure and separate HTTP-only evidence remain preserved. Memory recovered naturally before the unchanged guard admitted the successful check. No redeployment was needed.

The native recovery probe uses isolated headless Chromium. It delays a real tab lookup and simulates only side-panel capability rejection to exercise fallback behavior. It does not establish physical owner Chrome, screen-reader speech, human comprehension, arbitrary-site compatibility or whole-WCAG conformance. The historical six-site matrix still has an unavailable Wikipedia case.

See [candidate evidence](evidence/goal-cycle-85/verified-candidate.json) and [release evidence](evidence/goal-cycle-85/release-verification.json).

## Extension download

The verified [extension download](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is **cv-ee0bbceab82da282**: **465,373 bytes**, SHA-256 `d484ef65eb1c7131a9f36dc0951599b4f0ad0558ab82650274efb36b52f28e1d`. Its 25 payload files match the installed test build. The local archive ZIP has different container bytes but the same payload.

Downloading does not update an unpacked installation. Follow the [installation guide](https://clearview-brown.vercel.app/?view=install). Replace its files, select Reload on Chrome's extension page, and refresh the inspected page. Compare Installed build with Download build. Scanning does not apply repairs.

The frozen source archive contains 1,486 files from runtime source `549f88a`. It is 102,081,653 bytes with SHA-256 `db13d5a0d9fef7ded12de2818102c82faee7d68e9d89d77d09cdd25b2799a6c7`. Its documents describe the candidate before deployment closure. This page supersedes older release labels. The next staging predecessor is the outer workspace's `work/vercel-goal-cycle-85`.

## Private demo and next work

The latest private full movie remains [Cycle80](GOAL_CYCLE_80.md): 121.4 seconds, 1920×1080, output 60 fps, 83 captions and Liam narration. SHA-256: `4162cba0112f4f4024d0d140b9cf7e58cec75afbc96dbb358ac99c0fe1261277`. Technical checks and independent inspection of 492 selected encoded frames passed. Continuous viewing, listening and complete workflow acceptance remain open. Historical product captures remain labeled.

[Cycle81](GOAL_CYCLE_81.md) is a separate quieter-music audio candidate. Its bounded signal checks passed. It has not replaced the C80 movie audio. Perceptual comparison is still required.

The same original Google AI conversation reviewed actual Cycle85 screenshots. Its disabled-Scan appearance hypothesis informed a separate Cycle86 candidate, which passed 229 private component tests but is not in this release. Native rendering and release checks remain pending. Google advice is review input, not proof. Figma still rejects screenshot calls because of its Starter tool-call quota. Public video hosting and final submission remain separately unauthorized; eligibility is unresolved and the deadline has passed. The goal is active.
