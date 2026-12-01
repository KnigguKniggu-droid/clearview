# Cycle 09: clearer, more accurate countdown evidence

Runtime `8024b80ba2fb3fad220a50136a59806798e25194` is pushed and deployed. Vercel `dpl_2pAgxmWGLsU85dYiLBMaJsZvSksH` is Ready. The continuous-improvement goal remains active.

## Objective and evidence

A read-only scan of Wikipedia's Web accessibility article flagged its last-edited timestamp as a countdown. The captured text was **This page was last edited on 27 November 2026, at 07:12 (UTC).** The old rule accepted a numeric clock by itself. An independent reproduction confirmed the false positive.

The load-complete baseline contained 21 findings: one countdown, nine label findings and eleven contrast findings. Independent calculations supported the eleven contrast ratios. A separate earlier scan contained 104 findings. No paired capture establishes the cause of that difference. It remains UNKNOWN.

## Implementation

DP-004 now requires explicit urgency or bounded remaining-time evidence. Ordinary timestamps, appointments, video durations, generic elapsed timers, office hours and untimed reservations do not qualify solely because they contain a time. Explicit `data-countdown`, deadline wording, bounded timed reservations and named session/form countdowns remain supported.

Names referenced by a timer must satisfy the detector's local evidence restrictions. An unsafe explicit reference cannot fall through to a contradictory `aria-label`. Plaintext-only editable regions are excluded from this rule. This is a conservative detector policy, not a complete accessible-name implementation.

Long evidence excerpts retain the triggering phrase and surrounding context within 120 characters. Omitted text is marked with an ellipsis. A narrow-panel review exposed a mid-word excerpt start; a further revision preserves word boundaries where feasible. Named timers reserve space for their value. The existing **Find on Page** action provides access to the full source context.

The warning remains nonrepairable and states that ClearView cannot verify the deadline. The other detectors, financial opt-in, source binding and repair/Restore logic are unchanged. The Warm Civic Daylight design is preserved.

## Verification

- Final `npm run verify` passes 408 tests: 193 analyzer, 52 reporting, 145 extension and 18 deployment. Lint, types and builds pass.
- The 70 focused detector cases pass. Failed baselines remain recorded: 26 original failures, seven evidence-window failures, sixteen bounded-context failures and two word-boundary failures.
- Independent review passed 18 adversarial detector probes, followed by 55 final excerpt-boundary checks. Reviews bind their result to the exact source hash.
- The final unpacked extension passes 49 runtime checks. Forced fallback passes 39 checks. The final local web suite passes 46 tests in 42.4 seconds.
- A fresh final-build Wikipedia scan returns 20 findings: nine label and eleven contrast findings. The unchanged timestamp footer has no countdown finding. All 25 extension files remain byte-identical during this capture. This is a read-only observation, not a certification of the remaining findings.
- The controlled 320 px panel has no horizontal overflow. Both source buttons measure 44.390625 px high. The representative excerpt retains **Your form session expires in 04:59**. Root viewed the actual card and supplied its bounded crop to Google.

Public-file checks pass for all 35 current/retained files, eight routes/headers and three missing-resource 404 responses. Both previous/current documents pass explicit selection, Apply and exact Restore. All 46 production browser tests pass in 1.2 minutes, including the exact extension-download comparison. Runtime CI [46563040332](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46563040332) completed successfully. See [current release evidence](CURRENT_RELEASE.md).

The public ZIP contains 25 files, 455224 bytes, SHA-256 `f93551bce670d10026a044f7ddb5f2d07c27c4b22cfe0b0ef7c32d1d8c9675f0`. Existing unpacked installations need their files replaced, the extension reloaded, and the inspected page refreshed.

Evidence: [bounded detector and UI receipt](evidence/countdown-cycle09.json), [actual first-card crop](evidence/countdown-card-320-cycle09.png), [final runtime receipt](evidence/extension-runtime-2026-12-01T02-39-43.341Z/receipt.json), [production files](evidence/production-cycle09.json). Private logs, failed attempts and independent reviews remain under `work/goal-cycle-09`.

## Google review and research

The original **Audit Clearview Accessibility Copy** conversation was reused throughout. It received the original footer screenshot, the proposed scope, verified results and the actual 320 px card crop. It raised two useful questions: static business hours and truncated evidence. Independent probes confirmed the second issue. A later review raised omitted subject context. The representative card retains its subject and source action; the broader omission risk remains a limit. Google reported no blocking readability issue in the supplied final crop. Its advice is untrusted review input, not proof of correctness or participant usability.

[WAI-ARIA 1.2](https://www.w3.org/TR/wai-aria-1.2/#timer) permits timers to represent elapsed or remaining time. [WCAG timing guidance](https://www.w3.org/WAI/WCAG21/Understanding/timing-adjustable.html) addresses actual time limits and their adjustment. This static rule does not test complete timing behavior. [Accessible-name computation](https://www.w3.org/TR/accname-1.1/) distinguishes explicit label references from lower-priority labels; ClearView's bounded evidence policy does not implement that full algorithm.

## Limits and next work

Unmarked numeric-only countdowns, names over 120 characters, unmarked phrases split across children, disallowed references and noneditable islands within editable ancestors can be omitted. Excerpts can omit important subject context. Long unbroken tokens may still be clipped. Use the source action to inspect the surrounding page. No deception, deadline validity or full WCAG claim follows from DP-004.

Earlier public capture attempts timed out or reported missing page access. Their individual causes were not fully established. A controlled probe used the sandbox's selectors for the extension card, then another clicked while the panel viewport was still 0 by 0. The probe now uses actual extension selectors and waits for a painted viewport. A crop-coordinate experiment produced an unusable image; the final evidence uses a verified viewport capture and a clearly identified first-card crop. These capture corrections did not require product changes. All failed attempts are retained.

The earlier 104-to-21 count difference still needs a controlled paired investigation. A separate source audit identified an unsupported-background-color parsing hypothesis that needs a real-browser fixture before a correction. Neither hypothesis is presented as the cause of the observed Wikipedia contrast results.

R15 remains the frozen local review film: 1080p60, Liam narration, complete decode and audio stream identity, measured audio and sampled visual audits already recorded. No rerender was required for this detector change. Human listening, continuous playback, screen-reader usability, real browser zoom, participant comprehension and owner-installed final Apply/Restore remain UNKNOWN. Public video hosting and final Devpost submission still require separate authorization and eligibility confirmation.
