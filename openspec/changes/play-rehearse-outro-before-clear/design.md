## Decisions

Stop is a request. The runtime reports progress, and stop.end owns the final cursor position. Ignore stale pre-Out reports. Retain the coordinated display clock when a content-driven keyframed Outro reports boundaries only.

A Stop during Intro has no one-shot Hold tail. Include it in the existing Outro frame callback alongside any media driver. Checking the phase avoids restarting a finished tail whose completion promise has already cleared.
