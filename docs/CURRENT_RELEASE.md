# Current release — contrast accuracy and loading guidance

C210 source [`7bd9037`](https://github.com/KnigguKniggu-droid/clearview/commit/7bd9037dcc92faf1a5bf15838d5492de0473bb98) passed the exact-source gate. Production deployment `dpl_CExGwJxbCc76gyutGKaRDERcF51u` is READY at [the deployment URL](https://clearview-ops2b9v12-kartikeya-lathi.vercel.app/), with the [ClearView alias](https://clearview-brown.vercel.app/). The source was published on main at 17:18 UTC on December 4, 2026. [Main CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47385320106), job `145224005552`, is now confirmed successful with all 26 steps. Public HTTP/package verification passed at 20:27:41.474 UTC, with unchanged inputs. The earlier transport and metadata lookup failures remain historical.

The contrast detector now excludes a narrow case: negatively indented direct text that is far outside its own overflow clip, with sufficient separation and supported geometry. Partial text, later visible lines, unknown geometry and unsupported paint conditions keep their contrast checks. This is a conservative heuristic, not a formal proof of invisible glyphs. It does not hide accessible names, remove price evidence, or change repair consent.

The extension shows a neutral **“This page is still loading”** hint while its source page loads. Scan remains an explicit action. In the controlled completed-page check, loading completion removes the current hint without scanning automatically; a later click runs the real scan. The separate partial-report-through-completion proof is not part of this release's accepted evidence.

Manual image guidance, page-access recovery, Review-before-Apply, initially unchecked financial removal, conflict-aware Restore, saved-report recovery and the own-inspector toolbar guard remain. Findings identify possible issues; they do not certify a WCAG failure. The Warm Civic Daylight layout remains.

## Chrome extension package

The verified artifact build is **cv-8239d314dd240b3e**. Older unpacked installations, including `cv-6c685a610252fee2`, need updated files to receive these corrections.

Use the [installation guide](https://clearview-brown.vercel.app/?view=install). The public [extension download](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) now matches the verified package bytes. Restore page changes where possible, extract the new files into the same permanent extension folder, select **Reload** in Chrome, reopen the inspector and confirm **Installed build cv-8239d314dd240b3e**. Then refresh the inspected webpage and run a fresh scan. Reload can end the previous repair session. A website deployment or ZIP download does not update an unpacked installation. No update in the owner's Chrome is claimed.

The artifact ZIP is **470,048 bytes**, SHA-256 `d9a1dd6aa1b179c0ab8e9d35a656e59b59c0ee3813f76e901f743d0d5bc8aad3`. Payload SHA-256: `8239d314dd240b3e22390a3cd2a5c75d1114901aec3f564693ac1932eab9d298`. Generic and content-addressed package bytes are identical. All 25 packaged files match the exact CI artifact and every C209 diagnostic file fingerprint. This recomputed identity is not a source-authenticity attestation. C205 is the retained deployed predecessor.

## Verification

[Exact-source feature CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47369129644), job `145166957124`, passed all **26 steps** on attempt 1. The verified build artifact and package are pinned to the full source revision above.

The controlled contrast matrix covers six cases across baseline, revealed and re-hidden phases at **320px and 1440px**. Actual geometry, source-bound findings, real exports and Review choices distinguish the hidden label from partial and multiline visible text. Source choices, authored portal markup and financial commitments remain unchanged. The narrow fixture deliberately uses a source-first grid and a taller viewport; this does not certify the normal mobile layout. The earlier C209 run failed at its raw-evidence JSON size cap before final assertions. C210 changed evidence serialization and explicit byte bounds; it retained the fixture and acceptance assertions. The failed run remains failed.

The controlled extension loading receipt passed **77 checks**. The real toolbar/side panel, held HTTP response, explicit scan, source identities, selected $29.99 monthly amount, private-value exclusion and unchecked financial removal were verified. The hint region was reviewed and is readable. Both 360 × 1000 captures repeat their top 135 rows below row 865. **These C210 captures remain unaccepted.** A capture/surface mismatch is a supported explanation, not a proven cause. These images do not establish a corrected duplicate UI or a full-viewport visual pass.

The latest [main public-site diagnostic](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47385320168), job `145224004877`, remains failed/incomplete: four site PASS results, one NOT_VERIFIED and one UNAVAILABLE. Five scans succeeded. Of two Locate requests, only W3C before succeeded; Wikipedia returned `STALE_REPORT` and asks for a fresh scan. Its source delta was not isolated, so neither a false-positive refusal nor a verified source mutation is claimed. Best Buy hit a navigation deadline before Scan. No repairs occurred. All 25 diagnostic file fingerprints match this extension artifact.

The older C209 diagnostic had five site PASS results and two successful Locate actions, followed by a Best Buy readiness timeout. Those historical counts and failure stage are not the latest result. GOV.UK's zero findings does not itself prove correctness, and public content can change between runs.

Staged and public HTTP verification each passed **41 files, eight routes and three expected missing-file 404 responses**, with unchanged inputs. The public pass completed at **20:27:41.474 UTC** under the exact C210 authority. Its 52 logical requests used 52 first attempts and **zero per-request retries**. The bounded reader allowed up to three attempts per request, a 30-second request timeout and a ten-minute overall deadline; those limits do not weaken byte, route or status assertions.

The deployment CLI returned `fetch failed` after upload (exit 1), while independent inspection exited 0 and confirmed READY production. Five earlier public checks remain failed: the first three matched no files, the fourth matched nine, and the first resumed check matched three. All stopped in transport before route/expected-404 checks and retained unchanged inputs. See the [compact C210 evidence record](evidence/goal-cycle-210/release.json). HTTP/package acceptance remains **PASS_HTTP_PENDING_NATIVE**; native, full-height visual and full accessibility gates remain separate.

## Loading follow-up — C212

[C212 verification](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47418274345) passed all 27 steps at source `9c93989`. Independent review checked the actual capture files and report exports. All 64 generated web and extension files are byte-identical to C210. This follow-up changes test coverage and release evidence; the deployed runtime remains C210.

The new 360 × 865 and 360 × 1000 captures show one header and a readable loading hint. The earlier repeated 135-row strip did not reproduce. Its cause remains unknown, and the original failed images remain preserved. This accepts the measured capture sequence, not every layout or a product fix.

A separate held-image case confirms that completing page loading preserves the entire partial report. Only an explicit rescan creates a new report ID and removes the loading caveat. The financial choice remains unchanged, the suggested financial change stays unchecked, and exports exclude the synthetic private value. The two reviewed images are deliberately scrolled viewports. Native Chrome, screen-reader speech, complete accessibility, and downloaded-file delivery remain separate checks. See the [compact C212 evidence](evidence/goal-cycle-212/review.json).

## Historical C205 image guidance and page-access recovery

C205 deployed `1d7b4ac` and build `cv-6c685a610252fee2`. It retained conditional manual-image guidance and verified cross-origin page-access recovery. Exact-source CI passed 1,406 workspace tests, 29 deployment checks and 188 browser tests; separate main CI also passed. Its first public check passed 41 files, eight routes and three expected 404s. The 55-check recovery receipt and two 360 × 865 captures have their own bounded acceptance. C203's inherited image-card checks at 320px/1440px and their limits remain in [C205 evidence](evidence/goal-cycle-205/release.json). These historical results are not substituted for C210 native or visual acceptance.

## Historical C199 control-name release

C199 deployed `5f968d8` and build `cv-8be3011ee90532cc`. Its role-list checks and cautious manual control-name guidance remain. Exact-source CI passed 1,395 workspace tests, 29 deployment checks and 186 browser tests. Its native-input naming limit remains: a browser-supplied value name can be unconfirmed by the bounded detector. No complete accessible-name computation is claimed.

C199's first deployment failed with `fetch failed`; its second reached READY. Its first two public checks failed in transport after 32 and seven matched files. The complete third check passed 41 files, eight routes and three expected 404s at 11:39:50.534 UTC. Those failures remain in [C199 evidence](evidence/goal-cycle-199/release.json); they are not C205 failures. C199's queued image-card presentation gap is now corrected. Intermediate held or failed candidates retain their original status.

## Historical C196 image and nested-control release

C196 deployed `be1dae6` and build `cv-d41acbe8f4590ab0`. Its exact-source CI passed 1,371 workspace tests, 29 deployment checks and 182 browser tests. Its reviewed image matrix covered 34 controlled cases, and its seven-case owner-role matrix checked manual nested actions plus one supported Apply/Restore path. Those scopes do not establish complete keyboard behavior or speech. See the [C196 evidence](evidence/goal-cycle-196/release.json). C199 retains C196 as its deployed predecessor; intermediate held or failed candidates are not relabeled as releases.

## Historical C192 image-alternative release

C192 deployed `b071f1c` and build `cv-0c7fafe345611334`. Its exact-source feature CI passed 1,265 workspace tests, 29 deployment checks and 178 browser tests. It recognized supported authored alternatives and corrected the earlier implicit-caption assumption using actual Chromium evidence. C196 adds focus, accessibility-setting and role-conflict handling; the older decorative-alt policy is not the current acceptance scope. See the [C192 evidence](evidence/goal-cycle-192/release.json). Earlier failed and observation-only evidence retains its original status.

## Historical C190 report recovery and inspector release

C190 deployed `3a92161` and build `cv-e4d4eaae528d02f8`. It added actionable saved-report import recovery and prevented toolbar clicks on the inspector from opening a nested inspector. Its exact-source feature CI passed 1,219 workspace tests, 29 deployment checks and 176 browser tests. Its HTTP and selected browser evidence retained explicit native and visual limits. See the [C190 evidence](evidence/goal-cycle-190/release.json) and [full C190 release record](https://github.com/KnigguKniggu-droid/clearview/blob/b071f1c45753d0c5bb21a29ec6e0706652f7408b/docs/CURRENT_RELEASE.md).

## Historical C186 Restore feedback release

C186 deployed source `4bad288` and build `cv-6ecf7acc0a4818bc`. It introduced shared plain-language Restore outcomes for changes undone, later changes preserved and changes skipped when page items disappeared. Its exact-source CI passed 1,200 workspace tests, 29 deployment checks and 174 browser tests. Five retained captures received a bounded visual review; no new native interaction acceptance was established. These observations remain historical. See the [C186 evidence](evidence/goal-cycle-186/release.json) and [full C186 release record](https://github.com/KnigguKniggu-droid/clearview/blob/3a92161d437ea35e6836b946aead83db1fb76a62/docs/CURRENT_RELEASE.md).

## Historical C182 checks

C182 corrected web Review/Restore command semantics at source `341c026`. Its exact-source CI passed 1,187 workspace tests, 29 deployment checks and 173 browser tests. Its built-candidate native checks covered Enter, Escape, Space, default nonfinancial Apply and Restore; its narrower public check covered review, cancellation and the unchanged addressed download. Those observations and the independently recomputed 145 contrast frames belong to C182. See [historical C182 evidence](evidence/goal-cycle-182/release.json).

## Historical C177 and C178 checks

C177 moved the review action and explanation before issue counts and selected extras. Its CI passed 1,186 workspace tests, 29 deployment tests and 173 browser tests. C178 retained the mobile-layout evidence and repeated the same test counts. Its public Chrome observations covered review, cancellation, default Apply/Restore and current and already-open predecessor downloads. Those dated observations do not establish C186 native acceptance. See the [preceding release record](https://github.com/KnigguKniggu-droid/clearview/blob/4bad288bb4c0d9c62a25630251ea4f2d49499a0a/docs/CURRENT_RELEASE.md).

## Historical performance scope — C173

The preceding C173 release replaced repeated report-registration traversals with one temporary lookup of private element identities. In that release's connected-Chrome diagnostic with 1,000 owned missing-alt findings, registration changed from 1,000 full-root enumerations to one. Counted descendant visits changed from 1,000,000 to 1,000. The single measured registration samples were 152ms before and 15.2ms after. All findings and checked private source identities were preserved. Empty-report controls did not enumerate the root. These are historical results; C186 did not repeat or extend that performance measurement. See [historical C173 evidence](evidence/goal-cycle-173/release.json).

These fixed-order, instrumented samples measure registration only. They exclude detection and later live validation. They do not establish full-scan latency, statistical speed, installed-extension performance or all-site responsiveness.

## Private media and submission

The retained C125 full-film review master is 124.333 seconds at 1080p60 with Liam narration. The later C149 full-film candidate and C159 corrected opening are separate private artifacts. C159 is a **14.4-second** opening comparison; it does not replace the full film. Its SHA-256 is `fa4fadf90a8e118b146a85823b01e707edec11710eec3aeaa95fe0e1e9e0b475`.

The corrected opening preserves the approved Liam audio and genuine recorded interface. Its ledger identifies historical runtime `d98419b4d5a8cbe190e3542162cecbe07992ca85`; it is not footage of the current extension build. A source audit confirms a 2.05-second hold while the financial qualification remains visible. Shortening it would reduce reading time; no comprehension benefit has been verified. The next gate is normal-speed audiovisual review of that hold, the source transition and the review-before-Apply cues. Technical frame, source and audio-identity checks do not prove listening or small-player comfort. No further picture edit or new capture is claimed by this release.

Public video hosting and final Devpost submission remain separately pending authorization and eligibility confirmation. The published deadline has passed; late-submission permission remains unconfirmed. See [submission state](SUBMISSION.md).

## Limits

The website can react to a changed checkbox. Activating a repaired control still invokes the website's action. A page edit does not cancel a provider subscription or verify a bill. Imported reports remain read-only evidence.

Installed-extension acceptance in the owner's Chrome, arbitrary-site reliability, screen-reader speech, representative-user comprehension, Core Web Vitals and full WCAG/AAA conformance remain unverified. The current browser checks and diagnostic samples do not establish them.

The exact original Google AI audit conversation was recovered, but it is waiting for a human verification check. No new prompt, replacement conversation or new critique is claimed. The private media review, installed-extension acceptance and full WCAG assessment remain separate gates.
