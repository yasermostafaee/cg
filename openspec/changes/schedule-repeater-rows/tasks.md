## Implementation

- [x] Author the schedule in the Repeater inspector and persist it in the scene.
- [x] Select scheduled rows and apply each target to its own countdown during playback.
- [x] Preserve the full workbook and require a compatible runtime at export.

## Verification

- [x] Verify a workbook-backed 30-row schedule, the zero change, expiry and refill.
      Chromium covered selecting and reloading the workbook, retaining it after a bad
      replacement, observing the background color at zero, and refilling the window.
- [x] Verify eligible-row selection, existing Repeater playback and the export floor.
      The runtime and schema suites passed. Chromium also unpacked the exported
      template and verified the runtime floor, all 30 rows, and the schedule options.
- [ ] Record the carrying Linux Playwright job.
