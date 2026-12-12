## ADDED Requirements

### Requirement: Preview keeps the complete frame count on one line

Designer SHALL keep the current number, separator and total in a single unbroken, visible value above the picture.

#### Scenario: An author previews a long timeline

- **WHEN** Preview opens a 1,307-frame composition in an ordinary window
- **THEN** the complete padded frame count occupies one text line and leaves the elapsed readout visible

#### Scenario: An author previews a six-digit timeline in a compact window

- **WHEN** a six-digit frame total is shown at 1024 × 768
- **THEN** all digits and the separator remain on one line without clipping or overlapping elapsed time
