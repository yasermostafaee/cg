import type { ColorChangeProperty, CountdownSteps, ElementChange } from '@cg/shared-schema';
import type { StepChangeReason } from './clock-driver.js';
import { imageNodeOf, paintImageSource } from './image-source.js';
import {
  changesOf,
  STEP_BLINK_MS,
  stepBlinkColorAttribute,
  stepBlinkColorTarget,
  type StepPlan,
  type StepToken,
} from './step-css.js';
import type { RuntimeClock } from './types.js';

/**
 * `DELTA-RUN-NEXT-VERSION-01-A` / `-F` — **WHAT A STEP DOES THAT CSS CANNOT.** The step stylesheet
 * (`step-css.ts`) carries colours, opacity, show / hide and visibility blink. Other changes need
 * actions on their scoped nodes:
 *
 * - **a picture** — an `image` element's `<img>` shows another asset while the step is active, and its
 *   latest base image again when the step that set it is left;
 * - **a composition instance shown or hidden** — it plays its OWN entrance or exit through the nested
 *   lifecycle it already has (`-F`), never a fade: a rich change is a composition with its own
 *   animation, and a step only cues it;
 * - **a color blink** — phase markers switch only the selected paint. Clearing a marker
 *   exposes the normal CSS cascade, including any binding or keyframe changes during the blink.
 *
 * All reach only what THIS countdown governs: nodes whose nearest step root is the countdown's own
 * scope root, so a nested composition with a countdown of its own is never touched from outside —
 * the same nearest-wins the stylesheet resolves by inheritance.
 */

/** One composition instance a step cues. */
export interface StepInstance {
  /** Play its own entrance; it then holds by its own settings. A no-op if already in. */
  show(): void;
  /** Play its own exit; it is then gone. A no-op if already out or leaving. */
  hide(): void;
  /**
   * At TAKE, before the graphic's entrance: set it in or out WITHOUT playing anything, so the
   * graphic's own entrance cascade plays it (in) or skips it (out).
   */
  prime(isIn: boolean): void;
}

export interface StepEffectsOptions {
  steps: CountdownSteps;
  /** The countdown's scope root — the node its step attribute is published on. */
  root: HTMLElement;
  plan: StepPlan;
  countdownIndex?: number;
  clock?: RuntimeClock | undefined;
  /** Asset id → URL, the same map the page wires every `<img>` from. */
  assetUrls?: Readonly<Record<string, string>>;
  /** The composition instances with this element id that this countdown governs. */
  instances: (elementId: string) => readonly StepInstance[];
}

export interface StepEffects {
  /** The driver's `onStep`: the step entered, the one left, and why. */
  apply: (
    entered: StepToken | null,
    left: StepToken | null,
    reason: StepChangeReason,
    blinkElapsedMs?: number,
  ) => void;
  /** On settle, stop only the color phase clock and leave other Step changes latched. */
  stopColorBlink(): void;
  /** At Take: set every instance this countdown cues in or out for `step`, playing nothing. */
  prime: (step: StepToken | null) => void;
}

function findChange<P extends ElementChange['property']>(
  changes: readonly ElementChange[],
  elementId: string,
  property: P,
): Extract<ElementChange, { property: P }> | undefined {
  return changes.find(
    (c): c is Extract<ElementChange, { property: P }> =>
      c.elementId === elementId && c.property === property,
  );
}

interface ColorBlink {
  nodes: readonly HTMLElement[];
  property: ColorChangeProperty;
  halfPeriod: number;
  duration: number;
}

interface ColorBlinkRun {
  startedAt: number;
  blinks: readonly ColorBlink[];
  timer?: unknown;
  removeMotionListener?: () => void;
}

