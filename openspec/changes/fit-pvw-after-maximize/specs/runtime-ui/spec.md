## ADDED Requirements

### Requirement: PVW fits the channel raster when its panel resizes

CG Control SHALL fit the checkerboard and local graphics together to the largest display
rectangle that preserves the channel aspect ratio in the available PVW stage.

#### Scenario: Maximize and restore a desktop preview

- **GIVEN** desktop PVW has an active rehearsal over the transparency checkerboard
- **WHEN** maximizing or restoring PVW changes its panel viewport
- **THEN** the checkerboard and rehearsal frames fit the resized stage without further user input
- **AND** the same rehearsal remains loaded
