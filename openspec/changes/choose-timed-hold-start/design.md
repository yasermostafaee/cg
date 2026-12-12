## Decisions

The optional per-composition `holdTimerStart` belongs to the author. An omitted setting resolves to Outro start for Freeze and Loop middle. Explicit choices survive behaviour changes. The two-choice control and the timing plan use the same default. Operator duration overrides still change only `holdMs`. The timer runs in playback time and excludes pauses.

A shared calculation uses the nonnegative length of the Middle at project fps. Loop passes include the first traversal. The final pass is armed in advance on the existing frame driver, avoiding a race between a timeout and a wrap. An exact seam leaves immediately, even if a frame was dropped. Freeze subtracts the opening traversal only when counting from Hold start. A zero-span range retains its ordinary wait.

Keep the existing independent content clocks, unchecked tracks and delayed media exits. Content-driven completion and manual Stop retain their behaviour. Preserve the stored duration, per-cycle delay and reverse leg. New exports that depend on timer origin or timed looping require a compatible runtime.
