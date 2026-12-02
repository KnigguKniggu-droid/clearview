# Current release â€” Cycle 92 Retry focus

The verified [ClearView app](https://clearview-brown.vercel.app/) serves source [`3463734`](https://github.com/KnigguKniggu-droid/clearview/commit/34637340fa12e6705a2c098c95c0600f39241cf9), build **cv-656fb647b9b3d0cd**. Deployment `dpl_38r9XtBg9hzkHBwjWfNLfdB9eSYg` is Ready in production. The [immutable deployment](https://clearview-o5bmtr88i-kartikeya-lathi.vercel.app) contains the same release. Public verification passed on December 2, 2026.

## What changed

A delayed **Try finding page again** response now preserves the user's later choice of focus. If the user moves to Help, completion leaves focus there. If attention stays with Retry, completion focuses Scan on success or the new Retry button on failure. Later source requests and disposed panels cannot reuse the focus intent.

Source selection, scanning, financial opt-in, repair and conflict-aware Restore are unchanged. Imported reports remain read-only. The Help installation/update guide link from Cycle 91 remains available.

## Verification

- All **1,040 checks** passed: 594 analyzer, 59 reporting, 358 extension and 29 deployment. Lint, types, build and packaging passed.
- Four native installed-extension cases at 420px passed. The old build reproduced both Help-focus failures while passing both untouched controls. The new build passed all four using the same assertions and trusted keyboard input. No Scan, repair, injection or source change occurred. All 57 baseline and 59 candidate owned process members closed normally.
- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46931918489) passed all **21 steps**, with no annotations.
- Local and public release gates each passed **40 files, eight routes, three expected 404s and two current/C91-predecessor interaction cases**. Each case began with financial opt-in off, applied explicitly selected sample changes and restored the captured source state. Each gate closed its seven owned process members. Bound inputs and HEAD stayed unchanged.

The first native harness failed before activating Retry because Enter lacked its generated carriage return. Its failure remains preserved. A separately reviewed adapter corrected the input and failed-attempt accounting without relaxing assertions or guards. The first staging attempt also stopped before creating outputs because the verified public ZIP was still uncommitted; the final source commit includes it.

These checks use isolated automated Chromium and disclosed failure/latency simulation. They do not prove owner-profile Chrome behavior, natural failure frequency, assistive-technology speech, human comprehension, arbitrary-site compatibility or whole-WCAG conformance. The owner-browser check stopped at a CUA input-geometry limitation before toolbar or Scan. The original Google AI conversation reviewed this cycle; its critique is not proof.

See [Cycle 92](GOAL_CYCLE_92.md), [candidate evidence](evidence/goal-cycle-92/verified-candidate.json) and [release evidence](evidence/goal-cycle-92/release.json).

## Download and archives

The [extension download](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is version 1.0.0, build **cv-656fb647b9b3d0cd**: **465,703 bytes**, SHA-256 `103a39fc516a623932d2e7d2e46da933e5ce5b16404670100735d9c01eb9d9de`. Its 25 payload files match the installed test build.

Downloading does not update an unpacked installation. Follow the [installation guide](https://clearview-brown.vercel.app/?view=install). Replace its files, select Reload on Chrome's extension page, refresh the inspected page, and compare Installed build with Download build.

The source archive contains 1,502 files from runtime source 3463734: 102,529,792 bytes, SHA-256 `93c6cf77344a2c16e182bee651c5c83ac946ef7a311acd133e9149d7d1a27926`. Its documents retain the pre-publication checkpoint. The local extension archive is 462,595 bytes, SHA-256 `71987e6de64454c8162270047f536674dbba6ea0118ee3037c5db2fca2669404`. Its container differs from the public ZIP, but all payload files match.

The next staging predecessor is outer `work/vercel-goal-cycle-92`, runtime source 3463734. A later documentation-only commit is not that runtime predecessor.

## Separate media scope

C90 remains the private 1080p60/Liam film. Known holds, continuous viewing/listening and complete creator-workflow acceptance remain unresolved. Archive QA preserves the historical C76 hash only; it does not approve C90. No film is in these archives. Public video hosting and final submission remain pending separate authorization and eligibility confirmation.
