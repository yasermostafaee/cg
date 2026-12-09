## Implementation

- [x] Reposition an edited step and keep its editor and saved changes associated with it.
- [x] Preserve the schema's duplicate-threshold guard and signed clock contract.
- [x] Keep the active Step picture authoritative until the step is left.
- [x] Preserve the authored-hidden background in steps without a Show.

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
- [ ] Record the carrying Linux Playwright run.
