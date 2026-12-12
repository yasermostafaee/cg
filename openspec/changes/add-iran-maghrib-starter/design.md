## Design

The lower third uses Persian type and a right-to-left lane of six separate city tiles.
The city names and local times are editable text elements above simple matte tiles.
At zero the city's clock switches its artwork to green with the same alpha silhouette. Two authored
Steps changes alternate the city name and displayed hour between their normal colors and amber
`#FFBE43` in sync for three one-second cycles. Both texts stay visible throughout and settle back
to their normal colors. An editable background sits beneath the city lane. The detailed ornament is sized for
the masthead, where a picture field selects one of two palette variants behind the centered title
and season. The 1920 × 1080 canvas remains transparent outside that lane and the masthead for
compositing over programme video. The masthead names Ramadan without displaying a year.

The bundled calculation uses Gregorian dates from February 8 through March 9, 2027, and local
times at UTC+03:30. It stores one compact array of 30 daily times for each of the 31 provincial
capitals. The date range is the calculation's reference period. The source notes record the
calendar, geographic sources and calculation method. Authors can edit the dates and times in
the Repeater rows.

Only a fresh Home clone receives a demonstration schedule. Read the opening instant once,
truncate fractional seconds and derive 31 explicit deadlines at UTC+03:30. Mark the rows **Demo**.
Tabriz and Urmia share the first deadline at 60 seconds. Each subsequent city follows a minute
later, from two minutes for the third city to 30 minutes for the last. Store each deadline's actual
date, including the next day after local midnight. Reopening the editor, previewing, loading a
saved project, importing a workbook and running an export leave the opening clock untouched.

The Maghrib starter uses the calendar's explicit deadline mode. The stored deadline is the
source for the card's local time, At zero Steps and expiry. The exported runtime selects explicit
deadlines on their configured local calendar date. After 30 seconds a reached city starts the
Repeater's authored 500 ms **fade-left** item exit. A Repeater with Item exit set to None replaces the city immediately.
Otherwise the slot is held for its configured exit duration before it refills. Local midnight
can refresh an otherwise empty window. Equal deadlines retain source order. The first two demo
cities each blink for three seconds at the shared instant and exit together after 30 seconds.
The next two eligible cities then take their places.

The live demo uses its stored deadlines. After an author explicitly applies a bundled day,
Designer can rehearse its matching timetable deadlines outside the season.
The rehearsal shifts the effective clock for the preview while displaying the entered
times. The exported output uses the actual local date. Calendar schedules declare runtime
1.3.2, or 1.3.3 for dated overrides and city-key matching. Explicit deadline mode declares runtime
1.3.7. When Designer opens an older recognizable Maghrib project, it enables explicit mode with
the existing timetable and authored deadlines.

The Repeater inspector names the deadline field, the derived time destination and the clock that
drives At zero. In the row manager, **Fill blank deadlines** copies existing timetable values
for the selected date into the empty deadline fields. The author can review those fields before
choosing **Apply rows**. Manual or imported values stay in place. The row manager derives its
read-only time from the actual deadline.

Keep one optional calendar day in the row editor. With **Demo** rows it starts at today in Iran,
otherwise the picker starts empty. Reuse the deadline editor's Jalali, Gregorian and Lunar Hijri
month grid. Selecting or clearing the day changes only the choice. **Move demo to date** shifts
untouched demo deadlines by whole local days while keeping their wall times, seconds and any
overnight offsets. This can move a demonstration beyond the calculation period.

**Update timetable deadlines** copies the chosen day's bundled times into unchanged **Demo** and
**Timetable** rows, marking the resulting deadlines **Timetable**. Preserve manually edited or imported
values. Both this update and **Fill blank deadlines** require a matching date in the bundled data.
An unsupported date supplies no timetable values. Workbook and template export retain the
explicit deadlines, including dates on either side of midnight.

Designer saves the current draft as a sheet with a city column and one native Excel date-and-time
column, using wall time at the configured UTC offset. Blank deadlines leave styled empty cells.
The save action uses the same visual treatment as the adjacent file controls and shows its
existing accessible label. Earlier workbooks with a display-time column can still be imported.
