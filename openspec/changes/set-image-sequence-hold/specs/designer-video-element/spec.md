## MODIFIED Requirements

### Requirement: A sequence SHALL play at the rate the author gives, by default the project's

The sequence step SHALL offer **Frame rate** by default and **Time per image** in seconds or whole project frames. Switching units SHALL convert the current value at the project rate, rounding to the nearest positive whole frame when switching to frames. Frame rate SHALL default to the project rate. The image2 input SHALL use the chosen rate or the reciprocal of the common duration per slot. The timed sequence SHALL hold every slot, including the last, and conform to the project rate with total duration rounded to the nearest project frame. The review SHALL show the resulting duration. The conversion budget SHALL include timed output frames. Timed conversions SHALL distinguish their effective rate and encoding from older conversions when checking for duplicates.

#### Scenario: The default rate is the project's

- **WHEN** the step opens in a 50 fps project
- **THEN** the rate reads 50, and 10 frames become a 0.2 s clip

#### Scenario: A typed rate is the one used

- **WHEN** the author types 30 and continues
- **THEN** the sequence is read at 30 fps, recorded as `sequence.fps = 30`, and conformed to the project's rate

#### Scenario: Change the unit

- **WHEN** the author switches a two-second hold to frames at 50 fps
- **THEN** the input shows 100 frames per image, and switching 25 frames to seconds shows 0.5 seconds
- **AND** fractional or nonpositive frame counts cannot start conversion

#### Scenario: Show stills for a fixed time

- **WHEN** five images are assigned two seconds each at 50 fps
- **THEN** both reviews show ten seconds and the video contains 100 frames of each image in sequence, including the last

#### Scenario: Changed timing and conversion budget

- **WHEN** the author changes timing or exceeds the conversion budget
- **THEN** a different effective rate does not match an earlier encode and an oversized job cannot start

### Requirement: Adding content longer than its host raises the duration guard at ONE chokepoint

Unless the author has already selected extension for this placement, the Designer SHALL raise a confirm dialog BEFORE anything is inserted WHEN content is ADDED to a
scene or composition and its intrinsic duration exceeds the host's duration, naming BOTH
durations concretely (e.g. "this clip is 5.0 s; the composition is 2.0 s"). The comparison SHALL
use one derivation per kind, from stored facts: a video's `durationMs` (captured at conversion);
a Lottie's clip length `(op − ip) / fr` at the CREATION default speed 1× (the element does not
exist yet, so an authored speed cannot apply); a nested composition's own active-range length at
the project frame rate. The host's duration SHALL be its active-range length (`activeRangeOf` —
the existing authority, reused, never re-derived).

The guard SHALL sit at ONE chokepoint that EVERY add door passes through — the assets-panel place
actions, the canvas drag-drop, and the composition insert alike — never one guard per door.
Duplicating or pasting an element already in the scene is NOT an add in this sense and SHALL NOT
raise the dialog: the item's trigger is adding content, not copying content already accepted.

The trigger is ADD-TO-SCENE, explicitly NOT asset-import time: importing an asset into the
library fires nothing, regardless of its duration.

#### Scenario: A longer clip raises the dialog naming both durations

- **WHEN** a 5 s video (or Lottie) is added to a 2 s composition by any add door
- **THEN** the dialog appears before anything is inserted, naming the content's and the host's
  durations concretely

#### Scenario: A fitting add is silent

- **WHEN** a 1 s video is added to a 2 s composition
- **THEN** no dialog appears and the element is added exactly as today

#### Scenario: Import to the library never fires the guard

- **WHEN** an asset of any duration is imported into the library
- **THEN** no dialog appears — the guard's moment is add-to-scene, where a host exists to be
  measured against

#### Scenario: Every add door passes through the guard

- **WHEN** the same oversized asset is added via the assets panel place action and via canvas
  drag-drop (and, for a composition, via the compositions panel insert)
- **THEN** every door passes through the same guard, prompting unless extension is already selected — a door that bypasses
  the guard is the on-air-discovered bug this item exists to prevent

For a timed image sequence the import step SHALL offer **Extend composition if needed**, selected by default. When placing the result, the guard SHALL use the planned project frames and apply Extend in one undo step if selected. All other adds SHALL retain their usual choices.

#### Scenario: Place the timed video

- **WHEN** the author places the ten-second result with extension enabled
- **THEN** a shorter active range grows to ten seconds without shrinking an existing longer range, and undo reverses both the addition and the extension
- **AND** clearing the option restores the usual overflow dialog
