## Implementation

- [x] Bundle a reproducible 30-day Maghrib timetable for all 31 provincial capitals with sources.
- [x] Support dated calendar values in scheduled Repeaters and preserve the ordinary absolute schedule.
- [x] Author the editable lower third and register the Designer Home card and preview media.
- [x] Redesign the lower third with separate shaped city artwork, matched palettes and a transparent canvas.
- [x] Add an editable background beneath the Repeater on the transparent 1920 × 1080 canvas.

## Verification

- [x] Verify playback through date rollover, missing times, independent card highlights and 30-second refill.
      The focused runtime and schema runs passed 76 and 19 tests respectively.
- [x] Open the Home card and verify the actual design, six fixed local times, rehearsal and export in Chromium.
      The Chromium scenario verified the bundled 31-capital source, the change at zero, the refill and the export floor.
- [x] Verify and capture the revised artwork in Chromium and regenerate both Home previews.
      The exported project contains all four images. Preview verifies the matching city silhouette
      across the colour switch, transparency, fixed local times, 30-second refill and a separate
      choice between the two detailed masthead palettes.
- [x] Derive the city time and countdown from the same Excel cell. Chromium verified the two
      workbook columns, the imported deadline, the unchanged bundled time for a blank deadline,
      the artwork change and expiry. The schema and runtime suites cover saved-starter migration
      and preserving bundled times on other dates.
- [x] Verify the saved Excel sheet contains the 31 native date-and-time values and the selected local day.
      Chromium verified the native cell, format code, Tehran’s sample time, and live playback after
      an edited timestamp. The calendar export and Runtime tests cover the off-season sample.
- [x] Verify the author can trace the deadline through the child countdown, display field and
      At zero changes in Designer, then inspect and export a second bundled day. The Chromium
      run used the actual bound text and clock names, opened Steps and checked the native Excel cells.
- [x] Verify the three-second text blink, optional configured city exit, and scheduled refill in Chromium.
      The browser verified two three-cycle text animations, Settings and Steps, the exiting slot at
      30 seconds, and the replacement at the end of the fade. The Home clip was recaptured.
- [x] Verify the entered deadline and derived hour agree on a different date from the selected timetable date.
      Chromium in UTC showed a December deadline entered as 17:58 while switching between two
      Ramadan defaults. The default-date selector contained only the 30 published timetable dates.
- [x] [Linux Playwright](https://github.com/yasermostafaee/cg/actions/runs/48384841224/job/148592542080) passed on `fcf186f9`.
