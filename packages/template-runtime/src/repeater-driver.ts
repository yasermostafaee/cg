import {
  calendarMinuteForDay,
  calendarOverrideDeadline,
  firstCalendarMinute,
  preserveRepeaterCalendarTimes,
  repeaterRowLimit,
  truncateClockTarget,
  type ClockTargetPrecision,
  type ListItem,
  type RepeaterCalendar,
  type RepeaterElement,
  type RepeaterSchedule,
} from '@cg/shared-schema';
import { parseClockTarget } from './clock-driver.js';
import {
  sampleTransition,
  type MotionPose,
  type SequenceEdge,
  type SequenceTransitionFrame,
} from './sequence-motion.js';
import type { RuntimeClock } from './types.js';
import { OUTRO_BACKSTOP_MARGIN_MS } from './video-driver.js';

/**
 * D-030 — the repeater / data-driven-layout driver.
 *
 * One driver owns one repeater element's rows. Liveness model B:
 * - **Row COUNT is stamped at each fresh play:** `reset()` tears down the
 *   current rows (symmetric subtree teardown via the handles the runtime's
 *   `stampRows` callback returns) and stamps from the CURRENT effective
 *   items — the bound list field's effective value when bound (a retained
 *   pre-play `update()` included; the CasparCG ADD-data → PLAY flow honors
 *   any count) else the authored items — clamped by `maxItems`.
 * - **Row VALUES update live mid-hold:** `setItems()` applies values
 *   POSITIONALLY into the stamped rows (row i ← item i; reordering values
 *   is live by construction). A SHORTER list hides the surplus row cells
 *   (display only — their scopes persist and keep lifecycle state); a later
 *   regrowth within the stamped count re-shows them; a LONGER list defers
 *   to the next fresh play.
 * - A scheduled repeater keeps a live window of dated rows. It retains a visible row's own
 *   scope as it shifts slots and creates a new scope when another item comes into view.
 *
 * The driver is NOT a content source (no `whenComplete`): rows are real
 * nested scopes whose own content sources drive their OWN content-driven
 * holds — the existing per-scope lifecycle semantics, unmodified. The heavy
 * lifting (build cell + row scope, apply values, wire the subtree through
 * `wireScopeSubtree`, attach under the hosting scope's controller node)
 * lives in the runtime-supplied {@link RepeaterDriverOptions.stampRows}
 * callback, so the driver stays a pure state machine over handles.
 */

/** One stamped row, as the runtime wires it. */
export interface RepeaterRowHandle {
  /** The flow-positioned cell (hidden/re-shown for shrink/regrow). */
  cell: HTMLElement;
  /** The visual node inside the clipped cell; D-197 entrances move/fade this node. */
  motion: HTMLElement;
  /** Apply this row's values through the per-scope apply path. */
  apply(values: Record<string, unknown>): void;
  /** Paint the row's animated elements at `frame` (the scrub-parity hook). */
  applyFrame(frame: number): void;
  /** Scheduled repeaters can move a visible row to another slot without resetting its scope. */
  place?(index: number): void;
  /** Start a row first stamped after the parent has already gone on air. */
  start?(heldSequencePage: boolean): void;
  /** Symmetric teardown: unwire drivers + controllers, detach the cell. */
  destroy(): void;
}

export interface RepeaterDriverOptions {
  element: RepeaterElement;
  /** The clipped outer box rows are stamped into. */
  host: HTMLElement;
  /**
   * Stamp one row per item (already clamped): build + value-apply + wire +
   * attach, returning the handles in row order. Runtime-supplied.
   */
  stampRows(items: ListItem[], firstIndex?: number): RepeaterRowHandle[];
  /** Injectable animation clock for deterministic timing and teardown tests. */
  clock?: RuntimeClock | undefined;
  /** Show a sample calendar day outside the authored range on Designer surfaces. */
  authorCalendarSample?: boolean;
  /** Derived from the scheduled field's clock binding in the row composition. */
  targetPrecision?: ClockTargetPrecision | undefined;
}

interface ScheduleCandidate {
  item: ListItem;
  deadline: number;
  displayMinute?: number;
}

interface ScheduledRow extends ScheduleCandidate {
  row: RepeaterRowHandle;
  slot: number;
  expiryExit?: MotionPose;
}

const MINUTE_MS = 60_000;
const MINUTES_PER_DAY = 1_440;
const DAY_MS = MINUTES_PER_DAY * MINUTE_MS;
const SAMPLE_LEAD_MS = 10_000;

