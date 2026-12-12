# Tasks — countdown-target-entry (RUN-NEXT-VERSION-03 Part 2)

## 2026-12-12 — Countdown target precision (D-141, FULL lane)

- [x] Record precision choices, backward compatibility, scheduling and operator entry in both PRDs and specs.
- [x] Add optional clock and field precision to the schema and carry it through bindings and export. Default to seconds.
- [x] Require at least runtime 1.3.8 for active minute and hour targets. Verify that explicit and default second precision do not raise the minimum.
- [x] Offer precision for Date & time and Time of day in Designer. Match the clock mask, visible picker units and edit validation in Designer, Preview, Repeater rows and CG Control.
- [x] Resolve hidden units to zero before evaluating typed, picked, relative, bound, imported and scheduled values. Preserve stored values during evaluation and keep durations and display formats independent.
- [x] Test all three precisions, old saved targets, local offsets including UTC+03:30, daily rollover, nested bindings, Excel rows, Steps and expiry in Preview and exported playback.
- [x] Check Designer and CG Control in Chromium, including RTL, the shorter masks and picker columns, Cancel, Done and explicit Update.
- [ ] Run the full gate and record a completed Linux E2E job URL covering these changes.

## 2026-11-04 — Expired targets remain editable in stopped Canvas (FULL lane)

- [x] Register the stopped-authoring/live-playback distinction in D-141 and this active change.
- [x] Preserve authored-visible countdown parts and usable digits in idle direct/nested Canvas
      scenes despite a past target, without force-showing authored hidden elements.
- [x] Preserve explicit Step rehearsal and actual expiry semantics in Canvas Play, Preview and output.
- [x] Verify Stop returns the editable base state without changing persisted targets or visibility.
- [x] Add focused regression and real-browser coverage for idle edit, expired-target playback and Stop.
      Six new runtime cases pass (three failed before the fix), 57 existing countdown regressions
      and three Designer host cases pass; runtime typecheck/lint pass.
- [x] Run both new countdown-authoring browser cases against the rebuilt integrated Designer.
      Controlled `workers=1` verification on 2026-11-04 passes both direct and nested expired-target
      cases, including editable stopped Canvas and actual expiry during Play. The same run passes
      both Azan cases (five stage colors/loaded icon and target-to-zero persistent announcement,
      manual Stop/replay). The combined three-file run ended 16 passed / 1 failed in 1.4 minutes;
      its unrelated colored-row Loop fixture failure remains open in D-188, not counted as green.
- [ ] Re-run affected checks and the final gate; record completed Linux E2E evidence for the carrying commit.

D-186 Follow-media Freeze parity is not part of this fix and remains pending in its own change.
Earlier checked work below belongs to its recorded snapshots and does not verify this follow-up.

## 2026-11-04 — Preview target parity and countdown starter exit (FULL lane)

- [x] Reproduce second accelerated Play closing immediately: generated Preview host shows zero
      despite its absolute target remaining fourteen real seconds ahead. Rebase only the session
      clock at fresh Play; preserve Resume, real-time behavior, output and stored deadlines.
- [x] Verify ordinary three-second duration override replays twice in full without a field edit
      (12 clock-target runtime tests and 5 generated-host tests pass; Designer typecheck passes).
- [x] Run real-browser accelerated replay / actual-past-deadline negative control and nested Azan
      target-to-zero transition after a fresh coordinated build. The two accelerated replay cases
      and three existing Countdown Steps cases pass. The nested Azan test uses its ordinary bound
      date/time field (the parent has no root-only duration override), verifies nonzero digits,
      the actual Steps opacity transition, persistent announcement, manual animated Stop and
      correct expired-deadline replay; its 13.1-second browser run passes.

