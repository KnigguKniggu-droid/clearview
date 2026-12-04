# Current release — image guidance and page-access recovery

The [live ClearView app](https://clearview-brown.vercel.app/) serves source [`1d7b4ac`](https://github.com/KnigguKniggu-droid/clearview/commit/1d7b4accb07afdc34ab9c725d8d2f93dc0db2363), published on main and the feature branch. C205 deployment `dpl_6kCx8sEzzVWEpNHyUBHs6Ta6hSX4` is READY in production at [the deployment URL](https://clearview-p0zdvvxjs-kartikeya-lathi.vercel.app/). This record covers December 4, 2026 UTC. Separate main run `47355338021`, job `145118229254`, also completed successfully with all 25 steps. The exact-source feature run below provides the retained detailed test evidence.

Manual image cards now retain **“Check this image's text alternative”** and the analyzer's conditional next step. For a decorative image with conflicting focus or accessibility settings, the site author is asked to check whether it needs a meaningful alternative or an unnecessary focus setting should be removed. The neutral **“Image to review”** context is not presented as a quotation from the page. No image description is guessed and no automatic image repair is offered. This resolves the presentation gap recorded in C199.

When the inspected tab changes to another origin, the extension clears the old report. If page access is unavailable, it explains how to reopen ClearView from that page's toolbar icon and scan again. The controlled recovery check verifies that the new report and Locate action bind to the new document in the same tab, without applying changes or altering selected charges.

Review-before-Apply, initially unchecked financial removal choices, conflict-aware Restore, report-import recovery and the own-inspector toolbar guard remain. Control-name findings remain cautious: a browser may supply a name ClearView cannot confirm. Findings do not certify a WCAG failure. The Warm Civic Daylight layout remains.

## Chrome extension package

The build is **cv-6c685a610252fee2**. Older unpacked installations, including `cv-8be3011ee90532cc`, need updated files to receive these corrections.

Use the [installation guide](https://clearview-brown.vercel.app/?view=install) or [verified extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip). Restore page changes where possible, extract the new files into the same permanent extension folder, select **Reload** in Chrome, reopen the inspector and confirm **Installed build cv-6c685a610252fee2**. Then refresh the inspected webpage and run a fresh scan. Reload can end the previous repair session. A website deployment or ZIP download does not update an unpacked installation. No update in the owner's Chrome is claimed.

The ZIP is **469,253 bytes**, SHA-256 `fb489bfa794ac793a03228690db1b65358418af2417b4b3e52d9503299077be9`. Payload SHA-256: `6c685a610252fee2c47493512f6aaad9b4465876c92403e8febf56069b932920`. The current and content-addressed downloads are byte-identical. All 25 packaged files match the exact CI extension artifact. C199 is the retained deployed predecessor.

## Verification

[Exact-source feature CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47349629464), job `145098324294`, passed all **25 steps** on attempt 1. It passed **1,406 workspace tests** (823 analyzer, 68 reporting, 447 extension and 68 web), **29 deployment checks** and **188 Chromium browser tests**, plus lint, type checks and builds. The separate analyzer coverage run is not counted twice.

The retained extension runtime receipt passed **55 checks across seven cases**. These cover cross-origin permission recovery and stale form, selection, price and Locate evidence. In the cross-origin case, the denied scan leaves the old report absent and sends no source command. Reopening on the new origin and scanning creates fresh report/document identities. Locate uses that new source, then restores the exact markup. Choices, financial amounts and source events remain unchanged. Two **360 × 865** screenshots were decoded and visually reviewed: access instructions were clear, the recovered receipt retained $100 one-time and $29.99 monthly, and no clipping was observed. These are controlled loopback Chromium checks, not public-site or owner-installed Chrome acceptance.

The inherited C203 image-card evidence covers **320px and 1440px**. The reviewed captures show the neutral context, conditional guidance and Find on Page control without observed heading clipping or horizontal overflow. Locate returns focus and restores the source; Review excludes manual image repairs and leaves financial removal unchecked. Source choices and all five financial commitment objects remain unchanged, with $334 due today and $29.99 monthly. These checks do not establish Apply/Restore, speech or representative-user comprehension. Extension context is covered by unit tests; the visual review is of the web sandbox. Both image-guidance browser cases also pass in the exact C205 suite.

Staged and public HTTP checks each passed **41 files, eight routes and three expected missing-file 404 responses**. The first C205 public check completed at **14:35:43.560 UTC**, with unchanged inputs. Deployment and inspection exited 0; production reached READY. HTTP receipts retain **PASS_HTTP_PENDING_NATIVE** status. The [compact C205 evidence record](evidence/goal-cycle-205/release.json) retains the package, CI, deployment and review identities. No new native or full accessibility acceptance is claimed.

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
