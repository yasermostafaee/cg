## Implementation

- [x] 1.1 Review D-032, D-026 and the owner's confirmation that moving the layer and trimming its start both shift internal keyframes.
- [x] 1.2 Implement per-instance opt-in, local evaluation, export compatibility and selection.
- [x] 1.3 Check playback, scrub, sibling isolation and the 19 through 29 example. All eight new runtime cases failed before implementation. Passed 140 runtime, 25 schema, 87 Designer and 11 Chromium checks. Verified authored exits, two staggered entrances, exact frame boundaries and the 25 fps sample at parent frames 19, 29, 40 and 50 in playback and scrub.
- [x] 1.4 Linux Playwright `E2E` passed on [`dfaa1933`](https://github.com/yasermostafaee/cg/actions/runs/49030040899/job/150819961970).