- [x] Share clock-target binding metadata derivation between Designer and CG Control.
- [x] Use the masked date/time control in Preview and sequence-page forms.
- [x] Recognize the old starter time-pattern spelling when switching to date/time; preserve custom patterns.
- [x] Render a readable deadline in Advanced timing.
- [x] Author entry/exit animation for every part of the direct countdown starter.
- [x] Correct absolute reveal coordinates and translate position tracks when flattening the direct composition; actual runtime frame samples preserve each countdown component's authored position (18 focused starter tests and package typecheck pass).
- [x] Focused unit tests: Preview 4, countdown Inspector 18, binding metadata 11 pass.
- [x] Keep rehearsal duration authoritative over the clock-target default and live updates. Browser evidence showed the three-second override still displayed 59 minutes; focused regression failed with `01:32:00` instead of `00:00:03`, then passed after fixing per-driver override precedence (clock-target 11 and per-element timing 10 tests pass).
- [x] Run the picker + zero-outro browser regression and existing countdown steps E2E.
      Fresh integrated build on 2026-11-04 passed the shared calendar picker, validation,
      authoritative three-second rehearsal, visible fade after zero, and all three countdown-step cases.
- [ ] Full repository gate and completed green Linux E2E job URL for the pushed commit.

## 2.1 + 2.2 — one masked date input and one masked time input; every switch at once (FULL lane: a shared control on the countdown target's path, both apps)

One commit: 2.2's fix IS a property of the shared hook 2.1 introduces, and the `HEAD` control that
carried the defect is replaced by it.

