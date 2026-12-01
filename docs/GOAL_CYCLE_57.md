# Cycle57 — less repeated image work during Scan

**Locally verified candidate; not publicly deployed.** Tested build: `cv-dab1a38c8d1b1045`. The public app remains Cycle49 while Vercel sign-in refresh approval is pending. This candidate has no commit or CI result at this curation point. [Sanitized verification evidence](evidence/cycle57/verification.json)

ClearView now avoids image geometry work when that work cannot change a possible contrast finding. Potential numeric contrast failures still pass the existing image guard. Public `getContrastRatio` still returns UNKNOWN for unsupported image overlap. Small-font and opacity checks retain their independent meaning. The change adds no cross-target cache and preserves fresh source checks before repair.

## Controlled comparison

The baseline is [Cycle53](GOAL_CYCLE_53.md), source `2284145b71cf2c54ef178bfd3aaf3bdadc9f5751`, build `cv-dc7dfa06989cefbe`. Both builds ran the actual installed extension against identical fictional local pages. The same script used one warmup and three measured Scans per fixture. Each arm used a separate owned context. Each arm added one financial Scan outside the timing workloads.

The largest image workload improved by **89.67%** in the first pair and **90.03%** in the reversed-order pair. The first pair also recorded two no-image regressions beyond the agreed budget. The reversed-order confirmation did not reproduce them. Their cause remains **UNKNOWN**. Independent source and performance reviews accepted bounded promotion with that uncertainty retained; this is not an unconditional all-controls pass.

Budgets were set before candidate results: the largest workload must improve by at least 50% and 500 ms, with separated measured ranges. No-image and low-contrast controls allow at most 20 ms median increase. These are engineering budgets, not accessibility or human-response thresholds. Tables retain samples in measurement order; displayed values are rounded to one decimal. JSON retains full recorded precision.

### First pair: baseline, then candidate

| Fixture | Baseline samples (ms) | Candidate samples (ms) | Median baseline → candidate (ms) | Range baseline → candidate (ms) | Gate |
| --- | --- | --- | --- | --- | --- |
| 2,000 rows / 0 images | 92.0, 86.8, 82.2 | 88.0, 106.9, 119.3 | 86.8 → 106.9 | 82.2–92.0 → 88.0–119.3 | **FAIL** |
| 2,000 rows / 121 images | 339.5, 317.2, 327.8 | 115.9, 88.4, 90.8 | 327.8 → 90.8 | 317.2–339.5 → 88.4–115.9 | Descriptive |
| 200 image-backed rows / 201 images | 49.6, 43.2, 47.8 | 47.4, 48.5, 46.1 | 47.8 → 47.4 | 43.2–49.6 → 46.1–48.5 | PASS |
| 8,000 rows / 0 images | 359.5, 356.7, 358.1 | 472.4, 370.6, 479.0 | 358.1 → 472.4 | 356.7–359.5 → 370.6–479.0 | **FAIL** |
| 8,000 rows / 401 images | 3904.7, 4260.8, 4011.9 | 414.4, 435.8, 412.1 | 4011.9 → 414.4 | 3904.7–4260.8 → 412.1–435.8 | PASS |

The 2,000-row no-image median increased by **20.1 ms**. The 8,000-row no-image median increased by **114.3 ms**. These failures remain in the evidence.

### One authorized confirmation: candidate, then baseline

| Fixture | Baseline samples (ms) | Candidate samples (ms) | Median baseline → candidate (ms) | Range baseline → candidate (ms) | Gate |
| --- | --- | --- | --- | --- | --- |
| 2,000 rows / 0 images | 92.2, 81.1, 79.7 | 86.1, 81.7, 80.4 | 81.1 → 81.7 | 79.7–92.2 → 80.4–86.1 | PASS |
| 2,000 rows / 121 images | 292.5, 296.5, 296.3 | 88.3, 83.2, 82.0 | 296.3 → 83.2 | 292.5–296.5 → 82.0–88.3 | Descriptive |
| 200 image-backed rows / 201 images | 44.8, 42.7, 40.9 | 46.7, 42.7, 44.9 | 42.7 → 44.9 | 40.9–44.8 → 42.7–46.7 | PASS |
| 8,000 rows / 0 images | 332.2, 350.1, 367.6 | 330.0, 341.5, 348.0 | 350.1 → 341.5 | 332.2–367.6 → 330.0–348.0 | PASS |
| 8,000 rows / 401 images | 3409.0, 3150.4, 3331.0 | 369.6, 327.4, 332.1 | 3331.0 → 332.1 | 3150.4–3409.0 → 327.4–369.6 | PASS |

