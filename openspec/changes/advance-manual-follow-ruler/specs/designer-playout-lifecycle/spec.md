## ADDED Requirements

### Requirement: Rehearse displays the Manual Follow entrance before Freeze

A Manual Freeze rehearsal with an automatic Hold start, a Follow video and no frame-driven root paint SHALL advance the ruler from the active start to Outro start at the project rate without seeking the video.

#### Scenario: An author rehearses a 271-frame video at 25 fps

- **GIVEN** Outro start at 218, no explicit Hold start and Follow composition enabled
- **WHEN** Play starts
- **THEN** the cursor passes 100 after four seconds, reaches 218 after 8.72 seconds and waits there
- **AND** the actual image advances independently through the entrance
- **WHEN** Stop starts the exit
- **THEN** the cursor follows the live exit to the end and the stage clears

#### Scenario: The author uses an explicit marker

- **WHEN** Hold start is placed or an animated root already reports frames
- **THEN** Rehearse continues to use runtime frame reports

### Requirement: Rehearse interpolates skipped spans without changing content timing

The Canvas ruler SHALL travel at project rate through authored spans even when a background has no changing pixels. It SHALL preserve intentional loop wraps, direction changes, explicit Stop and seek semantics. Rendering and the content clock SHALL remain independent of ruler interpolation.

#### Scenario: An automatic entrance accompanies moving content

- **GIVEN** a crawl, sequence, video or still with no root keyframes
- **WHEN** a collapsed span reports its end on Play
- **THEN** the ruler displays intermediate frames while content starts as scheduled

#### Scenario: A real movement and an authored wrap coexist

- **WHEN** timed playback loops the Middle, repeats a pass or reverses
- **THEN** the ruler traverses the visible span before any authored wrap
- **AND** advancing media, nested artwork and native keyframes retain their original timing

#### Scenario: An author scrubs after exiting a mixed Hold

- **GIVEN** one animated shape repeats and another runs its tail once
- **WHEN** the author leaves Rehearse and scrubs to the terminal frame
- **THEN** the ruler and painted shape reach that frame
- **AND** clicking the painted centre selects the shape with the selection handles aligned
