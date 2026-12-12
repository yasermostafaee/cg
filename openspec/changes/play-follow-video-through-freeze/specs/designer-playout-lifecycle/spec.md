## ADDED Requirements

### Requirement: Follow video reaches its Freeze point through the marked Middle

A composition with a visible Follow video and an explicit Hold start before Outro start SHALL advance its cursor through that interval once under Freeze. A matching video SHALL play the interval at normal speed and park at Outro start. Designer SHALL label the On hold option **Freeze at stop**.

#### Scenario: An operator rehearses a matching 50 fps clip

- **GIVEN** a 542-frame video, Hold start at 217, Outro start at 449 and Manual playback
- **WHEN** Play reaches 217
- **THEN** the cursor and video advance together to 449 and stay there until Stop

#### Scenario: Stop releases the held video

- **WHEN** Stop is pressed during the frozen Hold
- **THEN** the cursor and video advance through the remaining 93 frames before the picture clears

#### Scenario: An author marks a video that was already loaded

- **GIVEN** a warmed Static video that is now set to Follow a Manual Outro
- **WHEN** Stop is pressed
- **THEN** the visible decoded image SHALL advance through the exit before the stage clears

#### Scenario: Scrub after a cleared rehearsal

- **GIVEN** a completed Manual or Auto-out rehearsal showing only the editor backdrop
- **WHEN** the author seeks with the frame ruler without leaving Rehearse
- **THEN** the selected frame SHALL become visible and subsequent seeks SHALL position the paused video
- **AND** ordinary completion without a seek SHALL leave the artwork cleared
