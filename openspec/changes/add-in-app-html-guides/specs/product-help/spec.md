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

### Requirement: Both manuals print from the offline reader

The reader SHALL support printing the current chapter and the complete manual in the selected
language and reading direction, including localized illustrations and captions. The printed
document SHALL use paged flow without application chrome, navigation, scrollbars or interactive
controls. It SHALL include static stages of the instructional illustrations.

#### Scenario: Print the current chapter from the application or browser

- **WHEN** the reader right-clicks inside either guide in the application or browser, or in the header or footer of its application dialog
- **THEN** the context menu offers Print in the selected guide language
- **WHEN** the reader chooses Print from that menu or uses the chapter print action
- **THEN** the current chapter is printed in full, independently of the screen scroll position
- **AND** a chapter that needs more than one sheet continues on the next sheet and repeats table headings
- **AND** context menus elsewhere in the application continue to handle their own actions

#### Scenario: Print the whole manual

- **WHEN** the reader chooses the whole-guide print action
- **THEN** all chapters appear in the same order as the contents, in the selected language

#### Scenario: Print the standalone guide library index

- **WHEN** the reader chooses Print from the standalone library's right-click menu
- **THEN** the library index prints in its selected language

#### Scenario: Review instructions and illustrations before packaging

- **WHEN** an interface, manual, installation guide, screenshot or version entry changes
- **THEN** packaging requires an explicit review of the affected text and real product screenshots
- **AND** the maintainer checks the illustrated workflow in each supported language before recording the review
- **WHEN** a required illustration is missing or the application build contains an older copy of any reviewed guide asset
- **THEN** packaging stops and identifies the stale or missing content
