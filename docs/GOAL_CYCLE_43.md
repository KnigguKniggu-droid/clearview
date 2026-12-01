# Cycle 43 — accessible names, form labels, and source freshness

ClearView's bounded name helper now includes meaningful image alternatives and supported descendant names. Associated image labels also satisfy the form-label check, so already-named controls do not receive unnecessary missing-label repair proposals. Decorative and hidden-image negatives remain covered. The helper preserves name precedence, explicit hidden references, closed-details boundaries, and privacy exclusions. This is not a complete AccName implementation.

## Measured evidence

The original local fixture reproduced seven false unnamed-control findings across ordinary and edge cases. A separate form fixture reproduced two false, repairable `WCAG-3.3.2` findings. The candidate matched actual Chromium accessibility-tree names and finding decisions for **26 control cases and six form-label cases**. Five genuinely unnamed control cases and two empty-alt form-label cases still warn. These counts describe synthetic fixtures, not a live-site defect rate. [Sanitized AX and form receipt](evidence/cycle43/naming-ax.json)

The component run used `cv-de3869f14f0fdb15`. Its tested `dom.js` SHA-256 remains `9e952217bd3d51c67d82359eb03dcf2eb985311568be07497d92b831567fd3a2` in final local candidate `cv-b7ccd4161985d657`. The later change added the extension's private source-name binding and a read-only helper export.

![Synthetic fixture containing the 26 accessible-name controls](evidence/cycle43/ax-name-fixture.png)

The synthetic form-label image is available [at full size](evidence/cycle43/form-label-fixture.png). It shows blank text fields and unchecked checkboxes. Image dimensions, hashes, build identities, and captions are in the [capture manifest](evidence/cycle43/capture-manifest.json).

## Actual extension: failure retained, then corrected

The first real unpacked-extension run passed **23 checks and failed two**. Changing only a finding button's image alt after Scan still allowed Locate to return the old report. Component name parity did not prove this integration path was safe.

The fix privately captures finding-source element identity and name when accepting a report. Locate checks the requested source before highlighting and after host reactions. It does not refresh review authority, include names in the response schema, or treat its own outline style as page drift. Repeated unchanged Locate, unrelated countdown copy, price checks, and conflict-aware Restore remain covered.

The unchanged actual-extension fixture then passed **25/25 checks** on `cv-b7ccd4161985d657`. It used an owned isolated Chromium profile, the actual installed service worker, toolbar action, docked panel, and Scan/Locate message path. The changed source returned `STALE_REPORT`; the panel offered Rescan. No Apply or Restore ran in this fixture. [Sanitized before/after receipt](evidence/cycle43/extension-locate.json)

![Actual extension panel showing Previous scan — rescan needed and a Scan this page again button](evidence/cycle43/extension-stale-panel.png)

## Local verification and CI status

Local verification passed **745 unit/deployment tests**: 420 analyzer, 53 reporting, 243 extension, and 29 deployment. Lint, type checks, and builds passed. The separate local web suite passed **102/102 E2E tests**. Its `index-DW_MwuJ-.js` and `index-BNVZPu0S.css` assets were unchanged by the later stale-Locate fix. Additional actual-extension fixtures passed **30 price-association checks**, **70 fragmented-price checks**, **35 stale-evidence checks**, **37 reference-price checks**, and **38 external-name checks**. [Verification summary](evidence/cycle43/verification.json)

The external-name fixture changed referenced `aria-labelledby` text and image alt while the button's own HTML stayed unchanged. Both changes caused stale rejection. Explicit Rescan then allowed Locate with a new report ID on the original button. This validates those two indirect-name paths; it does not establish all possible name dependencies.

The two Cycle 42 CI failures remain recorded. [Run 46678255838](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46678255838) failed an obsolete screenshot-width assertion. [Run 46680600730](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46680600730) passed web E2E, then timed out before the first reference-price Scan; its cause remains **UNKNOWN**. The test harness now waits for the installed worker and toolbar listener. Its corrected local run passed 37/37, but that does not prove the unknown CI cause. No timeout increase, extra toolbar retry, or weakened assertion was added.

The runtime is now published and its exact CI passed. See the [current release](CURRENT_RELEASE.md) and [publication evidence](evidence/cycle43/publication.json). Raw logs, profiles, tokens, report UUIDs, and local paths remain private. These checks do not establish full AccName/WCAG AAA compliance, privacy certification, an owner-installed browser result, screen-reader speech, or audio listening quality. The earlier 92 Wikipedia findings remain unclassified.
