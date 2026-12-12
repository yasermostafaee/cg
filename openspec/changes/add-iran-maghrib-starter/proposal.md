## Why

The existing countdown starter demonstrates one city's countdown. A Ramadan production needs an editable graphic with fixed Maghrib times for Iran's provincial capitals and the next group of cities on air.

## What Changes

- Add a Persian Maghrib lower-third to the Designer Home gallery.
- Bundle a dated Ramadan 1448 timetable and use the scheduled Repeater to highlight and replace city cards.
- Initialize a fresh Home project once with visible **Demo** deadlines on whole minutes in Iran. The first pair arrive at the start of the next minute, followed by one city per minute. Preserve seconds in saved projects, manual entries and imported rows.
- Start live playback with each tile in its current state. Omit expired tiles and show the remaining highlight and retention time for recent arrivals.
- Turn each arriving tile green, alternate its name and time between their normal colors and amber for three seconds, and start a half-second leftward fade after 30 seconds.
- Offer a clearable single-day calendar for moving demo dates, copying bundled times into unchanged demo or timetable rows, or filling blank deadlines. Selecting a day alone preserves every deadline.
- Save the explicit dates and times in the project, Excel and template export. Retain Designer rehearsal of an explicitly chosen timetable outside its season and require a compatible runtime for on-air calendar playback.

## Capabilities

### New Capabilities

- None. This change extends the Designer gallery and scheduled Repeater.

### Modified Capabilities

- `designer-shell`
- `designer-repeater-element`

## Impact

- Starter templates, Designer Home, template runtime and export compatibility.
- Published timetable data and source attribution.
