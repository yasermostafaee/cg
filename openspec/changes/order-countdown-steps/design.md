The Steps dialog moves the edited record to its descending threshold position before
asking the existing schema to validate the draft. The editor follows the moved record.
Manual reorder inside a group still moves a record between the existing thresholds.

For a duplicate, place the edited record after the matching threshold so validation
marks the edited row. The original saved list stays in effect while the draft is invalid.
Keep an active rehearsal on its original record when the order changes. If a valid edit
resolves an invalid draft, return to Live so that the rehearsal cannot point to a different
record in the newly saved list.

The clock already reads signed elapsed time independently of its displayed digits. No
schema or runtime changes are needed for steps after zero.

## Configurable Blink

The existing Blink boolean and optional `durationMs` keep Off, On and Timed compatible with
saved projects. An optional `periodMs` stores a full visible/hidden or original/alternate cycle,
with equal time in both states. The default is 1000 ms. An optional `color` object names a
property the target owns and its alternate colour. Visibility Blink uses the same layout
wrapper as the existing effect.

The active step and its rehearsal share the existing Blink clock. Begin in the effective
visibility or current colour. The animation releases that property at the end of a timed
effect or when leaving the step, including when a duration ends partway through a cycle.
An enabled Blink with a specified period or alternate colour requires runtime 1.3.5 and uses
the resting appearance when the viewer prefers reduced motion. Existing records keep their
current runtime compatibility and cadence.

## Changes editor

The right-side table uses each targeted element as its main row. It presents the element
heading once and places the individual property editors and their delete actions within the
group, while keeping the flat authored records. The existing element filter and Add change
actions apply to that table. The step list stays in the left sidebar, with a visible selected
state distinct from the active step's editor.
