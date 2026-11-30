## ADDED Requirements

### Requirement: Both products provide bundled HTML guidance

CG Designer and CG Control SHALL open their own bundled HTML guide in an
in-app dialog. The guide SHALL remain available on an offline workstation and
offer navigable instructions for the user's workflow.

#### Scenario: Open Designer guidance from Home or Help

- **WHEN** the user opens User guide from Home or Documentation from the editor's Help menu
- **THEN** Designer opens an introduction with a blank-project text exercise and a tour of its workspace
- **AND** Start Tutorial from Help opens the same guide at the first exercise

#### Scenario: Open Control guidance in the interface language

- **WHEN** the operator opens User guide from the Control header
- **THEN** the app displays the bundled guide in the current interface language
- **AND** the first chapter explains the console, identifies the monitors, and walks through local rehearsal before live playout

### Requirement: Readers can change the guide language

Both product guides SHALL offer English, Persian, and Arabic and use the
reading direction appropriate to the selected language.

#### Scenario: Change the guide language

- **WHEN** a reader chooses Persian or Arabic within either guide
- **THEN** headings, chapters, and navigation appear in that language and read right to left
- **WHEN** the reader chooses English
- **THEN** headings, chapters, and navigation appear in English and read left to right
- **AND** Designer illustrations with authored text, their enlarged views and the cover use examples in the selected language, retaining actual interface labels
- **AND** the contents and next-chapter links place orientation and first exercises ahead of advanced workshops, while keeping existing direct chapter links

### Requirement: Both manuals provide an illustrated feature reference

The manuals SHALL document the shipped authoring and operating workflows with localized procedures, property or command explanations, examples and expected outcomes. Readers SHALL be able to find a control by searching chapter content and inspect local illustrations from an offline workstation.

#### Scenario: Author a graphic from the Designer manual

- **WHEN** the designer consults animation, Steps, Rules, dynamic fields or an element family
- **THEN** the chapter explains the controls and how to verify an authored result
- **AND** the reader can inspect a real product screenshot or scrub a labelled instructional illustration where appropriate

#### Scenario: Look up an operator workflow

- **WHEN** the operator searches for a control or opens a multi-plate, audio or station topic
- **THEN** the chapter gives the procedure and its effect on preview or output in the selected language
- **AND** changing the language preserves the current chapter

#### Scenario: Rehearse file-backed graphics offline

- **WHEN** a reader follows the Repeater or weather Sequence exercise
- **THEN** the manual supplies an editable example and identifies where to import or connect it, how the rows map to the template, and when a saved edit appears in Preview or on air
- **WHEN** the reader builds a Crawl
- **THEN** the guide illustrates both the delimiter used to split incoming headlines and the visible separator placed between those headlines, including a separator image
