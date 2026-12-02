# Cycle76: review the exact proposed field name

## Objective and observed defect

ClearView previously described a missing-label repair without showing its exact inferred name. In the reproduced local fixture, changing the preceding text from Phone number to Membership status after Review did not change the input's target signature. Apply used the new name. This was a review-consistency defect. The audit did not demonstrate an incorrect label on a public website.

## Change

Both Review interfaces now show the exact proposed screen-reader name beside the existing guessed-name warning. The analyzer privately binds the proposal, its source identity and its context when it creates the finding. Apply checks that binding again immediately before the label action. A changed source or altered public proposal cannot authorize a different name. A fresh scan and review can authorize the current proposal.

The existing inference order remains. The existing 80-character sibling limit remains visible exactly as proposed. Higher-priority placeholder, name or ID candidates over 200 characters require manual handling. Imported reports remain read-only. Meaningful existing names, entered-value privacy, financial opt-in and conflict-aware Restore retain their existing behavior.

W3C recommends visible and native labels and cautions against weak fallback names. Showing a guessed name does not prove its semantic correctness or replace a useful visible label. See [Accessible Names and Descriptions](https://www.w3.org/WAI/ARIA/apg/practices/names-and-descriptions/) and the supplemental [Clear Visible Labels](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o4p06-clear-labels/) guidance.

## Verification

The exact-source local verification passed 926 unit/deployment tests, lint, types, build and packaging. Analyzer coverage passed the configured 80% thresholds: 98.56% statements/lines, 95.61% branches and 97.79% functions. All 117 built-app browser tests passed without retries or skips. New cases cover stale Apply, fresh Review/Apply/Restore and complete 200-character wrapping at 320px.

The actual installed MV3 fixture passed 48 checks. Its old reviewed Apply returned STALE_REPORT after a deliberate sibling change. Fresh Scan and Review applied exactly one label. Restore removed that owned label. The optional financial choice, entered value and source event count remained unchanged. The same source/document/field bindings held throughout. This was an isolated automated Chromium instance with a fictional local page, not the owner's Chrome window.

Independent review inspected all three web screenshots and four extension screenshots. The native long proposal wrapped at 320px and 420px. These dimensions are renderer viewport overrides, not physical panel resizing or actual browser zoom. All 25 extension files stayed unchanged during the test. Job accounting closed at 18 total, zero active and zero terminated; 16 members were individually observed and two short-lived members were unobserved. Human screen-reader speech remains UNKNOWN.

See [label evidence](evidence/goal-cycle-76/label-preview-verification.json).

## Release

Source [f9fd86a](https://github.com/KnigguKniggu-droid/clearview/commit/f9fd86a5413370c0116d6d9ef3c347b02b948920) is deployed at [the live app](https://clearview-brown.vercel.app/). Deployment dpl_DBLfMpBCPRs99yYdytXdtQxpbL86 is Ready; its [immutable URL](https://clearview-7cv0bw7ol-kartikeya-lathi.vercel.app) identifies the same release. [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46848707124) passed all 21 steps.

Local stage and public checks each passed 42 exact files, eight routes, three expected 404s and two current/C75-predecessor financial opt-in/Apply/exact Restore cases. The source archive matches all 1,447 Git blobs. Extension build cv-e39ee5923ad01041 has 25 payload files. The public ZIP is 463,451 bytes, SHA-256 f7ff990bd0911ffd83aa50a63b2de09ccd5a741cd93a282836d6364341d3d4a5. Existing unpacked installations require updated files, extension Reload and a page refresh.

The first supplemental public-label attempt did not start because the guard measured 2,452,094,976 available bytes against its 4,294,967,296-byte requirement. Zero children launched. That admission failure remains preserved in the [historical release status](evidence/goal-cycle-76/release-status.json). After memory recovered, all three public label UI tests passed with zero retries, failures or skips. The exact public entry assets matched before and after the tests. Source, build and test inputs stayed unchanged. The owned job closed with zero active processes. The strict curator then accepted the complete [release verification](evidence/goal-cycle-76/release-verification.json). No resource limits changed.

## Private demo

The private full-film candidate integrates the accepted wider medical applied-state shot. It is 121.4 seconds at 1920×1080 and 60fps. SHA-256: 0545b260580872c30ae92226e79a45e81fed6dc80fe6842cdfb969b03bb11e5f. All 7,284 timestamps and full decoding passed. Explicit BT.709 limited-range tags were verified. All 5,692 Liam AAC packets, their timing/side data and codec initialization remain identical to the accepted predecessor. Audio remains -14.18 LUFS and -1.30 dBTP.

The independent reviewer inspected all 160 selected encoded images. All 7,164 outside-window and 120 inserted pre-encode RGB comparisons passed. This does not promise identical decoded pixels after the new lossy encode. The source remains sparse VFR; nominal 60fps output does not prove native constant 60fps or visible motion. Ten owned media children closed without cleanup errors.

The film predates the new label-review feature and does not demonstrate it. Human listening, continuous-playback comfort, opening cadence and complete workflow acceptance remain open. The earlier film is preserved. See [media evidence](evidence/goal-cycle-76/media-verification.json). No public video upload occurred.

## Remaining limits

The same Google AI conversation remains reserved while connector recovery is pending. Figma tool-call capacity remains unresolved. Public-site compatibility, whole-WCAG conformance and human comprehension are not established by these checks. Public film hosting and final submission require separate authorization; eligibility remains unconfirmed. The goal remains active.
