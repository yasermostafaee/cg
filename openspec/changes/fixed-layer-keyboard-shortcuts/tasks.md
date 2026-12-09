# Fixed layer keyboard shortcuts

- [x] Validate and persist optional assignments in the fixed layer bank.
- [x] Add assignment, conflict feedback and unbinding to the Layers section of Station setup.
- [x] Invoke the existing row action from the selected channel, including its Clear confirmation.
- [x] Verify the binding in Chromium, with a filter, in full-screen Preview and with editing focus.
- [x] Record carrying evidence for Play, Stop and Clear. The [Linux Playwright E2E step](https://github.com/yasermostafaee/cg/actions/runs/43076672702/job/130718280080) passed on `fb3453d4`.
- [x] Add Next assignment with conflict detection, old console compatibility and restart persistence.
- [x] Verify a filtered row with only a Next binding and the book's last-page guard in Chromium.
- [x] Record the Linux Playwright E2E result for Next. The [E2E step](https://github.com/yasermostafaee/cg/actions/runs/43127863653/job/130884489592) passed on `db10877b`.
- [x] Provide the F1–F12 preset for layers 99–88 on channels without saved bindings.
- [x] Apply or revert shortcut edits from their own dialog footer.
- [x] Verify the preset and modal persistence in Chromium. All 31 focused Windows Chromium scenarios passed with the final picker fixture. A further 16 passed with the concurrent shortcut edit scenario. The four modal and station suites passed all 46 Vitest checks.
- [x] Verify all 48 function-key chords through physical Windows input in an isolated WebView2 host. Assigned Alt+F4 fired once under key repeat. The close guard held ordinary close and unassigned Alt+F4.
- [x] Drive a three-page book on layer 96 with real key input in the Windows production build using MockRuntime. Alt+F4 advanced exactly once and was inert during editing or setup. F4, Ctrl+F4 and Shift+F4 invoked Play, Stop and the Clear confirmation.
- [x] Keep hidden shortcut controls outside the visible layer rows and keep default and custom bindings available in filtered and fullscreen views.
- [x] Verify both monitor companion layouts and default and custom shortcut actions in Windows Chromium. All four focused cases passed.
- [x] Verify first-run row counts, preset, and modal footer in the same carrying Linux Playwright E2E step.

Windows Chromium passed all 16 focused scenarios. The Bridge integration test persisted Next through an older console update and a restart, and refused a duplicate chord across both shortcut maps.

## Space and shortcut table layout

- [x] Support one Space assignment per channel with an additive bank field and Bridge capability.
- [x] Use fixed table columns, compact rows, and an em dash for empty shortcuts.
- [x] Verify Space recording and dispatch, older Bridge behavior, and measured table layout in Windows Chromium.
- [ ] Record the carrying Linux Playwright E2E result.

## Session switch and translated shortcut table

- [x] Verify that startup, reload and switching off block assigned keys without changing saved bindings.
- [x] Verify the inactive shortcut message, its feedback language and editing, overlay and repeat guards.
      Chromium verified zero takes while Off. A native WebView2 smoke confirmed Persian feedback
      with English UI in the docked and detached Layers documents.
- [x] Verify enabled shortcuts, including manual Space, in Chromium.
- [ ] Verify physical Alt+F4 outside recording in the Windows shell on this revision.
- [x] Verify translated headings and number-first layout in English, Persian and Arabic in Chromium.
- [ ] Record the carrying Linux Playwright E2E result for the session switch and table.

## Native Layers F5

- [x] Install function-key routing in the native pane controllers as well as the main window.
- [x] Verify F5 in docked and detached Layers with shortcuts off and on, and during editing.
      Isolated Windows WebView2 reproduced the original reload and kept the same document and 30 rows after the fix.
      Chromium exercised the enabled action, disabled notice and editing guard in both placements.
- [ ] Record the carrying Windows installer and Linux Playwright results.

## Undo and cancel in a shortcut cell

- [x] Restore the saved assignment in a single cell, including after clearing it.
- [x] Cancel capture from the cell or with Escape and preserve the current draft.
- [x] Windows Chromium restored F1 after Space and after clearing Play on layer 99, kept a
      different pending edit, and retained that edit after Apply and reopening the dialog.
- [x] The [Linux Playwright job](https://github.com/yasermostafaee/cg/actions/runs/48288582574/job/148249841624)
      passed the single-cell undo and recording-cancel scenario on `1a8676c4`.
