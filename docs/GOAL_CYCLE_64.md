# Cycle64 — connected keyboard flow, real sites and demo coverage

**Progress, with unresolved limits.** This cycle audited build `cv-0cb53bc30e1db86c` without changing the runtime. The native keyboard path passed. The six-site matrix remains incomplete. The demo audit identified a current-footage gap and an unmet framing target. Neither a new deployment nor a new movie was produced.

## Connected keyboard flow

The installed extension ran in one isolated Chromium context at 320 × 900 CSS px. Actual Tab, Shift+Tab, Enter and Space input traversed Scan, the Charges filter, a finding disclosure, Review, a nonfinancial checkbox toggle and reversal, Cancel, and an explicit rescan. The path used no programmatic focus jumps.

The receipt contains 42 focus observations. All 37 interactive observations had visible solid 3px rings, fit vertically and had no document horizontal overflow. These are observations, not 37 distinct controls. Review kept financial removal unchecked. Only two Scan commands ran. Reports matched after excluding timestamp; source/document binding stayed the same, while the report ID changed. Source choices, values, text, styles and source event counts remained unchanged after the initial Scan. All 25 extension distribution hashes remained unchanged. The context and fixture server closed.

Both scans temporarily left focus on BODY when the scan button became disabled. The next Tab resumed at the following help disclosure. The observed path remained operable; this result does not establish a need to move focus automatically. The separate stale-review keyboard path and human screen-reader speech remain untested.

The first attempt stopped before Scan because its new keyboard helper omitted the Enter text fields used by established CDP helpers. Its keydown produced no click or command. The failed script and receipt remain preserved. The corrected helper passed the unchanged assertions with exit0.

![Actual current extension review, with keyboard focus on a nonfinancial proposal](evidence/cycle64/keyboard-review-320.png)

W3C's [Focus Order guidance](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) informed the sequential-path audit. Its [Focus Not Obscured guidance](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) distinguishes component visibility from focus-indicator evaluation. These references and the sampled observations do not establish complete WCAG conformance.

## Six real sites

The unchanged public-site harness used the current installed build. It navigated once per site, invoked the toolbar and checked Scan plus Locate where available. No Apply, Restore, account action or transaction ran.

| Site | Original run result |
| --- | --- |
| NHS homepage | `PAGE_NOT_READY`; no completed report |
| GOV.UK homepage | Scan and source Locate passed |
| Best Buy homepage | Scan passed; no enabled Locate control in this report |
| Wikipedia Web accessibility article | HTTP429; extension actions not attempted |
| W3C accessible teaching page | `PAGE_NOT_READY`; no completed report |
| W3C inaccessible teaching page | Scan and source Locate passed |

The matrix exited1: three PASS, two FAIL and one UNAVAILABLE. It remains **INCOMPLETE**. Page snapshots can change. Detector counts are not independently certified defects, and no identified charges does not prove a zero bill.

A bounded follow-up reproduced NHS's loading response. After the same document reached `readyState: complete`, one explicit rescan returned a completed report with zero findings and zero identified financial commitments. This verifies that recovery sequence, not every NHS page or the original run.

The W3C accessible-page follow-up stopped before Scan because the worker exposed no exact source URL. A second attempt retained the identity condition and waited; it timed out. A final instrumented attempt recorded one HTTP200 navigation, one real toolbar callback, the same numeric source tab and an unchanged URL through complete loading. The callback and worker tab object still lacked URL/title fields. The panel displayed its page-access guidance. URL drift and an absent callback are ruled out for that attempt. The underlying cause and permission state remain **UNKNOWN**. No identity check was weakened, permission expanded or Scan fabricated.

Chrome documents that an effective [activeTab grant exposes the source URL and title](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab). The observed missing fields justify stopping; they do not establish why the grant was unavailable in this isolated harness. A controlled loading-versus-complete toolbar experiment is the next discriminating check. Owner Chrome remains unverified.

## Demo audit and next edit

The accepted 121.4-second Liam 1080p60 movie retains its verified SHA-256, `07842858f84020ad8b3746f1fcb4d54852dcb49069858b5306e78cb592ce811c`. The reviewer inspected five existing accepted-film contact sheets, verified seven sampled-image hashes and read the script, captions, source mappings and rendering records. This was not new playback, listening, extraction or encoding.

The extension sequence at **75.4–94.8 seconds** shows an honestly labeled earlier prototype. Its broad barrier wording and review interface omit the current improvements. A complete current-flow replacement is the next substantive video edit. The existing narration says “Six page elements change.” The current W3C observation was still loading and had three repairable proposals; neither proposal count nor finding count proves an applied-node count. Capture the settled workflow first. Retain the sentence only if the actual outcome supports it. Otherwise revise that sentence with the authorized Liam voice and recheck timing and audio.

The workflow's literal full-screen product-shot target is also unmet. All 7,044 non-device frame records use framed product rectangles; none fills the canvas. Their maximum combined source rectangle area is 68.64%. The other 240 frames are the four-second device shot. A 19.4-second extension replacement alone cannot provide 30% of a 121.4-second film. Plan current extension and medical framing together. This geometry finding does not measure every pixel's legibility or human comprehension.

Figma, Blender and FFmpeg evidence exists, but the inspected Figma verification points to the older R12 movie. The storyboard needs to reflect the accepted future proof. Tool use alone is not proof that the complete workflow's craft requirements have passed. A private replacement brief binds exact captions, boundary frames, source checks and short-proof gates. Existing authorization covers this local production work; public hosting and final submission remain separate.

## Release and evidence

All owned browser contexts and test servers closed. Distribution files stayed unchanged. This cycle did not rerun the 883-test release gate or relabel earlier results as new. No product edit was justified by the keyboard evidence or the unresolved grant cause.

See [sanitized measurements and evidence hashes](evidence/cycle64/verification.json) and [current release status](CURRENT_RELEASE.md). The public runtime remains Cycle49. The same Google AI conversation awaits the connector update. Vercel sign-in refresh approval, exact-source CI observation, public film hosting and final submission/eligibility remain pending. The continuous goal stays active.
