# Cycle 07: clear operation results and honest stale-report state

**Runtime `036753b1a58583db9eb03feebd87cc90965b37a4` is published and delivery checks pass.** This cycle started from `db8e3e82befd151ec87246c128a05b120c6bfaee`. CI run `46555120227` completed successfully. The continuous-improvement goal remains active.

## Extension changes

A confirmed, non-empty, fully successful Apply now shows one complete operation message in the existing mounted, polite status region. The lower duplicate is suppressed only when the report remains active, both applied counts are positive, and neither the operation nor the repair summary records skips or conflicts. Zero, partial, skipped, conflicting and Restore results retain their persistent details. Finding counts and changed-target counts remain distinct.

A stale response or timeout can leave the last successful report in memory. That retained evidence now has explicit historical scope:

- The hero says **Previous scan — rescan needed**. Its repaired-item count describes the last scan, and its current state is marked unknown. The stale hero no longer uses the applied styling or success check icon.
- Retained operation counts say **Previous operation** and ask for a new scan. A prior complete Apply becomes visible as history instead of remaining suppressed.
- The receipt says **Last-Scanned Amounts**. Selected and unchecked extras, totals, exclusions and empty results identify their earlier-scan scope. Original amounts and evidence remain available.
- Findings, scores and the export action identify the last scan. Partial/expired warnings direct the user to rescan before applying or restoring.
- An unresolved Apply review no longer says “Nothing applied yet.” It states that the earlier selection does not confirm which changes were applied. A timed-out change may still be finishing.

The existing failure alert and disabled-until-rescan protection remain. A successful new scan clears stale history. A successful current Restore remains an ordinary result. Generic Locate or export errors do not automatically relabel the report as stale.

No analyzer, repair engine, source binding, financial calculation, financial evidence gate, state transition, request handler or focus behavior changed. Optional financial changes still require explicit selection. Checkout, recurring-charge, subscription-cancellation and conflict-aware Restore caveats remain. No automatic rescan was added.

## Failures observed before the passing gates

The first focused regression failed because complete Apply still rendered its full operation result twice: 55 tests passed and one failed. Historical-state coverage then reproduced six failures across full/partial Apply followed by stale, page-changed or timed-out Restore. The later whole-report audit reproduced nine failures involving stale hero/receipt claims and the unresolved Apply review. The final sidepanel suite passes all 65 tests.

The new runtime assertion also failed against the previous built extension: **Successful Apply must retain one complete polite operation message without a second visible copy.** After the corrected build, the actual unpacked panel contains one full message with `role="status"` and `aria-live="polite"`.

The first integrated verification failed despite 129 extension assertions passing. Three new export fixtures restored their URL mock before a scheduled cleanup ran, causing `TypeError: URL.revokeObjectURL is not a function`. The tests now advance their owned one-second timers while the mock is active and verify the revocation. Production browser URL handling did not change. The complete extension suite then passed without unhandled errors.

Private red/green logs and source receipts remain under `work/goal-cycle-07/status-copy`. The old-build runtime failure is in `work/goal-cycle-07/runtime-message-red.log`; the initial integrated failure is in `work/goal-cycle-07/verify.log`.

## Verification

| Gate | Result |
| --- | --- |
| Root `npm run verify` | 327 tests passed: 128 analyzer, 52 reporting, 129 extension and 18 deployment. Lint, type checks and builds passed. |
| Real unpacked extension | 44 checks passed in Chromium `159.0.8154.6`. |
| Forced fallback | 39 checks passed. Simulated capability failures remain distinct from native browser support. |
| Local browser suite | 46 tests passed in 44.0 seconds. |
| Non-stale presentation preservation | Seven isolated DOM comparisons are byte-identical to the verified history-only candidate: scan, review, complete Apply, partial Apply, financial Apply, Restore and Locate. |
| Stale-panel text contrast | Calibrated 7:1 threshold; 56 measured passes, no violations or incomplete results in the captured stale state. |

The build regenerated both download copies from the tested extension. The 25-file ZIP is 454087 bytes, SHA-256 `5e2b177c14a596fed475c371871e26a2ad9b462ad3ef9a35c41faf7181f9d6d6`. The production browser download subsequently matched all 25 tested files in 1.7 seconds. Delivery verification is recorded separately below.

