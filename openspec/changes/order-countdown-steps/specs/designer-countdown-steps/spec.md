## MODIFIED Requirements

### Requirement: A countdown's steps are ordered records of changes to elements

A `countdown` clock SHALL accept optional `steps`: an optional **Before** step, and an ordered list
of steps each with a `name`, an `atMs` threshold on REMAINING time, a list of CHANGES and an
optional transition. A positive `atMs` SHALL mean "when this much or less remains", `0` SHALL mean
**At zero**, and a negative `atMs` SHALL mean "this long after zero". Thresholds SHALL validate as
STRICTLY DECREASING across zero, and the validation SHALL name the offending row by its path.

A change SHALL name an element, a property and a value. The properties SHALL be show / hide,
opacity, text colour, background colour, fill, stroke, blink and picture; an element kind SHALL
offer only the properties it owns (`changePropertiesOf`), and a Live Source or a sound SHALL own
none. A step SHALL hold at most one change per property per element. The change record SHALL be
independent of what produced it, so a later rule engine (`D-139`) can produce the same records.

A step's transition SHALL be a cut or a fade of 1–10000 ms, 300 ms by default. Step names SHALL be
editable and SHALL default to `Step 1`, `Step 2` …; no product copy SHALL name an event.

Steps and the after-zero choice SHALL be countdown-only: the schema SHALL reject them on `wall` /
`countup`, and switching a clock away from countdown SHALL drop both.

The Steps dialog SHALL position an edited step in descending order by its signed
threshold before validation. Its name, changes and transition SHALL move together, and
the editor SHALL keep the edited step selected. At zero SHALL stay between the positive
and negative thresholds. Duplicate thresholds SHALL remain invalid.

#### Scenario: An out-of-order array is refused by the schema

- **WHEN** the schema receives a step whose threshold is greater than the preceding threshold
- **THEN** validation fails at the offending step's path and no invalid data is stored

#### Scenario: Write steps at and after zero

- **GIVEN** a countdown is set to Hold at zero and already has an At zero step
- **WHEN** the author changes two other steps to one and two minutes after zero
- **THEN** the three steps are saved in that order with their respective changes
- **AND** the moved step stays selected for editing
- **AND** the clock reaches both later steps while its digits hold at zero

#### Scenario: Two steps cannot occupy the same instant

- **WHEN** the author changes a step to a threshold another step already uses
- **THEN** the edited row shows the validation problem and the previously saved sequence remains in effect

#### Scenario: A kind offers only what it owns

- **WHEN** a change targets a rectangle
- **THEN** the properties offered are show / hide, opacity, fill, stroke and blink — never a text
  colour — and a Live Source is never offered as a target

#### Scenario: The preset names no event

- **WHEN** the author applies the preset
- **THEN** three steps at 60 / 30 / 10 minutes are written as ONE undo entry, each turning the
  countdown's own digits yellow, orange and red, named `60 min`, `30 min`, `10 min`