export class RepeaterDriver {
  private readonly o: RepeaterDriverOptions;
  /** The latest known list — authored at construction, then live-updated. */
  private effectiveItems: ListItem[];
  private rows: RepeaterRowHandle[] = [];
  private running = false;
  private paused = false;
  private destroyed = false;
  private frameHandle: number | null = null;
  /** Completed active time before the current running segment. */
  private elapsedMs = 0;
  private segmentStartedAt = 0;
  private phase: 'in' | 'out' = 'in';
  private exitPromise: Promise<void> | null = null;
  private resolveExit: (() => void) | null = null;
  private exitTimer: unknown = null;
  private scheduledRows: ScheduledRow[] = [];
  private scheduleTimer: unknown = null;
  private scheduleEnding = false;
  private heldSequencePage = false;
  private readonly calendarStartMs: number | undefined;
  private calendarBoundaryMs: number | undefined;
  private calendarSampleClock: { shiftMs: number; firstDayIndex: number } | undefined;
  private readonly rowPoses = new WeakMap<HTMLElement, MotionPose>();
  private exitStarts = new Map<HTMLElement, MotionPose>();
  private exitRowIndices = new Map<HTMLElement, number>();
  private readonly now: () => number;
  private readonly raf: (cb: (timestamp: number) => void) => number;
  private readonly cancel: (handle: number) => void;

  constructor(options: RepeaterDriverOptions) {
    this.o = options;
    const calendar = options.element.schedule?.calendar;
    this.calendarStartMs =
      calendar === undefined
        ? undefined
        : Date.parse(`${calendar.firstDate}T00:00:00Z`) - calendar.utcOffsetMinutes * MINUTE_MS;
    this.now = options.clock?.now ?? (() => Date.now());
    this.raf = options.clock?.raf ?? ((cb) => requestAnimationFrame(cb));
    this.cancel = options.clock?.cancel ?? ((handle) => cancelAnimationFrame(handle));
    this.effectiveItems = options.element.items.map((i) => ({ ...i }));
    // Replace the scene-builder's static authored stamp with driver-managed
    // rows immediately, so the canvas (which never plays) gets value-applied,
    // scrubbable rows and every later path goes through one stamp mechanism.
    this.restamp();
  }

  /** The currently stamped rows (the runtime's scrub tick walks them). */
  get stampedRows(): readonly RepeaterRowHandle[] {
    return this.rows;
  }

  /**
   * Fresh-play stamp: tear down the current rows and stamp from the CURRENT
   * effective items, clamped by `maxItems`. Called by `play()` BEFORE the
   * controller cascade, so the new row subtrees enter the run like authored
   * children.
   */
  reset(): void {
    if (this.destroyed) return;
    this.finishExit();
    this.exitStarts.clear();
    this.exitRowIndices.clear();
    this.phase = 'in';
    this.cancelEntranceFrame();
    this.clearScheduleTimer();
    this.running = false;
    this.paused = false;
    this.scheduleEnding = false;
    this.calendarSampleClock = undefined;
    this.elapsedMs = 0;
    this.restamp();
    this.restoreRows();
  }

  start(heldSequencePage = false): void {
    if (this.destroyed) return;
    this.finishExit();
    this.exitStarts.clear();
    this.exitRowIndices.clear();
    this.phase = 'in';
    this.running = true;
    this.paused = false;
    this.scheduleEnding = false;
    this.heldSequencePage = heldSequencePage;
    this.beginEntrance();
    // Held Sequence pages are outside the root's controller cascade.
    if (heldSequencePage && this.o.element.schedule !== undefined) {
      for (const row of this.rows) row.start?.(true);
    }
    this.armScheduleTimer();
  }

  pause(): void {
    if (!this.running || this.paused || this.destroyed) return;
    this.elapsedMs = Math.min(this.entranceTotalMs(), this.currentElapsedMs());
    this.paintScheduledExits(this.now());
    this.paused = true;
    this.cancelEntranceFrame();
    this.clearExitTimer();
    this.clearScheduleTimer();
    this.paintEntrance(this.elapsedMs);
  }

  resume(): void {
    if (!this.running || !this.paused || this.destroyed) return;
    this.paused = false;
    this.segmentStartedAt = this.now();
    this.refreshSchedule();
    if (this.elapsedMs >= this.entranceTotalMs()) {
      this.paintEntrance(this.elapsedMs);
      if (this.phase === 'out') this.finishExit();
      return;
    }
    this.armExitTimer();
    this.scheduleEntranceFrame();
  }

  stop(): void {
    this.cancelEntranceFrame();
    this.endSchedule();
    this.finishExit();
    this.exitStarts.clear();
    this.exitRowIndices.clear();
    this.running = false;
    this.paused = false;
    this.elapsedMs = 0;
    const expired = this.scheduledRows.filter((entry) => entry.expiryExit !== undefined);
    if (expired.length > 0) {
      this.scheduledRows = this.scheduledRows.filter((entry) => entry.expiryExit === undefined);
      this.rows = this.scheduledRows.map(({ row }) => row);
      for (const { row } of expired) this.destroyRow(row);
    }
    this.restoreRows();
  }

