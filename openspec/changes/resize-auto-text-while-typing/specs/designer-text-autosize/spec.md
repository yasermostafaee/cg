## ADDED Requirements

### Requirement: Auto inline editing follows the draft

Designer SHALL resize the inline Auto text editing box to the draft while the editor has focus. It SHALL preserve the chosen fixed edge or centre and respect explicit line breaks. Fixed text SHALL keep its authored box.

#### Scenario: An author types a Persian title

- **GIVEN** a short Auto title pinned to the right
- **WHEN** more text is typed on the canvas
- **THEN** the box grows to the left without automatic wrapping before Enter or blur
- **AND** removing the extra text shrinks it again

#### Scenario: An author starts a new line

- **WHEN** an explicit line break is inserted in the Auto editor
- **THEN** the editor grows vertically
- **AND** cancelling preserves the original title
