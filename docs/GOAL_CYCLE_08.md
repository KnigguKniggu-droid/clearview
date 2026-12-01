# Cycle 08: nearby rescan and shorter verification guidance

**Runtime `09e61fba92cb9248e995ea834857503925270810` is published and production checks pass.** This cycle started from source `3c909e005c30965615f896242a15af4f9695a724`. The continuous-improvement goal remains active.

## Objective

Make recovery available beside a stale report. Reduce the initial reading load after Apply without hiding financial limits, consent or Restore warnings. These two priorities came from the existing Google AI Mode conversation, **Audit Clearview Accessibility Copy**, after it received actual cycle 07 screenshots. Google advice is untrusted review input.

## Implementation

When the report is stale, the summary replaces its disabled mutation control with **Scan this page again**. The control uses the existing scan operation. It never applies changes automatically. It has a 52 px minimum height and keeps the existing blue action style.

A keyboard-initiated recovery returns focus to the refreshed summary heading. A failed scan returns focus to the recovery control. This behavior is cancelled if the user moves focus, presses Tab, clicks elsewhere, leaves the panel, changes the source tab or supersedes the request. The heading is not added to sequential Tab navigation. The existing polite status region remains.

Applied-state guidance now keeps a short visible reminder that some changes need keyboard and screen-reader checks. A native disclosure, **How to check label and keyboard changes**, contains the detailed instructions. Subscription-cancellation limits, checkout verification, financial selection and conflict-aware Restore warnings stay outside this disclosure. Stale guidance explicitly describes earlier changes and asks for a rescan first.

The analyzer, financial derivations, opt-in defaults and repair engine are unchanged. Source confirmation retains its existing behavior; its mismatch branch now cancels only the matching recovery-focus request.

## Evidence recorded so far

- The old source failed 10 recovery tests. An independent review then found a source-confirmation race; its regression failed before the fix.
- The recovery candidate passed 140 extension tests. An intermediate JSDOM disabled-button blur fixture failure is preserved in the private logs.
- The old guidance failed five new assertions. The combined candidate passed 145 extension tests with no unhandled-error markers. ESLint passed.
- Independent static reviews found no remaining blocker in recovery focus or guidance scope. These reviews do not establish browser or assistive-technology behavior.
- Root added browser assertions for disclosure keyboard operation, visible financial warnings, 320/420 px recovery geometry, successful recovery focus and focus preservation after the user moves elsewhere. These checks pass in the actual unpacked extension.
- The first browser run failed because an existing stale-review assertion dereferenced the removed disabled `.safe-button`. The assertion now verifies no enabled mutation control and an enabled nearby rescan. A related wait now tolerates the control being absent during recovery. Production code did not change to accommodate this fixture. The failed log remains at `work/goal-cycle-08/runtime.log`.

Private evidence: `work/goal-cycle-08/receipt.json`, `guidance/receipt.json`, `focus-audit/REVIEW.md`, and `focus-audit/GUIDANCE_REVIEW.md`. Failed baselines remain alongside the passing logs.

## Verification

| Gate | Result |
| --- | --- |
| Root `npm run verify` | 343 tests passed: 128 analyzer, 52 reporting, 145 extension and 18 deployment. Lint, types and builds passed. |
| Real unpacked extension | 49 checks passed. Includes real scan, financial opt-in, Apply, Locate, keyboard recovery and exact Restore. Fault-injected stale responses are explicitly identified in the receipt. |
| Forced fallback | 39 checks passed. This remains a capability-failure simulation, not a claim of support in every native browser host. |
| Local web suite | 46 tests passed in 40.9 seconds. |
| Expanded guidance contrast | 62 measured passes at the calibrated 7:1 threshold; no violations or incomplete results. |
| Recovery geometry | 52 px control height, no horizontal overflow at 320/420 px. |
| Recovery focus | Refreshed heading receives a visible 3 px ring; another test pauses a real scan response and verifies that user-moved focus stays on its chosen control. |

Root viewed the 320/420 px stale panels and expanded 320 px guidance. No clipping appeared in these samples. The summary remains verbose; important limits stay visible. The source-only onboarding audit found no correction needed in existing installation and scan instructions.

Evidence: [49-check runtime receipt](evidence/extension-runtime-2026-12-01T02-09-25.367Z/receipt.json), [320 px recovery](evidence/extension-runtime-2026-12-01T02-09-25.367Z/extension-stale-restore-320.png), [420 px recovery](evidence/extension-runtime-2026-12-01T02-09-25.367Z/extension-stale-restore-420.png), [expanded guidance](evidence/extension-runtime-2026-12-01T02-09-25.367Z/extension-verification-guidance-320.png). Private logs remain under `work/goal-cycle-08`.

The regenerated extension ZIP contains 25 files, 454559 bytes, SHA-256 `3fd2035202f74f6c6590d50ccc237bab08957ab64580707a5e76e5bf02b4e214`. Vercel deployment `dpl_8FX7QRxHQBuVwqgquYbqVguyfgnT` is Ready. All 34 public files match the staged bytes; eight route/header checks and three missing-resource 404 checks pass. The public download matches all 25 tested files in a 1.6-second browser run. Both previous/current documents pass explicit opt-in, Apply and exact Restore. See [production evidence](evidence/production-cycle08.json).

Only the extension ZIP changed among the public static files. The other 33 files remain byte-identical to cycle07. This is an extension interaction update, not a new sandbox appearance. Existing unpacked installations need their files replaced and extension reloaded. The prior complete production UI suite remains historical evidence; this cycle reran the affected public download and both document flows.

GitHub CI run [46559360694](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46559360694) completed successfully for the exact published runtime.

## Google re-audit

The original **Audit Clearview Accessibility Copy** conversation received these three actual UI images and the final R15 storyboard. It reported no new concrete visible defect in those samples. Root rejected two overclaims: the screenshots were scrolled to the summary and do not establish visibility from the panel top; eight storyboard frames cannot establish no clipping across the whole film. Root sent these corrections into the same conversation. No replacement conversation was created.

Google recommended an uninterrupted human listening/playback check, especially the medical action sequence. That remains UNKNOWN. Its critique is review input, not an accessibility or media-quality test. The private record is `work/goal-cycle-08/google-review.md`.

Human screen-reader use, actual browser zoom, participant comprehension and owner-installed final Apply/Restore remain UNKNOWN. A contrast measurement is not full WCAG conformance.

## Research used

[W3C focus-order guidance](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) permits logical programmatic focus, including static content. It does not justify stealing focus after a user moves elsewhere. [W3C status-message guidance](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) also requires status information to remain available without forcing focus to each update.

[W3C cognitive-accessibility guidance](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o2p04-page-important/) recommends prioritizing important information. [GOV.UK details guidance](https://design-system.service.gov.uk/components/details/) supports optional extra detail while keeping information most users need visible. This cycle retains immediate recovery and financial limits outside the disclosure.
