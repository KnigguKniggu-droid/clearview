# Current release — report identity and explicit recovery

C214 source [`7fe2a15`](https://github.com/KnigguKniggu-droid/clearview/commit/7fe2a151384cb4fc1a3aca7f8c367741374de0ad) is deployed and published on main. Deployment `dpl_5gnD3ZD99jKP3VhGz4yWXVVdHKeU` is READY production at [the deployment URL](https://clearview-ir0c5b44q-kartikeya-lathi.vercel.app/), with the [ClearView alias](https://clearview-brown.vercel.app/). Public HTTP/package verification passed at 21:28:05.718 UTC on December 4, 2026. [Separate main CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47429123652), job `145377465836`, failed **Verify extension loading hint and explicit Scan**; its terminal result is separate from the successful feature run and public checks. See the [compact C214 evidence](evidence/goal-cycle-214/release.json).

If another scan replaces the report for the same page, **Find on Page** now refuses a request from the older report before highlighting a target. The inspector keeps the older report visibly historical and disables its pending review. **Scan this page again** obtains a fresh report and resets financial removal to unchecked. This resets the review choice; it does not uncheck the source page's membership or apply any changes.

Review-before-Apply, initially unchecked financial removal, conflict-aware Restore, manual image guidance, saved-report recovery, page-access recovery, the conservative offscreen-text contrast check and neutral loading hint remain. Findings identify possible issues; they do not certify a WCAG failure. The Warm Civic Daylight layout remains.

## Chrome extension package

The verified artifact build is **cv-597c0704c5d12e01**. Older unpacked installations, including the C210 build `cv-8239d314dd240b3e`, need updated files to receive the report-identity correction.

Use the [installation guide](https://clearview-brown.vercel.app/?view=install). The public [extension download](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) matches the verified package bytes. Restore page changes where possible, extract the new files into the same permanent extension folder, select **Reload** in Chrome, reopen the inspector and confirm **Installed build cv-597c0704c5d12e01**. Then refresh the inspected webpage and run a fresh scan. Reload can end the previous repair session. A website deployment or ZIP download does not update an unpacked installation. No update in the owner's Chrome is claimed.

The artifact ZIP is **470,080 bytes**, SHA-256 `8580799567096dc06691c4178ef165707dea35cdfdd560251038a278ddd11f6e`. Payload SHA-256: `597c0704c5d12e01eda2bb773ad22d98c7a1e1f648aaf365727e0f3893d3faf6`. Generic and content-addressed package bytes are identical; all 25 packaged files match the exact CI artifact. This recomputed identity is not a source-authenticity attestation. C210 is the retained deployed predecessor.

## Verification

[Exact-source feature CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47426091107), job `145366860322`, passed all **27 steps** on attempt 1: **1,479 workspace tests, 29 deployment checks and 190 Chromium tests**. The repeated 871-case analyzer coverage run is not an additional unique test count. No runner retries or failed tests appeared in the complete log.

**The separate main run failed after publication.** At the same runtime source, 23 steps succeeded, one failed and three were skipped. The loading harness raised `Bounded actual panel width` after the toolbar opened the panel, before any capture or Scan. It did not retain the rejected width, so the value and cause are UNKNOWN. Eight preliminary checks passed; the later partial-loading step and verified-build upload were skipped. The held response ended, the browser and server closed, and all 25 dist files remained unchanged. The passing loading receipts below belong to the feature run. The [C214 evidence record](evidence/goal-cycle-214/release.json) binds the failed main artifact, log and receipt. C215 diagnostic and readiness changes have not been deployed; no resolved cause or new deployment is claimed.

The stale-report suite passed **66 checks across eight cases**. The new report-identity case passed 11 checks using one actual side panel and a second client that sends a real Scan. An older Locate returns `STALE_REPORT` without a replacement report or target style change. Historical financial selection remains checked but effectively disabled by its fieldset. An explicit rescan creates a fresh report and unchecked review; a subsequent Locate uses that exact report, highlights the correct source and restores its original style. Source choices, financial commitments and compared page markup stay unchanged. Two original 360 × 865 scrolled captures support the visible historical/recovered states; offscreen choices and source highlighting are established by recorded DOM and mutation evidence, not inferred from those images.

**C213 remains failed and was not deployed.** Its browser assertion read the checkbox's own `disabled` property and missed the disabled ancestor fieldset. C214 corrected four harness expressions to measure effective disabling. This passing run does not rewrite the failed result.

The current normal-loading and partial-loading receipts passed 238 and 205 recorded checks. Completion removes the current hint without an automatic scan. A partial report and its historical caveat remain unchanged until an explicit rescan creates a new report ID. Three actual export Blob texts match the corresponding reports and exclude the synthetic private value; this does not prove downloaded-file delivery. Independent review accepted the visible loading/caveat presentation in seven current PNGs (six distinct images). The measured 360 × 865 → 360 × 1000 → 360 × 865 sequence has no repeated top strip. The partial images are scrolled viewports; the completed image cuts the lower edge of Review. No full-card, all-controls or full-document acceptance follows.

Staged and public HTTP checks each passed **40 files, eight routes and three expected missing-file 404 responses**, with unchanged inputs. All 51 public requests succeeded on their first attempt. Deployment, independent inspection and the public verifier each exited 0. The owned staging server closed. HTTP/package status is **PASS_HTTP_PENDING_NATIVE**; these checks do not establish an update or acceptance in the owner's installed Chrome.

## Public-site limit and historical C210/C212 evidence

The latest retained [main public-site diagnostic](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47385320168), job `145224004877`, belongs to C210 and remains failed/incomplete: four site PASS results, one NOT_VERIFIED and one UNAVAILABLE. Five scans succeeded. Only one of two Locate requests succeeded; Wikipedia returned `STALE_REPORT`. Its source delta was not isolated. Best Buy hit a navigation deadline before Scan. No repairs occurred. C214's controlled report-identity correction does not explain that Wikipedia result, and these public sites were not retested with C214. The older C209 diagnostic's five site PASS results and two successful Locate actions remain historical.

C210 deployed `7bd9037` with build `cv-8239d314dd240b3e`. Its feature and main CI passed 26 steps, and its eventual public check passed 41 files, eight routes and three expected 404s. Five earlier transport failures remain failed. Its bounded contrast matrix and 77-check loading result retain their original scope. Both original 360 × 1000 loading images repeat a 135-row top strip and remain unaccepted. The cause is UNKNOWN; the current capture result does not prove a product fix. See [C210 release evidence](evidence/goal-cycle-210/release.json).

The [C212 follow-up](evidence/goal-cycle-212/review.json) passed 27 CI steps and scoped capture/report-lifecycle review. All 64 generated files matched C210 at that checkpoint, so it added evidence without changing the then-deployed runtime. Its capture sequence did not reproduce the old strip. Current C214 loading acceptance comes from the current images and receipts, not from carrying C212 acceptance forward.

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
