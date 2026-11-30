## 1. Implementation and verification

- [x] Add independent Layer details and Position disclosures with visible state and draft summaries.
- [x] Use compact field rows and retain complex editors and the footer.
- [x] Verify Ready state, keyboard disclosures, collapsed Position draft and complex field editing
      in Windows Chromium. The focused run passed 22 cases covering Inspector geometry, ticker
      lists, nested Fields, file-backed Sequences and date/time pickers.
- [x] Chromium verified full-width text inputs and draft retention in the narrow companion beside
      each maximized monitor.
- [x] Chromium verified same-row Sequence navigation and load controls, the file chooser, and the
      full-width layout at 200% with right-to-left text.
- [x] Make Timing collapsible and retain all three disclosure choices when switching layers.
- [x] Windows Chromium verified disclosure retention on wide and narrow layouts, with Position
      drafts scoped to their rows.
- [x] Verify Timing order, the separate scrollport and footer, responsive Position and effects, and
      stacked preset name and status in Windows Chromium.
- [x] The [Linux Playwright job](https://github.com/yasermostafaee/cg/actions/runs/46455986117/job/141979122638) for `59926b92` passed with 592 Control cases, including the narrow Inspector, Sequence navigation and the 105-page book.
- [x] Check the Position, Preset effect and Input effect groups against the approved color values in Windows Chromium.
- [x] Group the input and preset effects in a dedicated Inspector section.
- [x] Add individual disclosures and one header toggle for all sections, with English,
      Persian and Arabic labels.
- [x] Windows Chromium verified independent effects, keyboard focus, staged edits, row switching,
      translated actions, and disclosure state through maximization, floating and redocking.
- [x] B-468 removes the duplicate rule between collapsed Timing and Position.
- [x] B-468 follow-up uses the same leading rule and padding for Timing and the other sections.
- [x] Windows Edge passed all seven Inspector geometry cases, including equal collapsed spacing
      and a leading divider in all three interface languages.
- [x] The same Linux run passed the expanded and collapsed Inspector section checks and book controls in Fields.
- [x] Follow the approved collapsed layout in both states: draw the divider at the end of each
      section and indent its editable controls and read-only facts from the heading.
- [x] Windows Edge verified the trailing divider and the Mode label’s indent beyond the
      Timing title in English, Persian and Arabic. All 17 focused browser cases passed, including
      the narrow PGM/PVW companions, the four-preset row and Sequence fields at 200% text.
- [x] Windows Edge passed all seven Inspector geometry cases, including Timing and Position
      borders with the English, Persian and Arabic disclosures.
- [x] Chromium and Edge verified same-line Sequence navigation in the indented Fields section
      at 1280×720 with a 105-page book in English, Persian and Arabic. At 200% text the controls
      wrap within the panel. All 20 focused geometry and book cases passed across both browsers.

The [Linux run for c019352a](https://github.com/yasermostafaee/cg/actions/runs/43015973303/job/130509988163)
found five layout failures that prompted the companion-width and Sequence-width follow-up.
