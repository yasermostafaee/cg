## MODIFIED Requirements

### Requirement: Columned items editing

The shared items editor SHALL render one column per child field
(`columns: {key, label}[]` derived from the child composition's fields) in
BOTH the inspector and the preview field form. Editing a cell SHALL update
that row's rendered values and preserve unknown item fields.
`B-106`: In the inspector the editor SHALL know the row limit. It SHALL
withhold `Add item` once the rows reach the limit and display the reason
("At most N rows (max items). Raise max items to add more."). A row past the
limit SHALL read "not shown", show the reason in its title, and stay editable.

`B-473`: A text field bound to an absolute or time-of-day countdown target in
the Repeater's child composition SHALL use the Designer Preview date and time
control in the structured row editors. It SHALL use the bound clock's target
mode and the child's digit setting. It SHALL display existing target values
and commit valid changes using the canonical ISO value with an offset for
absolute targets or canonical time value for time-of-day targets. Project and
Excel row data SHALL use the same canonical strings.
All inputs in a row SHALL align at the top when the date and time control
has calendar options and supporting text beneath its inputs.

`B-474`: An image field offering choices and uploads SHALL display a compact
picker with a thumbnail and a separate, keyboard-accessible upload icon with
a tooltip. The visible column title SHALL name their accessible group, and each
action SHALL have its own accessible name. Both controls SHALL fit within the image
cell and align with the other inputs when a date and time control is present.

#### Scenario: A cell edit updates the row

- **WHEN** a row cell is edited in the items editor (inspector or preview
  field form with columns derived from the child's fields)
- **THEN** that row's rendered values update and unknown item fields are
  preserved

#### Scenario: The inspector refuses a row past the limit

- **WHEN** a repeater with `maxItems: 3` already has 3 rows
- **THEN** `Add item` is withheld with its reason, and pressing it adds nothing

#### Scenario: Rows past the limit are flagged

- **WHEN** a repeater has 4 rows and `maxItems` is lowered to 2
- **THEN** rows 3 and 4 read "not shown", with the reason as their title

#### Scenario: Edit an existing countdown date and time in a Repeater row

- **WHEN** a child composition has a field bound to a date-and-time countdown
  and a Repeater row already contains an ISO value with an offset
- **THEN** the row shows the stored instant in the shared date and time control
- **AND** the date and time inputs line up with the other columns' inputs
- **AND** Escape dismisses the picker and keeps the rows dialog open
- **AND** selecting a date and time and applying the rows saves the new
  canonical target in that row, preserving values in the other rows

#### Scenario: Edit a time-of-day countdown

- **WHEN** a child composition field is bound to a time-of-day countdown
- **THEN** the row offers the shared clock control and commits a canonical time

#### Scenario: Choose or upload an image alongside a countdown target

- **WHEN** a row contains an absolute countdown target, a text field and an
  image field offering choices and uploads
- **THEN** the image thumbnail picker and upload icon fit in the image cell
  alongside the first line of the date and time control
- **AND** the visible column title above both actions is announced as their group name
- **AND** choosing a project image or uploading a local image updates the row
  thumbnail and applying the rows saves the resulting image