See the [44-check runtime receipt](evidence/extension-runtime-2026-12-01T01-37-06.560Z/receipt.json), [320 px applied panel](evidence/extension-runtime-2026-12-01T01-37-06.560Z/extension-panel-active-320.png), and [420 px stale panel](evidence/extension-runtime-2026-12-01T01-37-06.560Z/extension-stale-restore-420.png). Root reviewed these applied/stale samples and found no clipping in them. The panel remains verbose. Restore still requires scrolling from the whole-panel top; this cycle makes no new above-the-fold claim.

## Bounded fault-injection method

The runtime test loaded the real unpacked extension and used `Extensions.triggerAction` to invoke its toolbar action. It did not change host permissions. It first performed an explicitly selected repair on the medical fixture.

The test then injected one `PAGE_CHANGED` response into the isolated panel's Restore request. No source revert occurred during this injection. The page checkbox remained in its changed state while the panel displayed historical scope and disabled mutation. This deliberately exercises the failure presentation; it is not evidence of a naturally occurring engine failure.

A subsequent real scan cleared stale history. Real keyboard activation of Restore then restored the explicitly changed checkbox. At 320 × 568, two Tab presses from Scan brought the 52 px Restore button into view before Enter activation. The receipt separately records exact captured-attribute rollback on the W3C test page.

## Same-conversation design review

The original Google AI Mode conversation, **Audit Clearview Accessibility Copy**, was recovered through its visible history and reused. No replacement conversation was started. It received the actual 420 px stale and 320 px applied extension captures, with the fault-injection method and human-testing limits stated. These screenshots were scrolled to the summary card, not the whole-panel top.

Google recommended placing an enabled Scan action beside the stale warning and shortening or disclosing the long nonvisual verification guidance. These are screenshot-based design recommendations, not demonstrated participant failures. Root also observed the long paragraphs. The existing Scan button remains enabled above the captured area, so the disabled Restore is not a functional dead end.

The next bounded candidate is an explicit in-card rescan using the existing handler, followed by a short visible verification cue and optional detailed instructions. This candidate is not implemented in the published cycle07 release. Verify source binding, keyboard focus when the clicked control unmounts, timeout/partial states, target sizes and contrast before adopting it. [W3C cognitive guidance](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o2p04-page-important/) supports making important actions easy to find. [GOV.UK details guidance](https://design-system.service.gov.uk/components/details/) permits optional supporting content but cautions against hiding information most users need. Keep consent, checkout limits, stale-state limitations and immediate recovery instructions visible.

Google's output remains review input. It previously misstated archive checksums; the checked release manifest is authoritative. It did not verify audio, listening, screen-reader behavior, actual browser zoom or final-film quality. The private review record is `work/goal-cycle-07/google-review.md`.

## Publication, media and remaining limits

Runtime `036753b1a58583db9eb03feebd87cc90965b37a4` is live at [ClearView](https://clearview-brown.vercel.app/). Vercel deployment `dpl_Hbt5Q9sxD2sof25ki3mEPSDfv8vB` is Ready. The [production receipt](evidence/production-cycle07.json) verifies 34 exact files, eight route/header checks and three missing-resource 404 checks. Both the predecessor and current document passed explicit financial opt-in, Apply and exact source Restore. The actual downloadable archive matches all 25 tested extension files.

Only the extension ZIP changed among the published static files. The other 33 web files are byte-identical to the predecessor. The visible UI changes therefore arrive through the updated extension; this cycle does not introduce a new web-sandbox appearance. CI run `46555120227` completed successfully for the exact published runtime.

R14 remains the complete delivered film. Current video-tooling evidence records 40 static tests and two Win32 checks. Media regression evidence includes 46 exact pixel comparisons, seven archived anchors and 36 passing encoded exit frames. The 360-frame render profiles are running; profile results remain pending. Full-film assembly, continuous viewing and final audio verification remain pending. Preserve the approved Liam audio, subtitle clock, historical source labels and 1080p60 requirement. No new completed film or human listening pass is claimed by this cycle.

Human screen-reader use, actual browser zoom, participant comprehension, human listening and owner-installed final Apply/Restore remain UNKNOWN. Unit DOM comparisons and isolated unpacked Chromium checks do not replace those tests. The contrast results do not establish full WCAG conformance. Public video hosting and final Devpost submission still require separate authorization and eligibility confirmation.
