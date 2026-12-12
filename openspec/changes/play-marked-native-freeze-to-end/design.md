## Decisions

The runtime owns the frame range and when the stage clears. A static picture can avoid redundant paints, but a marked interval still has a duration. Keep the existing instant cut in Static mode and for empty ranges. Preserve media-owned and content-driven exits to avoid a second delay. Rehearse must follow the actual picture through the final frame.
