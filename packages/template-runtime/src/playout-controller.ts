import {
  delayMsOf,
  repeatOf,
  timedHoldPlan,
  type FrameRange,
  type Lifecycle,
  type Playout,
} from '@cg/shared-schema';
import { FrameDriver } from './frame-driver.js';
import type { RuntimeClock } from './types.js';

export interface PlayoutControllerOptions {
  frameRate: number;
  /** The play window (`activeRange ?? frameRange`). */
  active: FrameRange;
  /**
   * The single out-point marker; absent ⇒ an **implicit** out-point at the last
   * active frame (`active.out`), so the whole timeline is the entrance, the hold
   * is the last frame, and the outro is empty.
   */
  lifecycle?: Lifecycle | undefined;
  /** Effective playout (stored defaults already merged with any override). */
  playout: Playout;
  /** Whether the scene has any animated elements (skip the driver if not). */
  hasAnimation: boolean;
  /** B-490 — a visible marked Freeze can own real time even when every paint is identical. */
  preserveMarkedFreeze?: () => boolean;
  /**
   * B-088 — does any per-frame GATE change value strictly inside the leg `[inF, outF]`?
   *
   * `hasAnimation` used to be the whole answer to "may we collapse this range to one
   * paint?", because keyframes were the only frame-dependent thing. B-029 broke that
   * assumption: the per-element `lifespan` gate is evaluated from the painted frame too,
   * so a scene with NO keyframes but a start-trimmed element still needs a real sweep —
   * otherwise the gate is evaluated exactly once and the element is either never shown or
   * shown immediately, never at its in-point.
   *
   * This is deliberately a PREDICATE over the leg, not a second boolean: it must be true
   * only when a gate boundary actually falls inside the range being played, so a genuinely
   * static leg (no keyframes, no boundary crossed) still collapses to a single paint and
   * keeps the rAF optimisation. Absent ⇒ never forces a sweep.
   */
  needsFrameSweep?: ((inF: number, outF: number) => boolean) | undefined;
  /** Paint every animated element at `frame`. */
  applyFrame: (frame: number) => void;
  /** D-187 — paint a Hold-loop frame only for the elements checked in Playback. */
  applyHoldFrame?: ((frame: number) => void) | undefined;
  /** D-187 — false when Loop middle has no checked, renderable participant. */
  holdLoopEnabled?: boolean | undefined;
  /** D-226 — includes the initial pass from Hold start to Outro start. */
  onTimedLoopStart?: (passes: number) => void;
  /** D-187 — whether checked native elements require DOM painting during the loop. */
  holdFrameDependent?: boolean | undefined;
  /** D-187 — paint unchecked native elements once from Out point to the active end. */
  applyHoldTailFrame?: ((frame: number) => void) | undefined;
  /** D-187 — whether an unchecked native tail exists for this composition. */
  holdTailEnabled?: boolean | undefined;
  /** D-187 — paint Outro frames only onto the checked repeat participants. */
  applyOutroFrame?: ((frame: number) => void) | undefined;
  /** D-187 — whether the checked native Outro needs a real frame sweep. */
  outroFrameDependent?: boolean | undefined;
  /**
   * D-182/B-376 — observe the root composition playhead, independently from paint optimisation.
   *
   * An active content-driven hold loop is visible composition playback, so this observer follows its
   * authored Middle range even when time-driven Video/Lottie is the only moving picture. In that
   * observer-only case the controller keeps paint collapsed and advances telemetry without redundant
   * `applyFrame` calls. Runtime output does not install this observer.
   */
  observeFrame?: ((frame: number) => void) | undefined;
  /**
   * B-377 — report the composition Outro while a Follow media driver owns the asynchronous
   * element-outro gate. The observer-only sweep is suppressed for ordinary/manual media whose
   * outro duration is not composition-owned.
   */
  observeOutroGate?: boolean | undefined;
  /** The final outro is starting — the graphic is going off air. */
  onExitStart: () => void;
  /** Fully settled hidden (outro finished). */
  onSettle: () => void;
  /**
   * 🔴 `SELF-STOP-24` / `C-013` — THE RUN ENDED BY ITSELF, and nothing outside asked it to.
   *
   * Fired immediately BEFORE {@link onSettle}, from exactly the two places a lifecycle reaches
   * its terminal without an external command:
   *
   *  - `onOutroEnd()` with no cycles left — the authored run is over;
   *  - `setRemainingPasses(0)` during the between-passes gap — the count ran out and the pass
   *    the operator declined never started.
   *
   * 🔴 **`stop()` DOES NOT FIRE IT, and that is the whole distinction this callback exists to
   * draw.** {@link onSettle} cannot serve: every exit converges there, so a listener on it
   * cannot tell a template that FINISHED from one that was TAKEN OFF. The bridge asked for the
   * operator stop and does not need telling — and once a stale report is a thing that can stop
   * a row, an unnecessary report is not merely noise.
   *
   * ⚠ The discriminator is read HERE rather than as an "an exit was requested" flag on the
   * runtime. Such a flag would have to be set by `stop()`, `out()` and the deferred-outro
   * resume, and cleared by `play()` — four sites that must agree, which is the shape this tree
   * has paid for repeatedly. A controller already knows which of its own methods it is standing
   * in.
   *
   * ⚠ `static`, `manual` and every infinite lifecycle never reach either site, so they never
   * fire. That is a property of the control flow below rather than a guard anybody wrote — see
   * `self-end-signal.test.ts`, which pins it as an ABSENCE precisely because nothing fails if a
   * later edit gives them a way there.
   *
   * Absent ⇒ a silent no-op. Only the GLOBAL ROOT wires it: a nested instance settling is not
   * the template finishing.
   */
  onSelfEnd?: (() => void) | undefined;
  /**
   * D-028 / D-104 follow-up — fired once per cycle the moment the ENTRANCE animation
   * completes (the intro's settle frame — see `holdEntryFrame`), which is the start of
   * the hold. The runtime resets + starts the scope's content drivers (tickers / clocks
   * / sequences) here, so a graphic that enters then holds runs its content through the
   * WHOLE hold — not only in the last instant before the out-point. Each loop-cycle pass
   * re-fires it (a FRESH crawl / count / run per cycle).
   */
  onContentStart?: (() => void) | undefined;
  /**
   * D-104 follow-up — the frame at which the entrance animation has settled (the start
   * of the trailing static region before `outPoint`); content starts there. Absent ⇒
   * `outPoint` (today's behavior: the entrance spans the whole `[in → outPoint]`).
   */
  holdEntryFrame?: number | undefined;
  /**
   * D-028 — content-completion supplier for `holdSource: 'content-driven'`:
   * invoked at each hold entry; the hold lasts until the returned promise
   * resolves (all of the scope's content drivers done), plus any authored exit
   * delay. Returning `null` (no
   * content elements in scope) ⇒ a zero-length hold. A promise that never
   * resolves (an infinite ticker) holds until `stop()`. Stale resolutions
   * (after stop / a later cycle) are ignored via a hold token.
   */
  waitForContent?: (() => Promise<void> | null) | undefined;
  /** A scope that may receive its first content at Take retains its authored no-content timing. */
  emptyContentUsesTimedHold?: () => boolean;
  /**
   * D-125 §D6.2b — THE ELEMENT-OUTRO GATE (closes the Phase-2 auto-exit hole, tasks 7.6).
   * Called the moment an exit begins — `startOutro()` is where EVERY exit path converges:
   * auto-out expiry, content-driven completion, a zero-length hold, each loop-cycle
   * boundary, and the operator/cascaded `stop()`. The runtime plays this scope SUBTREE's
   * element-owned outros (Lottie `[outroStart → op]`) and resolves when they finish; the
   * background outro leg waits for it, so the background never closes over furniture
   * still animating off — on ANY exit path, not just `out()`/`stop()`.
   *
   * Returns `null` when there is nothing to wait for — no outro owners in the subtree,
   * or they already played for this exit episode (the runtime's `out()`/`stop()` await
   * the full registry BEFORE cascading `stop()` into the controllers). The null path
   * starts the background leg SYNCHRONOUSLY: the pre-D-125 exit, byte for byte, so
   * Lottie-less scenes and the post-await cascade keep their exact ordering.
   *
   * Idempotence lives in the runtime's ONE-SHOT ledger, not here — a second caller in
   * the same episode gets the in-flight promise (awaits, never re-drives) or `null`
   * (already done). Double-play is structurally impossible rather than avoided by
   * call-site discipline.
   *
   * `finalExit` distinguishes reach: a FINAL exit (the graphic is going off air) plays
   * the scope SUBTREE's outros; a NON-final `loop-cycle` boundary plays only the cycling
   * scope's OWN outros — a descendant scope is not exiting (its controller holds
   * independently across the parent's cycles), so its furniture must persist, and the
   * boundary re-arm (`onCycleRestart`) is own-scope for the same reason — the two reaches
   * stay symmetric.
   */
  beforeOutro?: ((finalExit: boolean) => Promise<void> | null) | undefined;
  /** Composition-owned media starts at its authored frame and may finish after the final paint. */
  duringOutro?:
    | ((finalExit: boolean) => {
        applyFrame?: ((frame: number) => void) | undefined;
        whenComplete: () => Promise<void> | null;
      } | null)
    | undefined;
  /**
   * D-125 §D6.2b — fired at each loop-cycle BOUNDARY (between one cycle's outro end and
   * the next cycle's intro), NOT on the first `play()`. The runtime re-arms the scope's
   * Lotties here: `reset()` re-paints `ip` and RE-MINTS `whenComplete` (B-033 — a stale
   * resolved completion would close the next content-driven hold instantly), `start()`
   * replays the intro alongside the background IN, and the outro ledger forgets this
   * scope's drivers so the NEXT cycle's exit plays the outro again — exactly once.
   */
  onCycleRestart?: (() => void) | undefined;
  clock?: RuntimeClock | undefined;
}

