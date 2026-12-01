# Cycle59 — avoid contrast warnings for proven clipped text

**Locally verified candidate; not publicly deployed.** Build `cv-a27530581f7030e0` omits contrast warnings for a narrow, proven tiny off-canvas clipping pattern. It still checks the same text when focus reveals it. The public app and download remain Cycle49 while same-account Vercel sign-in refresh approval is pending. Exact-source CI and the Google re-audit remain unobserved because the Chrome connector requires an update. [Sanitized verification evidence](evidence/cycle59/verification.json)

## Observed failure

One signed-out, developer-owned Chromium extension Scan of the Best Buy homepage returned five possible issues, including four contrast findings, and no financial entries. The report explicitly recorded that the page was still loading. Three inspected contrast targets were fully clipped navigation labels in that observed state. Their raw text rectangles extended into the viewport, but their applicable 1 × 1 px overflow-hidden boxes ended at its start edge. Stable style, geometry and source captures supported this diagnosis.

This was a snapshot, not an audit of the completed site. The fourth contrast target and the positive-tabindex finding were not classified. Real-site focus behavior remains UNKNOWN. No source action, repair or transaction occurred. The candidate was developed on a fictional local reproduction; no second public-site scan was used to claim the site fixed.

The installed baseline reproduced two incorrect 2.32:1 warnings for fully clipped text. It also correctly warned when focus revealed the skip link. The correction follows the distinction in [W3C contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html): text not visible to anyone differs from text shown on keyboard focus. That guidance does not exempt ordinary below-fold text or establish whole-WCAG conformance.

## Narrow implementation

The new private predicate changes contrast-finding eligibility only. A supported clipping owner must be absolutely or fixed positioned, positive and at most 1 CSS px in both dimensions, clipped on both axes, and entirely beyond the document start edge. Absolute coordinates account for window scrolling. The in-flow text must be subject to the clip.

Ambiguous positioning, transforms, containment, top-layer content, non-root scroll offsets, unsupported writing direction, nonzero clip margins and unavailable geometry retain the existing analysis. A positive fractional intersection is not rounded away. Body and root elements are not treated as ordinary clip owners. Unsupported hidden patterns can still retain warnings; this is not a complete browser paint model.

The check reads current state on each call. It has no persistent visibility cache. Normal-size and overflow-visible paths avoid new box geometry, and high-contrast candidates retain the earlier fast path. Public contrast calculation, shared visibility, accessible names, financial extraction, selection rules and the extension protocol remain unchanged.

## Installed-extension verification

The candidate used the exact baseline fixture bytes and actual docked-panel controls. A passive isolated-world observer recorded the source state when each Scan and Apply message arrived.

| Observed state | Candidate result |
| --- | --- |
| Two fully clipped targets | Seven findings remain; only the two specified warnings disappear. |
| Skip link revealed by focus | Eight findings; its 2.32:1 warning returns. The link is focused, overflow-visible and 155.640625 × 24 px at Scan arrival. |
| Reviewed link blurred before Apply | `STALE_REPORT`; no target style or marker is added. The earlier selection is identified, Apply is disabled and Scan recovery remains available. |

The harness set focus programmatically, then clicked the actual Scan control. This is not proof of complete keyboard navigation. Both complete reports match baseline after allowing only the specified omitted findings, timestamp, explicit authored-element ID remapping and derived warning counts/scores. Other report fields remain equal. Each retained finding still maps to its exact source element. This fixture has no financial entries; the report comparison does not establish new money-case coverage.

Ordinary visible and below-fold text, partial clipping, overflow-visible text, escaped absolute/fixed text and a horizontal-scroll confound all retain their warnings. Baseline and candidate source captures are byte-identical in both hidden and focus-revealed states. Changing the audit decision did not change those captured source presentations.

The actual Review selected only the revealed-link repair. Deliberate blur changed no source markup or attributes. Apply carried the selected finding and original report/document identities. Its response was a stale-report rejection, **not** an accepted repair with a skipped outcome. There were no input/change/submit events or source actions. No Locate, Restore or export ran in this focused harness.

![Actual candidate panel after the hidden-state Scan](evidence/cycle59/extension-hidden-state.png)

![Actual scrolled review after the focus-only stale Apply rejection](evidence/cycle59/extension-stale-selection.png)

These are unmodified partial-viewport captures of the fictional fixture. The second shows the disabled Apply control and earlier selection. It does not show the top recovery area; recovery availability is established by recorded DOM evidence, not that image.

## Independent review and regression gates

An independent reviewer accepted the frozen diff within scope. Its separate actual-source Chromium probe passed ten cases. It preserved positive fractional edges, expanded clip margins, root and nested scroll confounds, escaped fixed text, an open popover, RTL scrolling and a CSS-zoom/scroll control. Two proven hidden controls were omitted. Public ratio and low-visibility results stayed unchanged. The measured zoom case is not universal zoom proof.

Test-first evidence includes eight intended baseline failures after correcting a dialog fixture's inherited color. A later financial test assumption incorrectly used optional-price wording; the fixture was corrected without changing price code. A positive clip-margin counterexample failed before its guard was added. All failed attempts remain preserved privately.

- Full verification: **883 tests**, lint, types and builds pass. Counts: 536 analyzer, 53 reporting, 265 extension and 29 deployment.
- Focused analyzer checks: **175 pass**, including 46 new clipping tests and the existing image, performance/read-count and repair checks.
- Analyzer coverage: **98.53% lines**, **95.30% branches**.
- Final built web: **102 tests pass**.
- Installed contrast Apply/Restore suite: **13 checks pass**.
- Installed stale-source suite: **35 checks pass**.

All commands exited 0. The separate association suite was not rerun in this cycle. All 25 distribution files stayed unchanged during native verification. Owned contexts and servers closed. The root preview was intentionally stopped after successful web tests. Raw identity tokens, profiles and traces remain private.

Google AI re-audit is **PENDING** the existing Chrome connector update. The existing conversation is retained; no replacement review or Google approval is claimed. [Cycle60](GOAL_CYCLE_60.md) records the parallel audio evidence review and its listening limits. Liam and the accepted 1080p60 film remain unchanged. [Submission guidance](SUBMISSION.md) records the latest primary-page deadline check.

These results do not establish whole-site accuracy, full WCAG AAA conformance, owner-installed operation, human comprehension, assistive-technology speech or field responsiveness. Source publication and candidate staging do not make this build live. Use [current release evidence](CURRENT_RELEASE.md) for the actual public build.
