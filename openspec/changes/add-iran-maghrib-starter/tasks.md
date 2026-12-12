## Implementation

- [x] Bundle a reproducible 30-day Maghrib timetable for all 31 provincial capitals with sources.
- [x] Support dated calendar values in scheduled Repeaters and preserve the ordinary absolute schedule.
- [x] Author the editable lower third and register the Designer Home card and preview media.
- [x] Redesign the lower third with separate shaped city artwork, matched palettes and a transparent canvas.
- [x] Add an editable background beneath the Repeater on the transparent 1920 × 1080 canvas.
- [x] Populate the starter's editable deadline cells and make copying timetable values into blank cells an explicit action.
- [x] Give the Excel save action a recognizable save icon with the same treatment as its neighboring actions.

## Verification

- [x] Verify playback through date rollover, missing times, independent card highlights and 30-second refill.
      The focused runtime and schema runs passed 76 and 19 tests respectively.
- [x] Open a fresh Home starter and verify that the 31 editable deadline cells are populated for
      February 8, 2027. Verify six fixed local times and rehearsal in Chromium, then check the
      explicit deadline export floor.
- [x] Verify and capture the revised artwork in Chromium and regenerate both Home previews.
      The exported project contains all four images. Preview verifies the matching city silhouette
      across the colour switch, transparency, fixed local times, 30-second refill and a separate
      choice between the two detailed masthead palettes.
- [x] Derive the city time and countdown from the same Excel cell. Verify that blank imported
      deadlines have no derived time and are skipped in explicit deadline playback.
- [x] Verify that Save and connect writes the draft's native date-and-time cells in Tehran wall
      time and preserves blank cells and existing deadlines. Check the current save icon and tooltip.
- [x] Verify the author can trace the deadline through the child countdown, display field and
      At zero changes in Designer. Use **Fill blank deadlines** for a second bundled day, then
      confirm the actual fields update while existing manual and workbook values are preserved.
- [x] Choose a different date and verify that **Update timetable deadlines** changes only
      **Timetable** rows that still match their copied deadline.
- [x] Verify the three-second text blink, optional configured city exit, and scheduled refill in Chromium.
      The browser verified two three-cycle text animations, Settings and Steps, the exiting slot at
      30 seconds, and the replacement at the end of the fade. The Home clip was recaptured.
- [ ] Verify an older Maghrib project opens with its saved values. Confirm the editor derives the
      hour from the row's deadline even when a different timetable date is selected.
- [ ] Record the Linux Playwright run for the explicit deadline changes. The preceding
      [Linux Playwright run](https://github.com/yasermostafaee/cg/actions/runs/48384841224/job/148592542080)
      passed on `fcf186f9` before explicit deadline scheduling.
