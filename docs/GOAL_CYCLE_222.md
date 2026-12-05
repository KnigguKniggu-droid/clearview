# Reviewed names for simple nearby field labels

The medical sample displays “Patient date of birth” beside an input whose placeholder is “MM / DD / YYYY”. ClearView previously proposed the format hint as the field's screen-reader name. The proposal now prefers the nearby purpose text when a narrow structural and identifier check agrees with it.

The candidate must be a short plain-text span immediately before one supported control in a dedicated two-element div. Its text must match the control's authored name, or its ID when no name exists, after case, whitespace, hyphen and underscore normalization. Marked private, hidden or interactive context is excluded. Other structures retain the existing fallback policy. An overlong primary candidate still requires manual review.

This remains a guessed name for review. It does not establish semantic correctness or complete visual visibility. ClearView retains the actual label element and ancestor identities privately. It checks those identities, the target attributes and the full proposal again before Apply. An old review cannot authorize an equal-text replacement element or a changed field relationship. Restore continues to preserve later host changes.

Financial consent and the sample's deliberately missing native labels are unchanged. The implementation does not read entered field values to create a proposal.

## Verification at preparation

- 40 new focused cases cover qualified proposals, ambiguous/private contexts, changed relationships, per-action checks and Restore conflicts.
- All 99 focused cases passed, including the 20 unchanged proposal cases.
- All 1,532 workspace tests passed: 911 analyzer, 68 reporting, 485 extension and 68 web-sandbox tests.
- Analyzer typecheck and scoped lint passed.
- Independent source review found no blocking defect in the two-file implementation candidate.
- Actual Chromium Review, accessibility-tree and Restore verification is pending. Unit and source checks do not establish spoken screen-reader behavior, arbitrary-site correctness or WCAG certification.
