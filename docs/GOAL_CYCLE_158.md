# Return to installation instructions

Activating **Get extension** or **Installation & help** while the installation page is already open now returns keyboard focus to its heading. Previously, focus stayed on the navigation button. At a 375px viewport, the footer action left the heading more than 2,600px above the viewport.

The fix preserves the mounted guide, pending clipboard feedback, download details, URL and history. Opening the guide from another view still uses its existing initial focus behavior.

Two new component regressions failed against the original code and passed after the fix. The seven clipboard tests still passed. Full local verification passed: 1,118 workspace tests, 29 deployment tests, lint, TypeScript and builds. The existing browser navigation regression now activates both same-view controls with Enter and checks heading focus.

Native Chrome checks at 375px and 1440px confirmed that the heading returns into view with its 3px focus outline. Repeated activation preserved heading identity, history and URL. The 375px check also confirmed no new download-metadata request. A controlled pending clipboard operation survived same-view navigation and completed without moving focus away from the heading. Back and Forward focused the destination heading. No warning or error console messages were observed in this local check.

These checks do not verify screen-reader speech or operating-system clipboard behavior. They do not establish overall WCAG conformance.
