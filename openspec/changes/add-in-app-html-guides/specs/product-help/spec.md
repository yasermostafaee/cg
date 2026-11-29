## ADDED Requirements

### Requirement: Both products provide bundled HTML guidance

CG Designer and CG Control SHALL open their own bundled HTML guide in an
in-app dialog. The guide SHALL remain available on an offline workstation and
offer navigable instructions for the user's workflow.

#### Scenario: Open Designer guidance from Home or Help

- **WHEN** the user opens User guide from Home or Documentation from the editor's Help menu
- **THEN** Designer shows its HTML guide and the first lower-third exercise
- **AND** Start Tutorial from Help opens the same guide at the first exercise

#### Scenario: Open Control guidance in the interface language

- **WHEN** the operator opens User guide from the Control header
- **THEN** the app displays the bundled guide in the current interface language
- **AND** the operator can read the preview and playout instructions and return to the console

### Requirement: Readers can change the guide language

Both product guides SHALL offer English, Persian, and Arabic and use the
reading direction appropriate to the selected language.

#### Scenario: Change the guide language

- **WHEN** a reader chooses Persian or Arabic within either guide
- **THEN** headings, chapters, and navigation appear in that language and read right to left
- **WHEN** the reader chooses English
- **THEN** headings, chapters, and navigation appear in English and read left to right
