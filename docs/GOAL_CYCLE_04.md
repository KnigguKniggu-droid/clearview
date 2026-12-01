# Improvement cycle 04 — November 30, 2026

Status: published and verified. Runtime `428598fd85cef5505cf9ca950fe337696bf01abc` is live. Vercel `dpl_HcfHe8eQNV8gmPFeWYLD4YdroB12` is Ready. See [current release](CURRENT_RELEASE.md).

## Startup and deployment reliability

Cycle03 exposed a deployment race. Old HTML requested its JavaScript after the production alias changed. The missing module received the SPA HTML response and failed Chrome's module MIME check. A local six-case reproduction confirmed that returning 404 alone still leaves that old page empty. Retaining the old entry and stylesheet restores startup for the tested pair.

The new staging script verifies the complete predecessor inventory and copies its missing content-hashed resources into a fresh output. It keeps current HTML and the latest extension download. It rejects changed shared resources, altered files, incomplete manifests, hidden files, symlinks, and output paths that physically enter an input directory. It retains only the explicitly selected predecessor's own files, not accumulated history. Missing asset/font/download requests return 404 before the SPA fallback. See [deployment procedure](DEPLOYMENT.md).

Independent review reproduced two gaps: a Windows junction could bypass lexical output containment, and a manifest could omit a required chunk. Regression tests failed before the fixes. All nine deployment tests and two independent boundary probes now pass. The actual staged directory passed six browser cases, including current-page explicit financial selection, Apply, and exact source restoration. These first staged checks used the cycle02→cycle03 pair. The final release selects cycle03 as its predecessor because the recovery shell changes the current build.

New HTML contains a plain-language loading message and a native same-page reload link. The message remains readable when external scripts and CSS fail. It explains the JavaScript requirement even when JavaScript is disabled. React replaces the message after mounting. Reload preserves the query string and requires user action. There is no automatic reload loop or repair replay. This cannot add recovery UI to an older document already received by a browser.

The source and production-build tests verify 320px/1440px fit, a 44px target, a 3px keyboard outline, A/AA automated checks, and successful keyboard reload. Root inspected both actual failure-state screenshots. Vite preserves the critical inline style. Changed bundle names came from two additional Tailwind utilities; they were not evidence that the inline styles had been extracted. An initial interpretation was corrected after inspecting the built HTML.

## Verification

`npm run verify` passes 284 existing unit/integration tests plus 9 deployment tests, lint, types, and builds. All 46 local browser tests pass in 42.0 seconds. The three new recovery tests first failed on the empty-shell baseline. All 25 rebuilt extension files match the published download; the extension runtime is unchanged.

The existing **Audit Clearview Accessibility Copy** Google AI conversation received the reproduction results and route order. Its recovery-shell suggestion was implemented and tested. Its categorical statement that platform Skew Protection was inapplicable was corrected: the account plan/settings are UNKNOWN, and manual integration exists. Google critique is review input, not proof of deployment behavior or accessibility conformance.

## Public verification

All 36 staged files match their public responses. Eight application routes pass header/cache checks. Three missing asset/font/download requests return 404. A separate controlled browser check supplies the exact previous document while loading its resources from the real production origin; it boots and opens Review. The current document also boots. All 46 production browser tests pass in56.1seconds. Runtime GitHub CI 46544903697 succeeds.

The final-stage independent review uses cycle03→cycle04 and passes six cases, including explicit financial opt-in, Apply, and exact Restore on both documents locally. Those results are separate from the earlier cycle02→cycle03 reproduction. Neither test claims to reproduce every CDN timing or arbitrary stale session.

Evidence: [local gates](evidence/goal-cycle-04-verification.json), [final stage](evidence/goal-cycle-04-final-staging-review.json), [public files](evidence/goal-cycle-04-deployment.json), [controlled public startup](evidence/goal-cycle-04-public-retention.json), [production suite](evidence/goal-cycle-04-production.json), and [CI](evidence/goal-cycle-04-ci.json).

## Video proof

The v11 medical proof uses runtime 9fb261 and contains864 native1920×1080 frames at 60fps over 14.4 seconds. Actual Apply occurs at 35.60 seconds. The $149 fee is visible before and throughout Liam's36.30–37.32phrase. The unchecked membership remains visible through 38.90. The later shot shows source/receipt334and0,29.99→0, and the complete receipt caveat while those amounts are explained.

Root verified all 198 manifest files and the four frozen source artifacts. Root inspected all 29 encoded samples in five contact sheets and four native frames. The exact approved Liam mix segment preserves 691200 stereo samples per channel at 48kHz. Decoded PCM and H.264 bitstream identity pass. This is identity and timing evidence, not a listening test.

The reading targets pass the bounded proof gate. Peripheral top/footer clipping remains. The amount shot intentionally holds for reading. Small encoded-pixel variation was measured; raw dwell regions and geometry were identical. The proof does not approve a complete film, continuous playback, human comprehension, or full AAA. R14 and its narration remain unchanged. No new video was publicly uploaded.

## Remaining limits

One predecessor does not cover arbitrary older sessions, computed URLs, or backend compatibility. Native owner-installed final Apply/Restore, human screen-reader use, actual browser zoom, participant comprehension, and continuous listening remain UNKNOWN. The historical extension narration count still needs a compatible edit before current footage replaces it. Final composition needs further framing and playback review. Public video hosting and final Devpost submission remain pending separate authorization and eligibility confirmation.
