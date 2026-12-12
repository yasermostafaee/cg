## ADDED Requirements

### Requirement: Home offers the Ramadan 1448 Maghrib starter

Designer SHALL show an original Persian Maghrib lower-third in the Home starter gallery.
The starter SHALL open as an editable broadcast project with a rendered gallery preview and the
bundled Ramadan 1448 timetable for Iran's 31 provincial capitals. Its cards SHALL use a right-to-left display
with readable, editable Persian city names and fixed Maghrib times. Each city tile SHALL use
simple matte artwork with a transparent silhouette. The Repeater SHALL sit over a shared, editable
background. The large Ramadan masthead SHALL contain the detailed ornamental artwork and center the
editable title and season text over it. The author SHALL be able to choose either of the two detailed
palette variants «کاشی نیلی» and «کاشی سبز» for the masthead. Their packaged names SHALL share the
same Persian labels used in the picker. The 1920 × 1080 frame SHALL remain transparent outside the city
lane and masthead. The default on-air title SHALL omit the Hijri year.

#### Scenario: Open and rehearse the starter outside Ramadan

- **WHEN** an author opens the Maghrib starter from Home outside its dated season
- **THEN** Designer opens the editable project and Preview demonstrates six upcoming cards using a bundled day
- **AND** the Repeater rows already contain editable deadlines for the first day of the bundled timetable
- **AND** the card faces show fixed local times in Persian digits
- **AND** at zero the affected tile switches to a different artwork palette with the same silhouette
- **AND** the masthead remains unchanged through city countdowns
- **AND** at expiry a later city joins the lane

#### Scenario: Export the editable starter

- **WHEN** an author exports the Maghrib starter
- **THEN** the template retains the offline data, editable visual elements and calendar schedule
- **AND** both masthead variants and both city tile variants are packaged with the project
- **AND** the package declares the runtime version needed to understand the calendar schedule

#### Scenario: Choose the masthead artwork

- **WHEN** an author changes the masthead image field to the second detailed artwork in Preview
- **THEN** the masthead switches to that artwork
