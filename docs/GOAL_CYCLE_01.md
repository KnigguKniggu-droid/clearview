# Improvement cycle 01 — November 30, 2026

Status: published and verified. Runtime `6ae85cae8594418b35d1eb05926d6c9adb61f4b1` is on GitHub and live at https://clearview-brown.vercel.app/.

## Reproduced interface failures

The selected issue filter lost its visual distinction in Chromium forced-colors mode after keyboard focus moved elsewhere. Selected and unselected controls had identical measured colors, borders, weight, and decoration. Both interfaces now underline the selected filter. The web scenario and installation selection use the same persistent cue. Keyboard focus retains its separate outline.

At a 1440px CSS viewport, doubling all header text produced a 2028px document width. The desktop header's fixed height and unwrapped groups prevented enlargement. The header now keeps its minimum height and wraps groups and labels when needed. The doubled-text regression verifies that each group remains inside the header and that groups do not overlap. This is a targeted text-enlargement simulation, not a claim that actual browser zoom or the entire interface was manually tested.

Both web regressions failed before their fixes and pass afterward. Root inspected the resulting screenshots. The real unpacked Chromium extension also passes its forced-colors selected-filter check. Normal desktop and review screenshots retain the daylight layout.

Primary guidance: [W3C Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html), [Resize Text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html), and [Text Spacing](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html). An accessible name or pressed state alone does not supply a visual alternative for a sighted user who cannot distinguish the chosen colors.

## Repair-safety review

The independent baseline audit reproduced three problems: a disabled ancestor fieldset did not prevent clearing a checkbox; Restore could recheck a checkbox after its price or meaning changed; and a later repair could overwrite a label supplied by a synchronous host event. The original analyzer and reporting suites passed, showing why the new adversarial cases were needed.

Independent review also reproduced synchronous attribute callbacks changing another option's price or a keyboard target's control context. The final implementation advances only intended field changes in private evidence and rechecks live eligibility between keyboard writes. It does not adopt arbitrary post-callback DOM state as authorization.

Browser verification exposed an intermediate regression: a broad checkbox context included the recalculated order total, preventing normal Restore. A narrow-label correction then missed a separate recurring price beside an upfront fee. The final context preserves the local option row and its prices while excluding identified aggregate totals. Both normal Restore and changed-price conflicts now pass. Earlier failing logs remain in the local audit directory.

The independent reviewer passed 12 adversarial checks and independently reran all 43 new tracked safety regressions. All reviewed source hashes match the final candidate. Targeted detector checks also avoid a whole-root rescan per action. Single JSDOM measurements improved from 9,475/40,885 ms to 341/556 ms for 100/200 actionable fields during the optimization; these are not browser latency guarantees.

## Local release verification

- `npm run verify`: 283 tests passed (127 analyzer, 52 reporting, 104 extension), plus lint, types, and builds.
- Web browser suite: 38/38 passed against the source server.
- Real unpacked Chromium side panel: 39 checks passed. Fallback inspector: 39 checks passed.
- Analyzer coverage: 98.41% lines and 93.4% branches.
- All 25 public extension ZIP entries match the built extension. The distribution copy matches the public ZIP.
- Root visually inspected the normal desktop, review, and forced-colors captures. The same Google AI conversation found no concrete regression in the final normal web and extension forced-colors screenshots.

Machine-readable evidence: [verification receipt](evidence/goal-cycle-01-verification.json) and [extension receipt](evidence/extension-browser-receipt.json). Native owner-installed Chrome final Apply/Restore, human screen-reader use, actual browser zoom, participant comprehension, and continuous audio listening remain UNKNOWN. No full WCAG conformance claim follows.

## Production verification

Vercel deployment `dpl_EXBaWPoXKTdTkxxsRBBxqP7zqZAv` is Ready and serves the production alias. All 34 static files match the local build. Five route/header checks pass. All 38 production browser tests pass in 52.7 seconds. GitHub Actions run [46536930952](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46536930952) completed successfully for the runtime commit. Receipts: [deployed file identity](evidence/goal-cycle-01-deployment.json), [production result](evidence/goal-cycle-01-production.json), and [CI result](evidence/goal-cycle-01-ci.json).

The first unscoped CLI attempt returned `Not authorized`. The scoped attempt then ended with `fetch failed` after streaming its uploads. A supported prebuilt archive retry with the existing team scope succeeded. No account permissions changed. The CLI's no-wait response said “ready” while its structured state was INITIALIZING; readiness was confirmed separately through inspection and public file checks.

## Same-session Google AI review

The existing **Audit Clearview Accessibility Copy** conversation was recovered from AI Mode history. Earlier screenshot and onboarding exchanges were verified before sending new material. No replacement conversation was started.

Google AI received actual R14 storyboard and comparison images, the approved Liam MP3, and actual interface stress-test screenshots. It found no concrete visual regression in the two new interface screenshots. That is a bounded model critique; the behavioral assertions come from our tests. It cannot establish DOM semantics, user comprehension, or full WCAG conformance from those images.

The follow-up [cognitive task audit plan](COGNITIVE_TASK_AUDIT_PLAN.md) checks primary guidance and records the next hypotheses. Unsupported model-generated time and panel-switch cutoffs were rejected. The media team prepared a separate 78-second current-action replacement plan with three six-second proof clips. Subsequent state rehearsals passed 50 web checks and 40 real-extension checks. Current W3C footage has three actual repairable elements, so it cannot replace the historical spoken-six segment without a narration decision. The historical segment stays labeled. These are state and still-image rehearsals; no new finished film is claimed. R14 and approved Liam audio remain frozen.

The audio attachment produced a transcript-only review. Google AI explicitly said it could not decode or listen to the raw audio. Its claimed timestamps and words-per-minute figure were checked independently and found inaccurate. The actual mechanism sentence boundary is near 73.10 seconds; the charge-qualification boundary is near 105.66 seconds. The 74–81 second interval has 17 timed word starts, about 145.7 words per minute, rather than the claimed 24 words and 205 words per minute. Missing transcript punctuation does not establish a missing audible pause. These corrections were returned to the same conversation.

The [W3C low-background-audio criterion](https://www.w3.org/WAI/WCAG22/Understanding/low-or-no-background-audio.html) applies to prerecorded audio-only content. Its 20dB option is useful mixing guidance, but it was not treated as proof of a synchronized-video failure. Narration may intentionally bridge cuts. R14 and Liam remain unchanged while targeted listening and current-action recapture are evaluated.

Google's additional product proposals remain hypotheses: a fixed 500ms post-apply check, a new nonvisual result banner, and a standalone-sample onboarding helper. Existing source already waits 80ms before extension rescan and verifies removed-option evidence, and both interfaces explain nonvisual repairs. Timing alone cannot guarantee that a host will not change later. The [W3C status-message guidance](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) does not require moving focus to a status message. Further changes need a reproducible gap rather than model approval alone.
