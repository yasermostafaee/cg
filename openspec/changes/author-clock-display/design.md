# Design

Use the canonical formatter and retain its minute overflow calculation. Persist optional style and count fields on ClockElement. Share the separator painter between initial and running frames so blink reserves the same horizontal space.

Apply the saved spacing and offset to literal runs between displayed numbers in any supported digit script. This includes both hyphens in `HH-mm-ss` and leaves the countdown sign and meridiem in their original positions. The existing blink option still toggles the actual colon glyphs.

Derive the preset and delimiter from the existing clock format. A preset writes the equivalent
format tokens to the same format string. Change only the delimiter between numeric parts,
preserving the space before `a`. Single-part formats need no delimiter. **Custom** opens the
current string for editing, including any previously saved literal text. Opening a clock leaves
its stored format intact. Keep the existing formatter's behavior for elapsed and remaining values,
including total minutes. Neither preset nor delimiter selection adjusts the target or its precision.
