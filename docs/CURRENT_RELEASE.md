# Current release — Cycle 91 update-guide link

The latest verified [ClearView app](https://clearview-brown.vercel.app/) release is source [`d9f7202`](https://github.com/KnigguKniggu-droid/clearview/commit/d9f720212b803a6d2fd42f6a600f34a9624c72e0). Production deployment `dpl_6uZFL5AxqvK5RZycV67mcwjFTn1r` is Ready. The [immutable deployment](https://clearview-diuwij1gt-kartikeya-lathi.vercel.app) contains the same release. Public verification passed on December 2, 2026.

## What changed

Extension Help now includes **Install or update ClearView**. The native link opens the existing public installation guide in a new tab. The visible new-tab notice is also its accessible description. Nearby text explains that downloading alone does not update an unpacked extension. This improves access to the instructions; it does not diagnose the owner's installed build or update the extension automatically.

No Scan, financial, source-binding, repair or Restore handler changed. Financial proposals remain off until selected. Review and Apply remain separate. Restore preserves later conflicting changes. Imported reports remain read-only. The earlier recovery and unavailable-Scan behavior remains. See [Cycle 91](GOAL_CYCLE_91.md) and [Cycle 86](GOAL_CYCLE_86.md).

## Verification boundary

- All **1,026 checks** passed: 594 analyzer, 59 reporting, 344 extension and 29 deployment. Lint, types, build and packaging passed.
- Installed-extension checks passed at **320px and 420px**. The link measured 48px high with 16px text, a 3px focus outline and 8.8567:1 opaque text contrast. Tab reached the link. Enter opened the exact guide in one new tab. The source binding and controls remained unchanged, with no Scan or repair command.
- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46927490815) passed all **21 steps**. The saved annotations list is empty.
- Local and public release checks each passed **40 exact served files** (39 current and one retained download), **eight routes**, **three expected 404s**, and **two current/C86-predecessor interaction cases**. Each case began with financial opt-in off, applied explicitly selected sample changes and restored the exact captured source state.
- Each release check closed its browser and all seven observed owned Job members normally. The local server closed. The public check used the deployed origin and started no local server. Bound inputs and HEAD stayed unchanged.

The original native batch passed 320px, then stopped before launching 420px because memory admission failed. A separate continuation completed only 420px. The original test failure and incomplete batch remain preserved; the later passes do not relabel them.

These checks use isolated automated Chromium. The installed Help check simulates side-panel capability rejection. They do not establish owner-profile Chrome behavior, screen-reader speech, human comprehension, arbitrary-site compatibility or whole-WCAG conformance. The release check covers one selected predecessor document, not every older session.

See [candidate evidence](evidence/goal-cycle-91/verified-candidate.json) and [release evidence](evidence/goal-cycle-91/release.json).

## Extension download and archives

The verified [extension download](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is **cv-a9641833fc164b7d**, version **1.0.0**: **465,589 bytes**, SHA-256 `35e205709235126927e185be5297fe815d60d69619e4c59788186bf2afd9bfe7`. Its 25 payload files match the installed test build.

Downloading does not update an unpacked installation. Follow the [installation guide](https://clearview-brown.vercel.app/?view=install). Replace its files, select Reload on Chrome's extension page, and refresh the inspected page. Compare Installed build with Download build. Scanning does not apply repairs.

The source archive contains **1,498 files** from runtime source `d9f7202`. It is **102,517,319 bytes**, SHA-256 `dc92592a5790ecd2b1a63144eb6d79df78a3572276d26c5e1b0123b63b01f966`. Its documents retain the candidate checkpoint before this release closure. The local extension archive is **462,491 bytes**, SHA-256 `128b59ae336f6d0b5ac36f56a5296b1b31a6558755bc5613e063c46bea63ff18`. Its ZIP container differs from the public download, but its payload is identical.

This page supersedes older current-release labels. The next staging predecessor is the outer workspace's `work/vercel-goal-cycle-91`.

## Separate media scope

Application release verification does not approve a film. Archive QA preserved the historical C76 movie hash `0545b260580872c30ae92226e79a45e81fed6dc80fe6842cdfb969b03bb11e5f`. Neither archive contains that film. This preservation check does not establish C90 acceptance, continuous viewing, listening or the house motion gate. Media acceptance remains a separate record.
