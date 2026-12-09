## Why

D-223 adds a continuous return through the authored composition for Loop cycle. An animated
composition can roll back to its starting pose before its next pass.

## What Changes

- Add a Forward or Ping-pong direction to the Loop cycle controls in Designer.
- In Ping-pong, play each forward pass through its authored Intro, Hold and Outro. If another pass
  remains, wait the authored delay, then run the active composition frames backward to its initial
  frame at the authored frame rate. Re-arm the next forward pass at that frame.
- Count forward passes for finite repeats and finish at the final normal Outro. The return plays only
  composition frames. Media and independent content continue to use their existing lifecycles.
- Preserve the selected direction in Designer playback, packaged templates and single-file HTML.

## Impact

- Affected capability `designer-playout-lifecycle`.
- Ping-pong in a Loop cycle requires paired runtime capability 1.3.6. Forward playback retains
  its existing capability requirements.