/**
 * `TIMING-BUILD-21` §7 — `gap` is the BETWEEN-PASSES delay: the outro has finished, the graphic
 * is OFF SCREEN, and the next intro has not started. It is deliberately NOT `hold` (the graphic
 * is on screen there) and NOT `idle` (the composition has not settled and `stop()` still has a
 * cycle to end). Giving it its own name is what lets `resume()` re-arm it and `stop()` cut it
 * short without either having to guess which kind of wait a pending timer represents.
 * A Ping-pong return has its own phase because it paints after a forward Outro and
 * before the next forward pass starts.
 */
type Phase = 'idle' | 'intro' | 'hold' | 'outro' | 'gap' | 'reverse';

interface NormalizedClock {
  raf: (cb: (timestamp: number) => void) => number;
  cancel: (handle: number) => void;
  now: () => number;
  setTimeout: (cb: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
}

/**
 * D-020/D-028 — drives a composition's runtime lifecycle and playout timing.
 *
 * The default is **play-once-and-hold**: `play()` runs the full entrance
 * `[active.in → outPoint]` once and holds (frozen) at `outPoint`; `stop()` runs
 * the OUT `[outPoint → active.out]` and settles hidden. An absent `outPoint` is
 * the last active frame, so a composition with no marker plays its whole timeline
 * once and holds the last frame (the outro is empty) — it does **not** loop.
 *
 * Two orthogonal axes (D-028): `mode` counts open/close cycles — `auto-out` runs
 * the OUT automatically after one hold; `loop-cycle` repeats IN → hold → OUT for
 * `repeat` cycles (or forever when `'infinite'`). `holdSource` decides what ends
 * each hold — `timed` holds for `holdMs`; `content-driven` holds until
 * `waitForContent`'s promise resolves (the scope's tickers complete; an infinite
 * ticker never resolves, holding until `stop()`; no content ⇒ a zero-length
 * hold). There is no separate continuous-loop mode — a looping logo is
 * `loop-cycle` with `repeat: 'infinite'` (and `holdMs: 0` to loop the full
 * timeline). `pause()` / `resume()` freeze and continue both the driver and the
 * hold timer (a content hold needs no freeze bookkeeping — pausing the runtime
 * pauses the tickers, so completion simply arrives later).
 */
export class PlayoutController {
  private readonly o: PlayoutControllerOptions;
  private readonly clock: NormalizedClock;

  private driver: FrameDriver | null = null;
  private phase: Phase = 'idle';
  private paused = false;

  // Hold-timer bookkeeping (so pause/resume can freeze the countdown).
  private holdTimer: unknown = null;
  private holdCb: (() => void) | null = null;
  private holdDurationMs = 0;
  private holdStartedAt = 0;
  private holdRemainingMs: number | null = null;

