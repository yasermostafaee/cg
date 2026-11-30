## Implementation

- [x] Supply searchable offline HTML manuals with chapter and section navigation, local images, and English, Persian and Arabic content.
- [x] Expose the Designer manual from Home and Help, its first exercise from Start Tutorial, and the Control manual from the console header in the interface language.
- [x] Document Designer elements, their properties and context menus, keyframes and timing, Steps, Rules, Preview and export. Include the video-backed Crawl, a graphic separator and a delimited headline file.
- [x] Trace file-backed Repeater and weather Sequence examples from Designer to the operator. Verify the practice workbooks, CSV and JSON against the corresponding application readers.
- [x] Document Control layer actions, multi-plate authoring, preset and focus operation, on-air permissions, source ownership, audio, station setup and recovery.
- [x] Exercise the in-app readers on Windows using the built products. The focused Edge tests cover navigation, search, RTL, language switching, real images, local fonts, interactive illustrations and a workbook download in each app.
- [x] Read every chapter from disk in all three languages and check image loading. Check the offline library and the narrow-screen reading layout.
- [x] Preserve the embedded Control guide's accessible name and frame title when the pointer enters it, including during chapter navigation.
- [x] Verify `aeb45487` on Linux, including both in-app guides. Designer passed 497 Playwright tests and CG Control passed 590. [Linux run 46326354333](https://github.com/yasermostafaee/cg/actions/runs/46326354333).
- [x] Copy the three 1.3.0 internal installers for `aeb45487` and verify their SHA-256 checksums. The installed application payloads contain 41 Control guide assets and 54 Designer guide assets matching that commit, including all 56 screenshots. [Windows installer run 46330674515](https://github.com/yasermostafaee/cg/actions/runs/46330674515).
