## Decisions

Place `keyframesFromLayerStart` on a composition element. Derive time on read so moving or trimming the layer, changing a shared composition and Undo all use the current placement. Use the child's active first frame at the layer start. Keyframes stay at their source frame indices. Never change the placement's own parent transform keys or write into another instance.

D-026 still owns the lifecycle cascade. Only the internal keyframe clock follows the layer. The change does not add a separate delay to timers, audio, video, Lottie, or cue handling. Preserve the existing behaviour when absent or off.

Compute elapsed frame indices by multiplying the time in milliseconds by the frame rate before dividing by 1000. This keeps frame 29 exact at 580 ms (50 fps) and 1160 ms (25 fps), both when painting and when completing a loop.

When both compositions have an Outro start, advance local keyframes from the layer start up to the child's Outro start. Wait there until the parent Outro start. The parent then samples from the child Outro start at one frame per frame, clamped to the child end. The exit wins if the entrance was placed too late. Without a marked pair, play the local track straight through. An untrimmed layer starts at frame zero. The layer end still controls visibility.
