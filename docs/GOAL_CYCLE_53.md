# Cycle53 — conservative image contrast and clear scan recovery

**Locally verified and source published; app deployment failed.** Runtime source [8cfbf0a](https://github.com/KnigguKniggu-droid/clearview/commit/8cfbf0afc9f5291126d6154ad58eab74c4652c45) is pushed. The Vercel deployment exited 1 with `Not authorized`. The [live app](https://clearview-brown.vercel.app/) still serves Cycle49; these candidate changes are not publicly deployed. [Runtime CI 46702360770](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46702360770) completed **SUCCESS** for the exact runtime commit (job `142839068604`). Final tested extension build: `cv-dc7dfa06989cefbe`. [Sanitized verification evidence](evidence/cycle53/verification.json)

In this verified candidate, ClearView no longer presents a guessed numeric contrast ratio when an overlapping image prevents a supported measurement. Such cases require manual review. The extension also uses consistent retry instructions after a first scan cannot obtain a report. These changes preserve explicit review, source binding and financial opt-in.

## Controlled contrast correction

The previous installed build reported **1.00:1** for white text over a uniformly navy image. The unchanged fixture's authored white/navy pair is **11.6047368984:1**. Decoded image colors, computed foreground, geometry and screenshot evidence established a definite controlled false positive. The ratio uses the [W3C contrast and relative-luminance definitions](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html#dfn-contrast-ratio), not anti-aliased glyph samples. This does not classify the earlier public-site warnings.

| Static control | Final installed-extension result |
| --- | --- |
| Navy image behind transparent white text | No numeric finding. Contrast remains unmeasured and requires manual review. |
| Navy CSS background behind white text | No contrast finding. |
| White text on white | One `WCAG-1.4.3` finding at **1.00:1**. |
| Opaque white text background above the navy image | One `WCAG-1.4.3` finding at **1.00:1**. |

![Actual fictional contrast fixture with two readable navy controls and two white-on-white controls](evidence/cycle53/contrast-fixture.png)

The guard checks image/text geometry conservatively. A narrow opaque-cover proof retains measurable solid-color failures. It does not sample or fetch image colors. Unsupported overlap returns `null`/UNKNOWN, not an accessibility pass. Body/root border boxes cannot prove clipping when overflow propagates to the viewport; the [CSS overflow rules](https://www.w3.org/TR/CSS22/visufx.html#overflow) explain that boundary.

The actual installed extension produced exactly two findings. Its one Scan remained bound to the source tab, URL and main frame. Source text, computed styles and geometry remained unchanged. No financial entries, repair operations or Locate/Apply/Restore commands occurred in this fixture. The actual **2,096-byte** downloaded JSON matched the live export Blob and retained the new warning that some colors and text over images need manual review even without a contrast warning.

![Actual final extension report showing the two remaining controlled issues](evidence/cycle53/extension-contrast-result.png)

## Recovery wording and native interaction

Cycle52 corrects the first `PAGE_NOT_READY` state. It previously said “Rescan changed page” before any accepted report, while its introduction named a different button. The primary button, retry button and relevant instructions now share **“Scan this page again.”** First-use active-tab and bound-inspector labels retain their distinct source meaning. Busy instructions tell the user to wait.

The final docked-extension matrix passed four readiness fixtures, **23 label-state checks**, **three loading viewport checks** and **12 recovery viewport checks** across **320, 360 and 420 px**. Actual Tab/Enter recovery succeeded three times. Seven Scan requests produced five accepted reports and two readiness failures, with no Locate/Apply/Restore. First failures showed no invented totals or historical report. Loading/status/export qualifications and same-document completed rescan remained intact.

Sampled body text measured at least 16 px, interactive heights at least 44 px and keyboard focus 3 px. Horizontal overflow was absent. Seven busy DOM observations confirmed the disabled control and wait instruction; visible busy paint and human speech remain unmeasured.

![Actual 320px first-scan recovery with matching button and introduction](evidence/cycle53/extension-recovery-320.png)

These three screenshots are unmodified copies of actual synthetic-fixture captures. Root and workers reviewed selected images and exact browser measurements. The same Google AI conversation reviewed the actual 320 px recovery image and returned **NONE** for remaining contradictory instructions or visible clipping. This is completed model critique of that capture, not independent measurement, human comprehension or assistive-technology evidence.

## Verification and remaining cost

- Full local verify passed **813 unit/deployment tests**: 466 analyzer, 53 reporting, 265 extension and 29 deployment. Lint, types and build passed. **102 local web tests** passed on the final built app.
- The local release stage passed **41 byte-matched files**, eight routes, three missing-resource 404s and two previous/current explicit-review Apply/Restore flows. These local checks do not make the failed Vercel deployment successful.
- Final installed-extension regressions passed **35 stale-source checks** and **30 association checks**. All 25 distribution files remained unchanged during the native runs; owned contexts and servers closed.
- The final private analyzer bundle returned UNKNOWN in **seven actual Chromium edge cases**: escaped absolute/fixed images, modal dialog, open popover, common/farther transforms and body-overflow propagation. This is separate from the installed-extension four-case proof.
- Independent exact-source review accepted contrast source `ed4eec10100ad7ae1f32b5bb3a0ec47c569d54a2f53d20106b49396ebaba555e` after reproduced transform/body-overflow blockers were corrected. The final focused media suite passed **46/46**. Earlier failing tests and probes remain preserved privately.

Correctness has a measured cost. An **intermediate** contrast source, `44c472970198cdfa9b3ac5db2912dc11cf1e91d6df1dd9a4a7281a44a6f40f64`, took a **299.7 ms** median versus **95.8 ms** baseline on 2,000 text rows with 120 unrelated images and seven control images. These engine-only medians came from three scans per workload. They are **not final-source or extension-latency measurements**. Root accepted this observed tradeoff. Work remains **O(text targets × images)**; broader performance and safe cross-target caching remain unresolved.

## Limits and related work

This is a bounded IMG guard, not a complete paint engine or whole-WCAG/AAA certification. A missing warning does not establish readable image text. Public-site behavior, owner-installed operation, human comprehension and assistive-technology speech are not certified by these local fixtures.

Cycle55 reconciled README/submission wording with explicit Review/Apply/Restore and historical evidence. Cycle54's caption-toggle observation did not recover the visible blank player picture; its cause remains UNKNOWN. Accepted Liam 1080p60 media and player source remain unchanged. No listening result or public film/submission completion is claimed. Raw reports, profiles, local source identities and traces remain private.
