## Implementation

- [x] Bundle a reproducible 30-day Maghrib timetable for all 31 provincial capitals with sources.
- [x] Support dated calendar values in scheduled Repeaters and preserve the ordinary absolute schedule.
- [x] Author the editable lower third and register the Designer Home card and preview media.

## Verification

- [x] Verify playback through date rollover, missing times, independent card highlights and 30-second refill.
      The focused runtime and schema runs passed 76 and 19 tests respectively.
- [x] Open the Home card and verify the actual design, six fixed local times, rehearsal and export in Chromium.
      The Chromium scenario verified the bundled 31-capital source, the change at zero, the refill and the export floor.
- [ ] Record the carrying Linux Playwright job.
