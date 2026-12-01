# Tasks

## Implementation

- [x] Add the persistent console preference, PVW toolbar action and localized unavailable status.
- [x] Resolve the selected channel's authorized clean Playlist picture on the active engine.
      Discard stale pictures and release unused demand. Keep a checkerboard on unsupported stations.
- [x] Draw the silent picture in the fitted channel raster beneath the existing local preview.

## Verification

- [x] Exercise the first-run checkerboard, both toolbar actions, persistence and docked,
      maximized and floated PVW, including localized labels.
- [x] Verify alignment with transparent and opaque graphics in multiple raster sizes, including
      safe areas and template outlines.
- [x] Verify channel and engine changes, delayed frames, disconnect and reconnect, unavailable
      routes and fresh black frames. Assert that the PGM return is never substituted.
- [x] Verify read-only picture demand, shared use across panel modes, cleanup and silence.
      Assert that background and PVW transport actions leave programme commands and audio alone.
      Five browser scenarios passed in pinned Chromium and Edge, including 4:3 geometry, A/B
      failover and floating PVW. Existing rehearsal and safe-guide cases were exercised in Edge.
- [x] The full [Linux Playwright job](https://github.com/yasermostafaee/cg/actions/runs/46556687215/job/142333509708) passed on `05afee24`. It includes all six PVW background scenarios.
- [ ] Verify the clean source and the visible overlay on a compatible station.
