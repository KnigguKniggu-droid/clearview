# Cycle70: keep the selected source visible and preserve report focus

Two concrete web workspace defects were reproduced before their fixes.

On a narrow viewport, Find on Page could show ClearView's source explanation while the actual fee stayed offscreen. The click started an element scroll, started a competing ancestor scroll, then inserted source context above the target. Controlled browser RED failed at 640x360 and 320x640 with ordinary motion. The other four viewport/motion cases passed. This is not an all-sites extension claim.

Locate now retains the exact root, target element and source ID from the click. A one-shot layout effect checks that binding after the explanation renders and then calls the existing analyzer highlighter. The competing ancestor scroll is removed. Reset/session changes, rescan and return cancel pending work. A replaced or ambiguous target receives the existing missing-source error. No analyzer, financial, CSS or permissions logic changed.

A separate delayed report import could remove a help button that the keyboard user had just reached. The original attention rule correctly canceled the importer's old focus request, but the chosen button disappeared and left BODY focused. Browser RED reproduced this at 320px and 1440px. The recovery now requires that exact target to be disconnected, the same import sequence and later attention intent to remain current, BODY to be active, and the document to be visible and focused. Surviving chosen controls retain focus.

## Verification

The import-only candidate passed 897 unit/deployment tests, lint, typecheck and build. Its paired report/onboarding browser suite passed 24 tests. The recovered heading had a 3px visible focus ring at 320, 768 and 1440px; the next Tab reached Open another. Lightweight actual-App controls also covered connected focus, invalid input, blur, hidden document and later key/pointer/focus cancellation.

The combined candidate passed 897 unit/deployment tests, lint, typecheck and build, followed by all 111 browser tests. The new Locate matrix covers 640x360, 320x640 and 1440x900 in normal and reduced motion. Each case performs Locate twice, checks the exact fee against the viewport and all clipping ancestors after highlight cleanup, checks its center hit target, and returns focus to the original control. Source input properties, selected membership, identified totals and input/change/submit event counts remain unchanged. Root inspected the actual 640x360 normal-motion fee screenshot and the 320px import-focus screenshot. See [curated verification](evidence/goal-cycle-70/verification.json).

The extension payload remains `cv-05e0afd2170e545c`; this cycle changes the web app only. The browser tests use a built local app in controlled Chromium. They do not establish physical owner-browser, all-site, screen-reader speech or whole-WCAG results.

## Video findings

Real motion capture exposed the offscreen Locate defect. Earlier still positioning did not prove automatic Locate visibility. Both failed recording probes remain preserved. The first returned 640x360 despite a 1920x1080 request. The second recorded native 1920x1080 screenshots at a measured 16.35 capture intervals per second and exposed the product defect. Neither is accepted as smooth native 60fps footage.

The medical caption revision preserves the exact existing words and Liam audio. It replaces 27 cues with 26 phrase-coherent cues, reducing measured house timing failures from 15 to 0. The frame schedule has a 50-frame minimum at 60fps and at most 20 characters/second. Exact first-word offsets range from -0.096667 to +0.496667 seconds. Still proofs and source hashes passed bounded review. This is not a new movie or a human listening/comprehension result.

## Limits

The public app remains the earlier C49 deployment. Same-account Vercel access recovery and the existing Google conversation's connector remain unresolved. No replacement Google conversation was created. No public-video claim follows. Public film hosting and final submission remain separate approvals.
