## Decisions

Fit video pixels inside both tile sizes without changing the square hit target or image asset styling. Preserve the robust poster loader. An alpha check on a 64-pixel square probe bounds readback work. Stop at the first visible frame. Do not retry on abort, decode failure or an unreadable canvas.
