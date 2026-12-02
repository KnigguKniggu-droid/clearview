# Cycle 97: show report-export feedback beside Save

## Reproduced baseline

The extension's export error and success message render above its report. Save report JSON renders below the report. A controlled browser test confirmed that this separation hides feedback from a keyboard user at Save.

The actual extension build was `cv-656fb647b9b3d0cd`. The fresh, owned Chromium inspector used a 420 × 900 viewport and a fictional page that produced a long real analyzer report. The toolbar opened the source-bound fallback inspector after a disclosed, one-use side-panel-open rejection. Trusted Tab and Enter inputs scanned once and saved twice. One `createObjectURL` call deliberately failed; the original method restored before throwing.

The error's rectangle ended at **−6515.3125 px**, above the viewport. Save remained focused, fully visible and center-hit, at **757.75–805.75 px**. The screenshot confirms no visible error near Save. The next Save produced one completed JSON download that matched the actual Scan response. Its success message also remained above the viewport.

The baseline returned `REPRODUCED_OFFSCREEN_EXPORT_ERROR`, expected exit 1, with `normalComplete: true`. Runtime guards passed. All three direct children exited with their expected codes. Chrome and the loopback server closed. Source state, financial choices and all bound inputs remained unchanged. No Review, Apply, Restore or Locate action occurred.

Private evidence: `work/goal-cycle-97/browser/native-run/export-guarded-2026-12-02T19-03-26.875156Z`. Frozen baseline binding SHA-256: `d3798fce6107819cb50fbd4331d17a77bc7689014b6f99ee3955281594fc4063`.

## Candidate work

Implementation is in progress. The proposed change places export-only feedback immediately before Save, keeps operational feedback in place, and retains keyboard focus. A separate candidate browser run must confirm whole-message visibility and successful recovery before publication. Adjacency alone is not proof of visibility.

This controlled failure does not establish the frequency of natural download errors. It does not verify the owner's installed Chrome extension, native side-panel behavior, assistive-technology speech or whole-WCAG conformance.
