## Implementation

- [x] 1.1 Record D-228 and review B-431, D-176 and the existing delay mapping.
- [x] 1.2 Preserve the legacy frame path and implement precise millisecond authoring, rendering and compatibility.
- [x] 1.3 Verify the Inspector, saved delay, old frame conversion, scrub and visible closing segment. The 607 ms scrub case failed before the driver change. All 38 schema, 149 runtime, 87 Designer and 22 Chromium checks passed, including conversion of an old 30-frame delay, a 307 ms VCG round-trip and exact positioning 13 ms into the tail at 620 ms.
- [x] 1.4 Linux Playwright `E2E` passed on [`dfaa1933`](https://github.com/yasermostafaee/cg/actions/runs/49030040899/job/150819961970).
