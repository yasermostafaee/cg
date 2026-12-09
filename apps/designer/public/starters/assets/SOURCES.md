# Starter artwork sources

## Weather

The five `weather-*.svg` files use one coherent Meteocons Fill icon family by Bas Milius,
from `@bybas/weather-icons` version 2.0.0, `production/fill/all/`.
Upstream: <https://github.com/basmilius/meteocons>. License: MIT; the complete notice is
included in `meteocons-LICENSE.txt` and embedded as an XML comment in each SVG so project and
template exports carry attribution with the image bytes. SVG animations retain `repeatCount="indefinite"`.

`weather-sky-broadcast.png` is a separate background for the additional `iran-weather-cards`
starter, registered under asset key `weather-broadcast-sky`. It was created
with the built-in image-generation tool on 2026-11-04. Prompt direction: a natural-daylight blue and
white cloud sky, with no UI, text or broadcast branding. The generated result is stored directly at
`apps/designer/public/starters/assets/weather-sky-broadcast.png`; existing weather artwork is not
modified or replaced. The owner's photo/video files are visual references only, not bundled assets.

## Maghrib city artwork

The two `iran-maghrib-city-*.png` files are the detailed Persian title artwork and its
alternate palette. The two `iran-maghrib-card-*.png` files are the quieter city artwork
and its reached palette. All four use the built-in ImageGen tool. Each pair ships as
660 × 330 RGBA PNGs with a shared alpha channel. The Designer adds editable text.

### Detailed title prompt

> Use case: stylized-concept
> Asset type: transparent raster panel for a polished Iranian TV Maghrib prayer times lower third, repeated city tile.
> Create one single wide horizontal 2:1 decorative tile, straight-on 2D with a precisely readable irregular outer contour. Fill the image with the asset, a small transparent safety margin at most. The silhouette is a low, broad Persian four-centred iwan arch at the center whose crown lifts the upper contour, tapering into two clipped shoulders with tiny ogee details. The bottom has a subtle shallow central point and clipped corners. It must read as one clean authored shape even at 230 pixels wide, with genuine transparent alpha around the whole silhouette, no outside shadow. Sophisticated, modern Iranian broadcast package, art-directed and restrained: very dark blue-black lapis enamel interior, one smooth turquoise gradient of dusk and muted antiqued gold fine inlaid outlines. Tiny cut-paper silhouettes of a Persian mosque dome and one minaret on the far left flank, and restrained hand-worked star-and-lozenge Persian tile details on right and left extremities. Preserve the central 70% as uninterrupted light-safe dark navy with very subtle matte ceramic texture, room for two lines of dynamically overlaid white text. Dark at center, fine contrast at edges. No words, no numbers, no markings that resemble letters, no watermark, no frame around the canvas, no scene behind the asset. Graphic, intentional forms, tangible fine craft, calm and sophisticated. This is a deliverable transparent-background art asset, not a graphic design mockup.

### Alternate title prompt

