## Implementation

- [x] 1.1 Record B-486 and review D-060, D-046 and the relevant interaction paths.
- [x] 1.2 Disable Text Wrap and explicit size controls for Auto text and suppress its size keyframe affordances.
- [x] 1.3 Verify the regression in Chromium and check existing canvas and Inspector coverage. Chromium first reproduced Text Wrap remaining enabled. All 14 Chromium checks and 87 focused tests then passed, with typecheck and lint.
- [x] 1.4 Linux Playwright `E2E` passed on [`dfaa1933`](https://github.com/yasermostafaee/cg/actions/runs/49030040899/job/150819961970).