  destroy(): void {
    this.cancelEntranceFrame();
    this.endSchedule();
    this.finishExit();
    this.teardown();
    this.running = false;
    this.paused = false;
    this.destroyed = true;
  }

  /** Existing element-outro seam: background exit waits for the visible row build-down. */
  playOutro(): Promise<void> {
    this.endSchedule();
    if (this.exitPromise !== null) return this.exitPromise;
    if (this.destroyed || !this.running || (this.o.element.itemExit ?? 'none') === 'none') {
      return Promise.resolve();
    }
    // Stop may interrupt the staggered build-in. Freeze each current pose so rows that have not
    // entered never flash on, and partly entered rows leave from exactly where they are.
    this.paintEntrance(this.currentElapsedMs());
    this.exitStarts.clear();
    this.exitRowIndices.clear();
    for (const row of this.rows) {
      const pose = this.rowPoses.get(row.motion) ?? restingPose();
      if (row.cell.style.display !== 'none' && poseIntersectsCell(row, pose)) {
        this.exitStarts.set(row.motion, pose);
        this.exitRowIndices.set(row.motion, this.exitRowIndices.size);
      } else {
        // Hidden surplus / not-yet-entered rows contribute no dead delay and cannot flash on
        // if their data regrows while the captured exit is running.
        this.exitStarts.set(row.motion, { offset: { x: 0, y: 0 }, visible: false, opacity: 0 });
      }
    }
    this.cancelEntranceFrame();
    this.phase = 'out';
    this.elapsedMs = 0;
    this.segmentStartedAt = this.now();
    this.exitPromise = new Promise<void>((resolve) => {
      this.resolveExit = resolve;
    });
    this.paintEntrance(0);
    if (this.entranceTotalMs() === 0) this.finishExit();
    else {
      this.armExitTimer();
      this.scheduleEntranceFrame();
    }
    return this.exitPromise ?? Promise.resolve();
  }

  /** Finite active duration after playOutro snapshots only the rows that actually entered. */
  outroDurationMs(): number {
    return this.phase === 'out' ? this.entranceTotalMs() : 0;
  }

  /** Static timeline sample; live playback uses the pause-safe driver clock instead. */
  sample(frame: number, fps: number, outPoint?: number): void {
    if (this.running || this.destroyed) return;
    const phase = outPoint !== undefined && frame >= outPoint ? 'out' : 'in';
    const start = phase === 'out' ? (outPoint ?? 0) : 0;
    const previous = this.phase;
    this.phase = phase;
    this.paintEntrance((Math.max(0, frame - start) * 1000) / fps);
    this.phase = previous;
  }

  private finishExit(): void {
    this.clearExitTimer();
    this.resolveExit?.();
    this.resolveExit = null;
    this.exitPromise = null;
  }

  private clearExitTimer(): void {
    if (this.exitTimer === null) return;
    if (this.o.clock?.clearTimeout !== undefined) this.o.clock.clearTimeout(this.exitTimer);
    else clearTimeout(this.exitTimer as ReturnType<typeof setTimeout>);
    this.exitTimer = null;
  }

  private armExitTimer(): void {
    this.clearExitTimer();
    if (this.phase !== 'out' || this.paused || this.resolveExit === null) return;
    const remaining = Math.max(0, this.entranceTotalMs() - this.elapsedMs);
    const schedule =
      this.o.clock?.setTimeout ?? ((cb: () => void, ms: number) => setTimeout(cb, ms));
    this.exitTimer = schedule(() => {
      this.cancelEntranceFrame();
      this.elapsedMs = this.entranceTotalMs();
      this.paintEntrance(this.elapsedMs);
      this.finishExit();
    }, remaining + OUTRO_BACKSTOP_MARGIN_MS);
  }

  /**
   * The `repeater-items` binding path. Mid-run: positional live VALUES into
   * the stamped rows (shorter hides, regrowth within the stamped count
   * re-shows, longer defers to the next fresh play). Outside a run (canvas
   * editing, retained pre-play update): re-stamp so the count is live too.
   */
  setItems(items: ListItem[]): void {
    if (this.destroyed) return;
    const schedule = this.o.element.schedule;
    const calendar = schedule?.calendar;
    const rows = items.map((item) => ({ ...item }));
    if (calendar?.rowKeyFieldId === undefined) {
      this.effectiveItems = rows;
    } else {
      const current = preserveRepeaterCalendarTimes(rows, this.effectiveItems, calendar);
      this.effectiveItems = preserveRepeaterCalendarTimes(current, this.o.element.items, calendar);
    }
    if (schedule !== undefined) {
      this.refreshSchedule();
      return;
    }
    if (!this.running) {
      this.restamp();
      return;
    }
    for (let i = 0; i < this.rows.length; i += 1) {
      const row = this.rows[i];
      const item = this.effectiveItems[i];
      if (row === undefined) continue;
      if (item === undefined) {
        // Shorter list: hide the surplus cell — display only, the scope
        // persists (a later regrowth within the stamped count re-shows it).
        row.cell.style.display = 'none';
        continue;
      }
      row.cell.style.display = '';
      row.apply(itemValues(item));
    }
    // A row re-shown during the build adopts the pose for its authored index. The timeline does not
    // restart and the child scope has never stopped, preserving D-030's live-value semantics.
    this.paintEntrance(this.currentElapsedMs());
    // A LONGER list cannot grow mid-hold (no mid-run scope creation in v1) —
    // the extra items take effect at the next fresh play.
  }

