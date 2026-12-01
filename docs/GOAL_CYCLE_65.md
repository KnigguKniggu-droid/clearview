# Cycle65 — page-access recovery and current extension rehearsal

**Verified local candidate; publication remains separate.** Build `cv-ffd70ce6c1d806ac` adds clearer page-access recovery instructions. The controlled installed-extension experiment supports the sequence in the tested browser method. It does not establish the internal permission cause or physical Chrome toolbar behavior.

## Loading and toolbar timing

Cycle64's W3C follow-up showed an unchanged source URL and a real toolbar callback, but the extension could not read that tab's URL/title. This cycle tested the timing condition locally. Four identical fictional documents ran in four fresh profiles, sequentially. A held image response kept each document interactive until explicitly released. Each document received one actual toolbar action.

| Toolbar timing | Independent documents | Observed result |
| --- | --- | --- |
| While the image was held and the document was interactive | 2 | Callback and worker tab lacked URL/title. The condition persisted after loading completed. No Scan ran because exact source identity was unavailable. |
| After the image was released and the document was complete | 2 | Callback and worker exposed the exact source URL/title. One actual Scan per document succeeded and identified the expected $12 monthly amount. |

The two missing-access cases remain failures to establish page access, not passing scans. All four diagnostic processes completed with exit0. Their identical fixture, fresh profiles and recorded loading state distinguish the conditions without a permission change or fabricated response.

A separately authorized recovery case used one new document. The first toolbar action while loading reproduced the missing URL/title. After completion, a second explicit toolbar action on the same source tab exposed the URL/title. One actual Scan then succeeded. The candidate repeated this sequence once and preserved the result. No automatic Scan occurred.

The method used the installed extension and Chromium's `Extensions.triggerAction`. It did not exercise the owner's browser or physical toolbar. The underlying grant cause remains **UNKNOWN**. The result supports a conditional recovery instruction; it does not guarantee access on every page. Exact source binding and permissions were not relaxed.

## Guidance and narrow layout verification

The extension now separates the short `Page address unavailable` label from a 16px explanation:

> If the page is still loading, wait for it to finish. Then click the ClearView toolbar icon on that page again. Use the scan button in the inspector.

The paragraph appears only after a selected tab is known but its URL is unavailable. It does not appear during the initial unresolved lookup. Missing-URL and browser-access errors use the same instruction in the existing error region. The standalone paragraph is hidden when that error is shown, avoiding duplicate instructions. The hostname helper retains a short fallback rather than inserting recovery instructions into source-return or export labels.

The web installation page also describes the conditional recovery sequence and no longer promises that clicking the toolbar always grants access. Neither change alters source selection, financial consent, request deadlines, repair eligibility or automatic scanning.

| Measured candidate viewport | Explanation | Measured paragraph contrast | Scan target | Horizontal overflow |
| --- | --- | --- | --- | --- |
| 320 × 900 CSS px | 16px, 24.8px line height | 9.4483:1 | 48px high; 16px text | None observed |
| 420 × 900 CSS px | 16px, 24.8px line height | 9.4483:1 | 48px high; 16px text | None observed |

The measured foreground was `rgb(55, 65, 81)` on an opaque `rgb(246, 245, 241)` ancestor background. Intervening backgrounds were transparent, with opacity1 and no background image. Both settled captures were inspected. These measurements apply to this paragraph and control, not the entire interface or a WCAG certification.

![Actual 320px extension recovery instructions on a fictional local page](evidence/goal-cycle-65/recovery-help-320.png)

The candidate recovery sent exactly two toolbar actions and one Scan. The source price, action counter and source event list remained unchanged. Its complete report matched the earlier recovery report after normalizing only timestamp. The recovery paragraph cleared after the accepted result. All 25 candidate distribution files matched before and after; the owned context and server closed.

## Current W3C rehearsal

The current installed candidate also completed Scan → Locate → Review → Apply Selected Changes → Restore on the W3C inaccessible teaching page after loading completed. This was a controlled accessibility demonstration, with no identified financial commitments, financial repair, account action or transaction.

- The initial report contained **43 possible findings**. These are detector observations, not 43 independently certified defects.
- The review offered three supported changes: one inferred field name and two contrast adjustments.
- Apply reported **three changed elements**, zero skipped and zero conflicted. **40 findings remained**.
- Restore reported three restored records, zero conflicts and zero detached targets. The report returned to **43 findings**.
- The recorded attributes and input states of all **43 tracked source elements** matched their original snapshots exactly. No ClearView repair badge remained.

The actual commands remained attached to the verified source URL, numeric tab and document token. This observation supports a three-element change for this current scene; it does not support retaining a six-element narration claim for that scene without another matching source proof.

The initial rehearsal attempt remains preserved as a failure. Its Scan input produced no observed command or error before the 20-second observation expired. Its cause is **UNKNOWN** because that helper did not record hit geometry or input events. The corrected private method settled fonts and animation frames, scrolled instantly and checked the hit target before dispatching input. The candidate rehearsal passed without a product change, mocked result or weakened source guard. The first failure is not relabeled as a diagnosed browser fault.

## Original demo reference

An independent reviewer inspected all **16 retained contact sheets**, covering **96 half-second samples** from the original creator reel, and read the complete available automated transcript. Ten recorded source/evidence hashes matched. A fresh local probe confirmed the retained viewing file's 1080 × 1920, 60fps video and 2,854 frames. This corrects the narrower reference search reported in Cycle64. It is sampled visual review and transcript review, not repeated real-time viewing or human listening.

The next production work remains a current medical/extension storyboard and a short motion proof. The official Figma connector's first read encountered the Starter MCP usage cap; no board edit completed. No new accepted film or narration was produced. The accepted Liam 1080p60 film remains unchanged at SHA-256 `07842858f84020ad8b3746f1fcb4d54852dcb49069858b5306e78cb592ce811c`.

## Verification and release limits

The full `npm run verify` gate completed with exit0: **885 tests passed** — 536 analyzer, 53 reporting, 267 extension and 29 deployment tests — followed by lint, type checking, build and extension packaging. The focused sidepanel suite passed all 163 tests. Its earlier red run demonstrated two missing-copy failures while the restricted-page control passed. The updated tests also preserve pending-lookup behavior, the known browser-page classification and the absence of page commands when access is unavailable.

The separate full web end-to-end run completed with **102 passed**, exit0, in 1.6 minutes. These are additional browser checks, not part of the 885-test count above. Exact-source CI, deployment, accepted-film replacement and final submission are outside this evidence preparation. See [current release status](CURRENT_RELEASE.md) before using this candidate as a public-release claim.

All owned diagnostic contexts and servers closed. The experiments changed no permissions and retained distribution hashes. Human comprehension, assistive-technology speech and physical-toolbar equivalence remain unverified. See [sanitized measurements and evidence hashes](evidence/goal-cycle-65/verification.json). No local paths, profile data, tab identifiers or raw external page text are published in that evidence.
