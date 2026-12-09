## Implementation

- [x] Reposition an edited step and keep its editor and saved changes associated with it.
- [x] Preserve the schema's duplicate-threshold guard and signed clock contract.

## Verification

- [x] In Chromium, write At zero, one minute after and two minutes after, then
      reopen the dialog and verify the saved order and the three changes.
- [x] Verify duplicate rejection and both post-zero crossings with Hold at zero.
      The two Designer DOM suites passed all 31 tests and the clock driver suite
      passed all 19 tests on Windows with Node 22.
- [ ] Record the carrying Linux Playwright run.
