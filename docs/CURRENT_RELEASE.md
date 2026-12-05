# Current release — steadier source navigation and clearer installation

Source [`f3bcba4`](https://github.com/KnigguKniggu-droid/clearview/commit/f3bcba44c168dbf11cf84fe75b46c3f8328f7300) is deployed at [ClearView](https://clearview-brown.vercel.app/). Deployment `dpl_Fwi4gks3RLkBmaLz9eTfoDtv2cRs` is READY production. Public checks matched **41 files, eight routes and three expected 404s** at **10:38:13.160 UTC on December 5, 2026**. See [C233 evidence](evidence/goal-cycle-233/release.json).

## What changed

After **Find on Page**, **Highlight again** repeats the brief outline. **Back to the finding I opened** returns focus to the original action. Source navigation now aligns the document immediately and confines smooth movement to the sample pane. This prevents an unfinished document scroll from moving the finding off-screen after Back. Reduced motion uses immediate alignment. The controls still wrap on short screens.

The installation guide now tells users where to find **Installed build**: at the end of **How to use ClearView** in the extension inspector. Both the initial and update instructions compare that value with the site's **Download build**.

ClearView verifies the exact source node, unique source ID and accepted evidence before and after a fresh scan. A changed, replaced, duplicated or unavailable source produces a persistent Rescan message. Recovery restores lost focus only when the user has not moved their attention elsewhere. Locate and Repeat do not apply a repair or change payment choices. Financial changes still require explicit opt-in; Restore remains conflict-aware.

## Verified behavior

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47508558801), job `145638332429`, passed all **28 steps**. It includes **1,603 workspace tests, 250 deployment tests and 196 Chromium browser tests**. Repeated coverage runs are not additional unique tests. No separate main-branch CI result is claimed for the release-record commit.

Independent artifact review of navigation source `08353ef` checked **four pointer cases, 14 source-visibility cases and 10 pending-Locate cases**. All 236 selected artifact files passed provenance and hash checks. At 320 × 226, all four Back cases left the exact focused opener exposed, with its top at 7.9375px and bottom at 53.53125px. All 206 trace snapshots retained that viewport. In the four pointer cases, financial state stayed unchanged and input, change and submit event counts stayed zero. The final `f3bcba4` source adds onboarding copy and documentation to that navigation implementation and separately passed the complete CI suite.

Root reviewed four Back screenshots and two source/control screenshots from that navigation artifact. These checks do not establish actual 400% browser zoom, screen-reader speech or full accessibility conformance. Nearby bill content can still sit behind fixed controls on short screens; the view does not expose the entire bill at once.

Root also checked the published app in normal user Chrome at 1080 × 1785. Find on Page exposed the simulated payment control. Highlight again retained focus; Back restored the exact finding action. The membership stayed selected and displayed amounts stayed $334.00 one-time and $29.99 monthly. Both installation passages showed the corrected instructions and new build. This is a bounded spot check, separate from the HTTP verifier, whose complete current/predecessor native-extension workflow remains pending.

The release uses the verified CI artifact. Four stable text assets retain explicitly checked newline-equivalent predecessor bytes; compiled runtime and extension bytes are CI-exact. The stage retains the preceding release's addressed assets for existing documents. It does not cover arbitrary older sessions.

## Install or update the extension

The extension build is **cv-e3eb70a2176e2e14**. The [extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is **470,951 bytes**, SHA-256 `12177a6e02837337bd1a73da28caf2992a7ac838be1c5cb390d7562c6dab52bd`. Payload SHA-256: `e3eb70a2176e2e14fa4443200e3316a7aae203fa273210ad58854897301c4df3`. The shared analyzer adds a sandbox-specific reveal option; the extension's default reveal behavior remains unchanged.

Follow the [installation guide](https://clearview-brown.vercel.app/?view=install). Restore page changes where possible, replace the files in the permanent unpacked-extension folder, select **Reload** in Chrome, and reopen ClearView. At the end of **How to use ClearView**, confirm **Installed build cv-e3eb70a2176e2e14**. Refresh the webpage and scan again. Reload can end the previous repair session. Downloading the ZIP or deploying the site does not update an unpacked extension automatically.

## Preserved failures and limits

The [earlier C233 candidate](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47504491978) passed 194 browser cases and failed two normal-motion Back-visibility cases. Its document kept moving after focus returned. The accepted implementation confines the smooth movement to the source pane. Existing pointer, source, event and visibility assertions remain intact. [C232](evidence/goal-cycle-232/release.json) preserves the preceding release's separate failures and checks.

Screen-reader announcements, representative-user comprehension, actual browser zoom and full WCAG AAA remain unverified. The 320 × 226 fixture is a bounded short-height test, not proof for every viewport. The original Google audit conversation supplied hypotheses, not proof; no new C233 critique is claimed.

[C217](evidence/goal-cycle-217/release.json) and [C218](evidence/goal-cycle-218/diagnostic.json) retain their distinct public-site loading failures. This release does not establish arbitrary-site extension reliability or update the owner's installed unpacked extension. Page changes do not cancel provider subscriptions or verify bills. Imported reports remain read-only evidence.

The new private full film is assembled at 124.333333 seconds (2:04.333), 7,460 frames, 1920×1080 at 60fps, with all 84 captions and the retained Liam narration. Technical checks passed; sampled picture joins were accepted for private review with limits. The film combines documented C224 medical detail with admitted C232 capture evidence; it does not demonstrate the later C233 source-pane scrolling change. Full-speed playback and perceptual listening remain unperformed. It is 25.666667 seconds shorter than the master spec's approximate 2:30 target. Dated event-rule checks found no fixed video-duration bound; no new rules check or submission-compliance claim is made here. No public video hosting or final Devpost submission is claimed. Eligibility and late-entry permission remain unconfirmed.
