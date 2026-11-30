## ADDED Requirements

### Requirement: PVW offers the clean Playlist picture as a local background

CG Control SHALL let the operator switch the PVW background between the transparency checkerboard
and the selected channel's clean Playlist picture. A console without a saved preference SHALL
show the checkerboard. The choice SHALL persist on that console and follow PVW when docked,
maximized or floating. The toolbar SHALL offer the localized action to change the background.

#### Scenario: Choose and restore the PVW background

- **GIVEN** a graphic is on PVW and the console has no saved background preference
- **THEN** PVW shows the checkerboard and offers **Show Playlist behind preview**
- **WHEN** the operator enables the Playlist background and a current picture is available
- **THEN** PVW shows the clean Playlist picture and offers **Show transparency checkerboard**
- **WHEN** PVW is maximized, floated, docked again or reopened on this console
- **THEN** it uses the selected preference and exposes the same action
- **WHEN** the operator chooses **Show transparency checkerboard**
- **THEN** the checkerboard is shown, and the new choice persists on this console

#### Scenario: Composite the Playlist below graphics in the preview raster

- **GIVEN** a clean Playlist picture is available and the local preview contains graphic layers
- **WHEN** the Playlist background is enabled
- **THEN** the picture fills the fitted channel raster beneath the local graphic layers
- **AND** transparent areas reveal the picture while opaque artwork remains in front
- **WHEN** the panel or channel raster changes size
- **THEN** the picture and graphics remain aligned to the same channel raster
- **AND** template outlines, safe areas and existing PVW editing controls stay usable

#### Scenario: Keep reviewing graphics when the picture is unavailable

- **GIVEN** the operator chose the Playlist background
- **WHEN** no fresh and verified picture is available, including while reconnecting
- **THEN** PVW shows **Playlist picture unavailable** in the interface language and displays
  local graphics over the checkerboard
- **WHEN** a current clean picture arrives
- **THEN** it replaces the checkerboard automatically and the status clears
- **WHEN** the operator chooses the checkerboard
- **THEN** the unavailable status clears immediately
