# Current release — repeatable source highlighting

Source [`7023aa0`](https://github.com/KnigguKniggu-droid/clearview/commit/7023aa0834638175b8b6598e1a36b3eba537c5ec) is deployed at [ClearView](https://clearview-brown.vercel.app/). Deployment `dpl_sDWNzxStVK5jSerSihpd1gEK4CCQ` is READY production. Public checks matched **41 files, eight routes and three expected 404s** at **07:12:25.323 UTC on December 5, 2026**. See [C232 evidence](evidence/goal-cycle-232/release.json).

## What changed

After **Find on Page**, **Highlight again** lets you repeat the brief outline without losing the original receipt or finding. **Back to the finding I opened** returns keyboard focus to that original action. The two controls form one wrapping group on short screens. The layout now settles the status message before calculating the scroll destination, so the message does not push the selected source behind the controls.

ClearView verifies the exact source node, unique source ID and accepted evidence before and after a fresh scan. A changed, replaced, duplicated or unavailable source produces a persistent Rescan message. Recovery restores lost focus only when the user has not moved their attention elsewhere. Locate and Repeat do not apply a repair or change payment choices. Financial changes still require explicit opt-in; Restore remains conflict-aware.

## Verified behavior

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47491290491), job `145584388695`, passed all **28 steps**, including **192 Chromium browser tests**. The local web suite also passed **85 tests**. These totals describe separate suites and must not be added as unique coverage. No separate main-branch CI result is claimed for the release-record commit.

Independent review checked all **14 source-visibility cases and 10 pending-Locate cases**. All 228 selected artifact files matched their recorded hashes. The review recomputed 56 source rectangles, 56 control observations and 28 return-focus records. The seven previously failing cases passed without weakening their assertions. The five newer-attention cases stayed within 0.22px of the intended position. Recorded controls and payment events remained unchanged, apart from the deliberate changed-price fixture.

The fixed controls are at least 52px tall; the wrapped Back control is 60px at 320 × 360 with expanded text spacing. Inline controls are 44px. Fourteen original screenshots showed no blocking source/control clipping. Nearby bill content can still sit behind the fixed controls on short screens; these views do not expose the entire bill at once.

Root also used normal user Chrome. At 320 × 360, the staged fee remained exposed, Enter repeated the highlight with focus retained, and Back restored the exact receipt opener. The live production site passed that same interaction at the existing 1080 × 1729 viewport. These are bounded spot checks, separate from the HTTP verifier, whose complete native-extension workflow remains pending.

## Install or update the extension

The extension is unchanged from [C224](evidence/goal-cycle-224/release.json): **cv-64459de596ad04cb**. The [extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is **470,941 bytes**, SHA-256 `5ebfc7e8500e96b9ee0215a0e3cbf4b7d11e71c157d903ea66d8b286564d4d0c`. Payload SHA-256: `64459de596ad04cb8ed77ee5623f2ce6ead0e20c062b1e912334657a87cb7e09`.

Follow the [installation guide](https://clearview-brown.vercel.app/?view=install). Restore page changes where possible, replace the files in the permanent unpacked-extension folder, select **Reload** in Chrome, and reopen ClearView. Under **How to use ClearView**, confirm **Installed build cv-64459de596ad04cb**. Refresh the webpage and scan again. Reload can end the previous repair session. Downloading the ZIP or deploying the site does not update an unpacked extension automatically.

## Preserved failures and limits

The [first candidate](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47488498267) failed global capture-tool lint before browser checks. The [second candidate](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47489056520) passed 185 browser cases and failed seven geometry cases. Status insertion shifted the measured source, while provisional ancestor padding disturbed scroll anchoring. The final implementation fixes both causes. Existing source, event and visibility assertions remain intact.

Screen-reader announcements, representative-user comprehension, current source-bar behavior below 240px viewport height, actual browser zoom and full WCAG AAA remain unverified. The original Google audit conversation supplied hypotheses, not proof. Its latest review prioritized short-height/zoom checks and completion of the full film.

[C217](evidence/goal-cycle-217/release.json) and [C218](evidence/goal-cycle-218/diagnostic.json) retain their distinct public-site loading failures. This release does not establish arbitrary-site extension reliability or update the owner's installed unpacked extension. Page changes do not cancel provider subscriptions or verify bills. Imported reports remain read-only evidence.

The new private full film is assembled at 124.333333 seconds (2:04.333), 7,460 frames, 1920×1080 at 60fps, with all 84 captions and the retained Liam narration. Technical checks passed; sampled picture joins were accepted for private review with limits. The film combines documented C224 medical detail with admitted C232 capture evidence; it does not demonstrate the later C233 source-pane scrolling change. Full-speed playback and perceptual listening remain unperformed. It is 25.666667 seconds shorter than the master spec's approximate 2:30 target. Dated event-rule checks found no fixed video-duration bound; no new rules check or submission-compliance claim is made here. No public video hosting or final Devpost submission is claimed. Eligibility and late-entry permission remain unconfirmed.
