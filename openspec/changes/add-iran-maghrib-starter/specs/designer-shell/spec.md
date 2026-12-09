## ADDED Requirements

### Requirement: Home offers the Ramadan 1448 Maghrib starter

Designer SHALL show an original Persian Maghrib lower-third in the Home starter gallery.
The starter SHALL open as an editable broadcast project with a rendered gallery preview and the
bundled Ramadan 1448 timetable for Iran's 31 provincial capitals. Its cards SHALL use a right-to-left display
with readable Persian city names and fixed Maghrib times.

#### Scenario: Open and rehearse the starter outside Ramadan

- **WHEN** an author opens the Maghrib starter from Home outside its dated season
- **THEN** Designer opens the editable project and Preview demonstrates six upcoming cards using a bundled day
- **AND** the card faces show fixed local times in Persian digits
- **AND** at expiry a later city joins the lane

#### Scenario: Export the editable starter

- **WHEN** an author exports the Maghrib starter
- **THEN** the template retains the offline data, editable visual elements and calendar schedule
- **AND** the package declares the runtime version needed to understand the calendar schedule
