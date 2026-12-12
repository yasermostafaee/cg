## Implementation

- [x] 1.1 Review D-128, the thumbnail change and the Inspector timing report.
- [x] 1.2 Reserve the poster dimensions while the media changes frames.
- [x] 1.3 Check video geometry with and without decoded metadata in Chromium. The Inspector initially lacked a fixed source ratio during metadata loss. All 12 Chromium and 29 focused checks passed with the reserved dimensions, including the poster and Follow controls.
- [ ] 1.4 Record the Linux E2E step when available.