  // — internals ————————————————————————————————————————————————————————

  /** Keep the outgoing picture stable until the current exit settles. */
  endSchedule(): void {
    this.paintScheduledExits(this.now());
    this.scheduleEnding = true;
    this.clearScheduleTimer();
  }

  private clearScheduleTimer(): void {
    if (this.scheduleTimer === null) return;
    if (this.o.clock?.clearTimeout !== undefined) this.o.clock.clearTimeout(this.scheduleTimer);
    else clearTimeout(this.scheduleTimer as ReturnType<typeof setTimeout>);
    this.scheduleTimer = null;
  }

  private armScheduleTimer(): void {
    this.clearScheduleTimer();
    const config = this.o.element.schedule;
    if (config === undefined || !this.running || this.paused || this.scheduleEnding) {
      return;
    }
    const duration = this.transitionMs('out');
    let next = this.calendarBoundaryMs ?? Infinity;
    for (const entry of this.scheduledRows) {
      const expiry = entry.deadline + config.lingerMs;
      next = Math.min(next, entry.expiryExit === undefined ? expiry : expiry + duration);
    }
    if (!Number.isFinite(next)) return;
    // Browser timers clamp or wrap longer delays. Wake again when a far-future deadline nears.
    const delay = Math.min(2_147_483_647, Math.max(0, next - this.now()));
    const set = this.o.clock?.setTimeout ?? ((cb: () => void, ms: number) => setTimeout(cb, ms));
    const timer = set(() => {
      if (this.scheduleTimer !== timer) return;
      this.scheduleTimer = null;
      this.refreshSchedule();
    }, delay);
    this.scheduleTimer = timer;
  }

  private reserveScheduledExits(
    config: RepeaterSchedule,
    upcoming: readonly ScheduleCandidate[],
    now: number,
  ): Map<number, ScheduledRow> {
    const exiting = new Map<number, ScheduledRow>();
    if (!this.running || (this.o.element.itemExit ?? 'none') === 'none') return exiting;
    const duration = this.transitionMs('out');
    const upcomingIds = new Set(upcoming.map(({ item }) => item.id));
    for (const entry of this.scheduledRows) {
      const expiry = entry.deadline + config.lingerMs;
      if (now >= expiry + duration) continue;
      if (entry.expiryExit === undefined) {
        if (now < expiry || upcomingIds.has(entry.item.id)) continue;
        const pose = this.rowPoses.get(entry.row.motion) ?? restingPose();
        if (!poseIntersectsCell(entry.row, pose)) continue;
        entry.expiryExit = pose;
      }
      exiting.set(entry.slot, entry);
    }
    return exiting;
  }

