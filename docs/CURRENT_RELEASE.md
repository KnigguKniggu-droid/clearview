# Current release — clearer reviewed field names

Source [`b88c58f`](https://github.com/KnigguKniggu-droid/clearview/commit/b88c58fa5f8622bc042aeaeef0a13423e6504fed) is deployed at [ClearView](https://clearview-brown.vercel.app/). Deployment `dpl_4zDRkAZnRtdFF3tm5WPehKgWuQG5` is READY production. Exact public checks passed **41 files, eight routes and three expected 404s** at **01:32:04.686 UTC on December 5, 2026**. All 52 requests succeeded on their first attempt. Verification inputs stayed unchanged and the owned staging server closed. See [C224 evidence](evidence/goal-cycle-224/release.json).

## What changed

In the medical sample, Review now proposes **Patient date of birth** and **Insurance member ID** instead of the format hints **MM / DD / YYYY** and **Member ID**. The shared analyzer prefers a short nearby label only when a dedicated field wrapper and the control's authored name or ID corroborate it. Ordinary negative-tabindex focus containers can surround that field. Hidden, private, role-marked and explicitly interactive contexts remain excluded.

These remain guessed names that the user must review. ClearView checks the actual label, target and ancestor identities again before Apply. An old review cannot authorize an equal-looking replacement. Financial changes still require explicit opt-in. Restore preserves later host changes. This release improves a field-name proposal; it is not a complete accessibility certification or a new visual redesign.

## Verified behavior

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47460387130), job `145484205609`, passed all **28 steps** on attempt 1: **1,560 workspace tests, 250 deployment tests and 192 Chromium tests**. The 939-test coverage rerun is not counted again. Fifteen specialized receipt families also report PASS. No separate main-branch CI result is claimed for the release-record commit.

At 320px and 1440px, the medical browser tests selected only the two name repairs. Actual Chromium accessibility-tree records retain the same backend DOM and source IDs. After Apply, both exact reviewed names appear. Restore returns the original names and full source markup. Synthetic entered values stay unchanged and out of exported reports. The selected membership and $334 due / $29.99 monthly amounts remain unchanged. No source input, change or submit event was recorded.

Independent review inspected all four original target-card screenshots and the raw accessibility-tree records. Root inspected the desktop date-of-birth and narrow insurance images. The target names and guessed-name caution are readable. These scrolled screenshots do not prove visibility of the entire dialog or its action area at once.

## Install or update the extension

The new build is **cv-64459de596ad04cb**. The [extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is **470,941 bytes**, SHA-256 `5ebfc7e8500e96b9ee0215a0e3cbf4b7d11e71c157d903ea66d8b286564d4d0c`. Payload SHA-256: `64459de596ad04cb8ed77ee5623f2ce6ead0e20c062b1e912334657a87cb7e09`.

Follow the [installation guide](https://clearview-brown.vercel.app/?view=install). Restore page changes where possible, replace the files in the permanent unpacked-extension folder, select **Reload** in Chrome, and reopen ClearView. Under **How to use ClearView**, confirm **Installed build cv-64459de596ad04cb**. Refresh the webpage and scan again. Reload can end the previous repair session. Downloading the ZIP or deploying the site does not update an unpacked extension automatically.

## Preserved failures and limits

The [first candidate](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47456729624) failed because its ancestor guard rejected legitimate programmatic-focus containers. The [second candidate](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47458747645) reached the correct proposals but failed before Apply because screenshot caret hiding inserted empty style attributes. The final test preserves caret behavior and checks complete source state around each capture. No equality assertion was relaxed. See [implementation history](GOAL_CYCLE_222.md).

[C217](evidence/goal-cycle-217/release.json) and [C218](evidence/goal-cycle-218/diagnostic.json) retain their distinct public-site loading failures before toolbar or Scan. This controlled release does not establish their causes or fixes. Existing Help guidance remains from [C219](evidence/goal-cycle-219/release.json).

The owner's installed Chrome update, arbitrary-site reliability, spoken screen-reader behavior, representative-user comprehension and full WCAG AAA compliance remain unverified. Page changes do not cancel provider subscriptions or verify bills. Imported reports remain read-only evidence.

The Liam demo film remains under revision. Actual Figma caption proofs exposed occlusion and text-size problems; they were rejected for final-film use. No new film, public video hosting or final Devpost submission is claimed. Eligibility and late-entry permission remain unconfirmed.