- [x] 2.2.1 Measured first with `element.click()` in page script (six setups, both apps, built and dev,
      real bridge with PVW rehearsing): every switch ≤ 15 ms — and BLIND: those runs timed the next frame
      and never checked the calendar had changed (a negative without a positive control). With REAL
      clicks and the result read back: the switch to Jalali after Gregorian or Lunar Hijri did not render
      at all; it surfaced on the next unrelated render (typing; on the owner's screen the countdown
      field's 15 s refresh, `PAST_TARGET_REFRESH_MS`).
- [x] 2.2.2 Cause (file:line, `HEAD`): `apps/runtime/src/renderer/ui/DateTimeInput.tsx:115`
      (`useCalendarChoice` — `useSyncExternalStore`) in the same component as the render-phase re-seed
      `:131-135` (`setSeen` / `setDrafts` during render). React 18 drops the store-instance update on the
      render-phase re-render, so its record of the calendar stays at the first value (Jalali): a switch
      back to Jalali compares equal and schedules nothing. `calendar.ts` was not the cause — every
      conversion is O(1) (`isJalaliLeapYear`'s two `jalaliToGregorian` calls included).
- [x] 2.2.3 Fix: `useMaskedDateTime` sets no state during render — a draft remembers the value and
      reading it was made against, and a stale draft is DERIVED from the stored value at render.
- [x] 2.2.4 Tests — RED before: `dateTimeInput.dom.test.ts` › 2.2 (Gregorian → Lunar → Jalali →
      Gregorian → Jalali, each pressed at once) — red on `HEAD`'s control and on the first
      render-phase hook (`expected 'lunar-hijri' to be 'solar-hijri'`), green after; `@cg/gesture`
      `useMaskedDateTime.test.ts` › 2.2 (the hook beside a `useSyncExternalStore` read); e2e
      `countdown-target.spec.ts` › 2.2 (real clicks, press → shown: 2–4 ms in three runs); the bound the
      prompt asked for, `date-time-mask.test.ts` › 2.2 (`pickerMonth`: one conversion and one month length
      per month, every calendar) — green on `HEAD`'s arithmetic too, kept as a guard.
- [x] 2.1.1 `@cg/text-shaping` `date-time-mask.ts`: slots, caret ↔ slot, `typeDigit` (overwrite; a part
      begun afresh at its start; `0` put in where a first digit can only be `0x`; refusals with reasons),
      `eraseAt`, `stepAtCaret`, `maskText` / `slotsOfText`, `separatorCaret`, `pickerMonth`.
- [x] 2.1.2 `@cg/gesture` `useMaskedDateTime`: keys, paste, the input's own change, caret, seeding,
      commit, the pickers' setters. Shared UI decision: `@cg/ui` is tokens-only (CLAUDE.md), so the shared
      parts are the rules and the behaviour; each app renders them with its own primitives.
- [x] 2.1.3 CG Control `DateTimeInput`: two `NumericInput`s, the calendar and clock icons in `Popover`
      (the time picker new), the refusal as a status line; `dateTimeInputModel` keeps the app's own rules
      (`monthGrid` now reads `pickerMonth`); `controls.css` (no new colour).
- [x] 2.1.4 Designer `DateTimeInput`: two inputs, the pickers in a new `ui/Popover` (the Designer had
      only feature-local popovers); `DateTimeInput.css.ts`.
- [x] 2.1.5 Superseded tests rewritten (six boxes → two inputs), subjects kept: CG Control
      `dateTimeInput.dom.test.ts`, `dateTimeInputModel.test.ts` (now over `masksOfValue` /
      `valueOfMasks`), `inspectorCountdownTarget.dom.test.ts`, e2e `countdown-target.spec.ts`; Designer
      `date-time-input.dom.test.ts`, `countdown-steps.dom.test.ts`, e2e `date-time-input.spec.ts`,
      `countdown-steps.spec.ts`. Swept by string (`data-datetime-segment`, the segment classes, the
      segment names `… hour` / `… minute`) and by component (every test mounting either control or a
      countdown target — 36 files; 4 touched the boxes).
- [x] 2.1.6 Measured in Chrome: both apps at 1280×720, at 200 % (CG Control: zoom; the Designer: text) and
      in RTL — neither input clips, both stay inside the Inspector, the date reads left to right; both
      pickers open inside the window, in both directions. The owner's check (`1405/13/40`, `25:61`, a
      calendar pick, a clock pick) in both apps.
- [x] 2.1.7 Found, not changed: CG Control's `Popover` closes on any scroll beneath it, including the one
      a click that scrolled its own button into view starts (the scroll event lands a frame after the
      panel opens). A person sees the field before pressing its icon; the e2e brings it into view first.
- [x] 2.1.8 Linux `e2e` discharged on the pushed commit — run URL: https://github.com/yasermostafaee/cg/actions/runs/39698919913 — `7eec321b` (carries every commit of this run), completed `success`, its E2E job RAN (Designer 343 passed, CG Control 367 passed)

## 2.3 — `Solar Hijri` → `Jalali` (FULL lane: a label shared by both apps; its pins)

- [x] 2.3.1 Swept by string (`solar hijri`, any case, any separator — 2 + 1 source hits, 41 + 4 test hits,
      4 + 6 spec hits; per pathspec: `apps/runtime/src` 2, `apps/designer/src` 1, `packages` 36,
      `apps/runtime/tests` 41, `apps/designer/tests` 4, `openspec/specs` 4, `openspec/changes` 6, `tools` 0,
      `docs` 0 — the hyphen form `solar-hijri` is the stored id and stays) and by code (every reader of
      `CALENDAR_LABELS`: both apps' `DateTimeInput`, nothing else; the other `persian` hits are digit sets).
      The ONE user-visible source: `CALENDAR_LABELS['solar-hijri']` (`calendar.ts`).
- [x] 2.3.2 `CALENDAR_LABELS['solar-hijri'] = 'Jalali'`; the prose that names the calendar in both apps'
      control and `calendar.ts`. Station setup → Calendar names only the Lunar Hijri day (nothing to change).
- [x] 2.3.3 The one negative pin re-aimed: `dateTimeInput.dom.test.ts` `not.toContain('Solar Hijri')` would
      have passed vacuously after the rename — now `not.toContain('Jalali')`, with a positive `toContain`
      after the switch. Test titles and comments renamed.
- [x] 2.3.4 Tests — RED before the rename, green after: `calendar.test.ts` (the labels; the ids and the
      default unchanged); `dateTimeInput.dom.test.ts` (the buttons read `Jalali`, `Gregorian`, `Lunar Hijri`;
      the facts say `Jalali`); Designer `date-time-input.dom.test.ts` (the options, by value and label);
      e2e `countdown-target.spec.ts` and Designer `date-time-input.spec.ts` (the same, in Chrome).
- [x] 2.3.5 Linux `e2e` discharged on the pushed commit — run URL: https://github.com/yasermostafaee/cg/actions/runs/39698919913 — `7eec321b` (carries every commit of this run), completed `success`, its E2E job RAN (Designer 343 passed, CG Control 367 passed)

## Compact CG Control target entry

- [x] Show the current target in the Inspector and open the date/time and relative controls in a dialog.
- [x] Add custom relative duration entry and stage the target through the existing Inspector workflow.
- [x] Local Chromium passed all three countdown target cases, covering the dialog, calendar and
      picker controls, custom duration and Update, including RTL and 200% zoom.
- [ ] Record the carrying Linux E2E result.
