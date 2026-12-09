## ADDED Requirements

### Requirement: A scheduled Repeater can resolve a dated timetable

A scheduled Repeater SHALL optionally resolve per-item minutes for a list of consecutive calendar
dates at the configured UTC offset. It SHALL expose the corresponding fixed local time as a row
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

#### Scenario: Select a new day automatically

- **WHEN** a timetable remains active across midnight at its configured offset
- **THEN** the next local date supplies the new times without reloading the scene
- **AND** outside that range only rows with explicitly attached targets for the current local date
  may be scheduled

#### Scenario: Preview a sample day without airing it

- **WHEN** Designer runs an author rehearsal outside the timetable's date range
- **THEN** it plays a bundled day for inspection
- **AND** the exported output still uses the actual local date

#### Scenario: Apply a one-day Excel deadline without losing the timetable

- **WHEN** a calendar Repeater configured with a row key receives updated workbook rows
- **THEN** existing timetable values are retained using stable row identity or an unambiguous
  matching key, even if the workbook rows were reordered
- **AND** an explicit deadline is used on its local calendar date, with an offset-free Excel
  date and time interpreted at the timetable's configured offset
- **AND** the same deadline drives the displayed local time, At zero, the retention period
  and removal, even when it falls outside the bundled range
- **AND** a row with an expired override does not revert to its bundled time on that day
- **AND** other dates continue to use their bundled times
- **AND** Designer uses the actual local date while deadlines that change the timetable are attached

#### Scenario: Save the current city timetable as an editable workbook

- **WHEN** Designer saves and connects a workbook for the Maghrib calendar
- **THEN** it includes the city and a single native Excel date-and-time cell per city, populated
  from that local day or the first available timetable day outside the season
- **AND** the date-and-time column has an explicit calendar and clock format, including empty cells
  where no deadline is known
- **AND** an authored override is saved in the timetable’s local wall time
- **AND** reloading unchanged bundled deadlines preserves author rehearsal and still uses the
  actual local date on air

#### Scenario: Inspect how a row's deadline becomes the displayed time

- **WHEN** an author selects the calendar Repeater or opens its row data
- **THEN** Designer identifies the deadline field and the destination field using the child template's labels
- **AND** the Repeater inspector identifies the clock that receives that deadline and exposes its At zero steps
- **AND** deadline entry and display use the calendar Repeater's configured UTC offset in every browser timezone
- **AND** the row editor shows the hour from any entered deadline even when its date differs from
  the selected timetable date, and identifies the deadline’s date beside the derived hour
- **AND** the default-date picker lists only dates from the built-in timetable, and rows with an empty
  deadline show the published hour for the selected date, when available
- **AND** selecting a date uses its timetable entries for a new Excel file while preserving authored overrides in the same deadline column

#### Scenario: Load an existing Maghrib project

- **WHEN** Designer loads a project based on the original Maghrib starter
- **THEN** its calendar Repeater adopts the city row key without changing the timetable
- **AND** the new export requires runtime 1.3.3 while unrelated unkeyed calendars keep their 1.3.2 floor
