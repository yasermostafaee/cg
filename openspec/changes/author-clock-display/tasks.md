# Tasks

## 2026-12-12 — Clock presets and delimiters (D-209, FULL lane)

- [x] Record mode-specific presets, delimiter choices and Custom editing in the PRD and active spec.
- [x] Offer presets for wall, countdown and countup, including 12-hour wall formats and the existing total-minute display.
- [x] Allow colon, period, hyphen, slash or space between numeric parts and keep the existing format editable under Custom.
- [x] Verify previously saved formats, minute overflow, meridiem spacing, single-part formats and independence from countdown target precision.
- [x] Check the format and separator in Designer, running Preview and exported output with Chromium.
- [ ] Run the full gate and record the carrying Linux E2E job URL.

## Earlier separator and countup work

- [x] Add compatible optional Clock element fields and Inspector controls.
- [x] Render the formats, separator offsets and countup range on the same engine path.
- [x] Chromium verified the 90-minute display choices, colon styling and export metadata.
- [x] Clock driver tests verified countup start, progression, ceiling and no hold completion.
- [x] Record the carrying Linux E2E. The [Linux Playwright E2E](https://github.com/yasermostafaee/cg/actions/runs/42873144431/job/130029489197) step passed on `c560f8cd`.
- [x] Rename the styling controls to separator spacing and vertical offset and apply both to custom formats using the same saved properties.
- [x] Verify the default colon and custom hyphens in Designer, running Preview and the exported HTML. Windows Playwright clock suite passed 6 tests, and the focused clock unit suites passed 80 tests.
- [x] The carrying [Linux Playwright E2E](https://github.com/yasermostafaee/cg/actions/runs/43012308177/job/130494823472) passed on `349544ee`. It included the custom separator follow-up.
