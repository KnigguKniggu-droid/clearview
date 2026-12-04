# Current release — image alternatives and nested controls

The [live ClearView app](https://clearview-brown.vercel.app/) serves source [`be1dae6`](https://github.com/KnigguKniggu-droid/clearview/commit/be1dae6acb8a56d003483ae5fafbd48a2c28235b), published on main and the feature branch. C196 deployment `dpl_caFfcVNWjLk8sug42BE5MPk3ua9z` is READY in production at [the deployment URL](https://clearview-775mya2n3-kartikeya-lathi.vercel.app/). This record covers December 4, 2026 UTC. At **10:38:47 UTC**, separate main run `47317523478` was still in progress. This is a dated snapshot; no result from that main run is claimed. The successful feature CI below tests this exact source.

The image check recognizes supported authored names and distinguishes names from descriptions. Decorative markup does not suppress a manual finding when focus or accessibility settings expose an unnamed image. A title can be a description rather than a name when an empty alt value takes precedence. Role lists use the first recognized role in the supported catalog, including the tested whitespace, case and fallback forms. An implicit figure caption alone remains a manual review item. These findings ask for human review; they do not prove a WCAG failure or authorize a guessed image description.

The nested-control check also respects the first recognized owner role. A click handler inside a recognized button owner remains a manual review item instead of receiving another automatic button role and tab stop. An earlier recognized `group` role is not skipped in favor of a later `button` token. The supported standalone child in that fixture remains an optional repair. These changes do not establish that every role combination or keyboard interaction works.

Report-import recovery and the own-inspector toolbar safeguard remain. Review still precedes Apply. Optional actions that change financial selections start unchecked. Restore preserves conflicting later website changes. The Warm Civic Daylight layout remains.

## Chrome extension package

The build is **cv-d41acbe8f4590ab0**. Older unpacked installations, including `cv-0c7fafe345611334`, need updated files to receive these corrections.

Use the [installation guide](https://clearview-brown.vercel.app/?view=install) or [verified extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip). Restore page changes where possible, extract the new files into the same permanent extension folder, select **Reload** in Chrome, reopen the inspector and confirm **Installed build cv-d41acbe8f4590ab0**. Then refresh the inspected webpage and run a fresh scan. Reload can end the previous repair session. A website deployment or ZIP download does not update an unpacked installation. No update in the owner's Chrome is claimed.

The ZIP is **469,183 bytes**, SHA-256 `490ec868cf92ac69a21beaedb1739aec3faac78ea3529f7a650be6e3d3c8a9e7`. Payload SHA-256: `d41acbe8f4590ab0b87e19f1db9af7022abc7beff54cbfe6b984904c9fe99854`. The current and content-addressed downloads are byte-identical. All 25 packaged files match the exact CI extension artifact. The addressed C192 predecessor package remains available; arbitrary older sessions are outside this verification.

## Verification

[Exact-source feature CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47314461524), job `144977807127`, passed all **25 steps**. It passed **1,371 workspace tests** (799 analyzer, 68 reporting, 443 extension and 61 web), **29 deployment checks** and **182 Chromium browser tests**, plus lint, type checks and builds. The separate coverage run repeats the analyzer tests and is not added to the count. No browser-test retry or flaky-pass result was observed in this retained run.

The image regression covers **34 controlled cases at 320px and 1440px**. At each width, 23 cases produce source-bound manual image findings and 11 are excluded by the measured policy. The original 24-case contract and additional ten-case contract retain separate assertion receipts. Actual accessibility-tree roles, names, descriptions and programmatic focus agree with those receipts. Financial commitments, the selected checkbox and source markup remain unchanged except for ClearView source IDs; private input text stays out of exports. **These image cases do not exercise Apply, Restore, sequential Tab order or screen-reader speech.** Earlier observation-only cases are not relabeled as accepted evidence.

The separate control regression covers **seven owner-role cases at both widths**. Six recognized button owners keep their nested actions out of automatic repair. The `group button` owner resolves to `group`; its child receives the selected repair and returns to its captured original state after Restore. The financial checkbox remains selected, and identified totals remain $334 due today and $29.99 monthly. Default readability repair changes the facility fee's visibility flag, not its price or selection. These cases verify Review, Apply and Restore state; they do not measure child accessibility-tree semantics, Enter/Space activation, sequential Tab order or speech.

Independent reviews checked retained raw data, source bindings, receipt hashes and the exact successful log. They support these controlled Chromium cases, not full visual acceptance or all-site reliability. Staged and production HTTP checks each passed **41 files, eight routes and three expected missing-file 404 responses**, with unchanged inputs. Production HTTP verification completed at **10:37:58.850 UTC**. Both retain **PASS_HTTP_PENDING_NATIVE** status.

Four unchanged text resources retain C192 predecessor newline bytes after strict UTF-8 CRLF/LF equivalence checks; the remaining delivery files and extension remain CI-identical. The [compact C196 evidence record](evidence/goal-cycle-196/release.json) identifies the source, package and measured checks. Current and predecessor native workflows, including acceptance of the extension installed in the owner's Chrome, remain pending.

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
