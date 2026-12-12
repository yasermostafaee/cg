## ADDED Requirements

### Requirement: Canvas frame values remain together

The Designer canvas transport SHALL present the frame number, slash and total as one unbroken, visible value during authoring and Rehearse.

#### Scenario: An author narrows the editor

- **WHEN** a 271-frame clip is shown in Rehearse in a 1116-pixel-wide window
- **THEN** the complete value appears on one line without overlapping the elapsed time or buttons
- **AND** narrowing the window to 1024 pixels keeps the readouts and controls accessible
