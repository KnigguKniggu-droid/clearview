# Current release — clear recovery when a page changes

The [ClearView app](https://clearview-brown.vercel.app/) serves runtime source [`cafffb0`](https://github.com/KnigguKniggu-droid/clearview/commit/cafffb0e56bf4e57110f6775029bec2ed0dfd4e5). Vercel deployment `dpl_4WvQ6wm3w41NDQDJb3LUEgU7Ktxk` is Ready in production. The extension package is unchanged: **cv-0b57f5dc1970432c**.

Find on Page now explains a canceled request when the page replaces its source element and removes the receipt button that would display the error. ClearView uses its existing polite status region: **This source changed or is no longer on the page. Rescan to review the current content.** The message survives a later background scan. An explicit Rescan replaces it with the new scan result. A fresh Find on Page request can then locate the new source.

The rejected request cannot highlight the replacement or change financial choices. Exact source identity and evidence checks remain intact. Financial removals still require opt-in and Apply. This change adds recovery feedback; it does not change the visual theme or the extension payload.

## Evidence

- The focused baseline reproduced the missing message: four cases passed, and the replacement case failed. The fixed run passed all five cases with retries disabled. It verified preserved newer keyboard focus, a persistent recovery message, explicit Rescan notice priority and a successful fresh request.
- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47031281117) passed all 23 steps. Downloaded build and browser evidence matched the exact source run, artifact IDs, sizes and SHA-256 digests. The retained Locate records confirm the result.
- Expanded receipt verification passed **174 web checks and 91 extension checks**. The retained audit covered 15 complete receipt states and 114 text targets. Nine selected 400% screenshots were inspected. Current and saved web receipts, stale extension receipts and keyboard recovery were included. No product layout defect was established by this expansion.
- The unchanged release verifier passed on the [hosted loopback stage](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47032613120) and the [public site](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47033211359). Each checked 40 files, eight routes, three expected 404s and current/C113-document journeys. Both journeys verified default-OFF financial removal, explicit Apply, exact captured-source Restore, old resources, current install labels and download bytes. No blocked requests, console errors, page errors or request failures were recorded.
- Root inspected the retained loopback app screenshot and public app/install screenshots. This is a bounded visual sample.

Windows RAM-admission failures remain recorded. They started no child processes. Hosted checks ran the unchanged release assertions; they do not establish a Windows resource-monitor pass. No resource limit was weakened and no unrelated process was stopped. See [C114 machine-readable evidence](evidence/goal-cycle-114/release.json).

## Limits

The receipt helper measures character-range geometry and reachability. It does not prove painted-pixel completeness, human comprehension or full WCAG conformance. Extension zoom used a fallback inspector tab. Narrow 100% coverage used an explicitly recorded viewport override. Actual docked-panel zoom and the owner's installed Chrome remain unverified. Web keyboard Open another ran after removing the text-spacing override.

Initial-viewport visibility of the lost-button recovery notice, actual screen-reader speech and the lifetime of connected local errors remain separate gaps. The fix does not move focus; it preserves newer focus in the tested recovery journey. Recovery of focus from a removed opener is not established.

Both C114 attempts to reuse the original Google conversation timed out before a prompt could be sent. C113 remains the latest completed text-only critique. No replacement conversation was created and no images were uploaded. External advice remains untrusted review input.

## Download and delivery

The [extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) remains 466,016 bytes, SHA-256 `cecc9a0351acac7c39f40d59cf4989deabec01aa8336ac542122558a11996843`. If **Installed build** already reads `cv-0b57f5dc1970432c`, this release does not require an extension update. Otherwise, follow the [installation guide](https://clearview-brown.vercel.app/?view=install). Website deployment does not update an installed unpacked extension.

The original CI artifact is unchanged. A separate delivery tree retains four exact predecessor resources whose only differences were CRLF/LF line endings. The other 35 web files and all 25 extension files remain CI-byte-identical. The same-path hash gate remains intact.

The source archive contains 1,533 exact runtime-commit files: 102,648,228 bytes, SHA-256 `d22bbdc02ec26ac2ac0f06d7379d19d41fd53047fedb3d2434baebf9564915a5`. Later documentation is outside those frozen bytes. The auxiliary release-test branch is separate from the product branch. C114 is the next release predecessor.

## Media and submission

The private C106 film remains unchanged: 121.4 seconds, 1920×1080 at 60fps, with Liam narration. Continuous playback, human listening, reading comfort and full workflow acceptance remain open. Public video hosting and final Devpost submission remain pending separate authorization and eligibility confirmation.
