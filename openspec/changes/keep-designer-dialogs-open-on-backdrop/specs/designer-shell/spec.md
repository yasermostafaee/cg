## ADDED Requirements

### Requirement: Designer modal dialogs protect unsaved work on backdrop clicks

A pointer press on the dimmed backdrop SHALL leave the Designer modal open with its current state. Only the top dialog SHALL handle its own explicit dismissal.

#### Scenario: An accidental click follows image preparation

- **WHEN** an author crops an image, prepares the PNGs and clicks the dimmed backdrop
- **THEN** the crop, selected images and prepared result remain available in the open editor

#### Scenario: An author returns to the sequence selection

- **WHEN** an author closes the nested editor explicitly and clicks outside the sequence dialog
- **THEN** the selected files remain in the open dialog
- **AND** Escape and the explicit close and cancel actions retain their normal behaviour
