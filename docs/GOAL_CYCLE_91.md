# Cycle 91 — find the update guide from extension Help

ClearView’s existing installation page already explains extraction, same-folder replacement, Chrome Reload, build comparison, target-page refresh and a fresh Scan. The extension’s Help panel now links directly to that guide. This improves access to existing instructions; it does not diagnose the owner’s installed build or update extensions automatically.

The native **Install or update ClearView** link opens the public guide in a new tab. Its visible new-tab notice is also its accessible description. Nearby text explains that downloading alone does not update an unpacked extension. No Scan, financial, source-binding, repair or Restore handler changed. The link sends no inspected-page data in its URL and uses `noopener noreferrer`.

## Verification

Build `cv-a9641833fc164b7d` passed **1,026 checks**: 594 analyzer, 59 reporting, 344 extension and 29 deployment. Lint, type checking, build and packaging passed. The first panel-only run had 218 passes and one failure because its old presentation assertion prohibited every anchor in Help. The updated existing assertion permits exactly the isolated guide link while retaining no Help action controls, no automatic Scan and no injection checks. The first failure is preserved.

Actual installed-extension checks passed at **320px and 420px**. Trusted Tab focused the link. Its measured height was 48px, type was 16px, focus outline was 3px, and opaque text contrast was 8.8567:1. Both the link and new-tab notice were fully visible. The browser accessibility tree reported the expected link name and description. Trusted Enter opened exactly one tab at the real public guide. Source controls/events and the bound source stayed unchanged; no Scan or repair command occurred.

The original two-case batch remains incomplete: 320px passed, then 420px stopped before launch at the unchanged memory admission threshold. After memory recovered, a separate continuation ran only 420px with the same case function, assertions, bindings and guards. The 320px pass was not repeated. Each successful case closed its server and browser, all direct children exited zero, and all owned browser-job members closed normally. Direct and job counts overlap.

![320px focused update guide link](evidence/goal-cycle-91/help-link-focused-320.png)

![420px focused update guide link](evidence/goal-cycle-91/help-link-focused-420.png)

See [candidate evidence](evidence/goal-cycle-91/verified-candidate.json). This is installed headless Chromium with simulated side-panel capability rejection. It does not establish owner-profile Chrome behavior, screen-reader speech, human comprehension or whole-WCAG conformance. Publication is pending at this candidate checkpoint; [Current release](CURRENT_RELEASE.md) identifies the latest verified public build.
