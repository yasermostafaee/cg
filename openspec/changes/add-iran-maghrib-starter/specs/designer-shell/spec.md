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

Designer SHALL initialize editable **Demo** deadlines only when creating a fresh Maghrib project from Home. It SHALL read the opening instant once, truncate to a whole second and use local dates and times at UTC+03:30. This initialization SHALL leave existing projects, imported rows and the bundled timetable untouched.

#### Scenario: Open the starter with a live demonstration

- **WHEN** an author creates a fresh Maghrib starter from Home
- **THEN** the row editor shows 31 editable deadlines marked **Demo**
- **AND** Tabriz and Urmia share the opening instant truncated to a whole second plus 60 seconds
- **AND** the third through 31st rows follow in source order at two through 30 minutes after that same instant
- **AND** deadlines that cross midnight retain the following Iran date
- **AND** opening Preview or reopening the row editor leaves these stored deadlines unchanged
- **AND** the lane shows up to six eligible cities in deadline order
- **AND** the card faces show fixed local times in Persian digits
- **AND** at zero the affected tile switches to its green artwork with the same silhouette
- **AND** the name and time remain visible through three synchronized one-second cycles between their normal colors and amber `#FFBE43`
- **AND** the masthead remains unchanged through city countdowns
- **AND** after 30 seconds the 500 ms **fade-left** exit runs and a later city joins the lane upon removal

#### Scenario: Export the editable starter

- **WHEN** an author exports the Maghrib starter
- **THEN** the template retains the offline data, editable visual elements and calendar schedule
- **AND** it keeps the full stored dates and times without restarting the demo clock on load
- **AND** both masthead variants and both city tile variants are packaged with the project
- **AND** the package declares the runtime version needed to understand the calendar schedule

#### Scenario: Choose the masthead artwork

- **WHEN** an author changes the masthead image field to the second detailed artwork in Preview
- **THEN** the masthead switches to that artwork
