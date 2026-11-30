# Native browser checks and inclusive report changes

**Later iteration:** the owner authorized an isolated local sandbox. New source fixes and passing real Chromium extension checks are recorded in [the local sandbox verification](LOCAL_SANDBOX_VERIFICATION_2026-11-29.md). Native app presentation remains unverified. The baseline observations below remain historical evidence.

Date: 29 November 2026. The owner requested actual installed-extension checks in this app's browser and parallel inclusive-design research. These checks used native computer use. They did not use Playwright or a substitute extension harness.

## Observed browser results

These counts belong to the **baseline installed build**, before the keyboard detector and report layout changes below. They are automated findings, not confirmed violations.

| Public page | Observed result | Important limit |
| --- | --- | --- |
| https://www.bestbuy.com/ | Toolbar opened an inspector; scan returned 87 accessibility findings, 0 potential money traps, and 27 other price disclosures. Find on Page returned a location confirmation. | Repeated keyboard findings included likely false positives. The app did not visibly select the source tab after the activation request. No repairs or transactions were applied. |
| https://www.nhs.uk/ | Scan returned 7 accessibility findings and 0 potential money traps when the working source tab was navigated to NHS. | A separately agent-created NHS tab did not open the inspector. The exact error for that earlier attempt was not captured. No repairs were applied. |
| https://www.gov.uk/ | Scan returned 5 accessibility findings and 0 potential money traps. Four listed control warnings included Menu, Search GOV.UK, and page-feedback controls. One contrast finding reported 3.91:1 for Search GOV.UK. | These findings were not independently validated as defects. No repairs were applied. |

Navigating the working source tab cleared the previous report. The inspector remained bound to that original source tab rather than silently scanning itself. Timing, false-positive rates, and site-wide coverage are UNKNOWN.

## Blocking host behavior after reload

The local extension was rebuilt and reloaded through the app's visible extension manager. The manager displayed `Reloaded`. The next toolbar launch failed. The actual service-worker console showed:

```text
ClearView could not open its inspector: Error: Owl extension-created tab was blocked before presentation.
```

The previous inspector tab became `This site can't be reached`; later native tab inspection showed `chrome://new-tab-page-third-party/`. No browser security settings or extension permissions were changed. The blocking mechanism and its permanence are UNKNOWN. A successful earlier tab launch does not establish reliable support in this host.

This blocker prevented the planned post-fix multi-site comparison, native Apply/Restore check, and three-width visual pass. Wikipedia, the W3C before/after demo, and the medical fixture are **not recorded as tested in this pass**. New-build live report rendering, screen-reader behavior, 320px reflow, and enlarged-text behavior remain UNKNOWN. Do not reuse the baseline counts as measurements of the new detector.

## Implemented changes

- Cursor styling alone no longer authorizes a keyboard repair. Passive text inside recognized controls no longer becomes a separate repair target. Standalone pointer hints and nested actions require manual review. Existing semantic widgets retain their roles.
- The extension and sandbox preserve the manual-check wording for these uncertain findings.
- The extension report uses quiet white rows grouped under plain headings. It reveals 12 findings at a time and moves keyboard focus to the first new item. Filters reset that count. All targets remain reachable and the full export is preserved.
- Current charges, selected choices, and removed choices remain visible. Other amounts are listed separately, four at a time, with their exclusion reasons and source actions.
- Summary copy says `items to review` and `possible access issues`. It does not turn a heuristic scan into a safety guarantee.
- Source instructions explain that the user may need to select the original tab manually.
- A later successful inspector opening clears the stale toolbar error badge and restores its normal title. Status-reset failures do not turn a successful open into a failure.

The layout choices follow [the parallel research review](INCLUSIVE_UI_RESEARCH_2026-11-29.md), including W3C cognitive-accessibility guidance and NHS/GOV.UK design guidance. Those sources support clearer content and choices; they do not prove this particular layout is usable for every person.

## Verification evidence

- Keyboard regression baseline: 14 failing cases and 1 passing case. Final analyzer suite: 74 passing tests. Analyzer coverage: 98.1% lines and 92.55% branches.
- Report-layout regression baseline: 6 failures. Extension suite after that change: 49 passing tests.
- Toolbar-status regression baseline: 7 failures. Extension suite after the final status fix: 55 passing tests.
- Initial integrated `npm run verify`: exit 0; 175 tests, lint, types, and production builds passed. Log: `work/stress-ui-verify.log`.
- Final integrated `npm run verify`: exit 0; **181 tests** (74 analyzer, 52 reporting, 55 extension), lint, types, and all production builds passed. Log: `work/stress-ui-final-verify.log`. The toolbar-status patch was built after the last native reload; its live recovery behavior remains unverified.
- Thirteen authored CSS text-color pairs were calculated above 7:1, with minimum 7.294:1. This is static color-pair evidence, not a runtime contrast audit or full WCAG AAA conformance.

No new code was published in this pass. The public deployment and download still represent the earlier release. The latest local extension is built in `apps/extension/dist`.

## Next verification steps

1. Resolve or obtain supported host presentation of the installed extension inspector. Preserve the recorded error rather than repeatedly reinstalling it.
2. Repeat the same three pages with the new detector and record actual changes in findings. Add an independent content page and the W3C before/after fixtures.
3. Exercise review, explicit optional-choice selection, apply, and restore on the owned simulated portal. Keep production-site tests read-only.
4. Check narrow layouts, enlarged text, keyboard focus, and actual screen-reader announcements. Then evaluate comprehension with users who use different access strategies.