  private refreshSchedule(): void {
    const config = this.o.element.schedule;
    if (config === undefined || this.paused || (this.running && this.scheduleEnding)) return;
    const now = this.now();
    const limit = repeaterRowLimit(this.o.element);
    const candidates =
      limit === undefined ? this.effectiveItems : this.effectiveItems.slice(0, limit);
    const upcoming =
      config.calendar === undefined
        ? candidates.flatMap((item) => {
            const target = parseClockTarget(item[config.targetFieldId]);
            if (target?.kind !== 'datetime') return [];
            const deadline = Date.parse(truncateClockTarget(target.iso, this.o.targetPrecision));
            return deadline + config.lingerMs > now ? [{ item, deadline }] : [];
          })
        : this.selectCalendarRows(config, config.calendar, candidates, now);
    // Stable sort preserves workbook order for exact ties.
    upcoming.sort((a, b) => a.deadline - b.deadline);
    const exiting = this.reserveScheduledExits(config, upcoming, now);
    const previous = this.scheduledRows.filter((entry) => !exiting.has(entry.slot));
    const next = [...exiting.values()];
    const exitingIds = new Set(next.map(({ item }) => item.id));
    const eligible = upcoming.filter(({ item }) => !exitingIds.has(item.id));
    const added: RepeaterRowHandle[] = [];
    let slot = 0;
    for (const candidate of eligible.slice(0, config.visibleCount - exiting.size)) {
      const { item, deadline } = candidate;
      while (exiting.has(slot)) slot += 1;
      const oldIndex = previous.findIndex(
        (entry) => entry.item.id === item.id && entry.deadline === deadline,
      );
      const old = oldIndex < 0 ? undefined : previous.splice(oldIndex, 1)[0];
      if (old !== undefined) {
        if (item !== old.item) old.row.apply(itemValues(scheduleRowValues(candidate, config)));
        next.push({ ...candidate, row: old.row, slot });
      } else {
        const [row] = this.o.stampRows([scheduleRowValues(candidate, config)], slot);
        if (row === undefined) continue;
        next.push({ ...candidate, row, slot });
        added.push(row);
      }
      slot += 1;
    }
    next.sort((a, b) => a.slot - b.slot);
    const moved =
      next.length !== this.rows.length ||
      next.some(
        (entry, i) => entry.row !== this.rows[i] || entry.slot !== this.scheduledRows[i]?.slot,
      );
    const entranceFinished = this.currentElapsedMs() >= this.entranceTotalMs();
    this.scheduledRows = next;
    this.rows = next.map(({ row }) => row);
    for (const { row } of previous) this.destroyRow(row);
    if (moved) {
      let cursor = this.o.host.firstElementChild;
      for (const { row, slot } of next) {
        row.place?.(slot);
        // Expiring the leading rows normally leaves the remaining cells in the right DOM order.
        // Do not disconnect their media nodes just to update their absolute positions.
        if (row.cell === cursor) cursor = cursor.nextElementSibling;
        else this.o.host.insertBefore(row.cell, cursor);
      }
    }
    if (this.running) for (const row of added) row.start?.(this.heldSequencePage);
    if (this.running && moved) {
      if (entranceFinished) {
        this.elapsedMs = this.entranceTotalMs();
        this.restoreRows();
      } else {
        this.paintEntrance(this.currentElapsedMs());
        this.scheduleEntranceFrame();
      }
    }
    if (this.paintScheduledExits(now)) this.scheduleEntranceFrame();
    this.armScheduleTimer();
  }

  /** Published timetable cells already carry whole minutes in the calendar's own zone. */
  private tableMinute(minute: number | undefined): number | undefined {
    return minute !== undefined && this.o.targetPrecision === 'hour'
      ? minute - (minute % 60)
      : minute;
  }

  private selectCalendarRows(
    config: RepeaterSchedule,
    calendar: RepeaterCalendar,
    items: readonly ListItem[],
    now: number,
  ): ScheduleCandidate[] {
    this.calendarBoundaryMs = undefined;
    const firstDay = this.calendarStartMs;
    if (firstDay === undefined || !Number.isFinite(firstDay)) return [];
    if (calendar.explicitDeadlines === true) {
      return this.selectEnteredCalendarRows(config, calendar, items, now, firstDay);
    }
    const dayIndex = (time: number): number => Math.floor((time - firstDay) / DAY_MS);
    const liveIndex = dayIndex(now);
    const overrides = new Map<ListItem, number>();
    if (calendar.rowKeyFieldId !== undefined) {
      for (const item of items) {
        const deadline = calendarOverrideDeadline(
          item[config.targetFieldId],
          calendar,
          this.o.targetPrecision,
        );
        if (deadline === undefined) continue;
        const index = dayIndex(deadline);
        const minute = this.tableMinute(calendarMinuteForDay(item, calendar, index));
        // A sample workbook can carry the table's exact deadline already.
        if (minute === undefined || deadline !== firstDay + index * DAY_MS + minute * MINUTE_MS) {
          overrides.set(item, deadline);
        }
      }
    }

    if (overrides.size > 0) {
      this.calendarSampleClock = undefined;
    } else if (
      this.o.authorCalendarSample === true &&
      this.calendarSampleClock === undefined &&
      (liveIndex < 0 || liveIndex >= calendar.dayCount)
    ) {
      const firstMinute = this.tableMinute(firstCalendarMinute(items, calendar));
      if (firstMinute !== undefined) {
        this.calendarSampleClock = {
          firstDayIndex: Math.floor(firstMinute / MINUTES_PER_DAY),
          shiftMs: firstDay + firstMinute * MINUTE_MS - now - SAMPLE_LEAD_MS,
        };
      }
    }

    // Sample deadlines share the hidden countdown's clock. The displayed time stays local.
    const sample = this.calendarSampleClock;
    const shiftMs = sample?.shiftMs ?? 0;
    const index = Math.max(sample?.firstDayIndex ?? -Infinity, dayIndex(now + shiftMs));
    const dayStart = firstDay + index * DAY_MS - shiftMs;
    const inTimetable = index >= 0 && index < calendar.dayCount;
    if (inTimetable) {
      // Wake at local midnight even after the last city has left.
      this.calendarBoundaryMs = dayStart + DAY_MS;
    } else {
      let nextDay = index < 0 ? 0 : Infinity;
      for (const deadline of overrides.values()) {
        const overrideDay = dayIndex(deadline);
        if (overrideDay > index) nextDay = Math.min(nextDay, overrideDay);
      }
      if (Number.isFinite(nextDay)) this.calendarBoundaryMs = firstDay + nextDay * DAY_MS;
    }

    return items.flatMap((item) => {
      const override = overrides.get(item);
      if (override !== undefined && dayIndex(override) === index) {
        // An expired override still owns its date. The bundled event must not reappear.
        if (override + config.lingerMs <= now) return [];
        const displayMinute = Math.floor((override - dayStart) / MINUTE_MS);
        return [{ item, deadline: override, displayMinute }];
      }
      if (!inTimetable) return [];
      const displayMinute = this.tableMinute(calendarMinuteForDay(item, calendar, index));
      if (displayMinute === undefined) return [];
      const deadline = dayStart + displayMinute * MINUTE_MS;
      return deadline + config.lingerMs > now ? [{ item, deadline, displayMinute }] : [];
    });
  }

