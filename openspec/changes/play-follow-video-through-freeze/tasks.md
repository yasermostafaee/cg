## Implementation

- [x] 1.1 Record B-482 and reproduce the jump with the 50 fps 542-frame lower third.
- [x] 1.2 Coordinate the video and frame sweep while retaining the Hold cue and end anchor. Preserve warmed video exit visibility and resume positioning on a ruler seek.
- [x] 1.3 Check the decoded picture and cursor through the middle, Freeze and exit. Scrub after both Manual and Auto-out. 121 focused runtime tests and 20 Chromium cases passed, including visibility during the exit and the paused positions on two ruler seeks.
- [x] 1.4 Linux Playwright `E2E` passed on [`dfaa1933`](https://github.com/yasermostafaee/cg/actions/runs/49030040899/job/150819961970).
