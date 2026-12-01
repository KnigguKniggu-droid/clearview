# Improvement cycle 05 — November 30, 2026

Status: app published and verified. Runtime `82a3b6147e952b4fd69899af67e8b59a86b9bf5f` is live at https://clearview-brown.vercel.app/. Vercel `dpl_Goe7ssWjpqRDV5TALjnM2ceMgmVL` is Ready. Runtime CI [46547466668](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46547466668) succeeded.

## Financial wording

The web confirmation and extension confirmation/receipt now say selected extras were **unchecked on this page**. The walkthrough says to select the optional change only if the user wants ClearView to uncheck the sample option. This describes the actual local checkbox action. It does not promise an invoice adjustment or subscription cancellation.

Financial changes still require explicit selection. The amount remains gated by recorded repair evidence. Checkout verification and the extension's non-cancellation warning remain visible. Internal report fields, detectors, repair logic, and source binding are unchanged.

Two extension wording assertions and one built-page assertion failed on the previous wording. They pass after this change. The updated extension's full side-panel test file passes 40 tests. Root inspected its actual 320px applied-state screenshot: the new sentence wraps within the panel and retains the complete financial warning.

## Verification

- `npm run verify`: 293 tests (128 analyzer, 52 reporting, 104 extension, 9 deployment), lint, types, and builds pass.
- Local browser suite: 46 pass in 41.9 seconds.
- Production browser suite: 46 pass in 57.9 seconds.
- Real unpacked extension in isolated Chromium: 39 side-panel checks pass; 39 fallback checks pass. Capability rejections and delayed replies in the fallback suite are simulated.
- Published static files: 35 exact byte matches, eight route/header checks, three missing-resource 404 checks.
- Controlled previous-document test: the exact cycle04 document loads its retained resources from production. Both old and current documents preserve initial financial opt-in, apply selected changes, and restore the exact captured source state.
- Public extension ZIP: 450,764 bytes; all 25 entries match the built extension. SHA-256 `dd93e13ee35ea62da01244be1c02819818000c3686ee1a7f838a7db53ef61154`.

The staging manifest retains one predecessor JavaScript file. The stylesheet is shared with the current build. It does not accumulate cycle03 retained history. This checks one selected predecessor, not every possible stale document or deployment race.

Evidence: [local checks](evidence/goal-cycle-05-local.json), [fallback checks](evidence/goal-cycle-05-fallback.json), [public files](evidence/goal-cycle-05-public.json), [previous/current documents](evidence/goal-cycle-05-retention.json), [release](evidence/goal-cycle-05-release.json), and [extension checks](evidence/extension-browser-receipt.json).

## Google review and primary research

The existing **Audit Clearview Accessibility Copy** conversation reviewed the wording and actual video frames. No replacement conversation was started. Google favored the local-action wording. Root checked its sources and corrected its assertion that WCAG requires identical wording everywhere.

