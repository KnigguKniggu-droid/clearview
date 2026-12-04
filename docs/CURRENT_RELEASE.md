# Current release — image alternatives and manual review

The [live ClearView app](https://clearview-brown.vercel.app/) serves source [`b071f1c`](https://github.com/KnigguKniggu-droid/clearview/commit/b071f1c45753d0c5bb21a29ec6e0706652f7408b), published on main and the feature branch. C192 deployment `dpl_4wdSKwuzJY5VhjEbY8gGZ3xypyKf` is READY in production at [the deployment URL](https://clearview-9bvdqh87m-kartikeya-lathi.vercel.app/). This record covers December 4, 2026 UTC. The successful feature CI below tests that exact source. At the release checkpoint, separate main run `47304593911`, job `144944280744`, was still in progress. That is a dated snapshot; no result from that main run is claimed here.

The image rule now recognizes supported authored `aria-label`, `aria-labelledby`, `alt` and title alternatives. It preserves empty decorative alt values and existing visibility exclusions. Invalid HTML labels do not name an IMG for this check. Images with no supported alternative receive a cautious, nonrepairable review finding. ClearView does not invent descriptions or infer that every such image violates WCAG.

An implicit figure caption alone remains in manual review. The tested Chromium accessibility tree exposed that image with an empty name, while an explicit `aria-labelledby` reference to a caption supplied a name. C191's earlier caption-fallback assumption failed the real-browser check and was corrected before this release. That failed evidence remains preserved; it is not reclassified as a passing run. This is bounded naming support, not full Accessible Name Computation or assessment of an alternative's meaning.

C190 report-import recovery and the own-inspector toolbar safeguard remain. The existing review-before-Apply workflow, unchecked optional financial removal, conflict-aware Restore and Warm Civic Daylight layout remain. The image change does not alter control naming or financial extraction.

## Chrome extension package

The build is **cv-0c7fafe345611334**. Older unpacked installations, including `cv-e4d4eaae528d02f8`, need updated files to receive the image-rule correction.

Use the [installation guide](https://clearview-brown.vercel.app/?view=install) or [verified extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip). Restore page changes where possible, extract the new files into the same permanent extension folder, select **Reload** in Chrome, reopen the inspector and confirm **Installed build cv-0c7fafe345611334**. Then refresh the inspected webpage and run a fresh scan. A website deployment or ZIP download does not update an unpacked installation. No update in the owner's Chrome is claimed.

The ZIP is **467,522 bytes**, SHA-256 `7ba12dd0fb7838c5787c1be80f792c46e1de53a26ea13f764ff1e2f2a6a47750`. Payload SHA-256: `0c7fafe34561133401cc0d3acf652b00a15f3986f56906d171386171798c2555`. The current and content-addressed downloads are byte-identical. All 25 packaged files match the exact CI extension artifact.

The addressed C190 predecessor ZIP remains available: **467,484 bytes**, SHA-256 `c42a6389a57197fb1b27ef233952bb392a4f5bace28d7801bd1a5968329db481`. HTTP checks verify current and predecessor assets. They do not establish an already-open native page workflow or coverage of arbitrary older sessions.

## Verification

[Exact-source feature CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47301947651), job `144935401280`, passed all **25 steps**. It passed **1,265 workspace tests** (693 analyzer, 68 reporting, 443 extension and 61 web), **29 deployment checks** and **178 Chromium browser tests**, plus lint, type checks and builds. The separate coverage run repeats the analyzer tests. No actual browser-test retries or flaky-pass markers were observed.

The image cases passed at **320px and 1440px**. Each retains raw accessibility-tree nodes and a final assertion receipt. Supported names, the unnamed implicit-caption image and the named explicit-caption image agree with the recorded browser tree. The completed cases checked exact finding sources, nonrepairability, export/parser behavior, changes after renaming and rescanning, known sample totals, the selected financial checkbox and absence of private input text. Financial commitments were compared between the two post-fixture exports; no separate pre-fixture comparison is claimed. **These image cases do not exercise Apply, Restore or screen-reader speech.** Existing safety suites remain separate evidence.

Staged and production HTTP checks each passed **41 files, eight routes and three expected missing-file 404 responses**, with unchanged inputs. Both retain **PASS_HTTP_PENDING_NATIVE** status. The production web JavaScript is `index-CHLbEgqX.js`, SHA-256 `f1e8343c628a53331fecf257803841af6f305b4521f867459d548a1d8420ac7f`. The predecessor is C190 source `3a92161d437ea35e6836b946aead83db1fb76a62`.

Four unchanged text resources retain predecessor newline bytes after strict UTF-8 CRLF/LF equivalence checks; the other delivered web files and the extension remain CI-identical. The [compact C192 evidence record](evidence/goal-cycle-192/release.json) identifies the exact source, artifacts, package and measured checks.

The build/AX review inspected retained JSON and the exact successful log. It did not independently recompute complete exported reports, open screenshots or establish new visual acceptance. **Current and predecessor native workflows remain pending**, including acceptance of the extension installed in the owner's Chrome. Automated Chromium and HTTP checks do not complete those gates.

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
