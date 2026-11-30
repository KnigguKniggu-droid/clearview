# Submission and release evidence

## Latest onboarding release — November 29, 2026

Runtime `aad848bcef575d4e42d9f0b555b3a4c69dcff5d6` is public. Integrated checks pass 240 tests. Local and production web suites pass 34 tests each. The isolated unpacked extension passes 38 checks. Fallback testing passes 39 checks. All 34 deployed files match the build. GitHub CI run 46350052799 passed. See [the onboarding release](ONBOARDING_RELEASE_2026-11-29.md). R14 passes complete technical verification and sampled final-frame review. It is 121.4 seconds at 1080p60 with Liam narration; see [video verification](VIDEO_VERIFICATION.md). The owner supplied Kartikeya Lathi as the participant name. Eligibility remains unconfirmed. No public video upload or Devpost submission has been made.

Primary event, rules, and schedule pages were rechecked on November 29. The deadline remains December 1 at 5 PM PST / 7 PM CST. A video or live demo is accepted. No fixed video duration, 60 fps requirement, or mandatory hosting platform was found. Student eligibility and the legal age of majority still require owner confirmation. The [schedule](https://code-for-change-global.devpost.com/details/dates) lists winners on December 5, while the rules retain November 21. The inconsistency is unresolved. Historical release sections below do not override this release.

## Verified event facts

Checked on November 26, 2026. The [Code for Change event page](https://code-for-change-global.devpost.com/) lists a deadline of December 1, 2026 at 5:00 PM Pacific. This is December 1 at 7:00 PM Central Standard Time.

The [published rules](https://code-for-change-global.devpost.com/rules) require student participants to be above the legal age of majority in their country of residence. They exclude companies. The rules do not state an under-age parental-consent exception. The owner must verify individual eligibility before submission.

The rules require original work created during the hackathon period and a complete Devpost project page. The event asks for a demo or demo video and relevant code or instructions. The master spec's live Vercel demo, packaged extension, public source, and approximately 2.5-minute video are project delivery goals; the event page does not list that exact bundle as mandatory.

The event page lists Impact, Originality, Technical Execution, and Presentation. The rules also mention usability and clarity. No equal 25% weights were found. Do not present those weights as official.

The rules page says winners will be announced on November 21, 2026. That date precedes the displayed December 1 deadline. Treat the winner date as unresolved. The owner can ask the organizer to reconcile it; no message has been sent on the owner's behalf.

## Latest visible refresh — November 29, 2026

The current runtime is `ce9bfdb7005248035d00f9680d72de68f19111e4`. It is published on GitHub and Vercel. All 34 deployed files match; five route/header checks pass; all 29 production browser tests pass in 45.9 seconds. The final six-width interface review passes56/56. See [the current release report](VISIBLE_UI_REFRESH_2026-11-29.md). The table below records the preceding release; it does not override the new runtime or download hashes.

## Preceding release gates — November 29, 2026

Runtime `11daa20c6759df3123d40883e49e47297517528d` is published on GitHub main and the production Vercel site. Local release checks, deployed-file verification, all 29 production browser tests, and GitHub CI pass.

| Gate | Latest verified baseline | Release candidate state |
| --- | --- | --- |
| Integrated checks | 226 tests: 84 analyzer, 52 reporting, 90 extension; lint, types, and builds pass | PASS for final app source |
| Sandbox | Final 29 local browser tests passed in 37.5 seconds; 56 UI checks passed across six widths | PASS; production browser suite also passed 29/29 in 45.1 seconds |
| Extension | 33 real side-panel checks and 39 fallback/popup checks passed in isolated Chromium; final side-panel receipt at `2026-11-30T02:03:19.398Z` | PASS for updated extension; native Apply/Restore remains unverified |
| Extension ZIP | All 25 archive files match the updated extension build; public ZIP matches through the deployed-file check | PASS; SHA-256 recorded in VERIFICATION.md |
| Public source | https://github.com/KnigguKniggu-droid/clearview; runtime `11daa20c6759df3123d40883e49e47297517528d` | Push PASS; GitHub Actions run `46338617805` completed SUCCESS |
| Public demo | https://clearview-brown.vercel.app; deployment `dpl_7PoqcKvtUVGF4AfnyQ2fp8pDZ36t` | READY; all 34 files match, five route/security-header checks pass, and 29 production browser tests pass |
| Video | Historical films have separate dated verification | Current film review and upload are separate from this release |
| Submission | Eligibility and final submission require separate review | Not submitted |

Evidence and scope: [local baseline](LOCAL_SANDBOX_VERIFICATION_2026-11-29.md), [native observation](NATIVE_OPENING_FOLLOWUP_2026-11-29.md), and [release verification](VERIFICATION.md). Simulated API failures test fallback behavior in Chromium; they do not prove every embedded browser supports the same surfaces. Automated checks do not establish full WCAG AAA conformance or participant comprehension.

## Historical release gates — superseded refinement

This table records the earlier refinement. Its test counts, film, archive, and deployment claims are historical and do not describe the current release candidate.

| Gate | Required evidence | Current state |
| --- | --- | --- |
| Analyzer | Root `npm test` output and exit code | 33 tests pass; coverage thresholds pass |
| Types | Root `npm run typecheck` output and exit code | All workspaces pass |
| Production build | Root `npm run build` output and exit code | All workspaces pass |
| Sandbox | Scenario arithmetic, Safe Mode, revert, keyboard control, responsive views | 13 Chromium tests pass locally and on the live Vercel site |
| Extension | Load unpacked; scan; locate; repair; revert; tab navigation; restricted-page error | Six message tests and real Chromium runtime flow pass |
| Privacy | Inspect source, bundles, and network behavior | Source review and browser no-submission/no-external-request assertions pass |
| Video | Real product proof; runtime; readable captions; decode and audio checks | Local 157.3-second film delivered; decode, codec, captions, and objective audio pass; two independent critique rounds complete; explicit exceptions and manual limits in VIDEO_VERIFICATION.md |
| ZIPs | Archive inventory; expected entry points; no secrets or dependencies folder | Extension and source ZIPs pass CRC and inventory checks; source is regenerated after final documentation updates |
| Public source | Approved repository contents and destination | Published at https://github.com/KnigguKniggu-droid/clearview |
| Public demo | Approved Vercel project and deployed smoke test | https://clearview-brown.vercel.app; final runtime deployed;17 static files match;13 browser tests pass |
| Submission | Owner eligibility, team details, reviewed writeup, valid links | Not submitted |

## Approval boundary

The owner explicitly approved the public repository KnigguKniggu-droid/clearview and Vercel sandbox publication. The owner also approved the GitHub CLI workflow scope needed to publish CI. These approvals persist. Video upload and Devpost submission still require approval of their concrete destination and contents.

## Evidence record

Record the source revision, exact command, real exit code, relevant log, and date for each gate. Record browser results separately from JSDOM tests. Mark unmeasured performance values `UNKNOWN`. Keep failed checks visible until a later check supersedes them.

## Before publication

1. Review repository files and remove unintended personal data, credentials, logs, and temporary capture assets from the public package.
2. Confirm the project license and third-party attribution with the owner.
3. Confirm that all portal names and screenshots are clearly presented as simulated content.
4. Run the release gates and inspect the packaged extension.
5. Show the owner the runnable build, release files, video, and proposed publication destinations.
6. Confirm that the destination and assets are within the existing publication approval. Request new approval only for a new destination or scope.
7. Publish the approved assets and verify each public URL.
8. Update `DEVPOST_DRAFT.md` with the verified URLs and owner-supplied team details.
9. Obtain approval for the final Devpost submission.

Recheck the live rules before submission. Do not infer eligibility from the presence of a submission form.
