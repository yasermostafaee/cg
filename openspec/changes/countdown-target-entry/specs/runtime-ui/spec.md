## MODIFIED Requirements

### Requirement: CG Control SHALL type a date and time in segments, in three calendars

CG Control's date and time control SHALL be the same contract as the Designer's (rules in
`@cg/text-shaping`, behaviour in `@cg/gesture`): ONE date input masked `YYYY/MM/DD` when a date is
needed and ONE 24-hour time input masked `HH:MM:SS` by default, `HH:MM` at minute precision or
`HH` at hour precision. Each SHALL have a picker. The calendar icon opens the month (right to left
for Jalali and Lunar Hijri) and the clock icon opens the visible time units and `Now` in the
console's anchored panel. The control SHALL accept digits in any set and supply the separators.
It SHALL refuse impossible values with a reason (month 13, the 31st of a 30-day month, 25 o'clock).
It SHALL support overwriting a digit in the middle, ↑ / ↓ on the part under the caret, paste and
relative presets (`+1 min` / `+5 min` / `+1 h` at default precision). Jalali SHALL be the default,
with Gregorian and Lunar Hijri available. The browser SHALL remember the choice
(`cg.runtime.calendar.v1`, Jalali stored as `solar-hijri`) and show the other two calendars' dates as
facts. The solar calendar SHALL be called `Jalali` on every button, fact and
tooltip. Every calendar switch SHALL show at once — the switch back to the first calendar shown
included. The Lunar Hijri reading SHALL take the station's day adjustment. It SHALL work
keyboard-only, at 1280×720 and at 200 % zoom, and in a right-to-left page the date SHALL still read
year / month / day left to right.

The Inspector SHALL show the current countdown target and an edit action. The edit dialog SHALL
contain the target controls, the existing relative presets, and a custom duration from now. It SHALL
accept a positive duration in whole seconds, in `h:mm:ss`, `m:ss` or seconds, including Persian
digits. A time-of-day target SHALL accept custom durations shorter than one day. Done SHALL stage the
new target in the Inspector only when the visible date and time are complete and valid. Cancel or
Escape SHALL discard the dialog edit. Update or Update on air
SHALL remain the operator's explicit action to apply the staged target.

The Inspector summary, edit dialog and editable Repeater rows SHALL respect the template's authored
countdown target precision. Missing precision SHALL retain second entry. Typed, picked and relative
targets SHALL use zero for omitted local units without rounding up. Duration entry SHALL retain its
whole-second precision. The operator SHALL retain the existing staging, validation and Update workflow.

#### Scenario: Respect the authored precision requirement

- **WHEN** CG Control checks the compatibility of a template using minute or hour target precision
- **THEN** it requires runtime 1.3.8 or later
- **AND** explicit or default second precision adds no such requirement

#### Scenario: Edit only the target units the author chose

- **WHEN** a minute-precision countdown field is shown in the Inspector, its dialog or an editable Repeater row
- **THEN** the summary and mask show hours and minutes and the picker omits seconds
- **WHEN** an hour-precision target is edited
- **THEN** only hours appear for the time and a date-and-time target still offers its date
- **AND** older templates without precision metadata retain the seconds control

#### Scenario: Apply a target with lower units set to zero

- **WHEN** a minute-precision target is entered as 17:42 or Now or Add time yields 17:42:59
- **THEN** the effective local time is 17:42:00 and Done stages it without sending an update
- **AND** the corresponding hour-precision target uses 17:00:00
- **AND** Cancel discards the edit and only Update applies a staged edit

#### Scenario: Edit the target without expanding the Inspector

- **WHEN** a row has a countdown target
- **THEN** its Inspector shows the target and an edit action
- **AND** its date, time, calendar and relative controls appear in the dialog

#### Scenario: Stage a custom relative target

- **WHEN** the operator enters `۱:۳۰:۰۰` and chooses Add time at default precision
- **THEN** the dialog shows the target 90 minutes from the time of that action
- **AND** Cancel discards the dialog edit, while Done stages it for the Inspector's Update

#### Scenario: One instant in three calendars

- **WHEN** the operator types `1405/12/29 21:45:00` in Jalali and switches to Gregorian, then
  Lunar Hijri
- **THEN** the inputs read 2027/03/20 and 1448/10/12 — the same instant, nothing re-stored

#### Scenario: The calendars are Jalali, Gregorian and Lunar Hijri

- **WHEN** the control is shown
- **THEN** its calendar buttons read `Jalali`, `Gregorian`, `Lunar Hijri`, and the facts beside a
  Gregorian reading name `Jalali`

#### Scenario: The owner's refusals

- **WHEN** the operator types `1405/13/40` into the date and `25:61` into the time
- **THEN** each is refused with its reason (`There is no month 13.`, `Hours run from 00 to 23.`) and
  nothing is staged

#### Scenario: Every switch shows at once

- **WHEN** the operator clicks Gregorian, Lunar Hijri, then Jalali
- **THEN** each switch is shown on its own click — in Chrome, 2–4 ms from the press — with no other
  event needed

#### Scenario: The pickers

- **WHEN** the operator picks a day from the calendar icon's month and a minute from the clock icon at default precision
- **THEN** the date takes the day and keeps its time, the time takes the minute, and `Now` sets now

#### Scenario: The control fits at 200 %

- **WHEN** the console is at 1280×720, zoomed to 200 %, and then turned right-to-left
- **THEN** neither input clips its digits, none leaves the dialog, the year stays first, and each
  picker opens inside the window
