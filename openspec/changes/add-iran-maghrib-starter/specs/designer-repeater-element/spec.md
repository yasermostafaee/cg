## ADDED Requirements

### Requirement: A scheduled Repeater can resolve a dated timetable

A scheduled Repeater SHALL support per-item minutes for a list of consecutive calendar dates
at the configured UTC offset. The Maghrib starter SHALL use explicit deadline scheduling with
this timetable. For each scheduled row the Repeater SHALL expose the fixed local time as a row
value, run the row's At zero changes at the resolved instant and remove the row after its
configured retention. Ties SHALL retain source order. The schedule SHALL omit missing times
while retaining their source items.

The editor SHALL distinguish **Demo** deadlines from **Timetable** deadlines and preserve manually edited and imported deadlines when applying a schedule. Demo dates and timetable values SHALL be stored as explicit deadlines. Selecting a day SHALL leave those values unchanged until an explicit action.

The Maghrib starter SHALL switch each arriving city to its green artwork at zero. Its name and displayed time SHALL each alternate between their normal color and bright amber `#FFBE43` in sync for three seconds with a one-second period. Both texts SHALL stay visible throughout and return to their normal colors. The authored **Item exit** SHALL be **fade-left** lasting 500 ms after 30 seconds of retention.

At the first frame of live playback the scheduled Repeater SHALL evaluate eligibility, arrival artwork, blink phase and retention against the stored deadlines and current clock. Play SHALL never restart the blink or the retention period.

#### Scenario: Start playback after a shared deadline

- **GIVEN** Tabriz and Urmia both have a stored deadline of 17:43:00 in Iran
- **WHEN** live playback starts at 17:43:01
- **THEN** both tiles are green immediately and their synchronized color change has two seconds remaining
- **WHEN** live playback starts at 17:43:10
- **THEN** both tiles are green with steady captions on the first frame and have 20 seconds left before exit
- **WHEN** live playback starts at or after 17:43:30
- **THEN** the first frame omits both expired tiles and displays eligible successors without replaying the arrivals or exits

#### Scenario: Highlight two cities together and refill both places

- **WHEN** Tabriz and Urmia reach their shared demo deadline with two successors available beyond the visible lane
- **THEN** both stay in source order, switch to green artwork and blink their city names and times together for three one-second color cycles between normal and `#FFBE43` without hiding either text
- **AND** both remain steady until 30 seconds after their deadline
- **THEN** both begin the authored 500 ms **fade-left** exit at that instant or leave immediately when the author selects **None**
- **AND** two eligible successors fill the freed places in schedule order

#### Scenario: Highlight and replace a card after 30 seconds

- **WHEN** a visible timetable item reaches its scheduled minute
- **THEN** its At zero changes switch the artwork to green and alternate the city name and fixed hour between their normal colors and `#FFBE43` together for three seconds at a one-second period
- **AND** neither text disappears during the blink
- **AND** both texts then remain steady while the card remains visible
- **AND WHEN** 30 seconds have passed for a schedule configured to retain it for 30 seconds
- **THEN** its configured Item exit starts, or it leaves immediately when Item exit is None
- **AND** the slot fills with the next eligible item upon removal

#### Scenario: Schedule an explicit deadline for its local date

- **WHEN** the Maghrib Repeater runs on the current local date at its configured UTC offset
- **THEN** rows with an explicit deadline on that date are eligible for scheduling
- **AND** rows with blank deadlines remain unscheduled even if the bundled timetable supplies a time
- **WHEN** the local date changes
- **THEN** eligibility follows the new local date without reloading the scene
- **AND** a reached deadline remains eligible until its configured retention expires, even across midnight

#### Scenario: Preview a sample day without airing it

- **WHEN** Designer rehearses outside the timetable's date range after the author explicitly applies a bundled day
- **THEN** it rehearses the authored deadlines for the sample day and displays their local times
- **AND** rows with blank deadlines remain unscheduled
- **AND** the exported output still uses the actual local date

#### Scenario: Apply a one-day Excel deadline without losing the timetable

- **WHEN** a calendar Repeater configured with a row key receives updated workbook rows
- **THEN** existing timetable values are retained using stable row identity or an unambiguous
  matching key, even if the workbook rows were reordered
