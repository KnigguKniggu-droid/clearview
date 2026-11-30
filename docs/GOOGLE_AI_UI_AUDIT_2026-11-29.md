# Google AI interface audit — November 29, 2026

## Method and limits

The owner requested a Google AI review during the public release. Three critique rounds ran in a new Google AI Mode conversation in the owner's signed-in Chrome session. The session received the public prototype URL, product boundaries, fictional sample figures, and then three actual local screenshots. No private correspondence, credentials, real medical information, or browsing history was supplied.

Google AI could not inspect the deployed site directly. Its first two replies were critiques of supplied descriptions. The third reply reviewed the uploaded desktop workspace, 375px assistant, and expanded 375px review screenshots. These were captured before the final receipt-helper font and copy adjustments. Automated test counts were supplied as context, not independently verified by Google AI.

The critique is model-generated advice. It is not a user study, an expert endorsement, a security assessment, or WCAG certification. The release decision depends on the project's recorded verification, not the model's approval.

## Round 1 — hierarchy and terminology

- Accepted: use neutral, consistent **Items to review** language across web and extension. Show category counts and calmer white finding rows.
- Accepted: use semantic definition lists for separate identified one-time and monthly totals. The totals were already visually separate; the model's suggestion that they were combined was not an observed defect.
- Rejected: wording that suggested selecting an item changes the page. Review and selection are staging steps. Only **Apply Selected Changes** changes the host page.
- Rejected: unconditional promises to restore any change at any time. Restore must preserve subsequent host edits and report conflicts.
- Rejected: describing an unchecked option as hidden. A local checkbox change is not subscription cancellation or fee removal from a merchant account.

## Round 2 — workflow correction

The next prompt explicitly corrected those assumptions. Google AI then focused on precise unchecking language, pending selection state, restore conflicts, and bill-verification limits. The app already presents the pending state, selected count, separate Apply control, conflict notices, and limited financial scope. Those safeguards remain visible.

## Round 3 — actual screenshot critique

Uploaded images from `work/ui-release-review-20261129/final-2026-11-30T02-00-02.654Z/`:

- `initial-1440.png`: actual 1440px workspace.
- `assistant-375.png`: actual narrow assistant.
- `review-expanded-375.png`: actual narrow review with technical details expanded.

The model identified three remaining concerns. Decisions:

1. **Repeated monthly figure:** clarify that the summary's selected extras are included in the monthly total below. Both interfaces now say the extras are selected on the website. We did not adopt “pre-selected,” because a DOM snapshot cannot establish who selected an option.
2. **Ambiguous removal heading:** change the web review heading from “Remove selected add-on” to **Uncheck selected add-on**. The extension already describes unchecking the option and states that this does not cancel a subscription.
3. **Long mobile review and offscreen Apply button:** retain the review footer in document flow. An earlier keyboard audit found focus obscuration with a sticky footer. Do not reintroduce that behavior from a screenshot-only recommendation. Evaluate shorter instructions and action discoverability with participants before changing the interaction.

The final decision message explained these choices in the same Google AI conversation. The conversation was retained for later review. No recurring automation or unattended future audit was created.

## Next participant checks

The same Google AI conversation received a further text-only onboarding audit after implementation. It found no concrete blocker in the described flow. It suggested using one scan label and separating update instructions. We retained both exact labels because normal side panels and source-bound inspectors intentionally use different text; the installation step already says “whichever is shown.” The update disclosure already starts “Already installed?” and directs current-build users to step 5. No untested behavioral change was made from this model advice. This review did not inspect the new layout or establish usability/conformance.

- Ask a participant to explain what selecting a review checkbox does before pressing Apply.
- Ask whether unchecking the sample membership cancels a real subscription.
- Observe how a participant verifies a label or keyboard repair that does not change visible text.
- Change a sample property after applying a repair. Check whether the participant understands the restore conflict.
- Test finding the Apply action on a narrow viewport with magnification, keyboard navigation, and a screen reader.

Human comprehension, native browser zoom, and screen-reader performance remain UNKNOWN until measured. See `VERIFICATION.md` and the release evidence for the automated checks and their limits.