  private selectEnteredCalendarRows(
    config: RepeaterSchedule,
    calendar: RepeaterCalendar,
    items: readonly ListItem[],
    now: number,
    firstDay: number,
  ): ScheduleCandidate[] {
    const dayIndex = (time: number): number => Math.floor((time - firstDay) / DAY_MS);
    const entered = items.flatMap((item) => {
      const deadline = calendarOverrideDeadline(
        item[config.targetFieldId],
        calendar,
        this.o.targetPrecision,
      );
      if (deadline === undefined) return [];
      const day = dayIndex(deadline);
      const displayMinute = Math.floor((deadline - firstDay - day * DAY_MS) / MINUTE_MS);
      return [{ item, deadline, day, displayMinute }];
    });

    const sampleDay = entered[0]?.day;
    const canSample =
      this.o.authorCalendarSample === true &&
      sampleDay !== undefined &&
      sampleDay !== dayIndex(now) &&
      entered.every(({ item, day, deadline }) => {
        const publishedMinute = this.tableMinute(calendarMinuteForDay(item, calendar, day));
        return (
          day === sampleDay &&
          publishedMinute !== undefined &&
          deadline === firstDay + day * DAY_MS + publishedMinute * MINUTE_MS
        );
      });
    if (!canSample) {
      this.calendarSampleClock = undefined;
    } else if (this.calendarSampleClock?.firstDayIndex !== sampleDay) {
      const earliest = entered.reduce((min, row) => Math.min(min, row.deadline), Infinity);
      this.calendarSampleClock = {
        firstDayIndex: sampleDay,
        shiftMs: earliest - now - SAMPLE_LEAD_MS,
      };
    }

    const sample = this.calendarSampleClock;
    const shiftMs = sample?.shiftMs ?? 0;
    const activeDay = Math.max(sample?.firstDayIndex ?? -Infinity, dayIndex(now + shiftMs));
    const upcoming: ScheduleCandidate[] = [];
    let nextBoundary = Infinity;
    for (const { item, deadline, day, displayMinute } of entered) {
      if (day > activeDay) {
        nextBoundary = Math.min(nextBoundary, day);
      } else if (deadline - shiftMs + config.lingerMs > now) {
        upcoming.push({ item, deadline: deadline - shiftMs, displayMinute });
        if (day === activeDay) nextBoundary = Math.min(nextBoundary, day + 1);
      }
    }
    if (Number.isFinite(nextBoundary)) {
      this.calendarBoundaryMs = firstDay + nextBoundary * DAY_MS - shiftMs;
    }
    return upcoming;
  }

  private entranceEdge(): SequenceEdge {
    return (this.phase === 'out' ? this.o.element.itemExit : this.o.element.itemEntrance) ?? 'none';
  }

  private transitionMs(phase = this.phase): number {
    const value =
      phase === 'out'
        ? (this.o.element.itemExitTransitionMs ?? this.o.element.itemTransitionMs)
        : this.o.element.itemTransitionMs;
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 400;
  }

  private staggerMs(): number {
    const value = this.o.element.itemStaggerMs;
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
  }

  private entranceTotalMs(): number {
    const count =
      this.phase === 'out' && this.running ? this.exitRowIndices.size : this.rows.length;
    if (this.entranceEdge() === 'none' || count === 0) return 0;
    return (count - 1) * this.staggerMs() + this.transitionMs();
  }

  private beginEntrance(): void {
    this.cancelEntranceFrame();
    this.elapsedMs = 0;
    this.segmentStartedAt = this.now();
    const total = this.entranceTotalMs();
    if (total <= 0) {
      this.restoreRows();
      return;
    }
    this.paintEntrance(0);
    this.scheduleEntranceFrame();
  }

