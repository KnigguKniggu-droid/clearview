# Clearer applied results — cycle 68

The extension now emphasizes the number of page items with recorded ClearView changes. Smaller category counts appear under **Remaining possible issues**. Stale reports use **Possible issues at the last scan** and retain the rescan instruction. Full, partial and expired-state headings, explicit financial choices, source binding and conflict-aware Restore behavior are unchanged.

The prominent count uses `repairSummary.nodes`, not the number of applied finding outcomes. Several outcomes can concern one page item. The existing “At the last scan” qualification and whole-page safety limitation remain in reading order. The web sandbox already hides its category counters while changes are active, so this change does not alter that layout.

## Verification

Candidate build: `cv-039367695b172f24`.

- Full `npm run verify`: **885 tests**, lint, types and production builds passed. This includes 536 analyzer, 53 reporting, 267 extension and 29 deployment checks.
- All 163 side-panel tests passed, including extended node/outcome-count and partial/stale/expired-state assertions.
- Six browser tests passed against the built web sandbox: exact extension download, addressed build metadata, unavailable metadata fallbacks and narrow setup layout.
- One actual installed-extension run passed **155 targeted checks** at 320, 360 and 420 CSS pixels. It used a fictional local page, not a production site.

The actual sequence was 43 findings → three nonfinancial page changes / 40 findings → a stale report after a controlled host edit → two owned page items / 41 findings after rescan → zero owned items / 43 findings after further host reversals. The preselected financial option stayed selected and its repair proposal stayed unselected. The source recorded zero input, change or submit events. This sequence tested host-edit handling, not a Restore operation.

Measured summary text contrast was at least **7.294:1**. Body and action text remained at least 16px; measured summary actions were at least 52px tall. No horizontal overflow occurred. The changed count was 40px with an adjacent 20px noun, while current remaining counts were 20px. These checks do not establish whole-product WCAG AAA conformance, physical browser zoom or participant comprehension.

Actual Apply focused Restore; the next Tab reached the help disclosure with a visible 3px ring. Stale Locate focused the rescan action, and recovery Scan focused its result heading. A later ordinary top Scan left focus on `BODY`; its cause and baseline behavior remain unverified. No exhaustive keyboard or screen-reader pass is claimed.

All 25 extension payload files remained byte-identical during the runtime probe. The owned browser and fixture server closed. See [curated evidence](evidence/goal-cycle-68/verification.json), [320px applied result](evidence/goal-cycle-68/complete-320.png) and [420px historical result](evidence/goal-cycle-68/stale-420.png).

## Media and release limits

The accepted Liam 1080p60 film remains unchanged. New framing work alternates actual page overviews and complete detail sections. Its frozen C66 captures are explicitly labelled as historical framing material; they are not proof of this new interface build. Updated narration and current branded captures are required before promotion to a full film.

Source publication is authorized. Production Vercel deployment remains separately blocked by the pending same-account sign-in refresh. The same Google AI conversation remains reserved pending its connector update. No new Google audit or Figma board update is claimed. Public video hosting, final Devpost submission and eligibility remain pending.
