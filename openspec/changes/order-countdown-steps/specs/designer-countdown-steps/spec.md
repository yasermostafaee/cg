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

### Requirement: A change sets one property of one element and reverts when its step is left

Entering a step SHALL apply its changes. Leaving it SHALL restore each property to the authored or
current data-bound value unless the next step sets that property. Colours SHALL resolve through
inherited custom properties. Opacity, show / hide and blink SHALL act on a layout-transparent
wrapper so a step's opacity multiplies the element's animated opacity. A picture swap SHALL be a cut.

An element authored hidden that a step shows SHALL be built visible and rest at opacity 0. Above
zero, at zero and after zero, a step's opacity value alone SHALL preserve that hidden state. An
explicit Show in the same step SHALL enable its visibility and use the step's opacity if supplied.

An active picture change SHALL take precedence over scene and scoped field picture sources through
asset URL refreshes and row updates. Once the step no longer changes the picture, the element SHALL
show its current base picture or return to its empty image slot. If a selected picture becomes
available after its step starts, loading it SHALL apply the still-active picture.

#### Scenario: Leaving a step reverts what the next one does not set

- **WHEN** step 1 turns a rectangle red and hides a label, and step 2 turns the rectangle orange
- **THEN** on entering step 2 the rectangle turns orange and the label shows again

#### Scenario: Layer opacity does not show a hidden background on its own

- **GIVEN** a hidden Rectangle that a countdown explicitly shows in one step
- **WHEN** a different step changes the Rectangle's fill and opacity without a Show
- **THEN** the Rectangle stays hidden

#### Scenario: A Repeater row keeps the At zero picture through a data update

- **WHEN** a row's countdown reaches zero and changes a picture bound to the row
- **THEN** Preview shows the selected picture and keeps it through asset URL refreshes
- **AND** updating the base picture leaves the active Step picture in that row
- **AND** the next step without a picture change restores the latest base picture
