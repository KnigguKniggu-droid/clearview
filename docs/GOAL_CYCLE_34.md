# Cycle 34 — keep previous prices out of current totals

ClearView incorrectly added a crossed-out `$99/mo` price to a current `$55/mo` price and reported `$154/month`. The corrected analyzer keeps both source quotes but excludes the previous price from current totals. The receipt explains: **“Previous or crossed-out price; confirm the current charge.”** It does not claim that a provider canceled or refunded anything.

![Actual extension receipt before and after](evidence/cycle34/reference-price-before-after.jpg)

## Approach

The analyzer recognizes semantic `s`, `del` and legacy `strike` markup, applicable CSS line-through decoration, and bounded adjacent English reference labels such as “Was” and “Original price.” It retains the amount, quote, source identity and selection evidence. Existing credit, future-rate, quantity, currency and aggregate exclusions remain.

CSS decoration does not use ordinary inheritance. The walk respects atomic inline and out-of-flow boundaries; an inline-block's own decoration still applies. A DOM text-position calculation also prevents an identical sibling price from borrowing another amount's label. “Previous balance” and “was selected at” do not qualify as reference labels.

The [WHATWG `s` definition](https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-s-element) includes a superseded retail-price example. [`del`](https://html.spec.whatwg.org/multipage/edits.html#the-del-element) marks removed document text. [CSS Text Decoration](https://www.w3.org/TR/css-text-decor-3/#line-decoration) describes the propagation boundaries. These sources support separating reference evidence; they cannot establish actual financial liability.

## Verification

The test-first analyzer baseline failed 24 of 33 targeted checks. All 33 pass after the correction. All **319 analyzer tests** pass, with **97.80% line coverage** and **95.38% branch coverage**. Integrated verification passes **637 unit/deployment tests**, lint, types and builds. All **100 local and 100 production web tests** pass. The **35 changing-page extension checks** also pass; their exact receipt is retained with this release's private evidence.

The actual docked Chrome extension panel passes **37/37 reference-price checks**. The unchanged baseline passed 27 and failed 10. Five reference cases now total `$55`; the CSS-only ancestor/inline-block negative control correctly remains `$154`, because its price is not crossed out. Locate highlights the original node. Save report exports the same quote and exclusion reason. The financial repair choice remains unchecked. Scan, Locate and opening Review dispatch no source input/change/submission events. Tested source controls measure 58.78 CSS pixels high.

The [browser receipt](evidence/cycle34/reference-prices.json) binds the exact build, comparison image and six completed journeys. Run `npm run test:reference-prices` after building. CI runs the same regression and saves its compact evidence; private browser profiles and downloads are excluded.

## Review and limits

The same Google AI Mode conversation, **Audit Clearview Accessibility Copy**, `etcMa4HAC72mmtkPnLLmiAQ`, reviewed the measured reproduction and actual before/after images. Its suggested CSS inline-block boundary case was checked against the primary specification and browser result. The final image review identified no concrete visible blocker. It mislabeled the player return comparison as 100%; the actual measured captures are 400%. Local evidence controls. Model advice is not proof.

The heuristic does not cover every CSS painting technique or every language. Split currency/digit markup and scanning open shadow roots or same-origin frame contents remain separate unresolved leads. This cycle does not claim that `$55` is a verified bill or complete future obligation. Financial opt-in, source binding and conflict-aware Restore remain intact.

Publication status and exact deployed source are recorded in [the current release](CURRENT_RELEASE.md). Media work is separate: [cycle 33](GOAL_CYCLE_33.md) corrects the private player recovery path while preserving the Liam 1080p60 movie. Human listening, comprehension, assistive-technology speech and whole-product WCAG conformance remain UNKNOWN. Public movie hosting and final submission remain pending separate authorization and eligibility.
