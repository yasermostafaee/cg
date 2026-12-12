## Decisions

Store a single duration for each numbered slot, including existing gap holds. Accept seconds or a whole number of project frames. Convert the chosen duration to source fps and round the total once to project frames. The sequence review shows the resulting length. Count encoded frames against the existing conversion budget before starting.

FFmpeg's output rate alone can leave a final still visible for one frame. Pad the last picture after the optional alpha graph, sample at the project rate and cap the encode at the planned number of frames. Keep one input per slot and keep the filter graph running across RGB and RGBA inputs so queued holds survive. Distinguish the timed conversion in the converter revision and retain the source rate for duplicate detection.

Carry the planned frame count and extension choice only for this placement. Apply the existing duration guard's Extend action at placement, including reuse of a matching video. A longer composition keeps its length. Clearing the checkbox retains the existing overflow prompt. No project edits happen when cancelling the picker.
