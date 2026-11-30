# Preview background design

## Local workspace

Store one background preference per console in `cg.runtime.pvw-playlist-background.v1`.
Only `playlist` enables the picture. A missing or unreadable value uses the checkerboard. The PVW toolbar offers **Show Playlist behind preview** or
**Show transparency checkerboard** as appropriate. Localize both actions and the unavailable
status in English, Persian and Arabic. Share the preference across the docked, maximized and
floating instances of the monitor.

Compose the picture inside the same fitted channel raster as the local preview. The image is
the lowest paint layer and does not receive pointer events. Transparent parts of a graphic
display the background. Opaque artwork and authored positions stay as rendered. The current
raster dimensions, source display aspect and clipping keep the image and the graphics aligned.
Retain template outlines, safe areas and draft interactions in their existing layers.

## Source and lifetime

Take the current logical channel and verified active engine from programme topology. Resolve
the matching clean Playlist route using the existing authorized Playout source preview
capability and the correct physical engine and source-channel mapping. The dedicated source
carries the Playlist picture before live graphics are mixed in. Use the existing snapshot
batch, which refreshes roughly once per second. The Bridge projects the logical channel only
from an explicit D10 Playlist host and channel on the catalogue's own engine. It also labels
each fresh picture with the physical channel selected upstream. Topology confirms that the
active monitor member's origin and physical channel match the configured preview engine.
PVW requires all three checks, including with a differently numbered backup channel. A
Bridge without these fields leaves the checkerboard available.

Keep the currently requested source bound to its channel, engine and preview connection. Drop
the image on an identity change or loss of freshness before requesting or displaying a
replacement. Recover automatically on the first current and valid picture from the authorized
route. A fresh black frame with a valid picture indication is a usable frame.

Open preview demand only while the Playlist background is requested and PVW is visible. Moving
the panel, hiding it or returning to the checkerboard releases any unused demand. Views of the
same PVW share demand instead of creating parallel preview sessions. Viewing the background
uses only the picture and does not change Playlist gain, monitor sound or Playout state.

## Verification

Exercise the normal and floated PVW paths with distinct pictures for the clean Playlist,
Programme and another channel. Include a transparent overlay and an intentionally opaque
template, a raster change, a source change, a reconnect and a fresh black picture. Inspect
transport requests to establish that the switch and preview transport do not send programme
commands or request audio for the background.
