## ADDED Requirements

### Requirement: The Inspector poster reserves stable space

The Video Inspector SHALL size the poster independently of changes in decode readiness.

#### Scenario: An author adjusts video timing

- **WHEN** a new poster frame loads while the selected clip stays the same
- **THEN** the poster and the controls below it keep their positions
- **AND** the full frame remains contained in the preview
