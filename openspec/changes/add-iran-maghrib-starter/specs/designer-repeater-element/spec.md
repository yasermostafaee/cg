## ADDED Requirements

### Requirement: A scheduled Repeater can resolve a dated timetable

A scheduled Repeater SHALL support per-item minutes for a list of consecutive calendar dates
at the configured UTC offset. The Maghrib starter SHALL use explicit deadline scheduling with
this timetable. For each scheduled row the Repeater SHALL expose the fixed local time as a row
value, run the row's At zero changes at the resolved instant and remove the row after its
configured retention. Ties SHALL retain source order. The schedule SHALL omit missing times
while retaining their source items.

#### Scenario: Highlight and replace a card after 30 seconds

- **WHEN** a visible timetable item reaches its scheduled minute
- **THEN** its At zero changes switch the artwork and blink the city name and fixed hour together for three seconds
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

- **WHEN** Designer rehearses outside the timetable's date range with sample deadlines populated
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

#### Scenario: Update unchanged timetable deadlines for another day

- **WHEN** the author changes **Default date for blank deadlines**
- **THEN** the draft rows wait for an explicit fill or update
- **WHEN** the author selects **Update timetable deadlines**
- **THEN** the tool copies the selected day's deadlines only into draft rows visibly marked **Timetable** whose current deadline still matches the previously copied value
- **AND** manual edits and workbook imports keep their values and are ineligible for update

#### Scenario: Load an existing Maghrib project

- **WHEN** Designer loads a project based on the original Maghrib starter
- **THEN** its calendar Repeater adopts the city row key and explicit deadline mode, retaining the
  saved timetable and any entered deadlines
- **AND** the author can fill any blank deadlines from the timetable
- **AND** new exports with explicit deadline mode require runtime 1.3.7
