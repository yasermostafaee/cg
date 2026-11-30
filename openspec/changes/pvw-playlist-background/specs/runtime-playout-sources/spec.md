## ADDED Requirements

### Requirement: The PVW background uses the current clean Playlist route

CG Control SHALL request the clean Playlist picture for the selected logical channel from its
verified active Playout engine using the authorized preview route. It SHALL show only fresh
pictures belonging to the current source identity. The background SHALL be silent and SHALL
never fall back to a PGM return, including when a compatible Bridge, source or available
connection cannot be confirmed.

#### Scenario: Follow the selected channel and active engine

- **GIVEN** the Playlist background is enabled and one clean picture is displayed
- **WHEN** the operator switches channel or its active engine changes
- **THEN** the old picture is removed immediately
- **AND** PVW displays only a current clean picture from the selected channel on the verified
  active engine
- **WHEN** an earlier route returns a late frame
- **THEN** it cannot replace the checkerboard or the new picture
- **WHEN** the operator changes the PGM return or monitor sound selection without changing the
  active engine
- **THEN** it does not change the PVW background source

#### Scenario: Distinguish a valid black picture from loss of signal

- **WHEN** the current clean route delivers a fresh and valid black picture
- **THEN** PVW displays it as the background
- **WHEN** that route loses picture validity or freshness
- **THEN** PVW uses the checkerboard until the route becomes current and valid again
- **AND** a programme return cannot substitute for the clean picture

#### Scenario: Keep the background silent and independent of programme

- **WHEN** the operator requests the Playlist background or uses the PVW transport
- **THEN** the preview subscription carries no background audio and no programme command is sent
- **WHEN** PVW moves between docked and floating monitors
- **THEN** the same source preference is used and no parallel background preview is opened
- **WHEN** PVW stops being visible or the checkerboard is selected
- **THEN** the unused background preview demand ends
