# Cycle 128: manageable findings lists

Long saved reports previously rendered every finding at once. A valid 500-finding report required keyboard users to pass hundreds of technical disclosures before returning to the report tools.

The web inspector now shows ten findings initially. Show more appends the next batch and focuses its first heading. Earlier finding controls stay mounted. Filtering starts a new batch. A successfully accepted replacement report resets the list and filter. Rejected or pending imports preserve them. Passive scans and Find on Page preserve the expanded list and its exact source control.

This changes presentation only. Counts, review choices, source checks, and exports still use the full report. Saved reports remain read-only. Financial changes still require explicit review and selection.

## Local evidence

- Five valid baseline cases failed because 25, 30, or 500 cards rendered instead of ten.
- Eight new browser cases passed at 320, 768, and 1440 pixels. Coverage includes first/final batch focus, earlier node identity, filter reset, failed/pending/replacement imports, removed and surviving newer focus, all-data export, bounded keyboard navigation, and a real passive scan followed by return to the exact Find control.
- Root verification passed: 612 analyzer, 62 reporting, 416 extension, and 29 deployment tests; lint, type checks, build, and package checks passed.
- Two test harness mistakes were corrected separately: invalid source IDs in the first fixture, and expecting a newly added finding beyond the visible batch to be mounted. Neither is counted as a product failure.
- Root inspected the actual 320- and 1440-pixel focus screenshots. The heading ring was visible and text fit within the card.

The 38 adjacent import, Locate, clipping and preference browser regressions passed. Exact-source CI47090728866 passed all 24 steps. Independent review inspected all six new focus screenshots and 11 PASS receipts. The staged and public releases passed the 41-file, eight-route, three-404 and two-document workflow gate. All eight new feature cases also passed against the live public site. Source4ae4e6c9a7e7a90872075d5541793d55186309e1 is published. See CURRENT_RELEASE.md and evidence/goal-cycle-128/release.json.

## Limits

The browser checks use controlled Chromium. They do not establish owner-installed Chrome behavior, spoken assistive-technology output, representative-user comprehension, or full WCAG conformance. The original Google AI review was not available: the native browser connection returned `Transport closed`. No replacement conversation was created. Video and submission status are unchanged.