  // Cycles left for `loop-cycle` (`'infinite'` repeats until stop()).
  private cyclesLeft: number | 'infinite' = 1;
  /**
   * 🔴 `DELTA B0` — the OPERATOR's pass count, or `null` when they have set none.
   *
   * Distinct from `cyclesLeft`, which counts DOWN: this is the value as stated, kept so that
   * `play()` can seat it instead of the template's authored `repeat`. `null` — never `0` — is
   * the unset sentinel, because `0` is a legal instruction and a truthiness test here would
   * erase it.
   */
  private pendingPasses: number | 'infinite' | null = null;
  // D-028 — identifies the CURRENT content hold; bumped by stop()/reset()/
  // startOutro() so a stale `waitForContent` resolution (after stop, or from a
  // previous cycle) can never trigger a second outro.
  private holdToken = 0;
  // Guards `onExitStart` to fire exactly once per exit, before `onSettle`.
  private exitAnnounced = false;
  // D-026 — has this controller finished its lifecycle and settled (its outro ran
  // to the end, or a finite loop-cycle / content-driven completed all its cycles)?
  // A settled controller is DONE: a cascaded `stop()` must NOT replay its exit.
  // Reset by `play()` (via `reset()`); an infinite loop / manual hold / paused
  // scope is NOT settled, so it still exits on stop.
  private settled = false;
  /*
    🔴 `SELF-STOP-24` — DID SOMETHING OUTSIDE ASK FOR THIS EXIT?

    Set by the two methods an external command reaches — `stop()` and `markFinalCycle()`,
    which the runtime cascades from its own `stop()`/`out()` — and cleared by `reset()`, which
    `play()` and `destroy()` already call. Read at ONE place: the guard on `onSelfEnd`.

    🔴 **IT IS NOT REDUNDANT WITH THE TERMINAL BRANCH, and the test that proves it was written
    before the code.** The reflex is that `onOutroEnd()`'s no-cycles-left branch IS the natural
    end, so firing there is enough. It is not: `stop()` sets `cyclesLeft = 1` and plays the
    outro, so the operator's exit arrives at that same branch with the same state and is
    indistinguishable from a finite loop running out. Without this flag an operator STOP
    announced itself as the template finishing — measured, not feared
    (`self-end-signal.test.ts`).
  */
  private exitRequested = false;
  // D-125 §D6.2b — supersede token for the ASYNC element-outro gate: bumped by
  // `reset()` (play() / destroy()), so a gate resolution belonging to a superseded
  // exit can never start a stale background leg (B-031/B-033 territory).
  private exitToken = 0;
  // D-125 §D6.2b — the background outro leg deferred because pause() arrived while
  // the element outro was in flight; resume() plays it (the controller-level mirror
  // of the runtime's `pendingExitOutro` for out()/stop(), D-105 parity).
  private pendingOutroLeg: (() => void) | null = null;
  /** D-187 — unchecked native animation advances once, independently from the Middle loop. */
  private holdTailDriver: FrameDriver | null = null;
  private holdTailDone: Promise<void> | null = null;
  private holdTailResolve: (() => void) | null = null;

  constructor(options: PlayoutControllerOptions) {
    this.o = options;
    const c = options.clock;
    this.clock = {
      raf: c?.raf ?? ((cb): number => requestAnimationFrame(cb)),
      cancel: c?.cancel ?? ((h): void => cancelAnimationFrame(h)),
      now: c?.now ?? ((): number => performance.now()),
      setTimeout: c?.setTimeout ?? ((cb, ms): unknown => setTimeout(cb, ms)),
      clearTimeout:
        c?.clearTimeout ?? ((h): void => clearTimeout(h as ReturnType<typeof setTimeout>)),
    };
  }

  /** Begin playback: play-once-and-hold, or repeat per the cyclic modes. */
  play(): void {
    this.reset();
    /*
      🔴 `TIMING-WIRE-22 · DELTA B0` — AN OPERATOR COUNT SET BEFORE THE TAKE IS THE COUNT THAT
      AIRS. It used to be discarded here, which made the console's `Passes next take` label a
      promise the system did not keep: the value reached the page on the `CG ADD` payload,
      through `update()`, and this line then overwrote it with the authored `repeat`.

      `TIMING-BUILD-21` §3 — with NO operator value the default still lives in the schema
      (`repeatOf`), not here. That read was once `repeat ?? 1`, which quietly made a stored
      `loop-cycle` with no count play ONCE.
    */
    this.cyclesLeft = this.cyclic() ? (this.pendingPasses ?? repeatOf(this.o.playout)) : 1;
    this.startIntro();
  }

  /**
   * Take the graphic off air: run the OUT (instant when the outro is empty).
   *
   * D-026 — a SETTLED controller (its lifecycle already finished: auto-out exited,
   * or a finite loop-cycle / content-driven completed its cycles) is a no-op — a
   * cascaded `stop()` from the parent must not replay the exit on a child that's
   * already done. A still-active scope (intro / hold / infinite loop / manual /
   * paused) exits normally.
   */
  stop(): void {
    if (this.settled) return; // already finished — don't replay the exit
    // `SELF-STOP-24` — whatever this exit settles as, it was ASKED FOR. Set before every
    // return below, including the gap short-circuit, which settles inline.
    this.exitRequested = true;
    this.clearHold();
    // Force the current cycle to be the last, then play the outro once. An empty
    // outro (`outPoint === active.out`, e.g. no marker) settles instantly.
    this.cyclesLeft = 1;
    if (this.phase === 'outro') return; // already exiting
    // 🔴 `TIMING-BUILD-21` §7 — stopping DURING the between-passes gap settles immediately.
    // The outro for that pass has already run and the graphic is off screen; `startOutro()`
    // here would replay an exit from a hidden state — an outro animation over nothing, and a
    // second `onExitStart` for one departure. The gap is the one wait that is already outside
    // the graphic's life, so ending it IS the end.
    if (this.phase === 'gap') {
      this.phase = 'idle';
      this.settled = true;
      this.announceExit();
      this.o.onSettle();
      return;
    }
    this.startOutro();
  }

  /** D-026 — whether this controller has finished its lifecycle and settled. */
  isSettled(): boolean {
    return this.settled;
  }

  /**
   * D-125 §D6.2b — make the CURRENT cycle the last WITHOUT starting an exit. The
   * runtime cascades this synchronously BEFORE awaiting the outro registry in
   * `stop()`/`out()`: a loop-cycle boundary whose element outro is in flight during
   * that await would otherwise complete first (its gate subscribed to the same ledger
   * promise earlier), re-arm via `onCycleRestart`, and let the cascaded `stop()`
   * re-drive the whole outro — the double-play the ledger exists to forbid. With the
   * cycle finalized, the in-flight boundary resolves as the FINAL exit (settles, no
   * restart, no re-arm) and the operator exit degrades to a clean await.
   */
  markFinalCycle(): void {
    if (this.settled) return;
    // `SELF-STOP-24` — the runtime cascades this ONLY from its own `stop()`/`out()`, so it is
    // an external exit request arriving one step ahead of the cascaded `stop()`. Marked here as
    // well as there because the in-flight boundary it finalizes can settle on its own, reaching
    // `onOutroEnd()`'s terminal branch before any `stop()` does.
    this.exitRequested = true;
    this.cyclesLeft = 1;
    if (this.phase === 'reverse') this.stopDriver();
    if (this.phase === 'gap' && this.o.playout.loopDirection === 'ping-pong') this.clearHold();
  }

