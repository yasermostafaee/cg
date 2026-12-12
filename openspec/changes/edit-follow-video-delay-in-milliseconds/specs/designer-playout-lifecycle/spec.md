## ADDED Requirements

### Requirement: Follow video delay is authored in milliseconds

The Video Inspector SHALL accept a nonnegative integer delay in milliseconds when the video follows the composition Outro and a delay is available. Preview, Rehearse and exported playback SHALL use the same delay from the start of the composition Outro, preserving at least one final video frame. An older frame-based delay SHALL preserve its timing until explicitly edited.

#### Scenario: An existing clip uses 30 frames

- **WHEN** a project at 50 fps has a stored 30-frame delay
- **THEN** the Inspector displays 600 ms and the exit timing stays the same

#### Scenario: A millisecond falls between frames

- **WHEN** an author enters a delay between two frames within the allowed range
- **THEN** the saved and exported value retains the exact milliseconds
- **AND** the first video advance occurs on the first frame at or after the requested instant
