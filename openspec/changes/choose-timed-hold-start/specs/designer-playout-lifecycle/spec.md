## ADDED Requirements

### Requirement: Timed Holds can start at either marker

For an effective timed Hold, Designer SHALL offer only Hold start and Outro start, saved per composition. With no stored choice the timer SHALL count from Outro start in both Loop middle and Freeze. The selected origin SHALL survive save, reopen, Preview and export. The duration override SHALL preserve this choice.

#### Scenario: An author switches Hold behaviour

- **WHEN** an author changes Freeze to Loop middle
- **THEN** the default stays at Outro start, counting after the first forward pass
- **AND** an explicit Hold start choice still counts the first pass

#### Scenario: An unmarked entrance includes a Follow video

- **WHEN** a composition with an Outro marker and no separate Hold marker plays a visible Follow video
- **THEN** the timed Freeze waits for the video to reach the Outro marker before counting its delay

#### Scenario: Freeze starts its timer at Outro start

- **GIVEN** a 4-second Middle, a 6-second timer and Freeze
- **WHEN** the timer origin is the default
- **THEN** the graphic plays the initial 4 seconds and waits 6 seconds at Outro start
- **AND** choosing Hold start instead leaves only 2 seconds of waiting

#### Scenario: Freeze completes a Follow Lottie after its full timed Hold

- **GIVEN** a 50 fps composition with Hold start at 50, Outro start at 75, end at 100 and a timed 400 ms Freeze
- **WHEN** 2000 ms have elapsed since Play
- **THEN** the 500 ms Outro is 100 ms into its exit and finishes at 2400 ms
- **AND** the content-driven variant still completes on its content clock

#### Scenario: Timed looping ends between markers

- **GIVEN** a 4-second Middle and a 6-second timer beginning at Hold start
- **WHEN** 6 playback seconds have elapsed since first reaching Hold start
- **THEN** the checked animation SHALL continue from its current position until the end of the second pass at 8 seconds
- **AND** the Outro SHALL continue forward immediately without a pause or another wrap
- **AND** an explicit start at Outro start SHALL add one opening traversal

#### Scenario: Zero duration and exact boundaries

- **WHEN** the timer ends at a pass boundary, or the duration is zero
- **THEN** the first traversal completes and no extra pass starts at the final boundary
- **AND** a zero-width Middle waits the requested duration at its single marker

#### Scenario: Pause and manual stop

- **WHEN** a timed loop is finishing its last pass
- **THEN** Pause and Resume SHALL preserve the remaining movement
- **AND** an operator Stop SHALL still request immediate exit
