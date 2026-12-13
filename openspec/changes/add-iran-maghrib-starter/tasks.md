## Implementation

- [x] Generate editable **Demo** deadlines once per fresh Home clone on whole minutes starting at the next minute in Iran. Preserve full dates and any seconds in saved projects, manual entries and imported rows.
- [x] Resolve the first live frame from the current clock and stored deadlines. Omit expired tiles and preserve elapsed blink and retention time.
- [x] Provide the clearable single-day calendar in the three supported calendars, starting at today in Iran for demo rows and empty otherwise.
- [x] Author the green arrival with three one-second cycles between the normal and amber `#FFBE43` text colors and a 500 ms **fade-left** exit after 30 seconds.
- [x] Move unchanged demo dates with overnight offsets and support explicit timetable updates for unchanged **Demo** and **Timetable** rows.
- [x] Bundle a reproducible 30-day Maghrib timetable for all 31 provincial capitals with sources.
- [x] Support dated calendar values in scheduled Repeaters and preserve the ordinary absolute schedule.
- [x] Author the editable lower third and register the Designer Home card and preview media.
- [x] Redesign the lower third with separate shaped city artwork, matched palettes and a transparent canvas.
- [x] Add an editable background beneath the Repeater on the transparent 1920 × 1080 canvas.
- [x] Keep **Fill blank deadlines** explicit and restrict both timetable actions to bundled days.
- [x] Give the Excel save action a recognizable save icon with the same treatment as its neighboring actions.

## Verification

- [x] Verify both initial picker states, all three calendars, dismissing, selecting and clearing a day without changing rows or workbook values.
- [x] Verify Tabriz and Urmia share the start of the next minute in source order, blink for three seconds and begin exiting together after 30 seconds. Check both replacements.
- [x] Start live playback one, ten and 30 seconds after the shared deadline. Check the first frame, remaining blink, original exit deadline and omission of expired tiles.
- [x] Verify demo dates on both sides of local midnight, moving only unchanged demo rows, preserving seconds and overnight offsets, and retaining the full deadlines in saved projects, workbooks and exports.
- [x] Verify playback through date rollover, missing times, independent card highlights and 30-second refill.
      The focused runtime and schema runs passed 76 and 19 tests respectively.
- [x] Verify all 31 **Demo** deadlines from a single opening time within a minute and exactly on a minute boundary. Check that seconds and milliseconds are zero, the last deadline is 30 minutes from the start of the opening minute, and the lane shows six fixed local times. Check reopening, midnight rollover, preservation of manual and imported seconds and the explicit deadline export floor.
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
- [x] Verify **Update timetable deadlines** copies only a supported day's times into untouched **Demo** and **Timetable** rows, keeping manual and imported values. Check that unsupported dates supply no times.
- [x] Verify rehearsal outside the season after applying a bundled day and actual local dates on exported playback.
- [x] Verify in Chromium that both captions stay visible through the three amber color cycles. Check the 500 ms **fade-left** exit after 30 seconds, refill on completion and immediate refill with **None**.
- [x] Verify an older Maghrib project opens with its saved values. Confirm the editor derives the
      hour from the row's deadline even when a different timetable date is selected.
- [x] Record the Linux Playwright run for the explicit deadline changes.
      [Linux Playwright](https://github.com/yasermostafaee/cg/actions/runs/49051243708/job/150880639274)
      passed on `a0b5bd75`. The late Play case during retention passed on its first retry.
      The [earlier run](https://github.com/yasermostafaee/cg/actions/runs/48384841224/job/148592542080)
      on `fcf186f9` predates explicit deadline scheduling.
- [x] Synchronize late Play and replay with the preview iframe before advancing the paused
      test clock. Preserve the 64 ms sample, both visible captions and the original deadlines.
      In Windows Chromium the retention case passed 15 consecutive trials with this
      synchronization. All four starter scenarios then passed with retries disabled.
