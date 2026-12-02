# Restricted-page recovery

When Chrome rejects scripting with the recognized `extensions gallery` message, ClearView now explains that the browser cannot check that page. It directs the user to a regular webpage and its ClearView toolbar icon. The previous message asked the user to wait and retry the same page.

This is a specific error-message branch. Temporary permission recovery, tab binding, scan initiation, financial opt-in and repair authority are unchanged. A regression covers the rejection, absence of page commands or report authority, an unbound page switch without automatic scanning, and an explicit successful scan with financial proposals still off. The existing temporary-permission case remains a control.

The baseline failed only the intended copy assertion. The candidate passed 1,062 tests, lint, type checks and build/package verification. Tests ran with one Vitest worker after the default parallel analyzer run exceeded the unchanged owned-process memory cap. The serial verification command exited0. Its wrapper then failed because it incorrectly listed the generated extension ZIP as immutable input. Independent reconciliation found only that expected output changed; all215 other bindings remained exact. The25 archive entries match the built extension. The original failure receipts remain preserved.

See [candidate evidence](evidence/goal-cycle-103/verified-candidate.json). These are controlled component tests and local artifact checks. They do not establish the current native Chrome error wording, human comprehension, screen-reader speech or full accessibility conformance. Exact-commit CI and public release checks are separate.
