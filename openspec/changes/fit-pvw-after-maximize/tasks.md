## Implementation

- [x] Observe PVW stage geometry in the document that owns the element.

## Verification

- [x] Windows Chromium resized the independent PVW viewport after maximizing and restoring.
      The checkerboard and frame fit within one CSS pixel before any further pointer activity,
      and the same rehearsal remained loaded.
- [x] The [Linux Playwright job](https://github.com/yasermostafaee/cg/actions/runs/48288582574/job/148249841624)
      passed on `1a8676c4`, including the floating PVW maximize and restore regression.
