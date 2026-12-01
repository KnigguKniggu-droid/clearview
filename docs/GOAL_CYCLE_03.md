# Improvement cycle 03 — November 30, 2026

Status: published and verified. Runtime `9fb26142ea68f849014cb21f56caa894f6c84de0` is on GitHub and live at https://clearview-brown.vercel.app/.

## Post-Apply mobile layout

The follow-up audit found a missed state. At 320px and 375px, the workspace fit before Apply and after Restore, but grew to 483px after Apply. The existing responsive suite opened and closed review without applying. Another narrow Apply test checked width only before the action.

Repaired progress labels raised the source column's intrinsic minimum width. That widened the shared grid and the assistant. The source column now has `min-width:0`, matching the assistant column. Four new regressions cover both widths with default financial selection and explicit opt-in. All four failed at 483px before the fix. They now verify document and control bounds before Apply, after Apply, and after Restore. They also preserve consent, two legitimate progress markers, and exact source restoration.

This contains the source overflow within its existing viewport. It does not shrink repaired text or add new mutations to external pages. The sample's progress text can still require internal horizontal scrolling. That remains a source-layout limitation. Ordinary text is not covered by the two-dimensional exceptions in [W3C's reflow guidance](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html); this fix is not a whole-page WCAG claim.

## Receipt scope

The web receipt now says **Monthly extras unchecked on this page** and **Unchecked on this page**. The cancellation limit remains. The extension already states that changes do not cancel a subscription in the result paragraph and is unchanged. This is a clarity improvement supported by [W3C's supplemental clear-word guidance](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o3p01-clear-words/), not evidence of participant comprehension. Root inspected the actual 320px and 375px result screenshots; the text wraps without covering the amounts.

## Verification

`npm run verify` passes 284 unit/integration tests, lint, types, and builds. All 43 web browser tests pass in 52.9 seconds. Seven focused lifecycle tests pass. All 25 extension build files match the frozen cycle02 artifact, so its 39 side-panel and 39 fallback checks remain applicable; those extension runs were not repeated for these web-only changes. Public ZIP entries match the build.

Evidence: [verification receipt](evidence/goal-cycle-03-verification.json). The same **Audit Clearview Accessibility Copy** Google AI conversation received the two actual narrow result screenshots. It found no concrete visible regression in those two screenshots. It cannot establish behavior, participant comprehension, or audio alignment from them. Source evidence and behavioral tests, not model endorsement, establish the reported outcomes.

## Production verification

Vercel `dpl_8k9AzyBSjiUTYDukDD8rwXo6dpLR` is Ready. All 34 static files and five route/header checks pass. All 43 settled-production tests pass in 56.2 seconds. Runtime GitHub CI run [46541496535](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46541496535) succeeds. See [file identity](evidence/goal-cycle-03-deployment.json), [production results](evidence/goal-cycle-03-production.json), and [CI](evidence/goal-cycle-03-ci.json).

The first production run overlapped the alias switch and had one startup failure. Its trace shows the previous HTML requesting `index-CJiaTFz5.js`, which returned `text/html` and triggered the module MIME error. The failed file check, browser trace, and log are preserved. A fresh full suite passed after all current files matched. Retaining previous hashed assets across deployments remains the next reliability task; this passing settled run does not resolve that rollout race.

## Video work and remaining limits

Cycle02 produced two real six-second 1080p60 proofs on runtime f33caf. Each contains 360 decoded frames and no audio. Root verified all 116 files in the frozen proof manifest and inspected the encoded contact sheets plus native frames. The medical choice and Apply are visible; the internet result shows $55 monthly and $89.99 future renewal separately.

The finished film remains R14 with approved Liam audio. The medical proof hides the fee during Liam's36.30–37.32second fee phrase. A centered-fee shot must resolve that mismatch before composition. Peripheral caveat framing and the historical spoken-six/current-three extension result also remain open. These are explicit gates, not a newly completed film. Human listening, native owner-installed final Apply/Restore, human screen-reader use, and actual browser zoom remain UNKNOWN. Public video upload and final Devpost submission remain pending separate authorization and eligibility confirmation.

Bounded media evidence: [proof receipt](evidence/video-v10-bounded-proofs.json). No media files were publicly uploaded.