  private currentElapsedMs(): number {
    if (!this.running || this.paused || this.elapsedMs >= this.entranceTotalMs()) {
      return this.elapsedMs;
    }
    return Math.min(
      this.entranceTotalMs(),
      this.elapsedMs + Math.max(0, this.now() - this.segmentStartedAt),
    );
  }

  private scheduleEntranceFrame(): void {
    if (this.frameHandle !== null || this.destroyed || this.paused) return;
    const handle = this.raf(() => {
      if (this.frameHandle !== handle) return;
      this.frameHandle = null;
      if (!this.running || this.paused || this.destroyed) return;
      const now = this.now();
      const total = this.entranceTotalMs();
      if (this.elapsedMs < total || this.phase === 'out') {
        this.elapsedMs = Math.min(total, this.elapsedMs + Math.max(0, now - this.segmentStartedAt));
        this.segmentStartedAt = now;
        this.paintEntrance(this.elapsedMs);
        if (this.elapsedMs >= total) {
          if (this.phase === 'out') this.finishExit();
          else this.restoreRows();
        }
      }
      const expiring = this.paintScheduledExits(now);
      if (this.elapsedMs < total || expiring) this.scheduleEntranceFrame();
    });
    this.frameHandle = handle;
  }

  private cancelEntranceFrame(): void {
    if (this.frameHandle === null) return;
    this.cancel(this.frameHandle);
    this.frameHandle = null;
  }

  private paintEntrance(elapsedMs: number): void {
    const edge = this.entranceEdge();
    if (edge === 'none') {
      this.restoreRows();
      return;
    }
    const transitionMs = this.transitionMs();
    const staggerMs = this.staggerMs();
    for (let i = 0; i < this.rows.length; i += 1) {
      const row = this.rows[i];
      if (row === undefined) continue;
      if (this.phase === 'in' && this.scheduledRows[i]?.expiryExit !== undefined) continue;
      const exitStart =
        this.phase === 'out' && this.running ? this.exitStarts.get(row.motion) : undefined;
      if (exitStart !== undefined && !exitStart.visible) {
        this.paintRow(row, exitStart);
        continue;
      }
      const rowIndex =
        this.phase === 'out' && this.running ? (this.exitRowIndices.get(row.motion) ?? i) : i;
      const rowCount =
        this.phase === 'out' && this.running ? this.exitRowIndices.size : this.rows.length;
      const orderIndex =
        this.phase === 'out' && this.o.element.itemExitOrder !== 'forward'
          ? rowCount - 1 - rowIndex
          : rowIndex;
      const rowElapsed = elapsedMs - orderIndex * staggerMs;
      if (rowElapsed < 0) {
        if (this.phase === 'out') {
          if (exitStart !== undefined) this.paintRow(row, exitStart);
          else this.restoreRow(row);
          continue;
        }
        this.paintRow(row, { offset: { x: 0, y: 0 }, visible: false, opacity: 0 });
        continue;
      }
      if (rowElapsed >= transitionMs) {
        if (this.phase === 'out') {
          this.paintRow(row, { offset: { x: 0, y: 0 }, visible: false, opacity: 0 });
          continue;
        }
        this.restoreRow(row);
        continue;
      }
      const frame = sampleTransition(
        {
          // The unused incoming fade provides the shared eased progress for interrupted exits.
          inEdge: this.phase === 'in' ? edge : 'fade',
          outEdge: this.phase === 'out' ? edge : 'none',
          timing: 'simultaneous',
          transitionMs,
          box: {
            width: cssPixels(row.cell.style.width),
            height: cssPixels(row.cell.style.height),
          },
        },
        rowElapsed,
      );
      const pose = this.phase === 'out' ? frame.out : frame.in;
      this.paintRow(row, exitStart === undefined ? pose : exitPoseFrom(exitStart, frame));
    }
  }

  private paintScheduledExits(now: number): boolean {
    const config = this.o.element.schedule;
    const outEdge = this.o.element.itemExit ?? 'none';
    if (
      config === undefined ||
      outEdge === 'none' ||
      !this.running ||
      this.paused ||
      this.scheduleEnding ||
      this.phase !== 'in'
    ) {
      return false;
    }
    let expiring = false;
    const transitionMs = this.transitionMs('out');
    for (const { row, deadline, expiryExit } of this.scheduledRows) {
      if (expiryExit === undefined) continue;
      const frame = sampleTransition(
        {
          inEdge: 'fade',
          outEdge,
          timing: 'simultaneous',
          transitionMs,
          box: {
            width: cssPixels(row.cell.style.width),
            height: cssPixels(row.cell.style.height),
          },
        },
        now - deadline - config.lingerMs,
      );
      this.paintRow(row, exitPoseFrom(expiryExit, frame));
      expiring ||= !frame.done;
    }
    return expiring;
  }

  private restoreRows(): void {
    this.rows.forEach((row, i) => {
      if (this.scheduledRows[i]?.expiryExit === undefined) this.restoreRow(row);
    });
  }

