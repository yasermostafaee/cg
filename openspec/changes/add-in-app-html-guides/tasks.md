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

## Reader orientation and language-matched samples

- [x] Begin both manuals with the product, its workspace and a first practice task. Keep the explicit Designer tutorial deep link and move advanced workshops to the end of the contents.
- [x] Photograph 19 Designer examples separately in English and Arabic, keep the original Persian captures, and use the matching artwork in the library, chapter and enlarged image.
- [x] Bundle editable English and Arabic practice projects for the guest title, crawl, weather cards and paged weather. Supply matching workbooks and CSV for the nine-city exercise.
- [x] In Windows Edge, open both built guides through the application UI. Follow each introductory sequence, switch the Designer example between English, Arabic and Persian, enlarge it, and download a practice file.
- [x] Open all 258 chapter routes from disk in Edge across English, Persian and Arabic. Check shelf links, narrow layout, search, figure zoom and downloads of eight localized Designer projects and the two localized weather workbooks.
- [x] Verify the two localized weather workbooks against the application reader. Both match the corresponding CSV headings, nine city rows and weather choices.
- [x] Verify both packaged guides and shelf links in four focused release tests. Confirm through a Turbo dry run that both builds and the release test hash the guide assets they use.

## Review before packaging

- [x] Updated the Persian, English and Arabic manuals with 14 Designer and four Control captures.
      The four-page installer guide uses the current Bridge configuration screen.
- [x] Both apps passed 16 focused Windows browser checks for history, reading and print.
      All 105 release tests passed, including outdated UI, replaced screenshots and a missing
      in-app history. Compared both production builds with the reviewed manual files.
- [x] Record the carrying Linux guide tests and Windows installer checks.
      The [Linux browser tests](https://github.com/yasermostafaee/cg/actions/runs/49051243708/job/150880639274)
      passed on `a0b5bd75` with the same application payload as the
      [Windows installers](https://github.com/yasermostafaee/cg/actions/runs/49043451807/job/150858124687)
      built from `ba014113`. Verified the offline chapters and illustrations in all three languages.

## Printing

- [x] Add chapter and whole-guide print actions with clean paged flow, localized figures and static illustration stages.
- [x] Keep a printable chapter in the host document while the guide is open, and route the reader’s chapter and whole-guide actions through the same native print dialog.
- [x] Print the open chapter from both built apps and from disk in Edge, in English, Persian and Arabic. The two-page A4 outputs include both figures and the final instructions. Print the complete Persian Designer and Arabic Control manuals through both entry points and verify chapter order. A small-paper table spans three pages with its header repeated.
- [x] Add localized Print to the right-click menu inside both readers and their application dialogs. Print the current chapter from either location and the index from the standalone library.
- [x] Verify the single Print item in both built applications and the standalone readers and library. Six focused Edge tests cover the native PDF, modal and document context menus, keyboard dismissal, Arabic and Persian labels, and a narrow viewport. Native browser inspection confirmed exactly one context action in both products.
- [x] The [Linux Playwright job](https://github.com/yasermostafaee/cg/actions/runs/46455986117/job/141979122638) for `59926b92` passed all 501 Designer and 592 Control cases, including all six guide printing and context-menu tests.
- [x] Verified SHA-256 and build stamps for all three 1.3.0 installers from the [Windows packaging job](https://github.com/yasermostafaee/cg/actions/runs/46464263395/job/142008527619). The installed payloads contain all 47 Control guide assets and 106 Designer guide assets from `59926b92`, including 19 English and 19 Arabic Designer illustrations and eight editable projects.
