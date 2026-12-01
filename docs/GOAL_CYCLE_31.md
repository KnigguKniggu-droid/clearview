# Cycle 31 — receipt reading order and keyboard recovery

## Objective

Bring price evidence earlier in narrow receipts. Preserve each amount's exact source quote and local explanation. Fix the last paging action when a stale or pending report disables source navigation. Audit one bounded film sequence and correct outdated media documentation.

## Changes

The extension places general checkout-comparison guidance after the price rows. Its ambiguity notice and each price's exclusion reason remain visible. At 320px, the first ambiguous amount moves from 1046.92px to 797.36px below the receipt heading. At 360px it moves from 897.36px to 722.98px. Text remains at least 16px and source controls at least 44px. The complete wide card grows 18.39px; this is an improvement in evidence order, not a universal reduction in card height.

When the last price pager disappears, the new row receives focus if its source button is disabled. The row uses `tabindex="-1"` and the existing 3px outline. It adds no sequential Tab stop. The next Tab reaches the next enabled control. Historical source actions stay disabled.

The web receipt now displays each verified unchecked extra once. It retains the full visible source quote, amount, status and Find on Page action. Saved reports describe amounts and choices as historical. Imported reports gain no live page controls.

## Evidence

The before-state tests reproduced two web gaps: duplicate removed-price rows and current-tense wording in saved reports. Stale final paging lost focus to BODY and placed the fifth price mostly above the viewport. Focused unit tests also covered the pending-operation state.

The final isolated extension run passed 44 checks across 320, 360 and wide 1440px viewport overrides. A separate focused probe passed eight checks. The wide panel retains its 620px content cap. These runs preserve exact source/amount/reason pairing, report identity, unchanged choices, and no horizontal overflow. Final paging focuses the static row with a solid 3px outline; Tab proceeds to All items. A 1px viewport-edge tolerance accounts for fractional layout versus integer scrolling. The original 122px offscreen failure cannot pass this tolerance.

The initial web suite passed 98 tests and failed two assertions that still expected relocated guidance at its old selector. The assertions now verify the same scope and payment guidance at their actual locations. The final 100-test suite passed. The full verification passed 604 unit/deployment tests, lint, types and builds. The changing-page extension suite passed 35 checks. [Bound local evidence](evidence/cycle31.json) records exact artifacts. The new `test:receipt-readability` command also runs in CI.

The first runtime CI run failed the existing association harness because two cases still expected the old final sentence in the shortened ambiguity notice. A local rerun reproduced those two assertion failures while the financial association, Locate and Restore checks passed. The test now expects the new notice; checkout guidance and local per-price reasons remain covered by the receipt and interface suites. This correction changes the test only. Publication evidence distinguishes the deployed runtime from the subsequent verification source revision.

Root's native app-browser check verified the consolidated source button, 16px text, 44px height, exact highlighted source and unchanged checkbox. Restore returned the medical sample to $29.99/month. An immediate measurement captured the short source highlight; later measurements after its timeout did not falsely establish a missing highlight.

## Research and independent review

The existing Google AI conversation reviewed the change and actual receipt/film images. Its static-focus concern became an explicit test. Its advice remains untrusted review input. [W3C Focus Order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) permits programmatic focus on static content if meaning and operation remain intact. [W3C Focus Visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html) calls for a persistent visible keyboard-focus indicator. These references inform the checks; they do not certify this product.

An independent code reviewer caught loss of the full visible quote during row consolidation. The final row preserves it. The reviewer accepted the amended source action, historical wording and warning visibility. No financial choice becomes automatic.

Google's actual-image review incorrectly called the renewal price struck through. Root checked the decoded frame and corrected the review: the renewal amount remains listed separately; strikethrough belongs to the earlier unchecked add-ons. The model's broad visual approval is not a verification result. Its question about discovering the second price below the fold remains a future user-study hypothesis. Ordinary scrolling and the local explanation remain available.

## Visual and audio audit

The demo-video reel-method audit inspected 12 actual encoded samples from 64.30–68.40s and native/640px detail frames. The renewal rate of $89.99/month remains separate from the $55 monthly total in the inspected evidence. Fine source prose remains small. The historical prototype/sample labels remain visible.

The bounded audio check used native channels and 20ms RMS bins. It found a voice pause at 66.62–68.40s and no mix interval below −60dBFS lasting at least 0.5s. This is signal evidence, not listening, spoken-word alignment or comprehension evidence. The accepted Liam film remains unchanged at 1080p60. The cycle25 caption comparison stays separate. [Video verification](VIDEO_VERIFICATION.md) now reflects the verified comparison status and fixes a broken evidence link.

## Limits

Human listening, comprehension, assistive-technology speech, owner-installed final behavior and full WCAG conformance remain UNKNOWN. Successful Locate's immediate focus transition remains an observation; its keyboard return path passed. No new film render, public video upload or final submission occurred. Public media hosting and final submission still need separate authorization and eligibility confirmation. The broader improvement goal remains active.