  private paintRow(row: RepeaterRowHandle, pose: MotionPose): void {
    this.rowPoses.set(row.motion, pose);
    row.motion.style.visibility = pose.visible ? 'visible' : 'hidden';
    row.motion.style.opacity = String(pose.opacity);
    row.motion.style.transform = `translate(${String(pose.offset.x)}px, ${String(pose.offset.y)}px)`;
  }

  private restoreRow(row: RepeaterRowHandle): void {
    this.rowPoses.set(row.motion, restingPose());
    row.motion.style.visibility = '';
    row.motion.style.opacity = '';
    row.motion.style.transform = '';
  }

  private teardown(): void {
    // Detach the registry FIRST and survive a throwing destroy: one failed
    // row teardown must not strand its siblings' scope nodes in the hosting
    // cascade (they'd keep receiving play/stop with no owner).
    const rows = this.rows;
    this.rows = [];
    this.scheduledRows = [];
    this.exitStarts.clear();
    this.exitRowIndices.clear();
    for (const row of rows) this.destroyRow(row);
    // Also clear any non-driver-managed stamped cells (the scene-builder's
    // build-time authored stamp on the very first restamp).
    for (const leftover of [...this.o.host.querySelectorAll('[data-cg-repeater-row]')]) {
      leftover.remove();
    }
  }

  private destroyRow(row: RepeaterRowHandle): void {
    try {
      row.destroy();
    } catch {
      row.cell.remove();
    }
  }

  private restamp(): void {
    this.teardown();
    if (this.o.element.schedule !== undefined) {
      this.refreshSchedule();
      return;
    }
    // `B-106` — the limit is `repeaterRowLimit`'s, the ONE reading the build-time stamp
    // (`clampRowCount`) and the Designer's row editor share; this used to spell it itself.
    const limit = repeaterRowLimit(this.o.element);
    const clamped =
      limit !== undefined ? this.effectiveItems.slice(0, limit) : [...this.effectiveItems];
    this.rows = this.o.stampRows(clamped);
  }
}

function cssPixels(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function poseIntersectsCell(row: RepeaterRowHandle, pose: MotionPose): boolean {
  // Pure slides start opaque but wholly outside the clipped cell. Treating opacity alone as
  // visibility would pull such a never-entered row back into view when Stop changes to a fade.
  return (
    pose.visible &&
    pose.opacity > 0 &&
    Math.abs(pose.offset.x) < cssPixels(row.cell.style.width) &&
    Math.abs(pose.offset.y) < cssPixels(row.cell.style.height)
  );
}

function restingPose(): MotionPose {
  return { offset: { x: 0, y: 0 }, visible: true, opacity: 1 };
}

function exitPoseFrom(start: MotionPose, frame: SequenceTransitionFrame): MotionPose {
  return {
    visible: start.visible && frame.out.visible,
    opacity: start.opacity * frame.out.opacity,
    offset: {
      x: start.offset.x * (1 - frame.in.opacity) + frame.out.offset.x,
      y: start.offset.y * (1 - frame.in.opacity) + frame.out.offset.y,
    },
  };
}

function scheduleRowValues(
  { item, deadline, displayMinute }: ScheduleCandidate,
  config: RepeaterSchedule,
): ListItem {
  if (config.calendar === undefined || displayMinute === undefined) return item;
  const hours = String(Math.floor(displayMinute / 60)).padStart(2, '0');
  const minutes = String(displayMinute % 60).padStart(2, '0');
  return {
    ...item,
    [config.targetFieldId]: new Date(deadline).toISOString(),
    [config.calendar.displayFieldId]: `${hours}:${minutes}`,
  };
}

/** Strip the reconcile `id` — the remaining keys are the child field values. */
function itemValues(item: ListItem): Record<string, unknown> {
  const { id: _id, ...values } = item as Record<string, unknown>;
  return values;
}

/**
 * Host-node → driver registry, so the bindings applier (which only sees the
 * element map) can route a `repeater-items` field value to the right driver.
 */
const registry = new WeakMap<HTMLElement, RepeaterDriver>();

export function registerRepeaterDriver(host: HTMLElement, driver: RepeaterDriver): void {
  registry.set(host, driver);
}

export function repeaterDriverFor(host: HTMLElement): RepeaterDriver | undefined {
  return registry.get(host);
}

/** Normalize a `list` field value into row items (objects only; junk → bare rows). */
export function coerceRepeaterItems(raw: readonly unknown[]): ListItem[] {
  return raw.map((v, i) => {
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      const o = v as Record<string, unknown>;
      const id = typeof o['id'] === 'string' && o['id'] !== '' ? o['id'] : `row-${String(i)}`;
      return { ...o, id } as ListItem;
    }
    return { id: `row-${String(i)}` } as ListItem;
  });
}
