## Implementation

- [x] 1.1 Review the automatic Hold case against B-377, B-380 and B-482.
- [x] 1.2 Align the Rehearse cursor with the automatic Manual Freeze entrance.
- [x] 1.3 Check 25 fps frame math, the decoded video, the ruler and Stop. The 25 fps browser fixture first jumped to frame 66 in 138 ms and now traverses the 2.64 s entrance, freezes and plays its exit. The 271-frame case reaches 218 at 8.72 s.
- [x] 1.4 Linux Playwright `E2E` passed on [`dfaa1933`](https://github.com/yasermostafaee/cg/actions/runs/49030040899/job/150819961970).
- [x] 1.6 Verify the handoff from a mixed Hold loop to a terminal scrub (B-381). The test measured frame zero's X of 200 before the iframe painted the terminal X of 1300. Added checks for frame 100 and its rendered X before measuring the hit target. All five isolated repeats, 13 loop tests and 83 Chromium checks against the served build passed. Applied P-038 to the suite timeout on Linux run 49016182310, which left 33 cases unrun.
- [x] 1.5 Reproduced Static Follow, Crawl and Sequence (frame 75 in about 120 ms) and exit-only title trims skipping the entrance. Covered all six rates, both timer origins, early Stop, repeated exit reports, Ping-pong and explicit or derived loop seams. Synchronized B-490 virtual time with runtime Play and Stop events without changing its assertions. All 67 Chromium cases and 87 focused checks passed. Repeated the derived Hold loop three times on the combined build.
