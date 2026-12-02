# Cycle75: safe saved-report titles and wider medical framing

## Report rendering fix

An otherwise valid saved report could contain the rule ID `__proto__`. The reporting parser accepted that string, but the web app's title lookup inherited `Object.prototype` and passed an object to React as a heading. The actual parser/component reproduction threw `Objects are not valid as a React child`. This was a rendering defect. The audit did not demonstrate prototype pollution, script execution or a consent bypass.

Source [6c0386b](https://github.com/KnigguKniggu-droid/clearview/commit/6c0386be2e3774bf3bee29c0a5aa492218b19e39) restricts the title lookup to its own properties. Known rule titles remain friendly. Unknown rule IDs use the saved finding title as inert text. The portable report format is unchanged.

The new browser regression imports `__proto__`, `constructor`, `toString`, an ordinary unknown rule, and a known WCAG rule. All headings and evidence render without a page error. Imported reports remain read-only, including when their saved findings claim to be repairable. They expose no portal, source action, Review, Apply or Restore control.

## Verification and release

Local verification passed 897 unit/deployment tests, lint, types, build and packaging. Eight targeted built-app browser cases passed with no retries or skips. They cover the new import case, ordinary report roundtrips, invalid and oversized inputs, delayed-import focus at three widths, intentional focus changes, and preservation of an applied sample after a failed import.

The exact-source archive contains 1,442 Git blobs. The local release stage passed 40 exact-file checks, eight routes, three expected missing-resource 404s and two current/predecessor behavior cases. The predecessor is runtime `d98419b`. Both behavior cases preserve explicit financial opt-in and restore all captured source properties. The owned browser and local server closed. This covers one selected predecessor, not every old open tab.

[Exact-source GitHub CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46842584648) completed successfully with all 21 steps passing. Production deployment `dpl_7MNaSmwpXGS3DZ8dLJCGYpCuWZqF` is READY at [the stable app URL](https://clearview-brown.vercel.app/) and [its immutable URL](https://clearview-lfus8dd52-kartikeya-lathi.vercel.app). The existing Vercel session completed publication without an account or permission change.

Public verification passed the same 40 exact-file checks, eight routes, three expected 404s and both current/predecessor opt-in/Apply/Restore cases. The new imported-rule browser regression also passed on the public app with zero retries, skips or page errors. Entry HTML, JavaScript and CSS matched the tested build before and after that regression. Its seven observed owned processes closed; job accounting ended with zero active or terminated processes. The separate release browser closed normally, but its helper did not retain a native process census. Neither public check started a local server.

The extension payload remains `cv-05e0afd2170e545c`; all 25 files are unchanged. The web download remains 463,001 bytes with SHA-256 `0e67140f2870012c46063c1ee13012f22c6363d0c530a228c240cf84c3cb1af4`. No extension permissions or analyzer logic changed. See [sanitized release evidence](evidence/goal-cycle-75/release-verification.json). These checks do not establish all-site or owner-installed Chrome correctness.

## Video composition evidence

A real, separate medical sample session established a wider applied state at native browser zoom 1.75. Review starts with the financial proposal off. Explicit opt-in and Apply produce seven changed page elements from ten selected proposals. The source and assistant both show $334 one-time and $0 monthly, with the membership unchecked. Restore returns all 77 tracked source-property records and the original amounts.

The wider 1920×1080 composition keeps the required source and receipt regions above the 936px caption boundary. The source region ends at 794.42px and the receipt at 868.86px. Required assistant body text measures 28 output pixels. The genuine simulation/no-transaction marker remains visible. Nine saved source states and their native/640px previews passed bounded review.

Four caption still proofs preserve every product pixel above the caption lane. They retain the approved captions and add the truthful label “Separate recording · Medical sample after Apply”. The proposed insertion is 120 frames at 47.283333–49.283333 seconds. It does not replace the earlier financial-choice action or the following Restore action.

A subsequent genuine recording repeated the approved flow and captured the settled wider state. Its 4,015ms host hold kept the source values and scroll positions stable. The raw AV1 file passed full decoding at 1920×1080 and 4.069583 seconds. All five native timestamps increase strictly. This is a sparse variable-frame-rate hold, not native 60 fps or evidence of visible animation.

Independent review inspected all ten source states and all five decoded native images. The proposed raw interval [1,3) maps all 120 output frames to actual recorded intervals without padding or interpolation. Root reviewed the decoded contact sheet. All 77 source properties restored exactly. Capture job accounting closed with 19 total, zero active and zero terminated members; 16 members were individually retained and three short-lived members were unobserved. These categories are not summed with overlapping direct-child counts. All three offline QA children also closed.

See [sanitized native recording evidence](evidence/goal-cycle-75/native-hold-verification.json). The composed insertion and full-film integration remain pending. The private Cycle74 film remains unchanged at SHA-256 `62783800c3bdee4430d80fa205fa9397268caad4d7319af489d530f43b9a1ec7`. Liam narration and the approved captions remain unchanged.

## Limits and next work

The same Google AI conversation remains reserved while connector recovery is pending. The recorded Figma failure is a tool-call quota, not a page-count limit; this cycle did not retry a Figma write. Human listening, continuous-playback comfort, whole-WCAG conformance and the incomplete public-site extension matrix remain unresolved. Public film hosting and final submission remain separate authorization and eligibility steps. The goal remains active.
