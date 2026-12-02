# Cycle71: production release verified and native motion captured

The production site now serves runtime source `d98419b4d5a8cbe190e3542162cecbe07992ca85`. This supersedes the historical C49-only deployment notes. The same existing Vercel session deployed the verified C70 stage successfully. No account, permission, billing or login change was made. The cause of the earlier authorization failure remains unknown.

The latest user-facing changes keep the exact source element visible after Find on Page and recover keyboard focus when a delayed report import removes the chosen help control. Earlier extension improvements are now included in the public download. The extension payload remains `cv-05e0afd2170e545c`; no extension source changed during C71.

## Production verification

[ClearView](https://clearview-brown.vercel.app/) passed exact served-file verification for 41 files, eight routes and three expected missing-resource 404 responses. The current document and a controlled predecessor document both passed explicit financial opt-in, Apply and exact restoration of captured source properties. The predecessor check covers the preserved C49 document and retained resources, not every historical open tab.

Nine targeted public browser tests passed: six Find on Page cases at 640×360, 320×640 and 1440×900, each with ordinary and reduced motion; three delayed-import focus cases at 320, 768 and 1440px. These tests use owned isolated Chromium against the simulated ClearView samples. They do not establish whole-site correctness, physical owner-browser behavior, assistive-technology speech or complete WCAG conformance. Screenshots remain saved. The line reporter did not preserve raw geometry attachments; the geometry assertions passed, but no missing numeric measurements are inferred.

The exact deployed source also passed [GitHub verification](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46817736902). The terminal run and all 21 returned job steps reported success. This observation uses the public run and job API; it does not independently recount the runner logs. The prior local source checks passed 897 tests, lint, types and build, plus 111 browser tests.

The public extension ZIP is 463,001 bytes with SHA-256 `0e67140f2870012c46063c1ee13012f22c6363d0c530a228c240cf84c3cb1af4`. All 25 extension payload files remained unchanged during verification. The release browser closed. The behavior runner completed normal fixture teardown and its worker was absent afterward; a separate native browser process census was not performed.

See [release evidence](evidence/goal-cycle-71/release-verification.json).

## Video progress and limits

A separate native browser recording captures the actual medical fee Find action, scrolling, target pulse and settled source at 1920×1080. The capture used an actual 1920×1080 browser content surface and native 300% browser zoom. Measured layout became 640×360 CSS pixels at DPR 3. No CSS scaling, raster upscale or synthetic motion interpolation was used. All 77 tracked source-property records, the selected membership and the $334 due / $29.99 monthly amounts remained unchanged.

The raw clip lasts 4.246667 seconds and contains 95 variable-rate decoded frames. Its active 0.816000–2.314833-second window contains 90 timestamp intervals, approximately 60.05 intervals per second. Static holds use sparse frames. This is not constant native 60 fps or a continuous-playback quality claim. Ten selected actual frames passed an independent bounded review. The intentionally faint original fee is not awarded readable-product coverage.

The separate medical chapter is now a verified review candidate: 40 seconds, 1920×1080, 60 fps and 2,400 frames. It uses the approved 26-cue caption revision and the unchanged Liam mix excerpt from 14.4–54.4 seconds. Full decode and frame-timestamp checks passed. Final encoded audio measures -13.75 LUFS and -1.45 dBTP. The file is 4,834,813 bytes, SHA-256 `8cc4ff3386a304034180c84f1576266724e750a3fbba2efa12240da26949beb3`. An independent reviewer checked 50 actual encoded frames, source/proof bindings and process closure. Root inspected 18 of those encoded frames. Seven owned child processes exited successfully with no cleanup errors.

Only 205 output frames use the real-time native recording; the other 2,195 remain verified held source states. Those 205 frames select 92 actual native frames, with 113 repeated assignments for the original holds. The edit combines historical C68 still captures with current C70 motion and is not a continuous current-build session. Source pixels above the caption lane matched their inputs before encoding; final lossy-encoded frames received separate visual checks. Whole-film motion and strict readable-product coverage remain unmet. No new full-film acceptance, continuous-playback or human listening result is claimed. The existing Google review conversation remains reserved while connector recovery is pending. Figma capacity, full-film motion and readable-product coverage remain unresolved. Public film hosting and final submission require separate authorization and eligibility confirmation; neither occurred in this cycle.
