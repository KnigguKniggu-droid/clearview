# Next cognitive-accessibility task audit

Planning evidence: November 30, 2026. This is a proposed audit, not a participant study or a conformance result.

The existing Google AI ClearView conversation proposed three task investigations after reviewing the current flow. We checked its primary-source references. Its suggested 15-second, 30-second, and two-panel-switch limits have no established basis in those sources. Record time, errors, hesitation, and assistance as observations; do not use those invented limits as pass criteria.

| Task | Product behavior to verify | Participant evidence still needed |
| --- | --- | --- |
| Compare the assistant's identified charges with the website | Due-today and monthly amounts remain distinct. Each charge retains its source action. Excluded or unknown amounts do not become a verified zero or a complete bill. Check narrow layouts, enlarged text, and source-return focus. | Can the participant explain why identified charges can differ from a complete checkout total? Which values do they need to remember while moving between views? |
| Restore after a website change | An unchanged repair restores. A changed price, control meaning, or host attribute remains untouched. The result explains that newer changes were preserved and supplies a way to review current evidence. | Can the participant identify what restored and what remained? Do they understand why restoring an old financial option could be unsafe? |
| Open an imported report | Import remains read-only. No live Apply or source-mutation control is available. The imported state is visible, and a clear action returns to the live sandbox. | Can the participant distinguish a saved report from the current website without attempting to repair the report? |

## Verified guidance and scope

- [W3C: Make it easy to find the most important actions and information](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o2p04-page-important/) supports prominent key information and constrained-viewport review. It does not require two panels or prescribe a maximum number of panel switches.
- [W3C: Let Users Go Back](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o4p02-back-undo/) supports predictable recovery without losing work. Conflict-aware restoration is our application of that principle; restoring stale financial consent would violate the product's safety constraint.
- [W3C: Use Clear Visible Labels](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o4p06-clear-labels/) supports understandable controls. Google labeled this link “Make Each Step Clear”; the actual source title is different.
- [GOV.UK: Recover from validation errors](https://design-system.service.gov.uk/patterns/validation/) covers invalid user input. Its error-summary focus pattern must not be copied automatically to a host-page conflict or routine status update. ClearView must preserve user work and explain the relevant recovery action.

W3C identifies these cognitive patterns as supplemental guidance. They do not establish a WCAG pass. Existing automated tests cover parts of these tasks; inspect those tests before adding duplicate checks. Human comprehension remains UNKNOWN.

## Media boundary

Google AI acknowledged that transcript and PCM timing cannot establish naturalness or audible pronunciation. Keep Liam narration and R14 unchanged until a directly observed issue justifies a separate candidate. The planned current-action recapture is a visual/product consistency improvement; it is not evidence of an audio defect.
