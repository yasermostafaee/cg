## Implementation

- [x] 1.1 Register D-226 and review D-187, D-189, D-223, B-032 and timing ownership.
- [x] 1.2 Share the origin and phase plan across schema, runtime, media and Designer.
- [x] 1.3 Verify exact boundaries, pause, Stop, timed fallback, real media and export. Eight timing cases failed before the change. All 186 focused runtime tests, 23 schema tests, 53 Designer checks and 31 Chromium tests passed, including a real Follow clip both with and without a separate Hold marker, VCG playback and single-file export.
- [x] 1.4 Verify the D-186 Follow Lottie at the old 2000 ms checkpoint and the new 2400 ms completion. All 25 focused tests passed.
- [x] 1.5 Linux Playwright `E2E` passed on [`dfaa1933`](https://github.com/yasermostafaee/cg/actions/runs/49030040899/job/150819961970).
- [x] 1.6 Apply the owner's two-choice revision and verify the shared Outro start default, saved choices and Loop middle timing. All 23 schema and 54 Designer tests and the nine targeted runtime suites passed. Chromium passed 33 cases plus three reruns of the Lottie exit. Frame sampling showed the exit between 939 and 1666 ms, inside the old polling gap. Added a 20 ms cadence and a second movement assertion.