  /**
   * 🔴 `TIMING-BUILD-21` §6 — SET PASSES REMAINING FROM NOW, WITHOUT DISTURBING THE PASS ON
   * SCREEN. The one affordance that changes a live count, and the reason it exists at all.
   *
   * Before this, the only way to change a playout knob on a running graphic was to tear the
   * runtime down and rebuild it — which is a black frame in the middle of a live template. An
   * operator asking for "two more passes then out" must not pay for it with a restart, a cut,
   * or an instant stop because passes already ran.
   *
   * 🔴 **THE NUMBER IS REMAINING, AND THE PASS ON SCREEN IS NOT ONE OF THEM.** `cyclesLeft`
   * counts the current pass plus the rest, so `passes` maps to `passes + 1`. Typing 2 means
   * this one finishes and two more play. Counting the current pass would make 2 mean
   * one-and-a-bit, which is not a number anybody asked for.
   *
   * 🔴 **`0` IS AN INSTRUCTION, NOT A STOP.** It means "after this pass, go out" — `mode`'s out
   * behaviour still runs, so the outro plays and the graphic leaves the way it was designed to.
   * It is emphatically not a cut.
   *
   * ⚠ A SETTLED controller REMEMBERS it and does nothing else. Re-arming a finished graphic
   * from a CONFIGURATION verb would put a picture back on screen that the operator had taken
   * off — a playout effect from a non-playout action, which is golden rule 10 inverted — so
   * neither `cyclesLeft` nor `phase` is touched. But the value is kept for the next `play()`:
   * `LOGO-LOOP-01` (`B-323`) measured what dropping it costs. A row stopped after an on-air
   * count was told `Until stop` by its resident take, ignored it here, and re-ran the stale
   * count — while every surface said `Until stop`.
   *
   * ⚠ A NON-CYCLIC mode ignores it too. `auto-out` / `manual` / `static` have no pass loop to
   * extend, and extending one would mean changing `mode` — which is DESIGNER-OWNED (ADR 0009)
   * and not this verb's to touch. The console does not offer the control on such a row; this is
   * the backstop, not the refusal, and the refusal belongs at the surface where a reason can be
   * given.
   */
  /**
   * 🔴 `TIMING-BUILD-21` §7 — set the gap BETWEEN passes, live.
   *
   * There is nothing to schedule here and that is the design: `beginNextPass` re-reads the
   * delay from this object at every boundary, so writing the new value IS the whole change.
   * The gap currently in flight keeps the length it started with — which is exactly the
   * contract ("takes effect from the NEXT pass, never disturbs the running one"), obtained by
   * not snapshotting rather than by special-casing.
   *
   * ⚠ Deliberately does NOT re-arm a running gap. Re-arming would let a change stretch or
   * truncate a wait already under way, and a truncated gap is a graphic reappearing earlier
   * than the operator was told it would.
   *
   * ⚠ A SETTLED controller takes the write too (`LOGO-LOOP-01`, `B-323`). Nothing is scheduled
   * on one, so writing the value re-arms nothing; it is simply in place for the next `play()`'s
   * gaps, which is what the resident take's tell is for.
   */
  setDelayMs(ms: number): void {
    // `!cyclic()` for the same reason `setRemainingPasses` has it, and so that the runtime's
    // tree-wide apply can truthfully say it reaches exactly the loops: a gap BETWEEN passes is
    // meaningless where there are no passes, and writing one would leave a value on a scope that
    // could start honouring it if its mode ever changed under a later edit.
    if (!this.cyclic()) return;
    this.o.playout.delayMs = Math.max(0, ms);
  }

  setRemainingPasses(passes: number | 'infinite'): void {
    if (!this.cyclic()) return;
    /*
      🔴 `DELTA B0` — THE OPERATOR'S VALUE IS REMEMBERED FOR THE NEXT `play()`, whichever state
      it arrives in. One stored number, read two ways — exactly the two the console's own labels
      promise:

        - BEFORE a run ("Passes next take") it is a TOTAL: `play()` seats it whole.
        - DURING a run ("Passes remaining") it is a REMAINDER: the pass on screen is not one of
          them, so it seats `n + 1`.

      Storing it on the live path too means a re-take of a still-resident producer (`C-012`'s
      graceful stop) runs the count the operator last asked for, which is what the row shows.
    */
    this.pendingPasses = passes === 'infinite' ? 'infinite' : Math.max(0, Math.floor(passes));
    /*
      NOT RUNNING — before the first `play()`, or SETTLED (`LOGO-LOOP-01`: a stopped graphic whose
      producer stays resident, told its next count by the resident take). Either way this is the
      pre-take case: remember it and let `play()` seat it as a total. Seating `cyclesLeft` here
      instead would be read as a remainder by the first pass boundary and run one pass too many,
      and on a settled controller touching `cyclesLeft` or `phase` would be the re-arm the doc
      above forbids.
    */
    if (this.settled || this.phase === 'idle') return;
    if (passes === 'infinite') {
      this.cyclesLeft = 'infinite';
      return;
    }
    const remaining = Math.max(0, Math.floor(passes));
    // Asked for NOTHING MORE while the gap before the next pass is already running: that pass
    // has not started, so there is nothing to let finish. Cancel the wait and settle, rather
    // than starting a pass the operator has just said they do not want.
    if (remaining === 0 && this.phase === 'gap') {
      this.clearHold();
      this.cyclesLeft = 1;
      this.phase = 'idle';
      this.settled = true;
      this.announceExit();
      // 🔴 `SELF-STOP-24` — A SELF-END TOO, and the one that looks least like one.
      //
      // An operator typed the zero, so the reflex is to call this an operator exit. It is not:
      // what they set is a COUNT, which is a configuration verb (golden rule 10), and the run
      // then ended because the count ran out — exactly as it would have on its own had the
      // author written the same number. The pass they declined never started, so nothing was
      // interrupted. `stop()` is the operator ending a run that had passes left; this is a run
      // with none.
      this.o.onSelfEnd?.();
      this.o.onSettle();
      return;
    }
    if (
      this.phase === 'reverse' ||
      (this.phase === 'gap' && this.o.playout.loopDirection === 'ping-pong')
    ) {
      // The forward pass is already over. Between passes the count is exactly the
      // number still to start, including zero while the return is visibly running.
      this.cyclesLeft = remaining;
      return;
    }
    this.cyclesLeft = remaining + 1;
  }

  pause(): void {
    if (this.paused) return;
    this.paused = true;
    this.driver?.pause();
    this.holdTailDriver?.pause();
    if (this.holdTimer !== null) {
      this.clock.clearTimeout(this.holdTimer);
      this.holdTimer = null;
      this.holdRemainingMs = Math.max(
        0,
        this.holdDurationMs - (this.clock.now() - this.holdStartedAt),
      );
    }
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.driver?.resume();
    this.holdTailDriver?.resume();
    // `TIMING-BUILD-21` §7 — `gap` re-arms exactly as `hold` does. Both are a pending timer the
    // pause froze; leaving `gap` out would strand a paused looping template off screen forever.
    if (
      (this.phase === 'hold' || this.phase === 'gap') &&
      this.holdCb !== null &&
      this.holdRemainingMs !== null
    ) {
      const cb = this.holdCb;
      this.scheduleHold(this.holdRemainingMs, cb);
      this.holdRemainingMs = null;
    }
    // D-125 §D6.2b — finish an exit whose background leg was deferred because pause()
    // landed while the element outro was in flight (mirrors the runtime's resume()
    // flushing `pendingExitOutro`). Deferred by a 0 ms timer — the zero-hold defer
    // precedent (see onIntroEnd): a SYNCHRONOUS leg here could collapse and settle the
    // root in the middle of the runtime's resume() cascade, whose later `l.resume()`
    // loop would then restart a just-stopped Lottie rAF on the cleared stage.
    if (this.pendingOutroLeg !== null) {
      const leg = this.pendingOutroLeg;
      this.pendingOutroLeg = null;
      const token = this.exitToken;
      this.clock.setTimeout(() => {
        if (token !== this.exitToken || this.phase !== 'outro') return;
        leg();
      }, 0);
    }
  }

