## Decisions

The previous frame field remains readable and does not change until the author edits it. A millisecond value takes precedence, including zero. A new edit replaces the old frame value. Clamp the delay so that at least one composition frame remains in the tail. Scrubbing and live playback use the same end-anchored window. A delay between frames takes effect on the first frame at or after the boundary. Detaching drops the Follow delay.
