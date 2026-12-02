# Current verified release — Cycle75 report import fix

The [live ClearView app](https://clearview-brown.vercel.app/) serves runtime source [6c0386b](https://github.com/KnigguKniggu-droid/clearview/commit/6c0386be2e3774bf3bee29c0a5aa492218b19e39). Production deployment `dpl_7MNaSmwpXGS3DZ8dLJCGYpCuWZqF` is READY. Its [immutable deployment](https://clearview-lfus8dd52-kartikeya-lathi.vercel.app) contains the same verified release.

The deployment succeeded with the existing Vercel session. No login, account, permission or billing change occurred. Earlier notes that only Cycle49 is live are historical. The earlier `Not authorized` failure's cause remains UNKNOWN; its resolution does not prove a particular cause.

## What changed

Saved reports with unknown rule IDs now render their supplied titles safely. Previously, the accepted rule ID `__proto__` resolved an inherited object and caused a React rendering error. The fix uses an own-property title lookup. Imported reports remain read-only. See [Cycle75](GOAL_CYCLE_75.md).

Find on Page now scrolls the exact bound source element into view after its explanation renders. A delayed report import recovers keyboard focus when it removes the help control the user selected. The updated extension download includes the earlier Scan/result-focus and page-access recovery improvements. Scanning still applies no changes. Financial changes still require explicit opt-in, and Restore remains source-bound and conflict-aware.

See [Cycle70](GOAL_CYCLE_70.md) for the reproduced defects and changes, [Cycle69](GOAL_CYCLE_69.md) for the extension focus fix, and [Cycle71](GOAL_CYCLE_71.md) for production evidence.

## Verified checks

- The exact runtime passed 897 local unit/deployment tests, lint, types, build and packaging, plus eight targeted built-app report-import/focus browser cases.
- [Exact-source GitHub CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46842584648) completed successfully. All 21 returned job steps reported success.
- The public release passed 40 exact served-file checks, eight routes and three expected missing-resource 404s.
- Current and controlled `d98419b` predecessor documents passed explicit financial opt-in, Apply and exact restoration of captured source properties. The predecessor check does not cover every old open tab.
- The new public import regression passed all five rule-name cases without a page error or live source/repair actions. Entry assets matched before and after the test.
- All 25 extension payload files stayed unchanged. The import runner closed all seven observed owned processes. The separate release browser closed normally; its helper did not retain a native process census.

See [sanitized release evidence](evidence/goal-cycle-75/release-verification.json). These are bounded checks of simulated ClearView samples in isolated Chromium. They do not establish all-site correctness, physical owner-browser behavior, human assistive-technology speech or whole-WCAG conformance. The earlier [six-site audit](GOAL_CYCLE_64.md) remains INCOMPLETE; this deployment does not relabel it as a pass.

[Cycle72](GOAL_CYCLE_72.md) adds public-page extension observations without changing runtime source. NHS recovered source access after an explicit second toolbar action on the completed document. A separate W3C diagnostic recorded a successful Scan and result-heading focus. Wikipedia returned HTTP 429 before extension actions. The earlier W3C activation timeout remains unexplained. Empty reports do not certify accessibility or a zero bill; the six-site matrix remains incomplete.

[Cycle73](GOAL_CYCLE_73.md) adds two targeted browser regressions on the same frozen runtime. Selecting only the $19.99 Internet add-on removal produces $64.99 monthly. Selecting only the $9.99 removal produces $74.99. Each leaves the other source choice selected, and Restore returns both choices and $84.98. Both tests and targeted ESLint passed. The [test-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46829619186) and [evidence-update CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46832414993) completed successfully. This is additional regression evidence; no product code, extension payload or production deployment changed in Cycle73.

## Extension download and installation

The public download is **cv-05e0afd2170e545c**. Its ZIP is **463,001 bytes**, SHA-256 `0e67140f2870012c46063c1ee13012f22c6363d0c530a228c240cf84c3cb1af4`. No extension code changed during Cycle75.

Existing unpacked installations need the updated files, extension Reload and an inspected-page refresh. Downloading a ZIP does not update an already loaded extension. Use the installation guide in the live app, then explicitly scan the intended page. No permissions expanded.

The next deployment's staging predecessor is the now-published `work/vercel-goal-cycle-75` in the outer workspace. The runtime and frozen source archive remain 6c0386b even if a later documentation-only commit records these results.

## Demo and remaining limits

The original accepted 121.4-second Liam 1080p60 film is preserved. The private Cycle68 full-film candidate includes current extension footage and corrected narration. The new private Cycle72 medical chapter uses one current session for Find, Review, explicit financial opt-in, Apply and Restore. It passed 40-second 1080p60 output checks, full decoding, all 2,400 timestamps and independent review of 69 encoded samples. Liam and the 26 approved captions remain unchanged. The earlier Cycle71 chapter is preserved.

The private Cycle73 Internet chapter shows separate financial opt-ins, Apply, the labeled $84.98-to-$55 comparison, the separate $89.99 future renewal and an actual Find pulse. It passed 21-second 1080p60 output checks, full decoding, all 1,260 timestamps and independent review of 78 encoded samples. Its exact Liam excerpt and 14 approved captions remain unchanged. See [Cycle73 media evidence](evidence/goal-cycle-73/chapter-verification.json).

The new [Cycle74 private full-film candidate](GOAL_CYCLE_74.md) integrates both chapters with wider real-workspace views, 83 revised caption cues and the retained Liam source mix. It is 121.4 seconds at 1080p60. Full decoding and all 7,284 timestamps passed. A separate metadata-only correction added the missing color tags while preserving every decoded picture and encoded audio packet. Final loudness is −14.18 LUFS and true peak is −1.30 dBTP. Independent review covered all 147 selected encoded samples; root reviewed 39. See [sanitized media evidence](evidence/goal-cycle-74/media-verification.json). The original failed file and earlier films remain preserved.

The source mapping supports 78.67 seconds of readable product and 38.7 seconds of coherent wide views. These are bounded composition measures, not human reading results. Raw variable-rate recording does not establish constant native 60 fps or comfortable continuous playback. Complete medical Review instructions have only 1.82 seconds of measured settled dwell; they remain pause-readable context. Sustained medical close-ups, an incidental partial payment control and same-scale cuts remain polish limits. No full-workflow acceptance or human listening result is claimed.

Cycle75 adds a genuine wider medical applied-state recording. Its source/Restore checks, full decode, five native timestamps and bounded image reviews passed. The 4.069583-second source is sparse VFR; it is not native 60 fps. The proposed two-second insertion keeps the source and assistant totals together and uses a separate-recording label. Composition and full-film integration remain pending. The C74 review film and Liam mix remain unchanged. See [native recording evidence](evidence/goal-cycle-75/native-hold-verification.json).

The same Google AI conversation remains reserved while its connector recovery is pending. Figma tool-call capacity, human listening and owner-installed multi-site operation remain unresolved or UNKNOWN. Public film hosting and final submission remain pending separate authorization and eligibility confirmation. The [continuous audit plan](CONTINUOUS_AUDIT_PLAN.md) and goal remain active.

Historical release details remain in [Cycle49](GOAL_CYCLE_49.md), [Cycle53](GOAL_CYCLE_53.md), [Cycle65](GOAL_CYCLE_65.md) and the later individual cycle reports. Their deployment statements describe those cutoffs.
