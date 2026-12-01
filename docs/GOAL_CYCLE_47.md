# Cycle 47 — readable guidance and technical explanations

ClearView now renders its rescan guidance and technical score explanations at **16px**. Previously, these explanatory paragraphs used 14px. The correction keeps rule identifiers and other metadata at their existing sizes. It does not change scanning, financial choices, repair ownership or report content.

## Baseline finding

The audit used the ECC accessibility workflow with the project's stricter requirements: normal body text contrast of at least 7:1, body and button text of at least 16px, metadata of at least 14px, and interactive height of at least 44px. Intentionally inaccessible target portals were excluded.

On `cv-b7ccd4161985d657`, the actual extension rendered `Relevant page changes are checked again before applying.` and `Please rescan this changed page.` at **14px**. The web technical disclosure also rendered its explanations at **14px**. These are instructions and explanations, so the 16px body-text requirement applies. This was a project requirement mismatch, not a claim that WCAG itself mandates a 16px font.

The initial automatic classifier treated the entire `.footnote` and `.technical-summary` regions as metadata. That exception hid the size mismatch. The baseline measurements remain recorded. The existing web test now exempts only `.technical-summary summary`, so its explanatory paragraphs receive the body-text check. [Before/after measurements](evidence/cycle47/measurements.json)

## Bounded correction and verification

The runtime change consists of two CSS values: extension `.footnote` and web `.technical-summary p` change from 14px to 16px. The existing test's metadata selector narrows accordingly.

Candidate **`cv-8fe80dd4e808f264`** passed **25/25 focused checks**, exit 0. The actual docked extension was measured at 320px and 420px in idle, report and stale states. The web assistant and installation guidance were measured at 320px and 390px. Disclosures were expanded before measuring.

Across those ten state/width combinations:

- Corrected instructions and explanations measured **16px**.
- Minimum computed text contrast was **7.5966:1**. No sampled color chain remained unknown.
- Sampled controls met **44px** height. Button text met **16px**.
- Document scroll width did not exceed viewport width.
- An actual stale response recovered through explicit Rescan, then Locate succeeded using the new report identity and original source.

All three extension JavaScript module hashes and the web JavaScript hash match the baseline. Vite-generated filenames changed, but their JavaScript bytes did not. Both stylesheets changed. All 25 candidate extension files remained unchanged during the audit. Measured prose, prices and rule text matched after excluding only generated build IDs and scan times. [Exact source and asset hashes](evidence/cycle47/asset-hashes.json)

Full local verification passed **745 unit/deployment tests**, lint, type checks and builds. The local web suite completed **102 passed**. These results do not claim a new CI result or public deployment. See the [current release](CURRENT_RELEASE.md) for publication status.

## Actual narrow-screen captures

![Actual extension showing the corrected rescan instruction above the historical report export action](evidence/cycle47/extension-guidance-320.png)

The extension capture is scrolled to the report tools after a real stale rejection. The saved report remains explicitly historical. The larger text does not imply that the previous scan became current.

![Actual web assistant with expanded technical explanation at sixteen pixels](evidence/cycle47/web-technical-disclosure-320.png)

The web capture retains the explanation that selected automated checks are not certification. The fictional medical portal below it is outside this audit's scope. [Capture dimensions and hashes](evidence/cycle47/capture-manifest.json)

Root and the independent worker inspected both changed captures. The same Google audit conversation reported no concrete new visual defect in the partial extension image. Its pixel review was not used to infer exact font sizes, contrast ratios, document overflow or conformance.

## Limits

These measurements cover owned local fixtures and the listed states. Extension widths use a layout viewport override, not browser zoom. The color calculation composites authored foreground/background colors and opacity; image, gradient, filter or unresolved backgrounds would remain UNKNOWN. It does not establish every overlapping paint layer, pseudo-element or glyph-rasterization outcome.

Whole-WCAG/AAA conformance, human assistive-technology behavior, comprehension and physical-monitor presentation remain unmeasured. No customer or public-site content appears in this evidence. No financial change, transaction or owner-profile access occurred during this audit.

## Publication

Published at [the live app](https://clearview-brown.vercel.app/) from runtime`0b6b646e746852a76fadab8ef5c8353e9369236c`. The production102-test suite and exact runtimeCI46690011196 passed. Local/public42-file release checks passed. [Publication receipt](evidence/cycle47/publication.json).
