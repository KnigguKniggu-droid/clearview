# Extension recovery during repeated page changes

When a source page navigated or closed during a pending lookup, the inspector could ignore that later event. An older lookup could then enable Scan for a closed page or display an obsolete page title. The inspector now keeps the source identity while its display is loading. Every later event for that source invalidates older results. A bound inspector continues to use its original tab; unrelated tabs cannot take over.

The review also found a keyboard-focus gap. The first page change removed the focused review. A second change could erase the pending focus recovery. The inspector now carries that recovery to the latest Scan or Retry control only while the same source and uninterrupted user attention still own it. Moving focus or leaving the window cancels that recovery. Explicit Retry retains its separate focus rules.

Help and privacy text now explain that website handlers can react to changed checkboxes. A repaired button still invokes the website's action when the person activates it. Restore uses ownership checks and preserves conflicting later edits. Financial changes remain explicitly opt-in.

## Verification

Two source-event regressions failed before the first fix. Two retained-attention focus cases failed before the follow-up fix, while the four cancellation cases passed. The final ten focused cases and all 300 side-panel tests pass. Independent source review checked source identity, epochs, focus ownership and the corrected wording.

Final `npm run verify` passed 1,129 tests, lint, workspace type checks, production builds and extension packaging. See [the local verification receipt](evidence/goal-cycle-144/local-verification.json) for exact source hashes and limits. The public app remains C129 until a separate release record confirms deployment. A local build does not update an unpacked installation.

## Limits

The new race cases use controlled Chrome API responses in JSDOM. They establish the handler sequence, not how often native Chrome produces that ordering. The native browser tool refused navigation to its extension settings page; no fresh installed-Chrome check was completed. Help text height and screen-reader speech were not newly measured. The saved-report code audit found no confirmed new defect; native file-picker cancellation remains unverified. The original Google AI conversation remains preserved. No replacement conversation or new critique is claimed.
