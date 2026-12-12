## ADDED Requirements

### Requirement: Auto sizing exposes only effective size and wrapping controls

Designer SHALL prevent editing automatic wrapping and fixed dimensions while Auto sizing determines them.

#### Scenario: An author temporarily changes a Fixed box to Auto

- **WHEN** the author switches from Fixed to Auto
- **THEN** Text Wrap shows No and manual width and height edits are disabled while horizontal alignment and explicit newlines remain available
- **AND** Switching back to Fixed restores the prior wrapping preference and manual controls.
