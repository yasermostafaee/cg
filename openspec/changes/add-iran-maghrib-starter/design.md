## Design

The lower third uses Persian type and a right-to-left lane of six separate city tiles.
The city names and local times are editable text elements above simple matte tiles.
At zero a concealed clock switches that city's artwork to a different palette with the same alpha
silhouette. Two visible Steps changes blink the city name and the displayed hour for three seconds.
Both texts remain steady afterwards. An editable background sits beneath the city lane. The detailed ornament is sized for
the masthead, where a picture field selects one of two palette variants behind the centered title
and season. The 1920 × 1080 canvas remains transparent outside that lane and the masthead for
compositing over programme video. The masthead names Ramadan without displaying a year.

The bundle uses Gregorian dates from February 8 through March 9, 2027, as listed in the Iranian
1405 calendar, and local times at UTC+03:30. The timetable stores one compact array of 30 daily
times for each of the 31 provincial capitals. It ships offline and selects the local calendar day
during playback. The data notes record geographic sources and the calculation method.

The existing absolute-date Repeater schedule retains its behavior. A dated calendar resolves each
row's daily minutes to an absolute deadline and assigns the displayed time separately. After 30
seconds a reached city starts the Repeater's authored item exit. A Repeater with Item exit set
to None replaces the city immediately. Otherwise the slot is held for its configured exit
duration before it refills. Local midnight can refresh an otherwise empty window.

Designer author mode can rehearse the first available day when the season is inactive. The
exported output uses the actual date and keeps cards empty outside the published schedule.
Calendar schedules declare runtime 1.3.2, or 1.3.3 for dated overrides and city-key matching.
The Maghrib starter declares 1.3.4 for finite blink and item exit at expiry.
Designer generates a sheet with a city column and one native Excel date-and-time column. It
writes the current Iran date's published deadlines, or the first date with bundled data when the
season is inactive. Explicit overrides retain their wall time at the configured UTC offset, and
missing times leave a styled empty cell. Importing the sheet without any changed deadlines keeps
the bundled timing and sample rehearsal. The local time on air comes from that same deadline. A workbook from before this change may still include the old
display-time column.

The Repeater inspector names the deadline field, the derived time destination and the clock that
drives At zero so an author can inspect the starter's binding and rules. The row manager previews
the resulting time and its source for any timetable date. It uses that date for newly saved
workbooks and preserves any manually authored deadline. The derived hours are authored read-only
and do not add a separate Excel column.
