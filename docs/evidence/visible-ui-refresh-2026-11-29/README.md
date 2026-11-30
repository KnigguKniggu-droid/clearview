# Visible UI refresh — 2026-11-29

**Result: 56 measured checks passed.** This is focused UI evidence, not a claim of full WCAG conformance or native Chrome extension certification.

## Before and after

The before images come from the prior release evidence captured at 2026-11-30T02:02:16.812Z. Their hashes were verified against that evidence receipt. The after images come from this source capture. Each comparison pastes both unchanged native screenshots at equal dimensions; only labels and a gutter were added.

- [661px comparison](comparison-661.png)
- [1440px comparison](comparison-1440.png)

Raw pixel differences confirm that the images changed. They do not measure usability or accessibility quality. The original before images are retained as [before-661.png](before-661.png) and [before-1440.png](before-1440.png).

The [first 661px preview](iteration-1-661.png) is retained as iteration evidence. It pushed the identified totals below the initial 1000px viewport. This was a usability tradeoff, not an automated accessibility failure. The final revision uses compact count cards and puts the receipt totals before their explanation. The totals now end at **935.44px** in the 1000px viewport.

The broader browser suite then reported **26 passed and 3 failed** because the source-evidence guidance label read **14px**, below the **16px** body-guidance minimum, at 375px, 768px and 1440px. This was a typography-classification failure, not a contrast failure. The label was corrected to 16px before this final capture. The failed baseline log is preserved at `work/visible-ui-refresh-20261129/typography-baseline.log`; its SHA-256 is recorded in the receipt. The 56 focused checks below are separate from that broader suite.

The broader browser suite subsequently passed **all 29 tests in 33.8 seconds**. Its verified log is preserved at `work/visible-ui-refresh-20261129/typography-followup.log`, with its SHA-256 in the receipt. All six captured source hashes were rechecked against the current files before the parent copied the screenshots for publication.

## Source and method

- Captured 2026-11-30T02:17:20.347Z with headless Chromium 159.0.8154.6.
- Served from local Vite source at http://127.0.0.1:4178/. These are source-runtime captures, not production-build captures.
- The six recorded source-file SHA-256 values stayed unchanged during the capture. See [receipt.json](receipt.json).
- Used real clicks and viewport screenshots. No styling substitutions or image compositing.
- The intentionally defective sample portal was excluded from ClearView's contrast and target checks.
- Reusable local scripts: `work/visible-ui-refresh-20261129/review.mjs` and `save-evidence.mjs`.

## Measurements

Widths: **320, 375, 661, 768, 1440 and 2560 CSS pixels**, each 1000 pixels high. Each width includes the initial workspace and the review with all technical disclosures expanded. The 1440px applied state was also checked.

- No measured page or panel horizontal overflow. No measured leaf-text overflow.
- No measured ClearView action target below 44 × 44 CSS pixels. Checkbox target measurement uses the associated full label.
- The 7:1 contrast harness was calibrated with normal and large text that must fail at approximately 5.74:1, plus a passing control.
- Initial-state measured contrast minimum: **7.59:1**. Expanded-review minimum: **8.85:1**. Applied-state minimum: **7.29:1**.
- axe marked the receipt's arrow symbol as an incomplete non-text result. The result remains recorded. Supplemental verification measured rgb(6, 95, 70) on rgb(236, 253, 245) at **7.294078:1**, with no ancestor opacity, background image, filter, blend mode or text shadow. No incomplete result remains unresolved in this measured set.
- No page errors or HTTP error responses were observed.

## Interaction evidence

The optional add-on starts unselected in the review. Opening or expanding the review does not uncheck the sample page's add-on. Escape closes the review and restores focus to its opener at all six widths.

At 1440px, explicitly selecting **Uncheck selected add-on** and applying changes changed the sample's recurring amount from **$29.99** to **$0.00**. The identified one-time amount stayed **$334.00**. The sample checkbox was verified unchecked. Restoring the original page restored the **$29.99** recurring amount. This is a local fictional sample; no server-side subscription cancellation is claimed.

## Screenshots

- [Workspace, 1440px](workspace-1440.png)
- [Review before expanding technical details, 1440px](review-1440.png)
- [Applied changes, 1440px](applied-1440.png)
- [Assistant top, 375px](assistant-375.png)
- [Expanded review, 375px](review-expanded-375.png)
- [Workspace, 661px](workspace-661.png)

The full local capture contains 23 PNGs. Their paths and hashes are retained in the receipt.

## Limits

Native browser zoom and screen-reader behavior are **UNKNOWN** in this review. The existing browser test `large imported totals remain exact and separate at 375px with doubled text` covers doubled dollar readouts, not full-page 200% text scaling or native zoom. This review did not rerun that separate test.

The screenshots have no approved visual baseline, so visual-regression acceptance remains **INCONCLUSIVE** pending human review. The calibrated contrast measurements apply to the measured rendered text; they do not establish full-page or full-standard accessibility conformance. This task did not build, deploy, publish or control the user's native browser.