  /** Hard teardown for `remove()`. */
  destroy(): void {
    this.reset();
  }

  // — internals —————————————————————————————————————————————————————————

  /** The effective out-point: the marker, or the last active frame when absent. */
  private outPoint(): number {
    return this.o.lifecycle?.outPoint ?? this.o.active.out;
  }

  /** D-104 follow-up — the entrance-settle frame (content starts here); the out-point when absent. */
  private holdEntry(): number {
    return this.o.holdEntryFrame ?? this.outPoint();
  }

  /** Modes that repeat IN → hold → OUT for `repeat` cycles. */
  private cyclic(): boolean {
    return this.o.playout.mode === 'loop-cycle';
  }

  private startIntro(): void {
    this.phase = 'intro';
    // D-104 follow-up — split the intro at the entrance-settle frame. Play the entrance
    // `[active.in → holdEntry]`; the moment it completes, START the content (so a graphic
    // that enters then holds runs its content through the WHOLE hold). Then play the
    // static settle `[holdEntry → outPoint]` so the playhead still reaches the out-point
    // — a start-trimmed element still appears and the held frame stays the out-point —
    // before the hold proper begins. When `holdEntry === outPoint` (the entrance animates
    // right up to the out-point, or there is no animation) the settle leg is instant and
    // this collapses to today's single intro.
    const holdEntry = this.holdEntry();
    const outPoint = this.outPoint();
    const { playout } = this.o;
    const timed =
      (playout.mode === 'auto-out' || playout.mode === 'loop-cycle') &&
      (playout.holdSource !== 'content-driven' || this.o.emptyContentUsesTimedHold?.() === true);
    this.playRange(
      this.o.active.in,
      holdEntry,
      () => {
        this.o.onContentStart?.();
        // Only play the static settle leg when it is non-empty; when the entrance ends AT
        // the out-point (or there is no animation) `holdEntry === outPoint` and we go
        // straight to the hold — no redundant second paint of the out-point frame.
        if (holdEntry < outPoint) {
          // D-226 — this first pass counts towards the timer when it starts at Hold
          // start. Even a media-only composition must reach the marker in real time.
          if (timed && playout.holdBehavior === 'loop') {
            this.o.onTimedLoopStart?.(this.timedPlan().passes);
          }
          this.playRange(
            holdEntry,
            outPoint,
            () => this.onIntroEnd(),
            timed || this.o.preserveMarkedFreeze?.() === true,
          );
        } else {
          this.onIntroEnd();
        }
        // The ENTRANCE leg ends at the content-start moment, so when that moment is
        // ANCHORED it must consume its real duration whatever the leg paints — see
        // `mustConsumeDuration` on `playRange`. A timed Hold also anchors the second leg.
        //
        // "Anchored" is exactly `lifecycle.contentStart` being AUTHORED, and the distinction
        // is load-bearing rather than a tidy-up. `holdEntryFrame` has two provenances and the
        // frame number alone cannot tell them apart:
        //
        //   - an authored marker — a PROMISE ABOUT TIME ("content starts at frame 30"), which
        //     the leg must honour even with nothing on screen moving;
        //   - `entranceSettleFrame`'s fallback, which returns `outPoint` verbatim for a scene
        //     with no keyframes and no Lottie settle. That is the "there is NO entrance"
        //     sentinel, not a promise: those scenes have always started their content at play,
        //     and forcing the leg to consume `[active.in → outPoint]` would delay content by
        //     the WHOLE composition.
        //
        // The derived-but-real settles need no flag: keyframes force the sweep via
        // `hasAnimation`, and a Lottie settle via `needsFrameSweep` (D-125 Phase 3a).
      },
      // B-490 — a purely native timed still has no wall-clock content to delay.
      // Give it the same real entrance interval the timeline reports.
      this.o.lifecycle?.contentStart !== undefined || this.o.preserveMarkedFreeze?.() === true,
    );
  }

  private onIntroEnd(): void {
    this.phase = 'hold';
    // The intro played `[active.in → outPoint]` (entrance + static settle) and the driver
    // left the graphic painted at `outPoint`. D-187 makes the Hold picture an authored
    // COMPOSITION choice: Freeze keeps it there; Loop middle replays `[contentStart → outPoint]`
    // for manual, timed and content-driven holds alike.
    // Content already started at the entrance-settle frame (onContentStart) — here we only
    // start the hold TIMING. (A looping idle while holding is D-021's opt-in, not this.)
    this.stopDriver();
    const holdBehavior = this.o.playout.holdBehavior ?? 'freeze';
    if (holdBehavior !== 'freeze') {
      this.startHoldTail();
    }
    // D-114 — `manual` holds until `stop()`; `static` has no authored Middle/Outro and cuts.
    if (this.o.playout.mode === 'manual') {
      if ((this.o.playout.holdBehavior ?? 'freeze') === 'loop') this.startHoldLoop();
      return;
    }
    if (this.o.playout.mode === 'static') return;
    if (this.o.playout.holdSource === 'content-driven') {
      // The hold lasts until the scope's content completes. A token guards
      // against stale resolutions (stop()/a later cycle); a null wait (no
      // content elements) is a zero-length hold.
      const token = ++this.holdToken;
      const wait = this.o.waitForContent?.() ?? null;
      if (wait === null) {
        // Zero-length hold — but DEFER the outro (a 0ms timer, exactly like a
        // timed hold of 0): a synchronous outro would let a zero-hold ROOT
        // settle — and cascade stop() — before its children even received the
        // play() cascade.
        const timedFallback = this.o.emptyContentUsesTimedHold?.() === true;
        if (timedFallback) this.startTimedHold();
        else this.scheduleHold(0, () => this.startOutro());
        return;
      }
      // Started AFTER `waitForContent()` so a zero-length hold above never opens one.
      if ((this.o.playout.holdBehavior ?? 'freeze') === 'loop') this.startHoldLoop();
      void wait.then(() => {
        if (token !== this.holdToken || this.phase !== 'hold') return;
        const delayMs = this.o.playout.contentEndDelayMs ?? 0;
        if (delayMs === 0) {
          this.finishContentDrivenHold(token);
        } else {
          this.scheduleHold(delayMs, () => this.finishContentDrivenHold(token));
        }
      });
      return;
    }
    this.startTimedHold();
  }

  private timedPlan(): ReturnType<typeof timedHoldPlan> {
    return timedHoldPlan(this.o.playout, this.outPoint() - this.holdEntry(), this.o.frameRate);
  }

