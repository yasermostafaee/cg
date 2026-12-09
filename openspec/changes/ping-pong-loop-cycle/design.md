## Direction and timing

The composition's playout settings store an optional direction. Missing direction defaults to
Forward. The setting is active for Loop cycle only. Existing repeat and delay controls continue to
author the forward pass count and the wait at the forward terminal frame.

The shared playout controller uses its existing one-shot frame driver for the return. It maps elapsed
frames to descending frame numbers within the composition's active range and uses the ordinary
composition painter. This preserves animation, authored visibility, lifespan checks and the root
frame observer. The next forward pass runs its normal re-arm and content startup once.

Pause suspends the current wait or frame leg and Resume continues it. Stop cancels a pending repeat.
During the return the controller runs its usual final Outro. During the wait it settles directly
because the preceding forward Outro has already finished.
