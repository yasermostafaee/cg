## Decisions

Reserve the converted aspect ratio independently of the current decoded frame. Fall back to the baked crop or source dimensions, then 16:9 if no dimensions exist. Keep the 140 px cap, transparency grid and full-frame contain fit.
