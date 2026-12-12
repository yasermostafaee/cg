## Decisions

Keep the existing start cue for content. Extend the real frame sweep through Outro start when a visible Follow video needs a Freeze. A clip with a matching duration advances normally, and short clips can finish their available middle early. Preserve the existing head and tail mapping for excess source footage. Keep Loop middle, detached video, ordinary scrub, manual Stop and delayed exit ownership intact.

Reuse the warmed media decoder with the current scene’s exit ownership. Clear obsolete exit-style snapshots after rebuilding. Restore authoring only on an explicit ruler action after the Rehearse picture has cleared, including a request for the final frame. The dedicated Preview remains clear. Do not send runtime-owned cursor updates back as scrubs.
