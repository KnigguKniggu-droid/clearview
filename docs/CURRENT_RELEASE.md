# Current release — cautious control-name review

The [live ClearView app](https://clearview-brown.vercel.app/) serves source [`5f968d8`](https://github.com/KnigguKniggu-droid/clearview/commit/5f968d808e9b3a7eb50a2a09ab24db4c64636639), published on main and the feature branch. C199 deployment `dpl_GzM7HdewnrfqUCfSb8iV2oYywgHM` is READY in production at [the deployment URL](https://clearview-j4yfqwarq-kartikeya-lathi.vercel.app/). This record covers December 4, 2026 UTC. At the recorded release checkpoint, separate main run `47325864472`, job `145016736187`, was still in progress with 19 completed steps and no failed step observed. This is a dated snapshot, not a claimed main-CI result. The successful feature CI below tests this exact source.

The control-name check now follows the first recognized role for supported button-role variants, including whitespace, case and fallback tokens. A rescan uses the current role. An earlier recognized `group` role is not skipped in favor of a later `button`. Findings remain bound to the actual source and require manual review.

The finding now says **“Check this button or link's name.”** It explains that ClearView could not confirm a name and that a screen reader may still receive one from the page. Its next step asks the site owner to check the name with a screen reader and correct it if needed. The web card retains that guidance and the corresponding Find on Page label. No guessed name or automatic name repair is offered.

This wording reflects a measured limit: a tested native input exposes the browser name “Open account” from its value, but ClearView's bounded detector still reports a manual finding when it has an explicit button role. The same input without the explicit role is outside that detector condition. C199 does not add native-value collection or complete accessible-name computation. A finding does not prove the control lacks a name or violates WCAG.

The previous image and nested-control safeguards, report-import recovery, own-inspector toolbar guard, review-before-Apply workflow and conflict-aware Restore remain. Financial removal choices still start unchecked. The Warm Civic Daylight layout remains.

## Chrome extension package

The build is **cv-8be3011ee90532cc**. Older unpacked installations, including `cv-d41acbe8f4590ab0`, need updated files to receive these corrections.

Use the [installation guide](https://clearview-brown.vercel.app/?view=install) or [verified extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip). Restore page changes where possible, extract the new files into the same permanent extension folder, select **Reload** in Chrome, reopen the inspector and confirm **Installed build cv-8be3011ee90532cc**. Then refresh the inspected webpage and run a fresh scan. Reload can end the previous repair session. A website deployment or ZIP download does not update an unpacked installation. No update in the owner's Chrome is claimed.

The ZIP is **469,219 bytes**, SHA-256 `c267e9f0ab3d3c4b87ee02991cbc68a7589d4e519d9e0964e82ffc727919ab5c`. Payload SHA-256: `8be3011ee90532ccc34a677f73bcd3bdcb26787706433d2464f02d06b62d5dcf`. The current and content-addressed downloads are byte-identical. All 25 packaged files match the exact CI extension artifact. C196 is the retained deployed predecessor; C197 and C198 were not deployed.

## Verification

[Exact-source feature CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47323515307), job `145008700892`, passed all **25 steps**. It passed **1,395 workspace tests** (823 analyzer, 68 reporting, 443 extension and 61 web), **29 deployment checks** and **186 Chromium browser tests**, plus lint, type checks and builds. The separate analyzer coverage run is not counted twice. No browser-test retry or flaky-pass result was observed in this retained run.

Two controlled evidence families passed at **320px and 1440px**. The ten-case role family checks six unnamed button-role variants, three named controls, a group-first exclusion and source-bound findings after two intentional role changes. The three-case certainty family measures actual browser names and verifies the cautious heading, explanation and site-owner action in exported findings and captured card DOM. Fourteen raw phase records and eighteen same-directory evidence links were reviewed independently.

Across those journeys, manual name findings never become repair choices. Review leaves the source unchanged, the financial opt-in stays unchecked, and the source membership stays selected. All five financial commitment objects remain equal to baseline; identified totals stay $334 due today and $29.99 monthly. Synthetic private markers stay out of parsed exports. The certainty fixture's activation count remains zero. **These new cases do not exercise Apply, Restore, Enter/Space activation, sequential Tab order or screen-reader speech.** Existing safety suites are separate evidence.

Two actual finding-card crops were visually reviewed at the tested viewport widths. The complete heading, explanation, manual action, source excerpt, Find on Page button and technical disclosure were visible, without observed clipping or overlap. This is a card-only observation, not full-page visual, contrast, speech or comprehension acceptance. C198's failed capture-instrumentation check remains historical: C199 preserves the caret during capture and retains exact source-state equality instead of weakening that assertion.

Staged HTTP checks passed **41 files, eight routes and three expected missing-file 404 responses**. Publication required a second deployment attempt: the first exited 1 with `fetch failed` after upload, and the following deployment list still showed C196 as latest. The second exited 0 and reached READY. The first two public verification attempts then exited 1 with `TypeError: fetch failed` after 32 and seven matched files. Those partial attempts remain failures. Both affected resources subsequently returned expected bytes. The complete third public check passed all 41 files, eight routes and three expected 404s at **11:39:50.534 UTC**, with unchanged inputs. No transport or TLS policy changed. Successful HTTP receipts retain **PASS_HTTP_PENDING_NATIVE** status.

Four unchanged text resources retain C196 predecessor newline bytes after strict UTF-8 CRLF/LF equivalence checks; the remaining delivery files and extension remain CI-identical. The [compact C199 evidence record](evidence/goal-cycle-199/release.json) retains the exact identities, failed attempts, completed third pass and scope limits. Current and predecessor native workflows remain pending.

## Known presentation gap

The web card for a manual image finding still substitutes “An image needs a description” for the analyzer's cautious title and omits its conditional next step. That can overstate the finding, especially when the site owner may need to remove an unnecessary focus setting. The extension retains the analyzer's title and guidance. This existing presentation gap is queued separately; C199 does not claim to fix it. The source-bound image finding remains manual and no guessed image repair is offered.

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
