## Design

The Designer transport owns a monotonic clock for the current playback session. It reads existing
playback state and uses local updates. The authored playhead and time-based content continue to
use their respective clocks. Pause preserves the elapsed value, and a stopped session resets it.
An outro continues counting until the session settles.

An explicit authoring seek, including one to the current frame, selects the ruler time.
Derive it from the clamped frame and project rate. Keep this choice in session state only.
Transport updates clear it so a completed session still reads zero. Ordinary Pause and live
Freeze retain their session clock until a seek ends the session.
