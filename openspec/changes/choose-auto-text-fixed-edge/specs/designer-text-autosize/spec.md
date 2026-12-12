## MODIFIED Requirements

### Requirement: An auto-sized text box grows from its reading-start anchor

Designer SHALL allow authors to pin the left edge, horizontal centre or right edge of an Auto text box independently of text alignment and direction. An element without an explicit choice SHALL keep its previous reading-start anchor. In the untransformed box the selected point on the top edge SHALL stay at the authored position as the text grows or shrinks, with height extending downwards. Canvas, Preview and exported templates SHALL use the same point.

#### Scenario: LTR growth keeps the top-left anchored

- **WHEN** an Auto box with direction ltr or auto and no explicit anchor changes width
- **THEN** the left edge stays in place

#### Scenario: RTL growth keeps the top-right anchored

- **WHEN** an Auto box with explicit rtl direction and no explicit anchor changes width
- **THEN** the right edge stays in place

#### Scenario: Author pins the box independently of reading order

- **WHEN** an author changes the fixed point to Left, Centre or Right
- **THEN** the rendered line stays in place at that edit
- **AND** subsequent content updates keep the selected point in place even in Preview and export
- **AND** the selectable area follows the new width on both sides