  private startTimedHold(): void {
    const { passes, waitMs } = this.timedPlan();
    const middle = this.outPoint() - this.holdEntry();
    // The initial traversal is complete. Arm any further passes on the frame clock,
    // so a timeout at the seam cannot race a wrap. Stop and Pause own that same clock.
    const repeats = passes - 1;
    if (repeats > 0 && this.startHoldLoop(repeats)) return;
    const remaining = waitMs + (repeats * middle * 1000) / this.o.frameRate;
    if (remaining === 0 && middle > 0) {
      this.startOutro();
      return;
    }
    // Even an unpainted loop keeps the same timing on air as in Preview. Defer a
    // zero-span immediate exit until the whole runtime tree has received Play.
    this.scheduleHold(remaining, () => this.startOutro());
  }

  /**
   * D-133/D-187 — THE HOLD LOOP: render a composition Hold as a repeating
   * `[contentStart → outPoint]` instead of a parked `outPoint` frame.
   *
   * 🔴 **This is a re-render of the COMPOSITION FRAME and nothing else.** The only thing
   * the loop can reach is `applyFrame` — the FrameDriver's sole output — so a wrap cannot
   * `reset()` / `start()` / transition any content driver: there is no path from here to
   * one. That is the design's point (`design.md` §3.3): the restart the item forbids is
   * UNREACHABLE, not merely guarded. If a future edit gives this method a driver handle,
   * it has stopped being the loop D-133 asked for. The seam invariant is pinned by a test
   * (`hold-loop-range.test.ts`), never by this comment.
   *
   * Why the content drivers are untouched by construction: a content-driven hold holds
   * BECAUSE its drivers run on their own clocks, independent of the composition frame. The
   * crawl's position is not a function of the frame, so wrapping the frame cannot move it.
   *
   * Scope, deliberately narrow:
   *  - the owning composition explicitly selected Loop middle; the caller reaches this method
   *    for manual, timed and content-driven holds without changing what ENDS that hold.
   *  - A degenerate range (`contentStart` at or past `outPoint` — including an absent marker
   *    whose `entranceSettleFrame` fallback returns `outPoint`) has nothing to replay, so the
   *    hold parks.
   *  - A range with nothing frame-dependent in it would paint the same pixels every wrap. It keeps
   *    paint parked, but selected Video/Lottie still need a clock-only loop so automatic completion
   *    can drain at the same composition boundary on air. Preview's observer needs the same clock
   *    for truthful cursor telemetry. With neither selected media nor an observer, rAF stays off.
   */
  private startHoldLoop(passes?: number): boolean {
    // A Preview observer still owns the truthful composition cursor even when the checklist has
    // no paintable participant (for example, a ticker-only composition). On-air output installs
    // no observer, so the same case remains clock-free there.
    if (this.o.holdLoopEnabled === false && this.o.observeFrame === undefined) return false;
    const from = this.holdEntry();
    const to = this.outPoint();
    if (to <= from) return false;
    const paintsFrames = this.o.holdFrameDependent ?? this.frameDependent(from, to);
    if (!paintsFrames && this.o.observeFrame === undefined && this.o.holdLoopEnabled !== true) {
      return false;
    }
    this.stopDriver();
    this.driver = new FrameDriver({
      frameRate: this.o.frameRate,
      range: { in: from, out: to },
      mode: 'loop',
      ...(passes === undefined ? {} : { loopPasses: passes, onEnd: () => this.startOutro() }),
      // B-376 — this is the root composition's visible playhead during the active hold. Report it
      // with the same frame that is painted so the Designer index advances and wraps with the
      // Middle loop. This wrapper still reaches composition paint only; content-driver lifecycle
      // remains structurally unreachable from this FrameDriver.
      onFrame: (frame: number): void => {
        if (paintsFrames) (this.o.applyHoldFrame ?? this.o.applyFrame)(frame);
        this.o.observeFrame?.(frame);
      },
      raf: this.clock.raf,
      cancel: this.clock.cancel,
      now: this.clock.now,
    });
    this.driver.start();
    return true;
  }

  /**
   * D-187 — a content source may finish anywhere inside a Middle pass. Loop-middle
   * completion drains that pass to the Out point before Outro begins, avoiding the
   * visible jump from an arbitrary Middle frame to the Outro start. Operator Stop is
   * intentionally not routed here and remains immediate.
   */
  private finishContentDrivenHold(token: number): void {
    if (token !== this.holdToken || this.phase !== 'hold') return;
    if (
      (this.o.playout.holdBehavior ?? 'freeze') === 'loop' &&
      this.driver?.finishCurrentLoop(() => {
        if (token === this.holdToken && this.phase === 'hold') this.startOutro();
      }) === true
    ) {
      return;
    }
    // Freeze, a degenerate Middle range, or a loop with no active visual clock has
    // no pass to drain. Preserve the existing immediate automatic exit.
    this.startOutro();
  }

  /**
   * D-187 — the unchecked half of a mixed Hold. It advances exactly once from the Out point to
   * the active end and is deliberately a SECOND driver: the Middle cursor may wrap any number of
   * times without changing this driver's elapsed time or repainting its elements backwards.
   */
  private startHoldTail(): void {
    if (this.o.holdTailEnabled !== true || this.o.applyHoldTailFrame === undefined) return;
    const from = this.outPoint();
    const to = this.o.active.out;
    if (to <= from) return;
    this.stopHoldTail(true);
    this.holdTailDone = new Promise<void>((resolve) => {
      this.holdTailResolve = resolve;
    });
    this.holdTailDriver = new FrameDriver({
      frameRate: this.o.frameRate,
      range: { in: from, out: to },
      mode: 'once',
      onFrame: this.o.applyHoldTailFrame,
      onEnd: () => {
        this.holdTailDriver = null;
        this.resolveHoldTail();
      },
      raf: this.clock.raf,
      cancel: this.clock.cancel,
      now: this.clock.now,
    });
    this.holdTailDriver.start();
  }

