## Implementation

- [x] Reposition an edited step and keep its editor and saved changes associated with it.
- [x] Preserve the schema's duplicate-threshold guard and signed clock contract.
- [x] Keep the active Step picture authoritative until the step is left.
- [x] Preserve the authored-hidden background in steps without a Show.
- [x] Add Blink period and alternate-colour authoring, rendering and compatibility metadata.
- [x] Group Changes by element and distinguish the selected step in the sidebar.

## Verification

- [x] In Chromium, write At zero, one minute after and two minutes after, then
      reopen the dialog and verify the saved order and the three changes.
- [x] Verify duplicate rejection and both post-zero crossings with Hold at zero.
      The two Designer DOM suites passed all 31 tests and the clock driver suite
      passed all 19 tests on Windows with Node 22.
- [x] Verify the hidden Rectangle issue with authored Show and opacity-only steps in the compiler suite.
- [x] Verify image changes at zero, base updates and Preview paint across independent Repeater rows.
      The six focused runtime suites passed 124 tests. Chromium verified the uploaded replacement bytes
      and the hidden Rectangle across two rows in Designer Preview.
- [x] Verify legacy Blink, period range, colour targets and the configurable Blink export floor.
- [x] Verify first and alternate phases, a duration ending within a cycle, step exit, layout
      stability, reduced motion and matching Preview/export rendering.
      The shared renderer and scoped timer checks passed. Chromium verified underlying HTML
      and SVG paint, unaffected fill and opacity, and restoration at Stop and reduced motion.
- [x] In Chromium, verify one heading per changed element, editing and deleting individual
      changes, adding and filtering changes and the selected state of the sidebar.
      The Maghrib step grouped four changes into three rows. Chromium verified the controls
      and Preview paint, and the focused Designer tests covered adding, moving and filtering
      individual properties.
- [x] [Linux Playwright](https://github.com/yasermostafaee/cg/actions/runs/48384841224/job/148592542080) passed on `fcf186f9`.
