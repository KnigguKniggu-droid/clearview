# Current release — clearer receipts and reliable Find on Page

The [ClearView app](https://clearview-brown.vercel.app/) serves runtime source [`aae39b0`](https://github.com/KnigguKniggu-droid/clearview/commit/aae39b0bf26f550bb68de3bbd4323421f0ba9858). Deployment `dpl_54JcuCH4id8Lyk2xHkBCzaF99hGv` is Ready and promoted. Extension build: **cv-0b57f5dc1970432c**.

The receipt now puts its limits before the totals and states **Some prices may be missing**. The extension uses **One-time**, including stale receipts, because detected billing cadence does not establish when payment is due. Only identified current fixed US-dollar charges enter totals. These totals are not a verified or complete bill.

Find on Page now survives a background scan when the original target and its evidence still match. Changed prices and replaced targets invalidate the pending request. Explicit Rescan, Apply and Restore retain their cancellation behavior. The app reports a match only after highlighting succeeds. Financial choices still require explicit opt-in and Apply.

## Verification

- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47025123234) passed all 23 steps. Five new controlled Locate cases ran with retries disabled: both scan/click orderings, changed price, replaced target and explicit Rescan. Existing native-pointer cases also passed.
- The unchanged release verifier passed on a [hosted loopback stage](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47029282414) before promotion and on the [public URL](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47029625726) afterward. Each checked 41 files, 8 routes, 3 expected 404s and two current/C108-document journeys.
- Both journeys verified default-OFF financial removal, explicit Apply, exact captured-source Restore, current install labels and download bytes. Old entry resources loaded from the new delivery. No blocked requests, console errors, page errors or request failures were recorded. Source and payload integrity checks passed before and after execution.
- Root inspected the actual loopback app/install screenshots and public app screenshot. This is a bounded visual sample, not a full accessibility or human-comprehension audit.

Two Windows attempts stopped at unchanged RAM limits before launching a child. Those failures remain recorded. The hosted Ubuntu runs execute the same JS assertions; they do not claim that the Windows resource monitor passed. No unrelated process was stopped. See [C113 evidence](evidence/goal-cycle-113/release.json) and [release notes](GOAL_CYCLE_113.md).

The original Google review conversation completed a text-only critique. Its suggestions were treated as untrusted input. No images were uploaded and no new visual, audio, AT or human-comprehension result is claimed. Behavior on arbitrary sites and full WCAG conformance remain unverified.

## Download and manual update

The [extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is 466,016 bytes. SHA-256: `cecc9a0351acac7c39f40d59cf4989deabec01aa8336ac542122558a11996843`.

1. Restore existing page changes before updating, where possible.
2. Download and extract the ZIP into the permanent extension folder. Keep `manifest.json` at its top level.
3. Open `chrome://extensions` and select **Reload** on ClearView's card.
4. Reopen the inspector and compare **Installed build** with **Download build** in the [installation guide](https://clearview-brown.vercel.app/?view=install).
5. Refresh the inspected page and run a new scan. Reload can end a repair session; do not rely on its previous report or Restore state.

The website does not update an installed unpacked extension. An update in the owner's Chrome is not claimed.

## Delivery and archives

The original CI build remains unchanged. The deployed web tree retains exact C108 bytes for four shared resources whose only differences were CRLF versus LF line endings. The other 35 web files and all 25 extension files remain CI-byte-identical. The existing same-path hash gate and full actual-delivery checks remain intact.

- Source archive: 1530 exact runtime-commit files; 102,634,730 bytes; SHA-256 `029ac4f85595d61e713ca4a5881fcfb7a336ff76f73488faba5882ee051536b3`.
- Extension archive: exact CI ZIP; 466,016 bytes; SHA-256 `cecc9a0351acac7c39f40d59cf4989deabec01aa8336ac542122558a11996843`.

The archives use runtime commit aae39b0. Later documentation is not part of those frozen bytes. The auxiliary release-test branch is separate from the product branch. The next predecessor is the C113 deployment and its retained stage.

## Media and submission scope

C106 remains the latest private full-film candidate: 121.4 seconds, 1920×1080, 60fps and unchanged Liam narration. Continuous playback, human listening, reading comfort and complete workflow acceptance remain open. [C108 release history](GOAL_CYCLE_108.md) records earlier verification. No public film or final Devpost submission is claimed by this release.