  private startOutro(): void {
    // B-479 — Stop can skip Hold entirely. In that case the unchecked elements
    // never started their independent tail. Paint them on this same Outro clock.
    // After Hold starts, even a *completed* tail must not be played again.
    const earlyTail =
      this.phase === 'intro' && this.o.holdTailEnabled === true
        ? this.o.applyHoldTailFrame
        : undefined;
    this.clearHold();
    // D-133 — the exit owns the frame from here: stop any hold loop BEFORE the element-outro
    // gate, not only when the background leg finally plays. `playRange` also stops the driver,
    // but it can be deferred behind an async `beforeOutro` (and by pause), and a hold loop
    // still wrapping the furniture while the graphic is exiting would be visible.
    this.stopDriver();
    this.phase = 'outro';
    const finalExit = this.isFinalOutro();
    if (finalExit) this.announceExit();
    // D-114 — `static` has NO outro: cut cleanly (an empty range) regardless of any out-point, so a
    // stored `static` with a stray out-point still hard-cuts. Other modes play `[outPoint→end]`
    // (empty when there is no marker, today's behavior).
    const from = this.o.playout.mode === 'static' ? this.o.active.out : this.outPoint();
    const tailGate = this.holdTailDone;
    const playLeg = (gateWasObserved = false): void => {
      const companion = this.o.duringOutro?.(finalExit) ?? null;
      const finishLeg = (): void => {
        const mediaGate = companion?.whenComplete() ?? null;
        if (tailGate === null && mediaGate === null) {
          this.onOutroEnd();
          return;
        }
        const token = this.exitToken;
        void Promise.all([tailGate, mediaGate]).then(() => {
          if (token !== this.exitToken || this.phase !== 'outro') return;
          if (this.paused) this.pendingOutroLeg = () => this.onOutroEnd();
          else this.onOutroEnd();
        });
      };
      // An observer-only Follow-media Outro already reported this range while the visible media
      // played. Do not report the same range a second time when the background leg is visually
      // static and collapses. A genuinely frame-dependent background still owns its later pass.
      const drivesOutro = companion?.applyFrame !== undefined || earlyTail !== undefined;
      const observeBackground =
        drivesOutro || !(gateWasObserved && !this.frameDependent(from, this.o.active.out));
      this.playRange(
        from,
        this.o.active.out,
        finishLeg,
        drivesOutro || (companion === null && this.o.preserveMarkedFreeze?.() === true),
        observeBackground,
        true,
        earlyTail === undefined
          ? companion?.applyFrame
          : (frame) => {
              earlyTail(frame);
              companion?.applyFrame?.(frame);
            },
      );
    };
    // D-125 §D6.2b — element outros BEFORE the background leg, on EVERY exit path (this
    // is the single convergence point — see PlayoutControllerOptions.beforeOutro). A
    // null gate (no owners / already played this episode) keeps the leg SYNCHRONOUS.
    const gate = this.o.beforeOutro?.(finalExit) ?? null;
    if (gate === null) {
      playLeg();
      return;
    }
    const observeGate =
      this.o.observeOutroGate === true &&
      this.o.observeFrame !== undefined &&
      this.o.active.out > from;
    if (observeGate) this.startObservedOutroGate(from, this.o.active.out);
    const token = this.exitToken;
    void gate.then(() => {
      // Superseded while the element outro played — play() reset this controller
      // (B-031/B-033: the new run owns the scene) or the phase moved on. A stale
      // resolution must NOT start a background leg.
      if (token !== this.exitToken || this.phase !== 'outro') return;
      if (observeGate) {
        this.stopDriver();
        // The element-owned Outro has now visibly completed. Clamp telemetry to the same terminal
        // composition frame even if rAF rounding left the observer one frame short.
        this.o.observeFrame?.(this.o.active.out);
      }
      if (this.paused) {
        // D-105 parity — paused mid-element-outro: hold the half-played frame and
        // defer the background leg to resume(), so the graphic never closes while
        // paused. DEFENSIVE: the runtime's pause cascade freezes the Lottie rAF, so
        // in practice the gate cannot resolve while paused — this guard exists so the
        // invariant ("never close while paused") holds by construction, not by the
        // pause cascade's ordering.
        this.pendingOutroLeg = () => playLeg(observeGate);
        return;
      }
      playLeg(observeGate);
    });
  }

  /**
   * B-377 — a Follow media Outro is composition-owned but plays inside `beforeOutro`, before the
   * root background leg begins. This observer-only driver makes that visible phase legible to the
   * Designer without painting a composition frame or changing the gate's authority.
   */
  private startObservedOutroGate(from: number, to: number): void {
    this.stopDriver();
    this.driver = new FrameDriver({
      frameRate: this.o.frameRate,
      range: { in: from, out: to },
      mode: 'once',
      onFrame: (frame: number): void => this.o.observeFrame?.(frame),
      onEnd: () => undefined,
      raf: this.clock.raf,
      cancel: this.clock.cancel,
      now: this.clock.now,
    });
    this.driver.start();
  }

  private onOutroEnd(): void {
    if (this.cyclic()) {
      // D-125 §D6.2b — each loop-cycle boundary re-arms per-cycle element state
      // (Lottie intro + completion + outro ledger) BEFORE the next intro leg, so
      // cycle N+1 replays the furniture's intro and its exit plays the outro again.
      if (this.cyclesLeft === 'infinite') {
        this.beginNextPass();
        return;
      }
      this.cyclesLeft -= 1;
      if (this.cyclesLeft >= 1) {
        this.beginNextPass();
        return;
      }
    }
    this.settleAfterPass();
  }

  private settleAfterPass(): void {
    this.phase = 'idle';
    this.settled = true;
    this.announceExit();
    // 🔴 `SELF-STOP-24` — THE AUTHORED RUN IS OVER: an `auto-out` that reached its out-point,
    // or the last pass of a finite loop. An infinite loop returned above at the `'infinite'`
    // branch and never arrives here, which is why this needs no mode check of its own — but it
    // DOES need the `exitRequested` guard, because a `stop()` reaches this same branch with
    // this same state. See the field.
    if (!this.exitRequested) this.o.onSelfEnd?.();
    this.o.onSettle();
  }

  /**
   * 🔴 `TIMING-BUILD-21` §7 — start the next pass, after the authored gap.
   *
   * The delay is **re-read from `this.o.playout` at EVERY boundary, never snapshotted**, which
   * is the whole of the "changing it on air takes effect from the NEXT pass and never disturbs
   * the running one" contract: the pass in flight already committed to whatever gap followed
   * it, and the next one asks again. (Contrast `cyclesLeft`, which IS snapshotted at `play()`
   * because it counts DOWN — see `setRemainingPasses` for how a live count change edits the
   * counter in place rather than restarting the loop.)
   *
   * ⚠ Zero means no gap and must stay SYNCHRONOUS — deferring a 0 ms gap through the timer
   * would insert a frame of black between passes on every looping template that never asked
   * for one, which is the defect this feature exists to let an author OPT INTO.
   */
  private beginNextPass(): void {
    const restart = (): void => {
      this.o.onCycleRestart?.();
      this.startIntro();
    };
    const start = (): void => {
      if (this.o.playout.loopDirection === 'ping-pong') {
        if (!this.exitRequested) this.playReturn(restart);
        return;
      }
      restart();
    };
    const gapMs = delayMsOf(this.o.playout);
    if (gapMs <= 0) {
      start();
      return;
    }
    this.phase = 'gap';
    this.scheduleHold(gapMs, start);
  }

  private playReturn(restart: () => void): void {
    this.stopDriver();
    const range = this.o.active;
    if (range.out <= range.in) {
      restart();
      return;
    }
    this.phase = 'reverse';
    this.startFrameDriver(
      range,
      (position) => {
        const frame = range.out - (position - range.in);
        // Paint this scope's timeline only. Independent content and media re-arm
        // at the next forward pass through the existing lifecycle callbacks.
        this.o.applyFrame(frame);
        this.o.observeFrame?.(frame);
      },
      () => {
        if (this.phase !== 'reverse' || this.exitRequested) return;
        if (this.cyclesLeft === 0) this.settleAfterPass();
        else restart();
      },
    );
  }

