# Goal cycle 89 — bounded CFPB Scan and stale-review tests

C89 adds one real-site Scan observation and three message-level regression cases. The public C86 runtime remains unchanged: source `2d95da5251de861fb7c23dc29b4637d3ab26520e`, build `cv-c67dcef6724e7a3b`. No redeployment is needed for this evidence and test-only work.

## Actual CFPB observation

The official [What is an overdraft?](https://www.consumerfinance.gov/ask-cfpb/what-is-an-overdraft-en-1035/) article returned HTTP 200. One toolbar action opened ClearView. One trusted Scan input produced a report bound to the same source tab, URL and document. No Review, Apply, Restore, Locate, export or form action occurred.

The report contained **0 findings and 0 identified financial commitments**. The panel visibly states that these are limited checks, that other issues may remain, and that ClearView cannot certify safety or accessibility. Zero results are not a certification or a financial-completeness conclusion.

All 14 source controls retained the same digest before Scan, after Scan and at closure. Recorded source input/key/scroll lists were empty. Source and panel drop counters were zero. Both actual viewport screenshots were reviewed. Neither is a full-page capture.

![Actual CFPB article viewport](evidence/goal-cycle-89/cfpb-source.png)

![Actual ClearView limited zero-result report](evidence/goal-cycle-89/cfpb-panel.png)

The unchanged resource guard passed. All three direct children exited 0. All 17 retained browser-job members closed; job active count was 0 and cleanup errors were empty. These process counts overlap. All 25 installed payload files still match. The terminal receipt records unchanged execution inputs. The later test-fixture change is disclosed in [verification.json](evidence/goal-cycle-89/verification.json); it did not change the runtime.

## Message-level regression evidence

The source audit found no concrete product defect in the reviewed amount, cadence and label-change guards. Three new cases exercise the extension message boundary with the same checkbox node:

- Old reviewed Apply rejects with `STALE_REPORT` after host terms change. The checkbox, host terms and event counts remain unchanged.
- Explicit fresh Scan creates a new report without applying the choice.
- Explicit newly reviewed Apply changes that choice. Restore returns the choice and preserves the host-edited terms.

The saved `content-script-tests-v2.log` reports **48/48 passed**, exit 0. Lint exited 0. This is DOM/message-level evidence, not a native financial transaction.

The first run remains preserved: **47 passed / 1 failed**, exit 1. Its label fixture, `Care plan $20/month`, did not match the implemented add-on vocabulary. The fixture expected a fresh finding that the rule does not produce. The corrected label, `Priority membership $20/month`, retains a recognized option while testing a label change. No product logic changed to obtain the passing result.

## Scope and pending work

This single article does not establish site-wide reliability, full accessibility compliance, assistive-technology speech or human comprehension. The earlier Wikipedia HTTP 429 observation remains incomplete. Exact artifact hashes and bounded results are in [verification.json](evidence/goal-cycle-89/verification.json).

## CI maintenance and media review

[CI run 46922743047](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46922743047) completed successfully at commit `97f3ef1436d2ee51caf06e0add285835c8426fe8`. All 21 steps succeeded; the saved annotations list is empty. Checkout, setup-node and upload-artifact now use three immutable action references. The action-maintenance work is complete. The public C86 runtime is unchanged; no redeployment occurred.

The actual private C80 MP4 was attached to the existing Google AI conversation, and the response completed. The initial upload through a different Chrome connection was refused. Upload later worked through the original stable profile with its existing permissions. The permission request was withdrawn. No permission setting changed, no new conversation was created and no public movie hosting occurred.

Google described its access as sampled low-resolution frames and a transcript. That access statement is self-reported, not independently measured. The response is not audio listening, continuous native playback or full-workflow acceptance. Root and an independent reviewer checked actual encoded frames and source timing. The tight totals framing is present; it omits the checkbox until frame 2837 (47.2833 seconds). Google's 47-second timing was imprecise. The alleged caption/context collision was not supported by the inspected frames: regular 44px context text and semibold 52px captions occupy separate rows. A third caption layer remains conditional on an external player setting, not an observed current-player state. A C90 candidate will move the existing two-second, explicitly separate after-Apply recording to 43.25 seconds, when the narration reaches zero. Source pixels, narration, caption timing and full-film duration must stay unchanged. This is a selected proof direction, not an accepted new film.
