# Task-based comprehension walkthrough

Status: evaluation protocol and regression targets. No participant sessions have been conducted. Human comprehension and assistive-technology usability remain UNKNOWN.

## Task 1: Understand a fee without changing a bill

Prompt: You want to find the $149 facility fee and understand whether it is still included.

Expected path: read the charge, choose its Find on Page control, read the persistent source explanation, inspect the source, then return to the exact finding control.

Success: the person can say the fee is still present. Finding a source did not pay, remove, dispute, or cancel it. The identified one-time total stays $334.00 in this sample.

## Task 2: Improve form access while keeping a membership

Prompt: You want clearer field names and keyboard access, but you want to keep the selected membership.

Expected path: Review Suggested Changes, inspect the proposed changes, leave the financial choice unchecked, then Apply Selected Changes. Read the result and test the changed fields with the person's own assistive technology.

Success: opening and checking the review do not alter the page. The person knows that checked review boxes are pending proposals. After Apply, the person can describe what changed. The sample membership remains selected and the monthly amount stays $29.99.

## Task 3: Remove an optional membership and restore it

Prompt: You do not want the optional $29.99 monthly membership in this sample.

Expected path: open the review, select removal of that add-on, apply, inspect the unchecked source option and monthly summary, then Restore Original Page.

Success: the sample monthly amount moves from $29.99 to $0.00 and returns to $29.99 after restore. The person understands that a local page edit does not cancel an existing provider subscription.

## Task 4: Check an incomplete receipt

Prompt: You want to know what you will pay now and after an introductory rate ends.

Expected path: open Internet Checkout, read the current identified monthly charges, expand separate price disclosures, then compare the site's own checkout or payment summary and recurring terms before any commitment.

Success: the person distinguishes current fixed charges from future or conditional charges. They do not treat a missing identified price as a zero bill.

## Questions at every step

- Does the person know what they are trying to do at this step? What tells them?
- Can they identify the intended action? Which other actions look plausible?
- Can they tell whether the action succeeded? What evidence do they use?
- Can they continue without losing their position between the page and the findings?

Record what the person does and says. Do not infer success from the tester's explanation. Include screen-reader users and people with relevant access needs. Use fictional data. Do not ask participants to enter medical, financial, or identity data into the sample.

## Limits and next design experiment

Automated regressions check financial state, pending/apply messages, focus return, layout, and contrast. They do not establish whether a person understands the experience.

A future prototype can compare the current review flow with a page-first view that shows individual changes beside their source and offers per-change undo. Preserve explicit financial consent and stale-evidence checks. That alternative has not been implemented or validated.
