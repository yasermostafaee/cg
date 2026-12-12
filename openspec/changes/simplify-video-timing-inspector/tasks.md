## Implementation

- [x] 1.1 Review D-176, D-128 and the owner's decision to remove manual Video controls.
- [x] 1.2 Remove the Video editor and preserve stored timing, Attach and Detach.
- [x] 1.3 Check the unmarked, saved, detach and Follow paths in DOM and Chromium. The legacy-clip test caught the manual editor before removal. All 29 focused checks and 16 Chromium cases passed, including absence of Clear, old timing, detach and re-attach, and VCG export.
- [ ] 1.4 Record the Linux E2E step when available.