> Use case: precise-object-edit. Make only a colorway for the attached exact tile for state change on Iranian TV. Produce the same artwork with precisely the same alpha silhouette, canvas dimensions, framing, all contours, golden trim, dome and minaret and floral details in exactly the same positions and at the same scale. Apply one coherent evening color grade: change the midnight-blue center to rich luminous dark emerald teal (center approximately #124D46), the lapis flanks to brighter Persian turquoise/patina, and slightly warm the existing brass outline toward honey/gold, so the tile lighting reads distinctly active next to the idle blue tile but white overlaid graphics will remain highly legible. All details and silhouette must coincide exactly with the reference, which is the fixed geometry. Do not zoom, shift, change outline, add ornaments, add features, or write any text. True transparent background, preserve the alpha margins and cutout.

### Compact city tile prompt

> Use case: stylized-concept. Create a single minimalist translucent-edge Iranian TV lower-third city tile asset, approximately 2:1 aspect ratio, viewed perfectly straight on. This will be repeated six times at only 218 pixels wide, so make it quiet, highly legible and graphic. One solid dark midnight-petrol field with very subtle ceramic enamel feel, a clean low silhouette with chamfered ends and a single slight four-centered-arch rise in the CENTER of the top edge (gentle, modern geometric nod to Iranian architecture, not a U-top rectangle), a very fine desaturated pale-brass inlay tracing the perimeter, tiny single paired diamond accents only at the two extreme edges. Preserve a completely uninterrupted dark text-safe central 80% with ample height for a city and fixed time. Field should stay almost uniform. The two slim points at either shoulder can read even tiny. Use true transparent alpha around the whole silhouette, 3% safety margin, no outer shadow. No text, numbers, flourishes, actual mosque imagery, ornate filigree, floral decoration, mock-up or watermark.

### Reached city tile prompt

> Use case: precise-object-edit. Make only the on-air reached colorway of the attached exact tile. Keep all geometry, canvas size, exact cutout outline, center arch, tiny diamonds, and the same delicate gold inlay in exactly the same positions. Recolor only the almost-black petrol enamel interior to an unambiguously brighter rich jade-green (#1B664B center) and warm its gold hairline slightly toward warm amber, so one active tile is distinguishable from five dark waiting tiles at 218 px despite preserving the outline. Flat, quiet field suitable for white text. Preserve transparent alpha background and the crop. No additional artwork, patterns, objects, shadows, text or watermarks.

## Azan countdown artwork

The built-in ImageGen tool created `countdown-azan-artwork.png` and recoloured
it for `countdown-azan-reached.png`. Both ship as 1500 × 249 RGBA PNGs with a
shared alpha channel. The title, timer, and at-zero announcement are editable
Designer elements.

### Countdown artwork prompt

> Use case: stylized-concept. Asset type: a premium Persian TV broadcast countdown ident background, one transparent horizontal graphic for Azan at sunset. Make the opaque artwork an ultra-wide low strip, around 5.2:1 width-to-height, occupying almost the entire width but only the middle half of the source canvas so the transparent top and bottom can be cropped. A bespoke asymmetrical silhouette: slim taper at left, a low continuous baseline, one stepped skyline feature on the far right with the dome and minarets of a historically inspired Persian mosque and one small crescent; keep all details contiguous with and rising only slightly above the strip. Refined graphic relief inspired by dark lapis enamel and fine etched Persian architectural tilework, studio-art-directed modern broadcast graphics. Cyan/turquoise reflections on the dome, warm copper sunset on the far-right horizon, soft antique-brass filigree accents, an almost black petroleum-blue field. Rightmost seventh carries the pictorial detail, drawn as elegant restrained layers. Entire LEFT HALF plus CENTER through the 76% point stays flat dark navy and visually calm for later large text and a countdown. Gold hairline inlay along the bottom, purposeful asymmetry, broad quiet spaces, highly restrained and timeless. The design has real alpha around its silhouette and no shadow outside. Do not render text, numbers, countdown, graphic mockup, separate panels, separate floating objects, checkerboard, branding or watermark.

### Reached artwork prompt

> Use case: precise-object-edit. Make only the on-air reached colorway of the attached exact artwork. Pixels, spacing, gutters, subject position, thin left taper, right architectural silhouette, dome and minarets, horizon and crop must match the supplied background; retain its true alpha cutout and same canvas. Grade the very dark navy painted frieze toward deep jade petroleum teal, the turquoise dome toward richer emerald, the old brass edge toward soft antique gold, and increase the warm glow from existing windows and sunset a little. Keep the dark field rich and readable and preserve all dark/matte regions. Preserve the exact architecture and perspective. No new elements, no repositioning, no text, no numbers, no background, no outside shadow.

### Single-line layout artwork revision

> Use case: precise-object-edit. Edit the attached exact transparent broadcast artwork. The user approved the mosque and sunset; preserve the rightmost architectural dome, minarets, gold baseline, turquoise tilework, sunset, their scale, position and exact silhouette. Preserve the canvas size and transparency. The only change is to make the EXISTING navy enamel frieze taller across the left and center so editable countdown typography can sit directly on the art. The horizontal gold base at original y≈494 stays absolutely fixed. Raise the top edge of the dark continuous frieze from original y≈430 to y≈330 across x≈400 to x≈1500 on this 2172×724 image, starting with the same gracefully rising tapered sweep from the very far left tip and curving down smoothly near the right floral flourishes to join the existing mosque ornament. Essentially a single continuous architectural strip with a quiet text-safe dark surface about twice as tall across its middle. Keep the navy surface broad, dark, calm, high contrast and only lightly enamel-textured across the title/timer area. The shape must feel part of the drawing itself, with smooth curved shoulders and no freestanding rectangle, panel, card, border frame, divider or UI. Do not cover, resize, move or redesign the right-hand mosque. Alpha transparent outside the full artwork. Add no words, numbers, mockup, marks, shadows, symbols, or image outside of the existing silhouette except the raised frieze itself.

> Use case: precise-object-edit. Make only the on-air reached colorway of the attached exact artwork that already has the smoothly raised continuous navy strip. Preserve the exact image dimensions, mosque, sunset, gold baseline, left taper, raised continuous arched silhouette, right minarets, placement, texture, proportions and transparent alpha. Recolour the dark blue of the existing raised frieze toward deep, very dark jade petroleum teal with enough dark contrast for cream or white editorial type. Grade the existing turquoise dome toward richer emerald and warm the existing glowing gold windows and gold baseline slightly. Preserve the original silhouette pixel positions. No new shape, overlay, rectangle, foreground text, numbers, shadow, logo or background.

### Shallow arc and sunset repair

ImageGen repaired the original artwork in two passes. The first repainted its upper navy contour
with a gentler, longer and shallower rise, retained the gold baseline, and blended the dark
enamel into the brass tilework. The second local edit tapered the far-right sunset into real
alpha behind the mosque, preserving the minarets, dome and full transparent canvas. A third
precise edit graded the same silhouette toward dark jade and warmed the existing gold windows for
the at-zero state. Both PNGs use the same alpha channel and 1500 × 249 delivery crop.

### Straight lower-third band

ImageGen edited the approved mosque artwork to make the navy text surface a slender rectangle
with a straight antique-brass upper line, matching lower baseline and small bevels. The strip
continues beneath the tilework and the sunset still blends into alpha. Its second palette changes
the navy enamel toward emerald jade at zero. Both PNGs share the same 1500 × 249 alpha silhouette.

## Iran Premier League

Standings and club crest sources were read on 2026-11-04 from the page requested by the owner:
<https://www.varzesh3.com/football/league/6/لیگ-برتر-ایران>.
The `league-*.png` filenames retain the upstream file token from
`https://match-cdn.varzesh3.com/football-team/<token>.png`.
The source displayed 18 team rows (Persepolis through Mes Shahr-e Babak), last updated
9 Aban 1405 at 19:38. Its order, scores and explicitly noted two-point Malavan deduction are
preserved as a static teaching sample. Each crest was matched to its own table row, not inferred
from a separate team-name list.
They are examples, not a live feed. Club marks belong to their respective owners; no independent
redistribution license is asserted. Confirm asset rights before redistributing a customer pack.

## Wide Quran slides

Each `quran-wide-*.png` is an original, deterministic 1920×1080 slide. The owner's five supplied
reference screenshots established the cream/gold ornamental style, title/verse layout and Persian
translation wording. They are references only: no screenshot pixels, player bars or website marks
are reproduced. These wide slides supersede the earlier two-page-spread design.

Arabic for Al-Fatihah 1:1–1:3 was verified against <https://quran.com/fa/al-fatihah> and is laid out
as exact Unicode text with the Amiri Quran font, not generated/redrawn by AI. Persian wording follows
the owner's supplied examples. Decorations are original vector paths. The bundled Amiri Quran font
comes from <https://github.com/google/fonts/tree/main/ofl/amiriquran> under SIL OFL 1.1; its complete
license accompanies the regeneration font at `tools/quran-slide-source/OFL.txt`. Persian text uses
the repository's already licensed Vazirmatn. Regenerate with
`node tools/generate-quran-slide-assets.mjs`; no network requests or new dependencies are needed.

## APASAI

`apasai-logo.svg` is the repository's existing APASAI mark, with its transparent dark-background
variant and the exact brand-blue arc. It does not include the app icon's white rounded-square tile.
