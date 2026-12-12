## ADDED Requirements

### Requirement: Instance keyframes may start at the layer's left edge

Designer SHALL allow an author to opt into layer-relative inner keyframes independently for each placed composition. A linked placement SHALL evaluate the child's first active frame at the start of its lifespan and advance one local frame per parent frame up to the child's active end. The placement's own transform keys SHALL stay on the parent timeline. Without the option Designer and runtime SHALL retain D-026 behaviour, including the independent lifecycle clocks.

#### Scenario: An author trims or moves the layer

- **GIVEN** a child title with Y keys at 0 and 10
- **WHEN** the author enables this option and moves the bar or trims its left edge to 19
- **THEN** the same entrance plays from parent frame 19 to 29 in scrub, playback and export
- **AND** moving only its right edge changes visibility without stretching the entrance

#### Scenario: Two placements use the same child

- **WHEN** an author changes the start of one linked instance
- **THEN** its source keys and all other placements retain their original timing
- **AND** turning the option off restores the original time mapping

#### Scenario: An author toggles the setting for one placement

- **WHEN** a placed composition is selected
- **THEN** its Instance section offers a checkbox named Keyframes from layer start, off by default
- **AND** the composition settings and other layer kinds have no such checkbox

#### Scenario: An author animates a separate exit in the child

- **GIVEN** a linked layer starting at frame 19 with a child Outro at 15 and parent Outro at 40
- **WHEN** the entrance has finished
- **THEN** the linked child SHALL hold at its own Outro boundary until parent frame 40
- **AND** frames 40 through 50 SHALL play child frames 15 through 25, even after moving the layer earlier
- **AND** with either marker absent only the entrance offset applies
