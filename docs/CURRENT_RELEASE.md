# Current release — clear, accurate Restore results

The [live ClearView app](https://clearview-brown.vercel.app/) serves verified source [`4bad288`](https://github.com/KnigguKniggu-droid/clearview/commit/4bad288bb4c0d9c62a25630251ea4f2d49499a0a). Deployment `dpl_EhWxv2f212ZB8WcUJ3FL831XmGS4` is READY in production at [the deployment URL](https://clearview-74wcmfmwd-kartikeya-lathi.vercel.app/), with aliases `clearview-brown.vercel.app` and `clearview-kartikeya-lathi.vercel.app`. This C186 record covers the December 4, 2026 UTC release. The published runtime is pinned to the source commit above. The CI result below belongs to that exact commit; no separate main-branch CI result is claimed.

Both interfaces now use the same plain-language Restore result. It reports how many changes ClearView undid, how many later page changes it kept, and how many changes it skipped because affected page content is no longer available. A zero-restored outcome says that ClearView did not undo any of its changes. Counts describe recorded property changes, so two skipped changes can belong to one page item. The message does not claim that the whole original page returned.

Opening review still applies no change, and optional financial removal starts unchecked. Source checks, explicit Apply, conflict-aware Restore, error handling and focus behavior remain. The prior Review/Restore command semantics and Warm Civic Daylight layout remain. This is a bounded feedback improvement, not a redesign or a claim of measured screen-reader speech.

## Chrome extension package

The extension build is now **cv-6ecf7acc0a4818bc**. An unpacked installation on an older build, including `cv-e263d1b70e0844de`, needs an update to receive the new wording.

Use the [installation guide](https://clearview-brown.vercel.app/?view=install) or [verified extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip). Restore page changes where possible, extract the new files into the same permanent extension folder, select **Reload** in Chrome, reopen the inspector and confirm **Installed build cv-6ecf7acc0a4818bc**. Then refresh the inspected webpage and run a fresh scan. A website deployment does not update an unpacked installation. No update in the owner's Chrome is claimed.

The current ZIP is **467,408 bytes**. SHA-256: `493e35535b627ae26183e0af9ebababe9b6e5235bfd164958549ef7c37a80786`. Payload SHA-256: `6ecf7acc0a4818bc9583f4cca17f60e7250b9507efc6c8d1c71a73dd4430e536`. All 25 ZIP files match the exact CI extension artifact.

The preceding addressed ZIP remains available independently for an already-open C182 page: **467,309 bytes**, SHA-256 `f1a1b558e915e4bec8721f5bf61c7113b56c08ea24cc55240e4f7dab9fe25c6f`. HTTP checks confirm its bytes; C186 did not repeat an already-open native page workflow. Arbitrary older sessions are outside this check.

## Verification

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47285281803), job `144880358050`, completed all **25 steps** successfully: **1,200 workspace tests, 29 deployment checks and 174 Chromium browser tests**, plus lint, type checks and builds. The workspace total is 647 analyzer, 68 reporting, 432 extension and 53 web tests. The separate coverage run repeats the analyzer tests. No runner retries, failure summaries or retained failure artifacts were found in the reviewed evidence.

The new extension regression uses the real content script and analyzer to restore one account-label change while skipping two changes on one removed page item. It preserves the selected $29.99/month option and emits no financial input/change events. The six shared-formatter tests cover singular, plural and zero outcomes. All 305 side-panel cases passed, including active, partial and stale warning placement. Browser regressions retain detached-field behavior, financial consent/totals, host price/style preservation and focus assertions.

The staged and production HTTP checks each verified **41 files, eight routes and three expected missing-file 404 responses**, including exact current and retained package bytes. Both receipts remain **PASS_HTTP_PENDING_NATIVE**, with unchanged inputs. Four unchanged text resources retain predecessor newline bytes after strict UTF-8 CRLF/LF equivalence checks; other delivery files remain CI-identical. The production web JavaScript is `index-WRJuXTzg.js`, SHA-256 `d87faee7a7ff9d8eaa14c21c628c273c86f990e0d5cb650e5e5a97861e35b57b`. The immediate predecessor is C182 source `341c02608b1e5cb14c3a25521688f3d79a2a3c9c`.

Root inspected **five retained captures from this exact CI run**. The inspected active side-panel, popup and fallback regions show complete Restore help without visible horizontal clipping or overlap. Financial caveats remain outside the collapsed nonvisual guidance. The 320px findings capture does not show Restore; the initial popup capture verifies only its visible opening region. No visible blocker was found within those regions. These captures do not establish complete visual acceptance, measured contrast, speech or user comprehension. The detached-field Restore regression has no dedicated retained screenshot.

**No new native candidate or public interaction checks were run in C186 while human browser verification was pending.** Current and predecessor native workflows, including owner-installed extension acceptance, remain pending. C182 native observations and its 145-frame contrast analysis are historical; they are not carried forward as C186 acceptance. The staged server closed successfully through `stdin-stop`; its receipt records `closed: true` and `listening: false`.

The [compact C186 evidence record](evidence/goal-cycle-186/release.json) records the exact CI, package, HTTP, capture and remaining native scopes.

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
