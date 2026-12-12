## 1. Implementation

- [x] 1.1 Add Loop cycle direction to the schema and Designer controls, with a default of Forward
      and runtime capability 1.3.6 for active Ping-pong.
- [x] 1.2 Use the existing once frame clock for the return and retain the forward lifecycle,
      repeat count, gap, pause, Stop and content re-arm rules.

## 2. Verification

- [x] 2.1 Verify descending frames, the forward-pass count, one-pass playback, the end gap,
      pause and resume, Stop and media re-arm timing in focused runtime tests.
- [x] 2.2 Verify Designer direction authoring and actual reverse motion in the packaged VCG and
      single-file HTML pipelines.
      Chromium loaded both exports and measured forward, return, second forward, and final exit.
- [x] 2.3 [Linux Playwright](https://github.com/yasermostafaee/cg/actions/runs/48384841224/job/148592542080) passed on `fcf186f9`.
