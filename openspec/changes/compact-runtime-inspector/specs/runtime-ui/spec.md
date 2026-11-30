## ADDED Requirements

### Requirement: CG Control provides a compact layer Inspector

The Inspector SHALL provide an independent disclosure for every available top-level section and
a single header button to collapse or expand all sections. The selected layer's name, template
and current status SHALL remain visible. A collapsed Position
SHALL summarize the effective anchor and offsets and indicate an unapplied Position change. The
Inspector SHALL keep Update and Discard in a separate footer outside the scrollport and retain the
existing field editors. Timing SHALL appear before Position. The independent Effects section
SHALL group the available Preset effect and Input effect controls together.

#### Scenario: Change an effect with Position and Plate inputs collapsed

- **WHEN** the operator opens the Effects section for a layout that supports both controls
- **THEN** Preset effect and Input effect are accessible while Position and Plate inputs are collapsed
- **AND** each effect keeps its existing availability, settings and behavior

#### Scenario: Collapse and expand all Inspector sections

- **WHEN** the operator uses Collapse all sections while any available section is open
- **THEN** all available sections collapse with the row identity, status and footer still visible
- **AND** any staged edits remain available to Update or Discard
- **WHEN** the operator uses Expand all sections
- **THEN** all available sections reopen with their staged values
- **AND** the same header control keeps keyboard focus and reports the applicable action

#### Scenario: Match the approved control group colors

- **WHEN** the Position, Preset effect and Input effect groups are visible in the Inspector
- **THEN** their fill is `#182330` and their outline is `#283747` in each interface direction

#### Scenario: Scroll the Inspector without moving its footer

- **WHEN** the operator scrolls a tall Inspector in either interface direction
- **THEN** the body and its scrollbar end at the top edge of the footer
- **AND** Update and Discard remain in place in the normal, narrow and maximized Inspector.

#### Scenario: Read the preset title and output state

- **WHEN** an Inspector preset reports that it is on Programme or Preview
- **THEN** the preset name and the state occupy separate readable lines within the same button
- **AND** all preset buttons have sufficient height with or without a status.

#### Scenario: Inspect a Ready row with collapsed sections

- **WHEN** the operator collapses Layer details and Position on a Ready row
- **THEN** the row name, template and Ready state remain visible
- **AND** each disclosure reports its collapsed state and can reopen with the keyboard

#### Scenario: Keep a Position draft while the section is collapsed

- **WHEN** the operator edits Position and collapses that section
- **THEN** the summary shows the draft placement and the unapplied marker
- **AND** reopening shows the same staged position
- **AND** Update and Discard remain available with the section collapsed

#### Scenario: Select another layer with sections collapsed

- **WHEN** the operator collapses any section and selects another layer or changes the Inspector layout
- **THEN** each section retains its expanded or collapsed state
- **AND** the summary and fields reflect the newly selected layer
- **AND** the same behavior applies across the docked, narrow, maximized and floating Inspector

#### Scenario: Read the fields inside an expanded section

- **WHEN** a section is expanded, including Timing with its Mode field
- **THEN** no horizontal divider separates the heading from its fields
- **AND** the fields start a little farther in than the heading text, from the left in English and from the right in Persian and Arabic
- **AND** the layer summary and each section each have a single divider at their end, including when collapsed

#### Scenario: Collapse Timing while editing a row

- **WHEN** the operator collapses Timing
- **THEN** its facts and controls are hidden and the disclosure remains available by keyboard
- **AND** one horizontal rule precedes each section after the layer summary, including Timing
- **AND** collapsed sections use the same vertical spacing in either interface direction
- **AND** staged Timing values are available to Update and Discard while the section is collapsed

#### Scenario: Edit Fields with a compact Inspector

- **WHEN** the operator edits the selected template's Fields
- **THEN** simple field labels and values share compact rows where space permits
- **AND** complex and grouped editors retain their labels, content and controls
- **AND** the selected row's fields still use the existing staged Update and Discard workflow

#### Scenario: Edit Fields in the narrow Inspector beside a maximized monitor

- **WHEN** the operator opens the Inspector companion beside a maximized monitor
- **THEN** field labels stack above their controls where the two-column layout would make the inputs
  too narrow to edit comfortably
- **AND** fields remain editable while the monitor stays visible

#### Scenario: Turn and load pages in a Sequence field

- **WHEN** the selected template has a Sequence field with page navigation and Manage pages
- **THEN** the page strip and controls use the full width below the field name
- **AND** page navigation and Manage pages fit on their respective rows at the normal Inspector width
- **AND** Previous, the page number, Next and Go remain aligned inside the indented Fields section in both reading directions. Where larger text or a narrower panel requires wrapping, every control stays within the panel.
