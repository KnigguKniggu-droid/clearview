# Installation copy recovery

The installation page now acknowledges a pending **Copy Chrome address** request. Repeated activation cannot start overlapping writes. If the browser does not respond within five seconds, ClearView offers the manual address and lets the user retry. A late completion cannot overwrite a newer attempt's status. Closing the installation page clears the feedback timer.

The button remains keyboard-focusable while busy. Its accessible state reports that the action is unavailable until the attempt finishes. The clipboard payload remains exactly `chrome://extensions`. A confirmed copy does not imply that the extension is installed.

Verification: seven focused component cases passed after five failing baseline cases. The full local verification gate passed: 1,116 workspace tests, 29 deployment tests, lint, TypeScript and builds. Native Chrome checks at 375, 768 and 1440 CSS pixels used keyboard activation and controlled clipboard promises. Pending, timeout, rejection, retry and stale-result handling preserved focus. The button retained a 44px height and 3px focus outline; observed status text did not overflow. Navigation away and back discarded the old completion.

The controlled browser checks do not verify the operating system clipboard permission prompt or screen-reader speech. A saved-report import/export source audit found no new reproducible defect and made no change to that flow.
