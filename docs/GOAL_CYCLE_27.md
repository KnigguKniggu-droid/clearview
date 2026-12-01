# Cycle 27 — preserve context for separate prices

The web receipt omitted charge names from prices excluded from its totals. Two different annual charges with the same amount and explanation became indistinguishable in saved reports. Their names still existed in JSON and Markdown, but the visible receipt lost that context.

Each separate price now shows its complete recorded name, amount and exclusion reason in one row. Live receipts provide a separate Find on Page button with the original source binding. Saved reports remain read-only. The change preserves calculation, import validation, report data, financial choices and export contents. The extension already displayed these names and is unchanged.

## Evidence

Root reproduced the failure through the native public app using a schema-validated fictional report. Home equipment protection and Priority phone assistance each displayed as an unnamed $120/year row. Both labels were absent from the rendered document. Totals remained $334 one-time and $29.99 monthly.

Four new browser regressions failed before the fix and pass afterward. They cover equal annual amounts with distinct names, usage-based prices, long and HTML-looking text, 1440px and 320px layouts, doubled component text, unchanged exports, failed-import recovery, and live keyboard Locate/return. Doubled component text is a targeted stress fixture, not native browser zoom.

Native post-fix review confirmed both names and unchanged totals. At a 320px viewport, the document was 305px wide and each inspected saved row had equal client/scroll widths of 239px. Changed text measured 16px. The live 44px Locate control highlighted its bound promotional-price source and returned keyboard focus. Selected add-ons and the $84.98 monthly total remained unchanged. A subsequent Tab from the disclosure summary reached the visible receipt action. An immediate screenshot during scrolling did not frame that row; the retained focused capture shows the settled state.

Independent source review found no remaining concrete blocker. Local verification passed 522 unit/deployment tests, lint, types, build and 99 browser tests. Published results and identity are in [current release](CURRENT_RELEASE.md).

## Research and submission corrections

The same Google AI conversation reviewed actual before/after captures. Its wrapping concern was covered by the tests. Its proposed blank-name fallback was unnecessary: imported blank labels are rejected, and the analyzer constructs labels from visible price context. No invented charge name was added.

[W3C Reflow guidance](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) supports preserving information at a 320 CSS-pixel width. This scoped measurement does not establish whole-page conformance. AI statements about off-crop totals and complete notices were corrected; measurements and screenshots have separate evidentiary limits.

Two broken cycle22 evidence links were corrected in README and submission documentation. Stale current-build/runtime and R15 video references now lead to authoritative release records and the accepted cycle22 movie. All 28 local file links in the touched documents resolve. Historical evidence remains historical.

Liam and the accepted 1080p60 movie remain unchanged. The cycle25 caption comparison remains separate. Human listening, comprehension, AT speech, owner-installed final behavior and full WCAG conformance remain UNKNOWN. Public video hosting and final Devpost submission remain pending separate authorization and eligibility confirmation. The overall goal remains active.
