## ADDED Requirements

### Requirement: The Video Inspector uses composition timing without a manual editor

The Video Inspector SHALL omit Add phase marks, Clear phase marks and manual In and Out point fields in every state. The earlier D-176 editability requirement is superseded for Video only.

#### Scenario: An author selects a new clip

- **WHEN** a video has no timing
- **THEN** Follow composition is its only phase creation action
- **AND** selection does not write timing

#### Scenario: An existing clip uses saved timing

- **WHEN** an author selects a video with stored manual boundaries
- **THEN** the Inspector indicates saved timing and continues honouring the poster and playback
- **AND** Follow composition is available without Clear phase marks

#### Scenario: An author detaches a video

- **WHEN** Detach captures a window derived from the composition
- **THEN** those values remain effective without manual inputs
- **AND** detaching before anchors exist retains the existing no-anchor behaviour