- **AND** an explicit deadline is used on its local calendar date, with an offset-free Excel
  date and time interpreted at the timetable's configured offset
- **AND** the same deadline drives the displayed local time, At zero, the retention period
  and removal, even when it falls outside the bundled range
- **AND** an expired deadline leaves the row ineligible on that date
- **AND** playback uses the currently entered deadlines, including ones different from the bundled times

#### Scenario: Save the current city timetable as an editable workbook

- **WHEN** Designer saves and connects a workbook for the Maghrib calendar
- **THEN** it includes the city and a single native Excel date-and-time cell per city, using the
  deadlines shown in the current draft
- **AND** the date-and-time column has an explicit calendar and clock format, including empty cells
  where no deadline is known
- **AND** an authored override is saved in the timetable’s local wall time
- **AND** the save control uses a save icon with the same visual treatment as nearby file actions
- **AND** reloading the workbook restores its explicit deadline cells and keeps saved blanks empty

#### Scenario: Inspect how a row's deadline becomes the displayed time

- **WHEN** an author selects the calendar Repeater or opens its row data
- **THEN** Designer identifies the deadline field and the destination field using the child template's labels
- **AND** the Repeater inspector identifies the clock that receives that deadline and exposes its At zero steps
- **AND** deadline entry and display use the calendar Repeater's configured UTC offset in every browser timezone
- **AND** the row editor shows the hour from any entered deadline even when its date differs from
  the selected timetable date, and identifies the deadline’s date beside the derived hour
- **AND** rows with empty deadlines show an empty derived time

#### Scenario: Populate missing deadlines from the timetable

- **WHEN** the author picks a timetable date and selects **Fill blank deadlines**
- **THEN** temporary row edits receive the matching date and time for each blank deadline with a
  timetable entry
- **AND** manual or imported deadlines are preserved
- **AND** the author can inspect the resulting deadline and derived hour before choosing **Apply rows**

#### Scenario: Choose a single day without changing deadlines

- **WHEN** the author opens or reopens the explicit schedule editor
- **THEN** the date picker initially shows today in Iran when the rows include **Demo** deadlines
- **AND** otherwise it offers **Choose date…** with no selected date
- **AND** the existing deadlines, their derived times and the saved workbook remain independent of this selection
- **WHEN** the author opens the calendar
- **THEN** one month is shown with day buttons, previous and next month navigation and a choice of Jalali, Gregorian or Lunar Hijri
- **AND** dismissing the calendar without choosing a day preserves the prior selection
- **WHEN** the author picks one day
- **THEN** the picker closes and shows the chosen local calendar day
- **AND** the author can clear the choice without changing any row or workbook value
- **AND** a cleared choice leaves all date actions unavailable

#### Scenario: Move the demonstration without changing wall times

- **WHEN** the author chooses a day and selects **Move demo to date**
- **THEN** only unchanged **Demo** deadlines shift by the same number of local calendar days
- **AND** the rows keep their local times including seconds and any overnight date offsets
- **AND** timetable, manually entered, imported and blank rows stay unchanged

#### Scenario: Replace untouched demo and timetable entries with a bundled day

- **WHEN** the author chooses a day in the timetable calendar
- **THEN** the draft rows wait for an explicit action
- **WHEN** the author selects **Update timetable deadlines** for a supported day
- **THEN** matching bundled deadlines replace only **Demo** and **Timetable** entries that still match their original values
- **AND** the updated entries are marked **Timetable**
- **AND** manual edits and workbook imports keep their values and are ineligible for update
- **WHEN** the chosen day falls outside the bundled timetable
- **THEN** neither fill nor update supplies a timetable value for that day

#### Scenario: Load an existing Maghrib project

- **WHEN** Designer loads a project based on the original Maghrib starter
- **THEN** its calendar Repeater adopts the city row key and explicit deadline mode, retaining the
  saved timetable and any entered deadlines
- **AND** opening a saved project never regenerates the demo deadlines
- **AND** the author can fill any blank deadlines from the timetable
- **AND** new exports with explicit deadline mode require runtime 1.3.7
