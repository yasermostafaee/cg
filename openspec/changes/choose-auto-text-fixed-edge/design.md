## Decisions

Use an optional horizontal anchor on Auto text. An unset anchor keeps the original translation for old projects. Use the same anchor fraction in selection and rendering. The text node keeps its intrinsic size and grows downwards. Scene X refers to the chosen point. When changing that point, compensate the authored X and position keys for the current width in one undoable edit.

The runtime positions the element with CSS, including keyframed and bound transforms. The editor measures only when placing controls or adjusting the author’s chosen origin. The runtime compatibility guard covers exported Auto text that needs this behaviour.