The reversed-order no-image median changes were **+0.6 ms** and **−8.6 ms**. The image-backed control changed by **+2.2 ms**. This second pair passed its budgets. It does not explain or erase the first result. No further benchmark run sought uniformly green results, and no samples were pooled across pairs.

Each image workload includes an additional overlapping-image control, so 120 and 400 unrelated images produce totals of 121 and 401. The 200-row image-backed control has 201 images. Known white-on-white text retains its 1:1 warning; image-backed white text remains unmeasured rather than declared accessible.

![Actual candidate extension showing Checking on a fictional 8000-row image workload](evidence/cycle57/candidate-checking.png)

## Report and financial safety

All **42 complete report comparisons** passed: 40 timing report pairs and two financial report pairs. Only `report.timestamp` was removed. All other report fields remained equal, including source IDs, finding strings, severity, repair eligibility, limitations, financial entries, flags, totals and repair state. Random document/report tokens and local origins differ between independent contexts; the harness verified their exact per-arm source binding rather than claiming equality across documents.

The financial fixture retained five USD commitments, **$39 due today** and **$29 monthly**. The 9 px $3 fee and 0.5-opacity $4 fee retained low-visibility flags. The readable $24 charge remained unflagged. The white $8 fee above a navy image remained UNKNOWN for contrast, with no numeric contrast warning. UNKNOWN is not a contrast pass. The monthly option stayed checked and default-checked. Full authored financial source mappings also matched.

Each of the four comparison arms recorded 21 Scan requests: **84 Scan requests total, zero Apply, zero Restore and zero Locate**. No financial action ran. All four owned contexts and servers closed without cleanup errors. The loaded baseline payload and current candidate distribution each retained all 25 files unchanged.

![Actual candidate result for a fictional five-charge financial fixture](evidence/cycle57/candidate-financial-result.png)

These are two unmodified actual synthetic-fixture captures. They show the installed candidate, its Checking instruction, and the financial result view. The result capture does not display the totals. They do not show a real customer transaction. Selected captures were visually reviewed. The existing Google AI conversation reviewed the supplied evidence summary and identified no new contradictory claim. Google did not measure or watch these runs; its response is review input, not verification.

## Verification and limits

- Full local verify passed **837 unit/deployment tests**: 490 analyzer, 53 reporting, 265 extension and 29 deployment. Lint, types and build passed.
- **102 web tests**, **35 installed-extension stale-source checks** and **30 installed-extension association checks** passed on the final frozen candidate.
- Independent review accepted contrast source SHA-256 `4d3aa1e97374a28bd313dfdb00be101e6af9e7be3b8a46f0eb34d6e3009d51e1` and test SHA-256 `c4cf0303255074776ed3c77ea253b1b134fdaf356eaa971c5bde7e6cbe964dd6`. Tests cover preserved image UNKNOWN behavior, threshold boundaries, metadata-triggered changes and fresh repair decisions. Review and measured timing remain separate evidence.

The source reported Long Tasks API support but returned no entries. That metric is **UNKNOWN**; empty entries and raw zero maxima do not prove zero blocking. Source timer gaps were observed separately. For the first 8,000-row no-image pair, maximum timer gaps were 368.2, 377.1 and 376.9 ms for baseline, versus 498.7, 375.6 and 478.8 ms for candidate. No GC, JIT, load or scheduling cause was established.

Scan remains synchronous. Observer and wrapper overhead was not subtracted. Warmup screenshots were separate from measured Scan samples. DOM/rAF states and actual warmup captures establish a Checking state, not exact first visible paint, assistive-technology speech or human responsiveness. Fixed synthetic workloads on one machine do not establish field INP, all-site performance, full WCAG AAA compliance or owner-installed behavior. Raw reports, profiles, local identities and traces remain private.