  /** Emit `onExitStart` once per exit (the graphic is going off air). */
  private announceExit(): void {
    if (this.exitAnnounced) return;
    this.exitAnnounced = true;
    this.o.onExitStart();
  }

  /** Whether this outro is the one that ends in settling hidden. */
  private isFinalOutro(): boolean {
    if (!this.cyclic()) return true;
    if (this.cyclesLeft === 'infinite') return false;
    return this.cyclesLeft <= 1;
  }

  /**
   * Does anything in `[inF, outF]` paint differently from `outF`? Keyframes are one reason;
   * a `lifespan` gate boundary (or a Lottie settle) crossing the leg is another.
   *
   * `playRange` uses this for its paint-collapse decision. D-133's `startHoldLoop` also uses it to
   * skip redundant composition paints, while an optional authoring observer can still advance the
   * root cursor over a time-driven media loop.
   */
  private frameDependent(inF: number, outF: number): boolean {
    return this.o.hasAnimation || (this.o.needsFrameSweep?.(inF, outF) ?? false);
  }

  /**
   * Play `[inF, outF]` once then call `onEnd`; instant when NOTHING in the leg is
   * frame-dependent.
   *
   * B-088 — the collapse is an optimisation, not a semantic: it is only sound when every
   * frame in the leg would paint identically to `outF`. Keyframes are one reason that can
   * be false; a `lifespan` gate boundary crossing the leg is another (see
   * {@link PlayoutControllerOptions.needsFrameSweep}). Collapsing a leg that crosses a
   * boundary evaluates the gate exactly once, which is what made a start-trimmed element
   * appear at play instead of at its in-point.
   *
   * Every leg routes through here — both intro legs (entrance + static settle) and the
   * outro — so the predicate covers all three without each caller repeating it.
   *
   * 🔴 `mustConsumeDuration` — the collapse decides a PAINT question ("does every frame in
   * this leg look like `outF`?"), and it answers it correctly. What it may NOT decide is a
   * CLOCK question, because collapsing calls `onEnd` SYNCHRONOUSLY: a leg whose completion
   * is an EVENT AT A SCHEDULED MOMENT must consume its real duration even when nothing in
   * it moves. The entrance leg is exactly that — its `onEnd` fires `onContentStart` — and
   * a caller that needs the moment honoured passes this flag rather than relying on a
   * paint predicate to be incidentally true.
   *
   * That reliance is what broke: with no keyframes (a VIDEO or LOTTIE backdrop contributes
   * no `animated` entry), `needsFrameSweep`'s only remaining term was a `lifespan` gate
   * TRANSITION inside `(inF, outF]` — so whether the content started on time came down to
   * whether some element's span happened to begin after the leg's first frame. A ticker
   * spanning from frame 0 is already ON at `inF`, does not transition, and the entrance
   * collapsed: the crawl began at frame 0. The same ticker spanning from frame 1 swept and
   * was correct — one frame of authoring flipping a timing guarantee.
   *
   * `outF <= inF` still short-circuits to instant ahead of the flag: a zero-length entrance
   * (no marker and no animation ⇒ `holdEntry === active.in`) has no duration TO consume.
   */
  private playRange(
    inF: number,
    outF: number,
    onEnd: () => void,
    mustConsumeDuration = false,
    observe = true,
    outro = false,
    companionFrame?: (frame: number) => void,
  ): void {
    this.stopDriver();
    const frameDependent = outro
      ? (this.o.outroFrameDependent ?? this.frameDependent(inF, outF))
      : this.frameDependent(inF, outF);
    // D-182 — Preview observes the authored lifecycle, but observation MUST NOT change it.
    // A visually-static leg therefore keeps the existing instantaneous collapse. Report its
    // start boundary before the collapsed end so a loop wrap remains visible to the host without
    // delaying content-start, hold or outro callbacks relative to on-air output.
    const applyLifecycleFrame = (frame: number): void => {
      (outro ? (this.o.applyOutroFrame ?? this.o.applyFrame) : this.o.applyFrame)(frame);
      companionFrame?.(frame);
      if (observe) this.o.observeFrame?.(frame);
    };
    if (outF <= inF || (!frameDependent && !mustConsumeDuration)) {
      if (observe && outF > inF) this.o.observeFrame?.(inF);
      applyLifecycleFrame(outF);
      onEnd();
      return;
    }
    this.startFrameDriver({ in: inF, out: outF }, applyLifecycleFrame, onEnd);
  }

  private startFrameDriver(
    range: FrameRange,
    onFrame: (frame: number) => void,
    onEnd: () => void,
  ): void {
    this.driver = new FrameDriver({
      frameRate: this.o.frameRate,
      range,
      mode: 'once',
      onFrame,
      onEnd,
      raf: this.clock.raf,
      cancel: this.clock.cancel,
      now: this.clock.now,
    });
    this.driver.start();
  }

  private scheduleHold(ms: number, cb: () => void): void {
    this.holdCb = cb;
    if (this.paused) {
      this.holdRemainingMs = ms;
      return;
    }
    this.holdDurationMs = ms;
    this.holdStartedAt = this.clock.now();
    this.holdTimer = this.clock.setTimeout(() => {
      this.holdTimer = null;
      cb();
    }, ms);
  }

  private clearHold(): void {
    // Invalidate any pending content-completion resolution along with the
    // timer — clearHold runs on stop(), outro start, and reset(), which are
    // exactly the moments a stale `waitForContent` promise must be ignored.
    this.holdToken += 1;
    if (this.holdTimer !== null) {
      this.clock.clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
    this.holdCb = null;
    this.holdRemainingMs = null;
  }

  private stopDriver(): void {
    if (this.driver !== null) {
      this.driver.stop();
      this.driver = null;
    }
  }

  private resolveHoldTail(): void {
    const resolve = this.holdTailResolve;
    this.holdTailResolve = null;
    this.holdTailDone = null;
    resolve?.();
  }

  private stopHoldTail(resolve: boolean): void {
    this.holdTailDriver?.stop();
    this.holdTailDriver = null;
    if (resolve) this.resolveHoldTail();
  }

  private reset(): void {
    this.clearHold();
    this.stopDriver();
    this.stopHoldTail(true);
    this.phase = 'idle';
    this.paused = false;
    this.exitAnnounced = false;
    this.settled = false;
    // `SELF-STOP-24` — a fresh run is not carrying the last one's exit. `reset()` is reached by
    // `play()` and `destroy()`, which are the only two ways a controller starts over.
    this.exitRequested = false;
    // D-125 §D6.2b — invalidate any in-flight element-outro gate and drop a deferred
    // background leg: after a reset (play()/destroy()) the old exit no longer owns
    // the scene, and its stale resolution must be inert.
    this.exitToken += 1;
    this.pendingOutroLeg = null;
  }
}
