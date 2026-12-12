## ADDED Requirements

### Requirement: Clock presentation and countup range are authorable

Designer SHALL expose independent horizontal spacing and vertical positioning for clock separators in default and custom formats and apply the same styling in the canvas, Preview and export. It SHALL expose total-minute and hours-and-minutes choices while retaining the custom format. A countup SHALL optionally begin at a nonnegative whole-second value and hold at a ceiling at or above that value. Absent settings SHALL retain the existing zero-based uncapped countup.

Designer SHALL offer format presets suited to the clock mode and a **Custom** option that keeps
the current format editable. A preset with multiple numeric parts SHALL allow a colon, period,
hyphen, slash or space between those parts. Changing the display format or delimiter SHALL leave
the countdown target, its precision and the countup range unchanged. Existing saved formats
SHALL keep their rendering in Designer, Preview and exported output.

#### Scenario: Choose a preset for the clock mode

- **WHEN** the author edits a countdown or countup
- **THEN** the preset choices include `HH:mm:ss`, `HH:mm`, `mm:ss`, `m` and `ss`
- **WHEN** the author edits a wall clock
- **THEN** the choices include `HH:mm:ss`, `HH:mm`, `hh:mm a` and `hh:mm:ss a`

#### Scenario: Choose a delimiter for a preset

- **WHEN** the author selects a period, hyphen, slash, space or colon for a multi-part preset
- **THEN** all separators between numeric parts use it, including both separators of `HH:mm:ss`
- **AND** the space before the meridiem in a twelve-hour format is preserved
- **AND** single-part presets have no numeric delimiter to change

#### Scenario: Keep custom and existing clock formats editable

- **WHEN** a saved clock is opened
- **THEN** its format and rendered value are preserved
- **WHEN** the author chooses **Custom** after setting a hyphen for `HH:mm:ss`
- **THEN** the format editor starts at `HH-mm-ss` and accepts further edits
- **AND** editing the display leaves the target precision, deadline and countup range unchanged

#### Scenario: Author positions the separator

- **WHEN** the author changes separator spacing and vertical offset in a default format or a custom format such as `HH-mm-ss`
- **THEN** the separators move without moving the digits vertically, including when blink is enabled

#### Scenario: Show ninety minutes either way

- **WHEN** a countdown has ninety minutes remaining
- **THEN** the total-minute and hours-and-minutes options display 90 and 01:30 respectively in the selected digit script

#### Scenario: Countup starts at its authored value and stops at its ceiling

- **WHEN** a countup configured to start at 7 seconds and cap at 10 starts
- **THEN** it displays 7, advances normally, and holds at 10 until replay
- **AND** reaching the ceiling does not complete a composition's hold
