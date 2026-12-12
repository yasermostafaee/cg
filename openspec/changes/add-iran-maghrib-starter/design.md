## Design

The lower third uses Persian type and a right-to-left lane of six separate city tiles.
The city names and local times are editable text elements above simple matte tiles.
At zero a concealed clock switches that city's artwork to a different palette with the same alpha
silhouette. Two visible Steps changes blink the city name and the displayed hour for three seconds.
Both texts remain steady afterwards. An editable background sits beneath the city lane. The detailed ornament is sized for
the masthead, where a picture field selects one of two palette variants behind the centered title
and season. The 1920 × 1080 canvas remains transparent outside that lane and the masthead for
compositing over programme video. The masthead names Ramadan without displaying a year.

The bundled calculation uses Gregorian dates from February 8 through March 9, 2027, and local
times at UTC+03:30. It stores one compact array of 30 daily times for each of the 31 provincial
capitals. The date range is the calculation's reference period. The source notes record the
calendar, geographic sources and calculation method. Authors can edit the dates and times in
the Repeater rows.

The Maghrib starter uses the calendar's explicit deadline mode and seeds each editable row with
a deadline for the first bundled day, February 8, 2027. The entered or imported deadline is the
source for the card's local time, At zero Steps and expiry. The exported runtime selects explicit
deadlines on their configured local calendar date. After 30 seconds a reached city starts the
Repeater's authored item exit. A Repeater with Item exit set to None replaces the city immediately.
Otherwise the slot is held for its configured exit duration before it refills. Local midnight
can refresh an otherwise empty window.

Designer author mode can rehearse a sample day whose explicit deadlines match the bundled
timetable. The rehearsal shifts the effective clock for the preview while displaying the entered
times. The exported output uses the actual local date. Calendar schedules declare runtime
1.3.2, or 1.3.3 for dated overrides and city-key matching. Explicit deadline mode declares runtime
1.3.7. When Designer opens an older recognizable Maghrib project, it enables explicit mode with
the existing timetable and authored deadlines.

The Repeater inspector names the deadline field, the derived time destination and the clock that
drives At zero. In the row manager, **Fill blank deadlines** copies existing timetable values
for the selected date into the empty deadline fields. The author can review those fields before
choosing **Apply rows**. Manual or imported values stay in place. The row manager derives its
read-only time from the actual deadline.

**Update timetable deadlines** applies the selected day to draft rows visibly marked **Timetable**
whose deadline still equals the copied value. The date selection waits for a fill or update
action. Author edits and imported workbook rows use their own values.

Designer saves the current draft as a sheet with a city column and one native Excel date-and-time
column, using wall time at the configured UTC offset. Blank deadlines leave styled empty cells.
The save action uses the same visual treatment as the adjacent file controls and shows its
existing accessible label. Earlier workbooks with a display-time column can still be imported.
