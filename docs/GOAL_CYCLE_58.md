# Cycle58 — recommendations that match optional page changes

**Locally verified candidate; not publicly deployed.** Build `cv-47549c0b5de58db4` changes six shared recommendation strings. The public app remains Cycle49 while same-account Vercel sign-in refresh approval is pending. No final CI result is claimed. Cycle57 exact-source CI status remains UNKNOWN after a connector interruption. [Sanitized verification evidence](evidence/cycle58/verification.json)

The baseline findings and review still named “Safe Mode,” while the controls used **Review Suggested Changes**, **Apply Selected Changes** and **Restore Original Page**. This was an observed wording inconsistency, not a measured comprehension failure. The candidate describes the optional adjustment without claiming it already occurred or instructing a saved-report reader to use a live control that is absent.

## Six approved shared recommendations

| Rule | Candidate recommendation |
| --- | --- |
| DP-002 | Optional page change: highlight these terms. Check whether they apply to you. |
| DP-003 | Review the actual terms before deciding. ClearView does not change this wording. |
| WCAG-3.3.2 | Optional page change: add a guessed name for screen readers. Check that it describes this field correctly. |
| WCAG-2.1.1 | Optional page change: add Tab access and Enter or Space activation. Use it only when you intend to perform this control's action. |
| WCAG-2.4.3 | Optional page change: put this control in the page's normal Tab order. Check the order with Tab and Shift+Tab. |
| WCAG-1.4.3 | Optional page change: add dark text on a light background and enlarge small text. |

The financial opt-in recommendation remains unchanged. The extension retains its existing, more specific visible-label and intentional-activation guidance for the three ARIA findings. Internal API names, detection, repair logic, financial selection and Restore ownership rules did not change. Historical saved reports retain their original text.

The research used W3C supplemental patterns for [clear visible labels](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o4p06-clear-labels/) and [clear step-by-step instructions](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o4p07-step-instructions/). They support familiar wording near the relevant activity; they do not certify this implementation or prove comprehension. The existing Google conversation supplied pre-change text advice only. The final Google visual re-audit is **PENDING** because its Chrome connector requires an update; the user has been notified.

## Baseline failure and separate recovery

The fictional baseline produced seven findings and **$41.99 in identified monthly charges**. It completed one installed-extension Scan, one source-bound Locate, a review with the financial proposal unchecked, and an actual JSON download. It then exited **1** because the private Markdown locator contained `U+FFFD` instead of the middle dot `U+00B7` in **Markdown · Read and share**. The first attempt remains INCOMPLETE. This was a harness encoding failure, not evidence that product export failed.

A separately authorized web-only recovery imported the existing JSON and downloaded Markdown. It passed with exit **0**. All six legacy recommendations and the original scan timestamp were retained. The saved view offered no live Apply, Restore or Find on Page action. The recovery did not rescan the fixture.

The baseline recorded unchanged selected membership and no input/change/submit events after Scan. It did not record a final post-Locate host-state snapshot. That later baseline state remains **UNKNOWN**; the recovery does not fill the observation gap. Both contexts and servers closed, and the failure evidence remains preserved privately.

## Candidate behavior and exports

The complete candidate report matches the baseline after allowing only the six approved `recommendedAction` replacements and timestamp. IDs, source associations, amounts, counts, severity, repair eligibility, repair state and all other report text remain equal. The seven findings and **$41.99 monthly** amount remain unchanged.

The installed candidate performed one Scan and one Locate bound to the original source. The financial review proposal began unchecked. No Apply or Restore request ran. Explicit host snapshots after Scan, Locate, Review/Cancel and export recorded the membership still checked, the email field empty, the fixture action counter at zero and no input/change/submit events. These candidate observations close the measurement gap for this run only.

The actual **4,964-byte JSON** download matched the report. The web app imported that file as a read-only snapshot and downloaded **4,662-byte Markdown**. All seven suggested-action lines matched the JSON after Markdown escaping. The six old mode references were absent from the new export. The read-only warning and scan timestamp remained. The saved view offered no live repair or Locate action.

## Narrow panel measurements

The actual installed docked panel was measured at **320, 360 and 420 CSS px**, height 900 and device scale factor 1. These were CDP target-viewport overrides, not browser zoom or physical-monitor observations.

| State, each of three widths | Minimum measured recommendation text | Minimum measured action-button height | Horizontal document overflow |
| --- | --- | --- | --- |
| Findings | 16 px | 44.390625 px | None |
| Review | 16 px | 48 px | None |

Recommendation boxes fit the panel width. A known starting card/input received programmatic focus; one actual Tab keydown/keyup then reached an enabled source button or the next review input. The target stayed in view with a 3 px solid `rgb(15, 76, 129)` focus outline. These six probes do not establish complete keyboard navigation or every interactive target's size. Vertical scrolling remains necessary for later findings and review actions.

The original 320 and 360 px findings captures show an extra bottom strip. Both predate Locate; the strip is not a Locate notice. One bounded 320 px follow-up reproduced the original immediate screenshot byte for byte. The recorded DOM contained one fee heading, no fixed/sticky overlay, and unchanged heading and bottom-hit geometry. Bottom coordinates hit the pressure card or its button. After fonts were ready, two animation-frame callbacks and a 300 ms wait, the actual capture showed the expected pressure footer. This supports a capture-after-resize artifact in that 320 px probe; the internal cause remains **UNKNOWN**. No source or CSS fix was justified. The original 360 px bitmap was not separately resolved.

![Actual settled 320 px fictional findings capture with the expected pressure footer](evidence/cycle58/findings-320-settled.png)

![Actual 360 px fictional review capture with the next checkbox focused](evidence/cycle58/review-360.png)

These are unmodified actual captures. The first comes from the separate settled 320 px diagnostic; the second comes from the original candidate review. The original discrepant captures remain private. Valid DOM width measurements do not make every initial screenshot clean.

The follow-up also measured the review checkbox input as **22 × 22 px** inside its associated **258 px-wide label**, with label heights 195.78125–319.765625 px. The label bounds and input box are distinct measurements; no claim that the small box itself meets a 44 px target is made. Label activation by pointer was not tested. The follow-up confirmed that the keyboard-focused source button's center hit its own element. It used one additional Scan and Review/Cancel, with no Locate, Apply or Restore, and closed its owned context/server with all 25 extension files unchanged.

## Verification and limits

Full local verify passed **837 tests**: 490 analyzer, 53 reporting, 265 extension and 29 deployment. Lint, types and build passed. **102 current web tests passed**, exit **0**. The separate 35 stale-source and 30 association suites were not rerun in Cycle58; those results belong to [Cycle57](GOAL_CYCLE_57.md).

All 25 candidate extension files and the served web distribution matched their before/after hashes. The owned candidate context and server closed without recorded cleanup errors. Source hashes and sanitized receipts are in the evidence JSON.

This is a bounded wording correction and local behavior check. It does not establish full WCAG AAA compliance, improved human comprehension, whole-page keyboard access, assistive-technology speech, listening quality, owner-installed behavior or public deployment. Text contrast was not remeasured in this copy-only run. Raw reports, source identity tokens, browser profiles and traces remain private.