export function createStepEffects(o: StepEffectsOptions): StepEffects {
  const sets: (readonly ElementChange[])[] = [
    ...(o.steps.before !== undefined ? [o.steps.before.changes] : []),
    ...o.steps.steps.map((s) => s.changes),
  ];
  const all = sets.flat();
  const imageIds = [
    ...new Set(all.filter((c) => c.property === 'image').map((c) => c.elementId)),
  ].filter((id) => o.plan.byId.get(id)?.type === 'image');
  const instanceIds = [
    ...new Set(all.filter((c) => c.property === 'visible').map((c) => c.elementId)),
  ].filter((id) => o.plan.byId.get(id)?.type === 'composition');

  /** The DOM instances of element id governed by this countdown. */
  const nodesOf = (id: string): HTMLElement[] => {
    const n = o.plan.elements.get(id);
    if (n === undefined) return [];
    return Array.from(
      o.root.querySelectorAll<HTMLElement>(`[data-cg-step-el='${String(n)}']`),
    ).filter((node) => node.closest('[data-cg-step-root]') === o.root);
  };
  const blinkAttr =
    o.countdownIndex === undefined ? undefined : stepBlinkColorAttribute(o.countdownIndex);
  const clockNow = o.clock?.now ?? (() => Date.now());
  const schedule = o.clock?.setTimeout ?? ((cb: () => void, ms: number) => setTimeout(cb, ms));
  const cancel =
    o.clock?.clearTimeout ??
    ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  let blinkRun: ColorBlinkRun | undefined;

  const stopColorBlink = (): void => {
    if (blinkAttr === undefined || blinkRun === undefined) return;
    if (blinkRun.timer !== undefined) cancel(blinkRun.timer);
    blinkRun.removeMotionListener?.();
    for (const { nodes } of blinkRun.blinks) {
      for (const node of nodes) node.removeAttribute(blinkAttr);
    }
    blinkRun = undefined;
  };

  const startColorBlink = (changes: readonly ElementChange[], elapsedTime: number): void => {
    if (blinkAttr === undefined) return;
    stopColorBlink();
    const blinks: ColorBlink[] = [];
    for (const change of changes) {
      if (change.property !== 'blink' || change.color === undefined) continue;
      const duration = change.durationMs ?? Infinity;
      if (elapsedTime >= duration) continue;
      const element = o.plan.byId.get(change.elementId);
      const paint = element === undefined ? undefined : stepBlinkColorTarget(element, change);
      if (paint === undefined) continue;
      const nodes = nodesOf(change.elementId);
      if (nodes.length === 0) continue;
      blinks.push({
        nodes,
        property: paint.property,
        halfPeriod: (change.periodMs ?? STEP_BLINK_MS) / 2,
        duration,
      });
    }
    if (blinks.length === 0) return;

    // Unknown media features do not match on older CEF, so color blink stays available there.
    const motion = o.root.ownerDocument.defaultView?.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    );
    const run: ColorBlinkRun = { startedAt: clockNow() - elapsedTime, blinks };
    blinkRun = run;
    const paintPhase = (): void => {
      if (blinkRun !== run) return;
      if (run.timer !== undefined) cancel(run.timer);
      run.timer = undefined;
      const elapsed = Math.max(0, clockNow() - run.startedAt);
      let next = Infinity;
      for (const { nodes, property, halfPeriod, duration } of run.blinks) {
        const half = Math.floor(elapsed / halfPeriod);
        const active = elapsed < duration;
        const alternate = active && motion?.matches !== true && half % 2 === 1;
        for (const node of nodes) {
          if (alternate) {
            if (node.getAttribute(blinkAttr) !== property) node.setAttribute(blinkAttr, property);
          } else if (node.hasAttribute(blinkAttr)) {
            node.removeAttribute(blinkAttr);
          }
        }
        if (active) next = Math.min(next, duration, (half + 1) * halfPeriod);
      }
      if (Number.isFinite(next)) {
        run.timer = schedule(paintPhase, Math.max(1, Math.ceil(next - elapsed)));
      } else {
        stopColorBlink();
      }
    };
    if (motion !== undefined) {
      // CEF 71's MediaQueryList has addListener, before it gained addEventListener.
      if (typeof motion.addEventListener === 'function') {
        motion.addEventListener('change', paintPhase);
        run.removeMotionListener = () => motion.removeEventListener('change', paintPhase);
      } else if (typeof motion.addListener === 'function') {
        motion.addListener(paintPhase);
        run.removeMotionListener = () => motion.removeListener(paintPhase);
      }
    }
    paintPhase();
  };

  /** Whether an instance is IN under a token: the token's own change, else its authored start. */
  const instanceInUnder = (id: string, token: StepToken | null): boolean | undefined =>
    findChange(changesOf(o.steps, token), id, 'visible')?.value;

  const authoredIn = (id: string): boolean => {
    const el = o.plan.byId.get(id);
    return el?.type === 'composition' && el.startsHidden !== true;
  };

  return {
    stopColorBlink,
    apply(entered, left, reason, blinkElapsedMs = 0) {
      const now = changesOf(o.steps, entered);
      startColorBlink(now, blinkElapsedMs);
      for (const id of imageIds) {
        const value = findChange(now, id, 'image')?.value;
        for (const node of nodesOf(id)) {
          const img = imageNodeOf(node);
          if (img === null) continue;
          if (value === undefined) delete img.dataset['cgStepAssetId'];
          else img.dataset['cgStepAssetId'] = value.assetId;
          paintImageSource(img, o.assetUrls);
        }
      }
      // A RESET is not a cue: the next run re-primes every instance before its entrance.
      if (reason === 'reset') return;
      for (const id of instanceIds) {
        const wasIn = instanceInUnder(id, left) ?? authoredIn(id);
        const isIn = instanceInUnder(id, entered) ?? authoredIn(id);
        if (wasIn === isIn) continue;
        for (const instance of o.instances(id)) {
          if (isIn) instance.show();
          else instance.hide();
        }
      }
    },
    prime(step) {
      for (const id of instanceIds) {
        const isIn = instanceInUnder(id, step) ?? authoredIn(id);
        for (const instance of o.instances(id)) instance.prime(isIn);
      }
    },
  };
}
