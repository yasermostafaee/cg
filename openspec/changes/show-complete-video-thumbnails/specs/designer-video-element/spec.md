## ADDED Requirements

### Requirement: Project Assets shows the complete video poster

Designer SHALL fit the full video frame inside the asset tile. A free-standing thumbnail with a completely transparent midpoint SHALL try the three-quarter and quarter frames in order before settling on transparency.

#### Scenario: An edge graphic is visible

- **WHEN** a wide video contains artwork at its left and right edges
- **THEN** both edges appear in the grid and list thumbnails

#### Scenario: The midpoint is empty

- **WHEN** a stored clip is transparent at its midpoint but visible at three quarters
- **THEN** Project Assets shows the later visible frame
- **AND** the Inspector and Canvas retain their own intended times
