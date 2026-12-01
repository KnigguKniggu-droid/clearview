# Cycle 30 — preserve the relationship between a price and a choice

The receipt now distinguishes prices with a unique checkbox relationship from prices whose relationship is unclear. The analyzer, web app and extension share this resolver. Ambiguous amounts remain visible with their original source citations. They do not enter identified totals or claims about selected or unchecked extras.

The initial controlled fixture reproduced a $30-to-$0 change caused only by reordering two checkboxes. The checkbox states and price text did not change. A broad implicit label also caused the extension to claim that $30/month had been unchecked after the user changed only the $10 choice. The other checkbox stayed checked. The real unpacked extension baseline recorded 17 passing and three failing checks without setup failures.

The correction respects distinct wrapping labels, external labels and useful single-choice price groups. It rejects contradictory label relationships and duplicate explicit target IDs. An independent review also reproduced a narrower priced label borrowing its neighboring base-plan amount. The outside amount now remains separate. The inside-label $10 option still produces the correct 10 → 0 → 10 identified monthly sequence through explicit Apply and Restore. No server-side bill or liability is inferred.

Both interfaces show a count and explanation near the receipt summary when prices cannot be linked to a choice. The empty receipt still states that the page is not necessarily free. Saved reports retain the explanation and cannot locate or change a live page. The web finding title no longer derives a price from the first currency token in a broad quote. The native saved-report audit exposed that separate presentation error after the receipt tests had passed.

## Verification

Final release results and exact build identities are recorded in [current release](CURRENT_RELEASE.md) and the cycle30 evidence record. Controlled tests do not establish correctness on every website.

The final analyzer suite passed 286 tests, with 98.06% line coverage and 95.43% branch coverage. The consumer suite passed 27 content tests and 53 reporting tests. The real extension completed five journeys with 30 checks, including normal toolbar access, explicit choice selection, original-price Locate and Restore. The new notice measured 16px text and 11.1065:1 contrast at 360px width, without horizontal overflow. Positive source controls measured 58.78px tall. Those are scoped measurements, not whole-WCAG certification.

The permanent regression is `npm run test:extension-association`. It uses an owned fictional page and an isolated Chromium profile. CI retains its receipts and screenshots without browser profiles. Existing permissions and the owner's browser profile are unchanged.

## Research and review

[WHATWG label semantics](https://html.spec.whatwg.org/multipage/forms.html#the-label-element) explain why a malformed multi-control label can expose only its first labelable control. They do not prove which amount belongs to that control. [W3C information-and-relationship guidance](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html) supports preserving source relationships and making uncertainty explicit.

The existing Google AI Mode conversation reviewed the reproduced defect and an actual corrected receipt image. Its partial-total warning proposal led to the new notice. Its suggestion to remove repair eligibility was not adopted automatically: checked-control evidence, financial consent and monetary attribution remain distinct. Its optional label-delimiter suggestion remains an unverified future readability candidate. Model statements about comprehension or geometry are not treated as measurements.

Liam narration, the accepted 1080p60 film and the separate private caption comparison are unchanged. Human listening, comprehension, AT speech, owner-installed final behavior and whole-WCAG conformance remain UNKNOWN. Public video hosting and final submission remain pending separate authorization and eligibility confirmation. The goal remains active across software, interface, visual, audio and submission work.