[W3C clear-label guidance](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o4p06-clear-labels/) recommends familiar, visible labels near controls. It is supplemental cognitive-accessibility guidance. [SC 3.2.4](https://www.w3.org/WAI/WCAG22/Understanding/consistent-identification.html) concerns consistent identification of functional components and does not require identical labels. Neither establishes a conformance failure in the old confirmation prose or proves user comprehension of the revision.

Google also reviewed the actual 320px extension applied-state image. It recommended moving Restore above the long keyboard/screen-reader paragraph and optionally chunking that guidance. Root independently observed the same ordering. This is a candidate usability improvement, not a measured comprehension result. [W3C guidance on important actions](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o2p04-page-important/) and [GOV.UK content structure guidance](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/writing-guidelines/clear-structure/) support prioritizing key tasks and short content blocks. Google's link labeled as chunking guidance actually pointed to clear-label guidance; root did not treat that link as support. Any next implementation must measure the whole panel after Apply, preserve financial warnings, retain keyboard-accessible guidance, and avoid promising that a control fits every viewport merely from a cropped screenshot.

## Video composition gate

R14 remains the latest complete film. This cycle develops bounded v12 compositions from the frozen v11 14.4-second medical recording. The first fee layout enlarged source pixels 1.7 times and looked soft. Root rejected it. The second round uses actual source pixels at 0.94 times their captured size. It retains the existing warm Blender plate, Atkinson text, exact SRT cue text/timing, and Liam audio clock.

Root viewed both 1080p candidates and both 640px candidates. The fee, unchecked membership, amounts, and complete result caveat remain visible. The half-cut footer letters are gone. Google reviewed the two native images in the same conversation and noted only a non-blocking flush crop edge in the fee shot. Its comments do not establish continuous motion or listening quality.

The boundary audit found a real consent mismatch: R14 frame 1967 already has the change selected, while v11 starts with it unselected. Root approved moving the replacement entry six frames earlier, to frame 1962 (32.70 seconds), and holding the actual v11 first frame through 1967. The original v11 sequence then maps unchanged to frames 1968–2831. This preserves the approved Liam/SRT clock. Motion-proof verification remains separate from still approval.

The existing Figma storyboard node was retrieved. A live screenshot request hit the Starter tool-call limit. No account upgrade or replacement board was created. Live Figma preview remains UNKNOWN.

The final bounded candidate is now encoded: 870 frames, 14.5 seconds, 1080p60. Its choice/Apply crops use a modest 1.15 scale after the smaller review layout missed the editor's subjective readability target. Root inspected both native and 640px candidates before approval. The bill/result crops remain at 0.94. A 53-frame hold omits the passing review cards; a 33-frame hold omits the busy result scroll. Together with the six-frame entry hold, 92 added held frames are explicit. The actual choice and Apply times remain 33.80 and 35.60 seconds.

The exact-PCM MOV and a separate AAC-LC playback MP4 are preserved. The playback derivative is not PCM-identical; it copies the verified video stream and encodes the same Liam slice without gain, fades or time changes. Root reviewed the changed encoded review samples. The independent critic reviewed24 changed encoded samples and three native frames, then verified all870 mappings,92 holds, exact PCM and the separately encoded AAC derivative. The revised bounded candidate passes that scope. [The bounded candidate receipt](evidence/video-v12-bounded-candidate.json) binds the files. R14 remains the complete film; the native full-timeline wrapper, final assembly, complete-film coverage and QA are still required.

Google's final still review found no clipping or overlap. It noted the frozen caption's phrase “membership removal” beside the UI's “Uncheck selected add-on.” Root retained the exact caption/voice pairing and recorded this as a future narration wording item. Neither the model's still review nor subjective scene scores establish listening quality or complete-film readiness.

## Independent audio audit

An isolated reviewer checked the frozen Liam mix, R14 audio, and exact v11 excerpt. Thirteen measured gates pass. Six audio inputs decode cleanly at 48 kHz stereo. R14 audio matches the frozen mix's decoded samples. The excerpt matches its exact 32.8–47.2-second sample range. The full mix measures −14.17 LUFS and −1.37 dBTP; the excerpt measures −13.72 LUFS and −1.49 dBTP. Neither has full-scale clipped samples or a silence of at least half a second below −60 dB.

The recorded v11 state sidecar places consent at 33.80 seconds and Apply at 35.60 seconds. The fee and unchecked membership are exposed throughout the matching 36.30–38.90-second words. Source/receipt amounts and scope are exposed from 39.60 seconds, before the 39.66-second amount sentence. This is recorded timing evidence, not a fresh visual or listening review.

No reproducible full-mix defect was found in those measurements. Perceived voice naturalness, pronunciation, intelligibility, and boundary clicks remain UNKNOWN. Keep the continuous approved mix beneath the full film; the exact excerpt is an inspection preview with hard boundaries. See [audio measurement receipt](evidence/goal-cycle-05-audio.json).

The same Google conversation reviewed these measurements and correctly left listening quality open. It proposed a short fade on standalone excerpts based on boundary amplitude. Root did not apply that proposal: non-zero boundary amplitude alone is not proof of an audible defect, and changing a fade would break this proof's exact-sample identity. A separate listening-oriented derivative would need its own evidence; the continuous full-film mix remains unchanged.

## Open limits

Native owner-installed final Apply/Restore, human screen-reader use, actual browser zoom, participant comprehension, whole-product WCAG conformance, and human listening remain UNKNOWN. Full-film integration, continuous playback, and the historically labeled extension narration count remain open. Public video hosting and final Devpost submission require separate authorization and eligibility confirmation. The improvement goal remains active.
