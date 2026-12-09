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
inherited custom properties. Opacity, show / hide and visibility Blink SHALL act on a layout-transparent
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

### Requirement: The Designer edits steps in one Steps dialog and the Inspector keeps a summary

The Inspector SHALL show a SUMMARY only. On the countdown it SHALL show After zero, one line
per step and `Edit steps…`. On an element a step changes it SHALL show one line per relevant
step, change chips with colour swatches for colour changes, and `Edit in steps…` opening the
same dialog filtered to that element. Editing controls SHALL remain available through these
labelled actions in the Steps dialog.

The shared Steps dialog SHALL hold the countdown name, After zero, the preset and the rehearse
strip. The step list SHALL appear as a distinct left sidebar with a discernible selected state.
The Default row, corresponding to Before in the schema, SHALL always be offered and stay pinned
first. At zero SHALL stay between the steps before and after zero. The list SHALL retain the
drag handle and keyboard reorder, and each authored step SHALL retain the `⋯` menu with
`Duplicate step` and `Delete step`. The selected step's name, threshold and transition SHALL
appear in the right-side editor.

The right-side Changes table SHALL show one main row and one heading per target element.
Each grouped row SHALL display the element's individual properties, their value controls
and their own delete actions. Composition instance values SHALL read `Show (entrance)` and
`Hide (exit)`. The element filter, Add change and editing actions SHALL remain available.
Adding a property to an element already in the table SHALL add the property within its
existing row.

Icon buttons SHALL name their object with an accessible name and tooltip. Every edit SHALL
apply immediately as one undo step. Ctrl+Z SHALL work with the dialog open, and undo SHALL
leave it open. A destructive action SHALL present its own Undo. A reorder SHALL move a
step's name, changes and transition while the thresholds stay in order. The dialog SHALL
fit at 1280 × 720 and at 200% text, in RTL, with its footer inside it.

#### Scenario: The Inspector shows the summary only

- **WHEN** a countdown with the preset is selected
- **THEN** its Steps section lists three lines and `Edit steps…`, with the editors in the dialog

#### Scenario: An element opens the dialog filtered to itself

- **WHEN** the author presses `Edit in steps…` on a rectangle
- **THEN** the dialog opens with the element filter set to that rectangle and shows its changes

#### Scenario: Group several changes to the same element

- **WHEN** a selected step changes a rectangle's fill and Blink and another element's visibility
- **THEN** the table shows two main element rows and the rectangle heading appears once
- **AND** each rectangle change has its own value control and delete action inside the row
- **AND** adding another change for the rectangle keeps one rectangle row
- **AND** the selected step remains visually identifiable in the separate sidebar

#### Scenario: A delete is undone with the dialog open

- **WHEN** the author deletes a change by its menu and presses Ctrl+Z
- **THEN** the change returns to its element's group and the dialog stays open

## ADDED Requirements

### Requirement: A Step Blink can alternate visibility or an applicable colour

A Blink change SHALL keep Off, On and Timed. Off leaves the element steady. On repeats while
its step remains active. Timed ends after its authored duration or on leaving the step.
Enabled Blink SHALL accept an optional integer `periodMs` from 400 to 10000, inclusive,
defaulting to 1000. The period is the full cycle with equal time in its two states.
The period and the Timed duration SHALL be editable independently.

Visibility Blink SHALL preserve layout and start in the element's normal visibility state.
It SHALL keep an element subject to its authored and active visibility rules. Alternate-colour
Blink SHALL carry `color: { property, value }` for a supported colour property and its alternate
colour. It SHALL start in the current effective colour and alternate that property with the
specified colour. The Designer SHALL offer the colour properties the target owns, including
text colour or a supported text background, and shape fill or stroke where applicable.

At the end of a Timed Blink, when its step is left, or when playback resets, the Blink
SHALL release its effect to the element's effective current appearance. This includes a
duration that ends partway through a cycle. When reduced motion is requested, an enabled
Blink with a specified period or alternate colour SHALL remain steady in that appearance.
Saved Blink records without either setting SHALL keep their existing behaviour and
compatibility. Packages with an enabled configurable Blink SHALL declare runtime 1.3.5.

#### Scenario: Change speed independently of duration

- **WHEN** the author sets a Timed visibility Blink to a 600 ms period for three seconds
- **THEN** each cycle starts in the element's normal visibility state for 300 ms and alternates for 300 ms
- **AND** the element keeps its layout space and returns to its effective visibility after three seconds

#### Scenario: Blink text and shapes using their own colour properties

- **WHEN** the author configures alternate-colour Blink for a text colour and a rectangle fill
- **THEN** each starts with its effective colour and alternates to its chosen colour
- **AND** each restores its effective colour when the effect ends or its step is left

#### Scenario: Rehearse a configured blink under reduced motion

- **WHEN** the viewer prefers reduced motion and the author rehearses a configured Blink
- **THEN** the element keeps its effective appearance steady
- **AND** Preview and the exported runtime use the same authored settings and respect the preference
