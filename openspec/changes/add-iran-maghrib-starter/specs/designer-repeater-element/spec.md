## ADDED Requirements

### Requirement: A scheduled Repeater can resolve a dated timetable

A scheduled Repeater SHALL optionally resolve per-item minutes for a list of consecutive calendar
dates at the configured UTC offset. It SHALL expose the corresponding fixed local time as a row
value, run the row's At zero changes at the resolved instant and remove the row after its
configured retention. Ties SHALL retain source order. The schedule SHALL omit missing times
while retaining their source items.

#### Scenario: Highlight and replace a card after 30 seconds

- **WHEN** a visible timetable item reaches its scheduled minute
- **THEN** its At zero changes apply while its fixed displayed time stays the same
- **AND WHEN** 30 seconds have passed for a schedule configured to retain it for 30 seconds
- **THEN** the card leaves and the next eligible item fills the opening

#### Scenario: Select a new day automatically

- **WHEN** a timetable remains active across midnight at its configured offset
- **THEN** the next local date supplies the new times without reloading the scene
- **AND** output outside the released date range contains no timetable cards

#### Scenario: Preview a sample day without airing it

- **WHEN** Designer runs an author rehearsal outside the timetable's date range
- **THEN** it plays a bundled day for inspection
- **AND** the exported output still uses the actual local date
