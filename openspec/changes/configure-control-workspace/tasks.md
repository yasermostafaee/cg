## Implementation

- [x] Add local panel positions and named UI profiles without station writes.
- [x] Keep retained panels and resize direction correct when positions change.
- [x] Consolidate New multi-plate layout under Templates and update affected browser fixtures.
- [x] Windows unit and DOM tests cover legacy shell records, local profile restoration and independent session monitor visibility (23 tests across three files).
- [x] Windows Chromium verified the physical default and rearranged panel positions at RTL, including opposite pointer drags on the Inspector dividers, resizing the lower monitor strip, and the narrow Inspector overlay. The preview pane and selected row stayed mounted. Save, load, delete, and reload restored the expected UI profiles and panel sizes.
- [x] Windows Chromium verified New multi-plate layout through Templates and exercised layout authoring, Focus, PVW input audio without programme commands, and existing layer-profile safe guide save and load.
- [ ] Record carrying Linux Playwright verification.

- [x] Windows Chromium verified that the reset is available in General, is disabled at the shipped default, is absent from the Layers header, and restores the default panel layout.
- [x] Add an optional side-by-side layout for regular and live layers and retain it with UI profiles.
- [x] Windows Chromium verified the two columns, shared filtering, retained selection, narrow
      fallback, restored profile and reload, and the column order in Persian.
- [x] Windows Chromium verified the Layers side by side button uses the layout accent while active and hovered, and the neutral style when inactive.
