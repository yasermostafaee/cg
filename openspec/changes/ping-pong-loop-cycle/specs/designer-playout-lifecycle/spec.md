## ADDED Requirements

### Requirement: Loop cycle can return through authored frames before repeating

Designer SHALL expose Forward and Ping-pong as direction choices for Loop cycle. Forward SHALL be
the default for an absent setting. Designer playback, packaged templates and single-file HTML SHALL
use the authored direction for Loop cycle. Active Ping-pong SHALL declare minimum runtime
capability 1.3.6.

#### Scenario: An animated composition returns before its next forward pass

- **WHEN** a Ping-pong composition completes a forward Intro, Hold and Outro and another pass remains
- **THEN** playback SHALL wait the configured between-pass delay at the terminal frame
- **AND** it SHALL play its active composition frames from end to start at the authored frame rate
- **AND** the following forward pass SHALL start at the initial frame with its normal re-arm and content start

#### Scenario: The author sets a finite repeat count

- **WHEN** the author sets a finite repeat count on a Ping-pong Loop cycle
- **THEN** that count SHALL be the number of forward passes
- **AND** the last pass SHALL settle at its normal Outro end
- **AND** a count of one SHALL have no return

#### Scenario: Media and nested content operate during a return

- **WHEN** Ping-pong is replaying descending frames
- **THEN** the composition SHALL apply its own authored animations and frame visibility
- **AND** reverse frame painting SHALL leave independent content and media on their own lifecycle

#### Scenario: The operator pauses or stops between forward passes

- **WHEN** playback pauses in the end delay or during its return
- **THEN** Resume SHALL continue that delay or return from the paused position
- **WHEN** playback stops during a return
- **THEN** it SHALL cancel the return and complete through the usual final Outro
- **AND** Stop during the end delay SHALL settle without starting a return
