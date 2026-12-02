# Cycle 73: verify individual financial choices and improve Internet demo footage

Runtime source remains `d98419b4d5a8cbe190e3542162cecbe07992ca85`. The extension remains `cv-05e0afd2170e545c`. This cycle adds regression coverage and records the existing Internet sample. It does not claim a new product feature or a new production deployment.

## Individual financial choices

Two new browser tests identify each proposal by its accessible name, including the source name and price. Both financial proposals must start unchecked. The test clears the other default proposals and selects exactly one. Source choices and totals must remain unchanged until actual Apply.

Both cases passed against the frozen current web build, with one worker and no retries:

| Only selected proposal | Source result after Apply | Identified monthly amount |
| --- | --- | ---: |
| Whole-Home Device Shield, $19.99/month | Device Shield unchecked; Router Care remains checked | $64.99 |
| Priority Router Care, $9.99/month | Router Care unchecked; Device Shield remains checked | $74.99 |

Each test also verified that the source total matches the receipt. Actual Restore returned both source choices to checked and both totals to $84.98. These tests detect crossed source associations and accidental changes to both add-ons. They do not demonstrate human screen-reader comprehension.

The two tests completed in 2.9 seconds with exit code 0. Targeted ESLint and whitespace checks also passed. All 70 frozen web files and 25 extension files remained unchanged. The owned server and all eight owned job processes closed. No product rebuild or deployment was required for this test-only change. See [sanitized regression evidence](evidence/goal-cycle-73/single-choice-verification.json).

The tests and evidence were pushed as `e14d0d01f385f3164721c82e075da0875eca8ac0`. Its [GitHub verification workflow](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46829619186) completed successfully.

## Recorded Internet flow

A fresh local capture recorded 21 real interface states. Both source add-ons initially remained selected. Both financial proposals in ClearView's review initially remained unselected. Separate keyboard inputs selected each proposal. Merely reviewing or selecting proposals did not change the source amounts or choices.

Actual Apply processed four selected proposals and changed three page elements. Those counts describe different things: two nonfinancial findings refer to the same renewal disclosure. Both selected add-ons became unchecked. The identified monthly amount changed from $84.98 to $55. The $89.99 monthly renewal after 12 months stayed separate from the current total. Find on Page reached its bound renewal source. No payment or subscription confirmation ran.

Actual Restore returned all 63 tracked source attribute and control records and the original amounts. The live countdown was not frozen. Exact restoration does not claim equality for arbitrary changing text.

All 21 measured logical regions fit above the reserved caption area. An independent reviewer inspected all 21 saved stills. Root inspected 12 of them. These paused stills support framing and source-state observations. They do not establish continuous-playback readability or the final edit's timing.

The corrected capture saved a 13,828,080-byte raw stream with SHA-256 `8e5693a6a5938e5104cbd4bd0538dc5e63f177c04751f859d24bda96f54733dc`. Its complete trace and geometry journals validated. All 167 bound inputs remained unchanged. The unchanged resource guard passed, and all 20 owned processes closed.

An earlier capture exceeded the owned-memory cap and saved no movie. Its failure remains preserved. The corrected observer reused the sole verified startup page and streamed diagnostic records to files. This one successful run does not isolate the original memory cause or establish a general performance improvement.

## Captions and remaining media checks

A separate 14-cue caption proposal preserves the existing Internet and local-checks narration. It retains all 46 displayed tokens and the exact Liam audio interval. Serialized timing checks pass. Static composition checks cover 84 combinations of captions and context labels. Root inspected six representative compositions. These are style proofs, not evidence of action-to-narration alignment.

The first raw-video probe reported 1,004 frames at 1920×1080 over 76.305117 seconds. Its strict timestamp check failed because the first two frames both have timestamp zero. All later pairs increase. A bounded diagnostic retained and decoded both different startup pictures. Both show the initial page before any financial action. The recorder implementation permits equal timestamps, but the exact cause here remains unknown.

A separate verification then accounted for all 1,004 decoded frames by index and exact timestamp. It allowed only that measured startup pair, retained both pictures, verified their pixel hashes against the diagnostic, and required every later timestamp to increase strictly. Full frame-hash decoding and 69 selected index/timestamp-bound images passed. Both owned verification children closed with exit code 0. The original strict-check failure remains preserved; no timestamp was invented and no source frame was silently discarded.

Root inspected 18 selected decoded images. They show the actual financial selection transitions, accepted result and red Find on Page pulse followed by the persistent yellow readability repair. The median native timestamp gap is 15.717 milliseconds; the longest is 1,981.95 milliseconds. The source is variable-rate and includes recorded holds. These measurements do not establish constant native 60 fps or human playback comfort. See [sanitized raw-media evidence](evidence/goal-cycle-73/raw-media-verification.json).

## Chapter preparation and visual corrections

The prepared 21-second chapter uses ten original-speed intervals from the one recorded session. It keeps both explicit financial opt-ins, actual Apply, the identified before/after amounts, the separate renewal rate and the real source highlight. Earlier states shown after Apply have explicit Before Apply or Earlier Review labels. Restore remains verified in the full source recording; this narration does not name it, and the shorter edit does not squeeze it into the chapter.

Root rejected the first edit's approximately 0.28-second Apply-control dwell. The revised timing gives the complete button and page-only scope approximately 0.93 seconds before actual activation, then retains approximately 0.69 seconds after the sampled accepted result. The monetary caption boundaries stay unchanged. This improves action visibility; it does not establish full reading of every paragraph.

The next review found a clipped qualification: the caption area hid the end of the sentence explaining that page changes do not cancel a subscription. A fixed, native-scale camera crop now includes the full qualification during the future-rate shot. It copies the original source rectangle without scaling, synthesizing a scroll, or changing text. This affects only 173 output frames. It does not alter the later real Find movement. Independent checks verified the exact cropped pixels, all three distinct native source images in that interval, and 59 unchanged proof images.

## Verified private chapter

One export passed technical and bounded visual review. It is 21 seconds at 1920×1080 and 60 fps, with all 1,260 timestamps verified. Full decoding passed. No unexpected black interval was detected. Final AAC audio measured −14.46 LUFS, −1.42 dBTP and 3.8 LU loudness range. The exact Liam mix interval and all 14 captions remain unchanged; these excerpt measurements do not replace a full-film listening review.

The worker and independent critic each inspected all 78 selected decoded frames. Root inspected 30. The real financial selections, complete Apply control, accepted result, labeled $84.98-to-$55 comparison, separate renewal qualification, source pulse and Earlier Review label survive encoding. All 1,260 source rectangles were checked before encoding, including the 173 frames with the fixed crop. All seven owned encoder and verification children exited successfully. No second encode was needed.

Movie SHA-256: `b633d639492dfc47ce9eca9bce42e84880a06a68f1e25795b9dbc96419fe4b70`. Size: **3,431,364 bytes**. See [sanitized chapter evidence](evidence/goal-cycle-73/chapter-verification.json).

This is a verified private chapter candidate. Earlier films remain preserved. It has not been assembled into the full film or publicly hosted. Native constant 60 fps, full reading of the explanations, human listening, continuous-playback comfort and whole-film readable-product coverage remain unverified.

The existing Google review conversation remains reserved while connector recovery is pending. Figma allowed one read of the existing board, then rejected the attempted storyboard-page write at its Starter tool limit. No Figma synchronization is confirmed. Public film hosting and final submission still require separate authorization and eligibility confirmation.
