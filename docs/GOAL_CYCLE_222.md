# Reviewed names for simple nearby field labels

The medical sample displays “Patient date of birth” beside an input whose placeholder is “MM / DD / YYYY”. ClearView previously proposed the format hint as the field's screen-reader name. The proposal now prefers the nearby purpose text when a narrow structural and identifier check agrees with it.

The candidate must be a short plain-text span immediately before one supported control in a dedicated two-element div. Its text must match the control's authored name, or its ID when no name exists, after case, whitespace, hyphen and underscore normalization. Marked private, hidden or interactive context is excluded. Other structures retain the existing fallback policy. An overlong primary candidate still requires manual review.

This remains a guessed name for review. It does not establish semantic correctness or complete visual visibility. ClearView retains the actual label element and ancestor identities privately. It checks those identities, the target attributes and the full proposal again before Apply. An old review cannot authorize an equal-text replacement element or a changed field relationship. Restore continues to preserve later host changes.

Financial consent and the sample's deliberately missing native labels are unchanged. The implementation does not read entered field values to create a proposal.

## First candidate: browser failure retained

- 40 new focused cases cover qualified proposals, ambiguous/private contexts, changed relationships, per-action checks and Restore conflicts.
- All 99 focused cases passed, including the 20 unchanged proposal cases.
- All 1,532 workspace tests passed: 911 analyzer, 68 reporting, 485 extension and 68 web-sandbox tests.
- Analyzer typecheck and scoped lint passed.
- Independent source review found no blocking defect in the two-file implementation candidate.
- Actual Chromium checks disproved the first candidate. Run 47456729624, job 145471945446, attempt 1 failed both new medical tests and their retries. The proposed name remained `MM / DD / YYYY` at 320px and 1440px. No verified build or deployment was produced.

## Correction: ordinary programmatic-focus ancestors

The actual page places its fields inside a section and main with `tabindex="-1"`. The first candidate rejected every tabindex ancestor. The correction permits strictly parsed negative tabindex values only on ordinary structural ancestors whose native `tabIndex` reflection agrees. Direct candidate and field-wrapper tabindex remain excluded. Hidden, private, role-marked and explicitly interactive contexts retain their exclusions. Ancestor replacement or a later eligibility change still expires the review.

The real ancestor structure is now included in the unit fixture. It failed before the correction and passed afterward. All 127 focused tests passed, including 68 nearby-proposal cases and the unchanged legacy name cases. Analyzer typecheck and scoped lint passed. Independent correction review found no blocker. The complete local `npm test` passed all 1,560 workspace tests and 250 deployment tests. The browser expectations and simulated portal markup are unchanged. A new exact-source browser run is required before release.

Unit and source checks do not establish spoken screen-reader behavior, arbitrary-site correctness or WCAG certification.

## Second candidate: screenshot side effect

Run 47458747645, job 145478716158, attempt 1 reached the correct proposed names in actual Review at both widths. It then failed the full source-state equality check before Apply. All four retained attempts differ only by empty `style` attributes on the three source inputs. No verified build or deployment was produced, and Apply/Restore was not reached.

The retained traces and installed Playwright screenshot implementation identify caret hiding as the mutation source. The test now requests `caret: 'initial'` and checks full raw source state immediately before and after each review screenshot. It does not discard empty attributes or relax the original page-state, financial, accessibility-tree or Restore assertions. A new browser run is still required.

## Final scoped browser verification

Source b88c58fa5f8622bc042aeaeef0a13423e6504fed passed CI47460387130/job145484205609/attempt1. All 28 steps and both medical Review/name/AX/Apply/Restore journeys passed. Raw records preserve source identities and financial state at 320px and 1440px. The exact build is deployed; see [current release](CURRENT_RELEASE.md). Earlier failures above remain retained.
