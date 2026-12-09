## ADDED Requirements

### Requirement: Repeater rows can follow a dated countdown schedule

A Repeater SHALL optionally order and display rows by a child composition's bound date-and-time
countdown target. The Inspector SHALL label these independent settings `visible items` and
`source item limit`. The latter SHALL govern the number of source rows. Equal targets
SHALL follow the workbook order and rows without a valid dated target SHALL be ineligible.
The Designer SHALL let an author connect an existing Excel workbook directly to a standalone
scheduled Repeater. It SHALL read and validate the worksheet against the child fields and source
row limit before replacing the existing attachment and rows.

#### Scenario: Display a window from an Excel workbook

- **WHEN** an author connects 30 city rows and selects a dated target with a visible count of 10
- **THEN** the Excel workbook and data editor keep all 30 rows
- **AND** the playback shows up to 10 eligible rows in chronological order

#### Scenario: An existing workbook fails validation

- **WHEN** an author chooses a workbook with incompatible columns or too many source rows
- **THEN** the Designer reports why and retains the previous attachment and rows

#### Scenario: Highlight at zero and refill after a minute

- **WHEN** a visible city reaches its own target
- **THEN** its countdown applies its authored At zero changes, including a background colour change
- **WHEN** the configured 60-second retention ends
- **THEN** that city leaves and the next eligible city fills the opening without manual action

#### Scenario: Play the schedule from an exported template

- **WHEN** the authored schedule is saved and exported
- **THEN** the template retains the target, visible count, retention and existing Repeater data flow
- **AND** a runtime without schedule support refuses the package through the runtime version check

### Requirement: Repeater workbook actions use labelled icons

The standalone Repeater data dialog SHALL show each available workbook action as an icon button.
Each button SHALL retain its accessible action name and show the same wording in a tooltip on hover.

#### Scenario: Inspect actions for a connected workbook

- **WHEN** an author opens the data dialog of a standalone scheduled Repeater with a connected workbook
- **THEN** the toolbar shows icons for connecting, creating, reloading and detaching a workbook
- **AND** hovering each icon shows its action name without adding visible button text
