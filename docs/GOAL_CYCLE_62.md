# Cycle62 — verify the actual review-label click area

**Bounded audit passed; no product change.** The web app and installed extension were tested on frozen Cycle59 build `cv-a27530581f7030e0`. The successful runs verified 42 web and 48 extension point-and-restore pairs. Clicking the associated label changed only its review checkbox; a second measured click restored the selection. Closing the review left the source page unchanged. [Sanitized evidence](evidence/cycle62/verification.json)

## Why this needed a separate check

The visual checkboxes are 22 × 22 CSS px. Earlier measurements found much larger wrapping labels, but did not prove pointer activation through those labels. The [W3C enhanced target-size guidance](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) concerns the region that accepts pointer input and generally specifies 44 × 44 CSS px, with exceptions. A large bounding box alone is insufficient. [W3C labeling guidance](https://www.w3.org/WAI/tutorials/forms/labels/) describes native label association; actual interaction still needed verification here.

Source inspection found one native checkbox per implicit label and no competing row click handler. The web card's outer padding and sibling technical disclosure are outside its label. The extension's vertical padding is inside its label. These are different clickable regions; the entire web card is not a checkbox target.

## Actual pointer results

| Surface | CSS viewport widths | Tested proposals at each width | Successful point-and-restore pairs |
| --- | --- | --- | ---: |
| Built web medical sample | 320, 768, 1440 | Financial option, nonfinancial option | 42 |
| Installed docked extension, fictional account page | 320, 360, 420 | Financial DP-001, nonfinancial DP-002 | 48 |

Height was 900 CSS px and device scale factor was 1. The extension widths were target-viewport overrides. These are not physical-touch, actual browser-zoom or owner-installed measurements.

The web run clicked title and body text outside the visual input, plus five points near the corners and center of a 44 × 44 px label region. The extension also clicked blank label padding and checked a 5 × 5 hit-test grid within each sampled square. Its sampled squares excluded the visual input. Each point resolved to the intended label or its noninteractive descendants, with no unrelated control or overlay at that point. Native associations were checked. These are finite samples, not exhaustive pixel coverage.

The financial proposal started unchecked. Every pointer click changed only the intended review choice. Every remeasured second click restored all initial selections. Selection summaries remained consistent. Other proposals remained selected, so Apply stayed enabled; this run does not establish zero-selection behavior. The web technical disclosure opened and closed without changing selection.

The web labels measured at least 210 px wide and 89.578125 px tall across the tested states. Extension labels measured at least 258 px wide and 146.1875 px tall. The small checkbox and large label are distinct measurements. No horizontal document overflow occurred; the web dialog also had no horizontal overflow. Vertical scrolling is still required.

The web source retained identical markup, fields, zero markers and zero source events after Close. Its fictional totals remained $334 due today and $29.99 monthly. The extension source retained its checked membership, empty email, zero actions and zero input/change/submit events after Cancel. The extension sent only one Scan message. Neither successful audit applied a repair, restored a repair, activated a source action or performed a transaction.

![Actual 320 px web review, scrolled to the financial proposal](evidence/cycle62/web-review-320.png)

![Actual 320 px extension review with the financial proposal restored to unchecked](evidence/cycle62/extension-review-320.png)

These are unmodified scrolled viewport captures. They do not show the complete review or establish reading comprehension. Screenshots followed font readiness, two animation frames and a short settling interval.

## Failures retained and diagnosed

The first extension attempt exited 1 before any pointer sample. A private geometry evaluator referenced a variable that was not serialized into the page. The corrected attempt changed only that binding and passed; assertions were not relaxed.

The first web attempt completed 14 pointer pairs, then failed its exact source-markup hash check. A diagnostic without screenshot capture preserved the same hash before Review, while open and after Close. A second diagnostic with the default screenshot isolated three changes: empty `style` attributes appeared on three source inputs. Its resulting hash exactly matched the original failure. The corrected capture uses `caret: 'initial'`; the full 42-pair run then passed the unchanged strict source comparison. No app code or source normalization was added to hide the difference.

The successful web and extension processes exited 0. All 66 local web-distribution files and 25 extension files retained their hashes. Owned test contexts and servers closed. The root preview was intentionally stopped after the checks. Original failures, scripts, DOM snapshots and profiles remain preserved privately.

No measured defect justified a product change. The existing Google conversation awaits the Chrome connector update; no Google review was sent or replacement conversation started. Current runtime, staged release and archives remain Cycle59. The public app remains Cycle49 pending the existing Vercel sign-in approval. No rebuild or deployment occurred in this cycle.

Disabled/stale label pointer behavior, physical touch, full keyboard navigation, human motor usability, assistive-technology speech and whole-WCAG conformance remain outside this result. Liam and the 1080p60 film remain unchanged; this cycle did not perform an audio audit. See [current release evidence](CURRENT_RELEASE.md) for release boundaries.
