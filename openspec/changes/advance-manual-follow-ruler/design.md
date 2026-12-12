## Decisions

An independent video may play under a static scene. Project its open-ended entrance on the existing authoring clock for Static, unmarked Manual and Manual Loop. Preserve live telemetry for marked Freeze and animated roots, including linked child keyframes.

Runtime optimises each constant span separately. A title trimmed only in its exit, for example, supplies real Outro frames but can still report both entrance boundaries at Play. Interpolate towards the most recent report at project rate. Pass consecutive real frames through immediately. Allow authored Middle and cycle seams, Ping-pong direction changes and explicit Stop. Discard a second traversal of the same exit from a background driver. A seek or replay starts with fresh state.

Keep the observed frame out of the media control path. Do not postpone a crawl to simulate its entrance. Keep coordinated keyframed Stop and zero-length cuts on their established paths. Correct floating point errors at frame boundaries for both shared displays.
