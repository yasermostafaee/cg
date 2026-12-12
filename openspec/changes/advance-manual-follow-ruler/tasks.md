## Implementation

- [x] 1.1 Review the automatic Hold case against B-377, B-380 and B-482.
- [x] 1.2 Align the Rehearse cursor with the automatic Manual Freeze entrance.
- [x] 1.3 Check 25 fps frame math, the decoded video, the ruler and Stop. The 25 fps browser fixture first jumped to frame 66 in 138 ms and now traverses the 2.64 s entrance, freezes and plays its exit. The 271-frame case reaches 218 at 8.72 s.
- [ ] 1.4 Record the Linux E2E step when available.
- [x] 1.5 Reproduced Static Follow, Crawl and Sequence (frame 75 in about 120 ms) and exit-only title trims skipping the entrance. Covered all six rates, both timer origins, early Stop, repeated exit reports, Ping-pong and explicit or derived loop seams. Synchronized B-490 virtual time with runtime Play and Stop events without changing its assertions. All 67 Chromium cases and 87 focused checks passed. Repeated the derived Hold loop three times on the combined build.
