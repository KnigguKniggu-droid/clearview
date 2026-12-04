# Current release — report recovery and stable inspector reopening

The [live ClearView app](https://clearview-brown.vercel.app/) serves verified source [`3a92161`](https://github.com/KnigguKniggu-droid/clearview/commit/3a92161d437ea35e6836b946aead83db1fb76a62). Deployment `dpl_FZLcZQgqP8iRay9ePy3VoK4RJEB1` is READY in production at [the deployment URL](https://clearview-iwdrs1g91-kartikeya-lathi.vercel.app/), with aliases `clearview-brown.vercel.app` and `clearview-kartikeya-lathi.vercel.app`. This C190 record covers the December 4, 2026 UTC release. The runtime source is published on main. The successful CI below belongs to that exact source on the feature branch. Separate main-branch run `47297336627` was still in progress at the recorded checkpoint; no result from that run is claimed here.

Opening an unreadable, malformed or invalid saved report now gives a plain next step: choose the file again, choose a ClearView JSON export, or save a fresh report. The message does not expose parser field names or native file diagnostics. A rejected replacement preserves the current saved report and filter. Cancellation and later imports retain their own state, and a valid retry can replace the saved report. Imported evidence remains read-only; it cannot authorize changes to a live page.

Clicking the extension toolbar while ClearView's own inspector tab is active now leaves that inspector unchanged. It does not open a second inspector targeting the first. Reopening from the source webpage retains the bound report and filter in the tested fallback path. The guard matches this extension's inspector protocol, host and path; it does not follow a report's target parameter to choose another page.

The existing Warm Civic Daylight layout, explicit review before Apply, unchecked optional financial removal and conflict-aware Restore remain. The C186 plain-language Restore feedback is retained. This release does not establish a new design, full accessibility conformance or measured screen-reader speech.

## Chrome extension package

The extension build is **cv-e4d4eaae528d02f8**. Older unpacked installations, including `cv-6ecf7acc0a4818bc`, need updated files to receive the toolbar fix.

Use the [installation guide](https://clearview-brown.vercel.app/?view=install) or [verified extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip). Restore page changes where possible, extract the new files into the same permanent extension folder, select **Reload** in Chrome, reopen the inspector and confirm **Installed build cv-e4d4eaae528d02f8**. Then refresh the inspected webpage and run a fresh scan. A website deployment or ZIP download does not update an unpacked installation. No update in the owner's Chrome is claimed.

The ZIP is **467,484 bytes**, SHA-256 `c42a6389a57197fb1b27ef233952bb392a4f5bace28d7801bd1a5968329db481`. Payload SHA-256: `e4d4eaae528d02f8cb8cd0bf7371fac3d253be99532edd7a6a83abb0407bc337`. Both the current and content-addressed download contain identical bytes. All 25 packaged files match the exact CI extension artifact.

The addressed C186 predecessor ZIP remains available: **467,408 bytes**, SHA-256 `493e35535b627ae26183e0af9ebababe9b6e5235bfd164958549ef7c37a80786`. HTTP checks verify its bytes and the current and predecessor entry assets. They do not establish an already-open native page workflow or support for arbitrary older sessions.

## Verification

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47294634754), job `144911052962`, completed all **25 steps** successfully. It passed **1,219 workspace tests** (647 analyzer, 68 reporting, 443 extension and 61 web), **29 deployment checks** and **176 Chromium browser tests**, plus lint, type checks and builds. The separate coverage run repeats the analyzer tests. The browser suite passed without retries.

The complete canceled-replacement regression now passes with the fixed file-read guidance. Rejected-replacement recovery passes at 320px and 1440px, including retained evidence, export and valid retry. The **43 fallback checks** include two separately settled source reopenings and a deliberate toolbar click on the inspector itself. The recorded inspector click preserves the original report, filter and source without creating a nested inspector. Capability failures are deliberately simulated; these checks do not certify every browser host.

Staged and production HTTP checks each passed **41 files, eight routes and three expected missing-file 404 responses**, with unchanged inputs. Both receipts explicitly remain **PASS_HTTP_PENDING_NATIVE**. Four unchanged text resources retain predecessor newline bytes after strict UTF-8 CRLF/LF equivalence checks; other delivered web files and the extension remain CI-identical. The web JavaScript is `index-DouIldcJ.js`, SHA-256 `3f4ff5120fb4c093407a5492c62895196c9d8964f177b8a92b0a1a838930269c`. The predecessor is C186 source `4bad288bb4c0d9c62a25630251ea4f2d49499a0a`.

The exact CI browser artifact received a bounded review of selected receipts and image presence, hashes and dimensions. That review did not display the current images or reconstruct missing raw import-geometry attachments. Earlier C189 screenshot review remains tied to its own captures. No new visual acceptance is claimed for C190.

**Current and predecessor native workflows remain pending**, including acceptance of the extension installed in the owner's Chrome. Automated Chromium, recorded HTTP checks and historical native observations do not complete those gates. The [compact C190 evidence record](evidence/goal-cycle-190/release.json) records source, CI, package, deployment, HTTP scope and remaining limits.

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
