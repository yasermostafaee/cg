## ADDED Requirements

### Requirement: Auto text picks follow its rendered box

Designer SHALL use the content-sized local rectangle at the rendered pose for selecting, opening inline editing and binding Auto text.

#### Scenario: An author edits Persian text at reduced canvas zoom

- **WHEN** an Auto line grows beyond its previous width
- **THEN** the newly visible area is selectable without toggling Sizing
- **AND** Shortening the line releases the vacated area without writing the measured size to the scene.
