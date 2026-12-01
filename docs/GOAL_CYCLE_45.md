# Cycle 45 — bounded public-site extension checks

One run of the existing public-site harness tested `cv-b7ccd4161985d657` in an owned isolated Chromium profile. Five sites passed their applicable checks. Best Buy was not scanned, so the overall result is **INCOMPLETE**, exit 1. Finding counts are detector observations, not certified accessibility violations. [Sanitized receipt](evidence/cycle45/public-sites.json)

| Public page | Result | Possible findings | Locate |
|---|---|---:|---|
| [NHS](https://www.nhs.uk/) | PASS | 0 | No source control available |
| [GOV.UK](https://www.gov.uk/) | PASS | 1 | PASS |
| [Best Buy](https://www.bestbuy.com/) | UNAVAILABLE at navigation readiness | UNKNOWN | Not attempted |
| [Wikipedia: Web accessibility](https://en.wikipedia.org/wiki/Web_accessibility) | PASS | 17 | PASS |
| [W3C BAD after](https://www.w3.org/WAI/demos/bad/after/home.html) | PASS | 0 | No source control available |
| [W3C BAD before](https://www.w3.org/WAI/demos/bad/before/home.html) | PASS | 43 | PASS |

Best Buy exceeded the 30-second wait for `DOMContentLoaded`. Its saved screenshot showed a rendered storefront, but the harness never dispatched Scan. This does not prove that the service was blocked or unavailable, or that the extension failed. The readiness cause remains unknown. No retry or relaxed readiness check was used.

Wikipedia's 17 findings include six unnamed-control warnings that remain **unclassified**. Locate succeeded in this run. Cycle41 observed 103 findings, including 92 unnamed-control warnings, and a stale Locate response whose source delta was not isolated. Public DOM content was not held identical between runs. The count change does not establish 86 individually confirmed fixes or prove that the earlier stale rejection was wrong. The two extracted amount mentions remained outside the identified current-charge totals.

Only **five Scan and three Locate requests** ran. Each URL had one navigation attempt. The runner used the actual installed worker, toolbar action, and docked panel, and checked source/report identity and rendered highlighting where Locate applied. It made no Apply, Restore, transaction, permission, or owner-profile change. All **25 distribution files remained unchanged**. The owned context closed without a recorded close error.

Controlled naming, form-label, and source-freshness evidence is recorded in [Cycle43](GOAL_CYCLE_43.md). Controlled editable-text evidence is recorded in [Cycle44](GOAL_CYCLE_44.md). Those fixtures establish bounded fixes; this public-site run does not establish full AccName/WCAG AAA compliance, privacy certification, operation in the user's installed browser, or assistive-technology speech behavior. Raw reports, source excerpts, local identifiers, profiles, and images are excluded from this public summary.
