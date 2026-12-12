import { z } from 'zod';
import {
  DurationFramesSchema,
  FrameRateSchema,
  HexColorSchema,
  IdSchema,
  ISODateSchema,
  ResolutionSchema,
} from './primitives.js';
import { ArrangementsSchema } from './arrangements.js';
import { LookGroupsSchema } from './looks.js';
import { ControlLiveLayoutSchema } from './control-live-layout.js';
import {
  ElementSchema,
  sequenceStepsByOperator,
  upcomingProgramsCanStep,
  upcomingProgramsDrivesHold,
  upcomingProgramsPreparedItems,
  upcomingProgramsPreviewCanStep,
  type CompositionElement,
  type Element,
} from './elements.js';
import { DynamicFieldSchema } from './fields.js';
import { FieldBindingSchema } from './bindings.js';
import { FrameRangeSchema, type FrameRange } from './animation.js';

/**
 * D-020 — composition lifecycle out-point, defined **inside** the active region.
 * A single marker (matching Loopic's single outro frame): IN = `[activeRange.in,
 * outPoint]` (plays fully), HOLD = the held `outPoint`, OUT = `[outPoint,
 * activeRange.out]`. The invariant `activeRange.in ≤ outPoint ≤ activeRange.out`
 * is enforced on the host composition (see `refineLifecycle`). Absent `lifecycle`
 * keeps today's behavior (no distinct phases — the full active region plays).
 *
 * D-104 follow-up — `contentStart` is the OPTIONAL symmetric "in" marker: the frame
 * where this composition's CONTENT (ticker / clock / sequence) begins, the designer's
 * explicit override of the runtime's `entranceSettleFrame()` heuristic. ABSENT ⇒ the
 * heuristic (entrance completion) is used, so existing scenes are unchanged (no version
 * bump). Constrained to `[activeRange.in, outPoint]` (see `refineLifecycle`).
 */
export const LifecycleSchema = z.object({
  outPoint: DurationFramesSchema,
  contentStart: DurationFramesSchema.optional(),
});
export type Lifecycle = z.infer<typeof LifecycleSchema>;

/**
 * No-code playout timing modes. `manual` holds after the intro until `stop()`.
 * D-114 — `static` is the no-out-point mode: play intro → hold → hard cut on `stop()`,
 * with NO animated exit. `manual` / `auto-out` / `loop-cycle` all require an out-point;
 * `playoutOf` resolves a composition with no out-point to `static`.
 */
export const PlayoutModeSchema = z.enum(['manual', 'auto-out', 'loop-cycle', 'static']);
export type PlayoutMode = z.infer<typeof PlayoutModeSchema>;

/**
 * D-028 — what ends a hold (orthogonal to `mode`): `timed` holds for `holdMs`;
 * `content-driven` holds until all enabled content drivers complete and then
 * for the optional `contentEndDelayMs`. A scope with no drivers uses its Timed
 * hold. Manual and Static holds end on operator Stop.
 */
export const HoldSourceSchema = z.enum(['timed', 'content-driven']);
export type HoldSource = z.infer<typeof HoldSourceSchema>;

/**
 * D-187 — what the whole composition paints while it is in Hold. `freeze` keeps the
 * settled Out-point picture; `loop` replays the authored Middle range from Content start
 * through Out point for the selected participants. Unchecked animated/media elements advance
 * once to their end on an independent local clock.
 */
export const HoldBehaviorSchema = z.enum(['freeze', 'loop']);
export type HoldBehavior = z.infer<typeof HoldBehaviorSchema>;

/**
 * 🔴 `TIMING-BUILD-21` §3 — THE TWO TIMING DEFAULTS, STATED ONCE, HERE.
 *
 * Every consumer reads them through {@link repeatOf} / {@link delayMsOf} rather than
 * restating `?? something` at its own call site. A default restated at three call sites is
 * three chances for them to disagree, and this pair has already disagreed once: the
 * controller privately defaulted `repeat` to ONE cycle while the schema said nothing, so a
 * mode literally named `loop-cycle` played once.
 */
export const DEFAULT_REPEAT = 'infinite' as const;
export const DEFAULT_DELAY_MS = 0;
/** Largest duration representable by one browser timer. */
export const MAX_CONTENT_END_DELAY_MS = 2_147_483_647;

const PlayoutObjectSchema = z.object({
  mode: PlayoutModeSchema.default('manual'),
  /** Absent ⇒ 'timed' (resolved by `playoutOf` / the controller). */
  holdSource: HoldSourceSchema.optional(),
  /** D-187 — composition-owned Hold picture; absent/new compositions resolve to Freeze. */
  holdBehavior: HoldBehaviorSchema.optional(),
  /**
   * D-187 — elements that repeat when `holdBehavior` is `loop`. Absent means every eligible
   * animated/media element in this composition; an explicit array is the author's checklist.
   * Unchecked eligible elements advance once to their authored end instead of freezing or
   * following the wrapping root cursor.
   * Content drivers are excluded: their own clocks keep running and a Middle wrap never restarts
   * them.
   */
  holdLoopElementIds: z.array(IdSchema).optional(),
  /** The timed Hold within one forward pass. See {@link timedHoldPlan}. */
  holdMs: z.number().min(0).optional(),
  /** The timer starts at Outro start unless the author selects Hold start. */
  holdTimerStart: z.enum(['hold-start', 'outro-start']).optional(),
  /** Time on screen after content completes and before Outro. Absent means zero. */
  contentEndDelayMs: z.number().int().min(0).max(MAX_CONTENT_END_DELAY_MS).optional(),
  /**
   * How many open/close passes `loop-cycle` runs. Absent ⇒ {@link DEFAULT_REPEAT}
   * (`'infinite'`), read through {@link repeatOf}.
   *
   * ⚠ `min(1)` is deliberate and is NOT the operator's live value. This is the AUTHORED
   * total — a designer asking for zero passes is asking for a graphic that never shows, which
   * is a mistake rather than an intent. The operator's per-row override is a different
   * quantity (passes REMAINING FROM NOW, where `0` is the legal instruction "out after this
   * one") and carries its own floor — see `StackItemTimingOverrideSchema`.
   */
  repeat: z.union([z.number().int().min(1), z.literal('infinite')]).optional(),
  /** Ping-pong plays the active composition backwards between forward passes. */
  loopDirection: z.enum(['forward', 'ping-pong']).optional(),
  /**
   * 🔴 THE GAP BETWEEN PASSES — dead air deliberately left between one pass ending and the
   * next beginning, so a looped template breathes instead of restarting the instant it ends.
   * Absent ⇒ {@link DEFAULT_DELAY_MS} (`0`, meaning no gap), read through {@link delayMsOf}.
   *
   * ⚠ **`delayMs` IS NOT `holdMs`, AND THE TWO MUST NEVER BE CONFLATED.** They are different
   * spans on opposite sides of the outro, and swapping them is invisible until it is on air:
   *
   * ```text
   *   intro → [ hold: holdMs ] → outro → [ delay: delayMs ] → intro → …
   *            ^ WITHIN a pass             ^ BETWEEN passes
   * ```
   *
   * `holdMs` is the graphic ON SCREEN, parked or looping. `delayMs` is the graphic GONE —
   * the screen is clear. A value meant for one, put in the other, produces a graphic that
   * lingers when it should be absent, or vanishes when it should be readable.
   *
   * ⚠ It never delays the FIRST showing (ADR 0009): an operator who presses Play and sees
   * nothing presses again, and a press whose result is invisible is a press that gets
   * repeated. A pre-roll delay is a separate, explicitly out-of-scope feature that would also
   * need the row to SAY it is waiting, cancellably.
   */
  delayMs: z.number().min(0).optional(),
});

/**
 * D-020/D-028 — composition playout timing config, TWO orthogonal axes:
 * `mode` answers "how many open/close cycles" (`auto-out` runs the outro once
 * after the hold; `loop-cycle` repeats `[in→outPoint]` → hold → `[outPoint→end]`
 * for `repeat` cycles or forever when `'infinite'`); `holdSource` answers "how
 * long each hold lasts" (`timed` = `holdMs`; `content-driven` = until the
 * scope's tickers complete — the ticker's own `repeat` counts crawl passes).
 * Default `manual`/`timed`. Absent `playout` ⇒ `manual`.
 *
 * Legacy: `mode: 'content-driven'` (pre-D-028, when it was a sibling mode) is
 * normalized at parse time to `mode: 'loop-cycle', holdSource: 'content-driven'`
 * — behaviourally faithful for every stored scene (none had tickers, so holds
 * were zero-length in both forms). A registry migration is deferred until a
 * schema-version bump is unavoidable.
 */
export const PlayoutSchema = z.preprocess((raw) => {
  if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
    const o = raw as Record<string, unknown>;
    if (o['mode'] === 'content-driven') {
      return { ...o, mode: 'loop-cycle', holdSource: 'content-driven' };
    }
  }
  return raw;
}, PlayoutObjectSchema);
export type Playout = z.infer<typeof PlayoutObjectSchema>;

/**
 * Enforce the lifecycle phase invariant against the host's active region
 * (`activeRange ?? frameRange`). A no-op when `lifecycle` is absent.
 */
function refineLifecycle(
  data: {
    frameRange: FrameRange;
    activeRange?: FrameRange | undefined;
    lifecycle?: Lifecycle | undefined;
  },
  ctx: z.RefinementCtx,
): void {
  if (data.lifecycle === undefined) return;
  const active = data.activeRange ?? data.frameRange;
  const { outPoint, contentStart } = data.lifecycle;
  const ok = active.in <= outPoint && outPoint <= active.out;
  if (!ok) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['lifecycle'],
      message: `lifecycle must satisfy activeRange.in (${String(active.in)}) ≤ outPoint (${String(outPoint)}) ≤ activeRange.out (${String(active.out)})`,
    });
  }
  // D-104 follow-up — the content-start marker sits inside the entrance: in ≤ contentStart ≤ outPoint.
  if (contentStart !== undefined && !(active.in <= contentStart && contentStart <= outPoint)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['lifecycle', 'contentStart'],
      message: `lifecycle.contentStart (${String(contentStart)}) must satisfy activeRange.in (${String(active.in)}) ≤ contentStart ≤ outPoint (${String(outPoint)})`,
    });
  }
}

/**
 * Categories of broadcast template. v1 set; `custom` is the escape hatch.
 *
 * ⭐ **R-028 (6.4) — THIS IS DESCRIPTIVE METADATA, AND IT NO LONGER SELECTS A LAYER.**
 * These values once doubled as the key of `DEFAULT_LAYER_POLICY`'s allocation ranges. Under
 * R-028 every operator graphic is placed on a DECLARED ROW by its exact coordinate, so a
 * type no longer decides where anything lands — but the type STAYS, because a scene declares
 * it about itself and it travels inside every `.vcg` ever exported. `logo-bug` is the one
 * to watch: its allocation range moved (90–99 → 40–49) and is now descriptive, and someone
 * reading that as "the type was retired" would break every package carrying it. The range
 * moved; the type did not go with it. Same fact recorded beside the policy itself.
 */
export const TemplateTypeSchema = z.enum([
  'logo-bug',
  'lower-third',
  'ticker',
  'breaking-news',
  'fullscreen',
  'custom',
]);
export type TemplateType = z.infer<typeof TemplateTypeSchema>;

/** Layer = logical editor grouping. Distinct from CasparCG layer slots. */
export const LayerSchema = z.object({
  id: IdSchema,
  name: z.string(),
  visible: z.boolean(),
  locked: z.boolean(),
  children: z.array(ElementSchema),
  blendMode: z.literal('normal'),
});
export type Layer = z.infer<typeof LayerSchema>;

/**
 * A reusable composition (After-Effects-style pre-comp). Each carries its own
 * size + duration + layers and can be opened and edited like the main scene,
 * or placed inside another composition as a `composition` element. The project
 * keeps these in `Scene.compositions`; the main scene is the `Scene` itself.
 */

/**
 * D-086 — the playout target a composition exports for. A single member for now
 * (CasparCG is the only target); the enum is the extensible seam so a real 2nd
 * target (C-001) is a one-line addition. The visible per-composition selector is
 * deferred until then — this is the persisted field only.
 */
export const PlayoutTargetSchema = z.enum(['casparcg']);
export type PlayoutTarget = z.infer<typeof PlayoutTargetSchema>;

/**
 * B-129 — the EDITOR's backdrop, and nothing else: a viewing aid that makes
 * authored content legible while working.
 *
 * 🔴 **It is NEVER rendered to output and never travels in an exported package.**
 * The name is the contract (golden rule 6) — it was called `background`, one field
 * carrying two different facts ("let me see my white text" and "this graphic paints
 * a background on air"), and the render path could not tell them apart, so an
 * editor preference reached air as a full-frame card over live video.
 *
 * An authored background is a REAL ELEMENT — a full-frame rect, with a real entry
 * in the scene, which renders unchanged. That is the only way to paint on air.
 */
const EditorBackdropSchema = z.union([z.literal('transparent'), HexColorSchema]);

/**
 * R-011 — a 9-point on-air position: the anchor aligns the graphic's
 * matching handle to the OUTPUT frame's matching handle (corners are 4 of
 * the 9), and the offset is a pixel nudge in output space (x→right,
 * y→down). Authored/applied against the 1920×1080 reference output frame;
 * non-1080 channels are documented future work.
 */
export const PositionAnchorSchema = z.enum([
  'top-left',
  'top-center',
  'top-right',
  'mid-left',
  'center',
  'mid-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
]);
export type PositionAnchor = z.infer<typeof PositionAnchorSchema>;

export const PositionSchema = z.object({
  anchor: PositionAnchorSchema,
  offset: z.object({ x: z.number(), y: z.number() }),
});
export type Position = z.infer<typeof PositionSchema>;

const CompositionObjectSchema = z
  .object({
    id: IdSchema,
    name: z.string(),
    resolution: ResolutionSchema,
    /** Default output placement when exported directly; nested instances keep their transforms. */
    defaultPosition: PositionSchema.optional(),
    // D-026 — fps is a single PROJECT-level setting on `Scene.frameRate`, shared by
    // every composition (one CasparCG channel fps; keeps cascade timing comparable
    // across nested children). Compositions no longer carry their own `frameRate`;
    // legacy per-composition fps is stripped on load (schema) and the project fps
    // applies everywhere.
    frameRange: FrameRangeSchema,
    activeRange: FrameRangeSchema.optional(),
    /** D-020 lifecycle out-point marker (optional; absent = no distinct phases). */
    lifecycle: LifecycleSchema.optional(),
    /** D-020 no-code playout timing (optional; absent = `manual`). */
    playout: PlayoutSchema.optional(),
    /**
     * D-086 — the playout target this composition exports for (CasparCG-only for
     * now). Optional + backward-compatible: absent ⇒ the default `casparcg`. It
     * persists into the `.vcg` and travels with the composition; the visible
     * selector is deferred to a 2nd target (C-001).
     */
    playoutTarget: PlayoutTargetSchema.optional(),
    /** B-129 — EDITOR affordance only; never rendered to output. See {@link EditorBackdropSchema}. */
    editorBackdrop: EditorBackdropSchema,
    layers: z.array(LayerSchema),
    /**
     * D-025 — this composition's OWN dynamic fields + their bindings. Fields are
     * per-composition (each composition scopes its own data keys, flat and unique
     * within it). A parent that nests this composition aggregates these under the
     * instance's namespace (see `aggregateCompositionFields`). Default `[]` so
     * compositions authored before this field validate unchanged (absent ⇒ none).
     */
    fields: z.array(DynamicFieldSchema).optional(),
    bindings: z.array(FieldBindingSchema).optional(),
    /**
     * 🔴 `multibox-layout-switch` (A′) — this composition's ARRANGEMENTS.
     *
     * ── WHY THEY LIVE HERE AND NOT ONLY ON THE SCENE ────────────────────────
     *
     * C1 put `arrangements` on {@link SceneSchema}, reasoning that an arrangement
     * positions box INSTANCES so it belongs to the thing that contains them. That
     * is right about the RUNTIME and wrong about AUTHORING, because this Designer
     * has no root-scene editing surface at all: _"No 'main scene': editing always
     * targets a composition"_ (`scene-doc.ts`, `editSceneOf`). With them only on
     * the Scene, two compositions in one project would share one arrangement list
     * and the second author to touch it would silently retune the first's boxes.
     *
     * So they sit here too, exactly as `resolution`, `frameRange`, `activeRange`,
     * `lifecycle`, `playout`, `editorBackdrop`, `layers`, `fields` and `bindings`
     * already do — and `editSceneOf` PROJECTS this composition's onto the working
     * scene, which is the same one-way mechanism those nine use. It is a
     * projection, not a second spelling: the Scene field is the projection's
     * TARGET and the only thing `collectArrangements` ever reads.
     *
     * Optional, so every composition authored before the feature validates
     * unchanged.
     */
    arrangements: ArrangementsSchema.optional(),
    /**
     * LOOKS (`design.md` §14, adopted 2026-08-19) — the multi-frame groups authored in
     * this composition. Same two homes as `arrangements` and for the same reason: the
     * composition is the authoring home, the scene is the projection the preflight, the
     * exporter and the runtime read. Optional so everything authored before the feature
     * validates unchanged. ⚠ A′'s `arrangements` beside it is COEXISTENCE, one session
     * wide — phase 2 deletes arrangements (`tasks.md` §1b's deletion clause).
     */
    lookGroups: LookGroupsSchema.optional(),
    /** Composite overlapping Live plates by default; false opts this output out. */
    allowLivePlateOverlap: z.boolean().optional(),
    /** Let CG Control propose frame layouts under each plate's own permissions. */
    allowOperatorAutoLayout: z.boolean().optional(),
  })
  .superRefine(refineLifecycle);
/**
 * P-031 — NO legacy `background` → `editorBackdrop` shim any more.
 *
 * B-129 renamed the key and left a `z.preprocess` that accepted the old one. The
 * owner's compatibility-floor decision (see `P-031` in `docs/prd/platform.md`)
 * retires it: nothing has shipped, so no document in the world needs it, and a
 * conversion nobody needs is debt that reads as safety. A document carrying
 * `background` and no `editorBackdrop` now fails to parse — loudly, with zod
 * naming the missing required key — which is the honest answer for a file that
 * predates the current format.
 */
export const CompositionSchema = CompositionObjectSchema;
export type Composition = z.infer<typeof CompositionObjectSchema>;

const FontReferenceSchema = z.object({
  family: z.string().min(1),
  weights: z.array(z.number().int().positive()).min(1),
  styles: z.array(z.enum(['normal', 'italic'])).min(1),
  source: z.enum(['bundled', 'system']),
  bundledPath: z.string().optional(),
  licenseRef: z.string().optional(),
});
export type FontReference = z.infer<typeof FontReferenceSchema>;

export { FontReferenceSchema };

const SceneMetadataSchema = z.object({
  author: z.string().optional(),
  createdAt: ISODateSchema,
  updatedAt: ISODateSchema,
  description: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

/**
 * R-011 — THE serialisation of an operator override onto a page's query string:
 * `pos=<anchor>&dx=<x>&dy=<y>`, with no leading `?` (the caller joins it with
 * whatever else rides the same query).
 *
 * ONE builder, deliberately, because there are now TWO deliverers of the same
 * override and they must not drift: the bridge appends it to the served
 * `/template/<id>` URL for CasparCG, and the Runtime's PVW hands the identical
 * string to the rehearsal frame's own `applyOutputPosition`. A preview that
 * spelled the query differently from air would place the graphic differently
 * from air while looking authoritative — the exact failure a rehearsal exists to
 * prevent.
 *
 * It lives HERE, next to {@link PositionSchema}, because it is the only package
 * all three sides already depend on. `@cg/template-runtime`'s
 * `parsePositionQuery` is its inverse and round-trips against it under test.
 */
export function positionQuery(position: Position): string {
  return [
    `pos=${position.anchor}`,
    `dx=${String(position.offset.x)}`,
    `dy=${String(position.offset.y)}`,
  ].join('&');
}

/**
 * R-011 — where a scene sits when NOBODY has said otherwise: dead centre, no
 * nudge. The last step of the page's own `query override ?? scene.defaultPosition
 * ?? centered` chain (`@cg/template-runtime`'s `resolveOutputPosition`).
 */
export const CENTERED_POSITION: Position = { anchor: 'center', offset: { x: 0, y: 0 } };

/**
 * The AUTHORED default position, resolved — `scene.defaultPosition` when the
 * author set one, else {@link CENTERED_POSITION}.
 *
 * ONE spelling, for the same reason {@link positionQuery} is one builder. The
 * `live-source-multibox` carrier records this value on `TemplateInfo` at import
 * so the bridge can resolve the SAME position chain the page does; the page
 * resolves its own tail through `resolveOutputPosition`. If the two spelled
 * "centred" separately, a template with no operator override would place its
 * live box against one origin and paint its hole against another — and the hole
 * is transparent, so nothing on air would say why (design.md §6).
 */
export function resolveDefaultPosition(scene: {
  defaultPosition?: Position | undefined;
}): Position {
  return scene.defaultPosition ?? CENTERED_POSITION;
}

/**
 * ⭐ **C-015 phase 6 (task 6.2a) — THE OUTPUT-PLACEMENT ARITHMETIC, AND WHY IT MOVED
 * HERE FROM `@cg/template-runtime`'s `position.ts`.**
 *
 * Deriving a Live Source's `MIXER FILL` bridge-side means this placement arithmetic
 * now exists on BOTH sides of the seam — the page composes a CSS transform from it,
 * the bridge composes a normalized rect from it. **If one changes and the other does
 * not, NOTHING ERRORS: the live box simply slides off its hole on air.** There is no
 * operator signal, because the hole is transparent, so the failure looks exactly like
 * a mis-authored template.
 *
 * This repo solved this class once already, in this same code path, and wrote down
 * why — the bridge calls `positionQuery` (just above) rather than formatting the
 * query itself, because _"two spellings of one override is how a preview comes to
 * place a graphic differently from air"_. This is the same remedy applied to the
 * ARITHMETIC instead of to the string.
 *
 * `@cg/shared-schema` is the home because it is the only package all three sides
 * already depend on — the page, the bridge and `@cg/vcg-format` — so the move adds
 * no dependency anywhere. `@cg/template-runtime` re-exports every name below, so no
 * page-side import churned.
 *
 * **What deliberately did NOT move:** `applyOutputPosition` and `resolveChannelRaster`
 * touch `document` and `window`. They are the page's alone, and a schema package that
 * reached for a DOM would be a worse problem than the one this solves.
 *
 * 🔴 **Guard 1 of two, and it is only half the fix.** Sharing these terms makes them
 * impossible to diverge; it does NOT make their COMPOSITION agree, because one side
 * emits CSS and the other emits AMCP and neither can share that step. Guard 2 is the
 * contract test pinning the two compositions to each other over a table of rasters —
 * including a non-16:9 one, since on 16:9 `s = 1` and `pad = (0,0)` and every term
 * below collapses to identity (task 6.2b).
 */

/** A pixel raster — the reference frame, or a channel's real geometry. */
export interface Raster {
  readonly width: number;
  readonly height: number;
}

/**
 * R-030 — the REFERENCE frame every manifest offset and keyframe is authored
 * against. Deliberately a CONSTANT and not the channel's raster: the anchor
 * calculation stays expressed in reference pixels, and the channel's real geometry
 * is applied afterwards as ONE uniform scale ({@link outputScale}).
 */
export const REFERENCE_FRAME: Raster = { width: 1920, height: 1080 };

/**
 * Resolve from the ORIGINAL project root, never a projected composition. Old HD
 * projects used the exact 1280×720 preset. Reopened native exports retain their carried
 * reference when no editor raster exists. Other legacy roots may be cropped graphics
 * (including the old Small canvas preset), so their established output stays Full HD.
 */
export function resolveProjectOutputRaster(scene: {
  outputRaster?: Raster | undefined;
  outputReference?: Raster | undefined;
  resolution?: Raster | undefined;
}): Raster {
  if (scene.outputRaster !== undefined) return scene.outputRaster;
  if (scene.outputReference !== undefined) return scene.outputReference;
  if (scene.resolution?.width === 1280 && scene.resolution.height === 720) return scene.resolution;
  return REFERENCE_FRAME;
}

/** Authored broadcast reference; absence preserves legacy R-030 placement exactly. */
export function resolveOutputReference(scene: { outputReference?: Raster | undefined }): Raster {
  return scene.outputReference ?? REFERENCE_FRAME;
}

/** Remove authoring-only output guides from a compiled template, preserving its own raster. */
export function withoutEditorOutputRaster(scene: Scene): Scene {
  const { outputRaster: _editorOnly, ...compiled } = scene;
  return compiled;
}

/**
 * Anchor → fractional handle on both axes (0 = start, 0.5 = middle, 1 = end).
 *
 * EXPORTED now, where it was module-private in `position.ts`: the bridge needs the
 * same nine pairs, and a second table of them is exactly the divergence 6.2a exists
 * to prevent — nine literals are nine chances to transpose one.
 */
export const ANCHOR_FRACTIONS: Record<PositionAnchor, { ax: number; ay: number }> = {
  'top-left': { ax: 0, ay: 0 },
  'top-center': { ax: 0.5, ay: 0 },
  'top-right': { ax: 1, ay: 0 },
  'mid-left': { ax: 0, ay: 0.5 },
  center: { ax: 0.5, ay: 0.5 },
  'mid-right': { ax: 1, ay: 0.5 },
  'bottom-left': { ax: 0, ay: 1 },
  'bottom-center': { ax: 0.5, ay: 1 },
  'bottom-right': { ax: 1, ay: 1 },
};

/**
 * Where the scene-sized stage lands inside the reference frame:
 * `x = ax*(frameW − sceneW) + offset.x`, likewise for y. A full-frame scene computes
 * (0,0) — pixel-identical to the pre-positioning output.
 *
 * R-049 — the first parameter is `Pick<Scene, 'resolution'>` and not a full `Scene`: a
 * WIDENING, because the body only ever read `resolution`, and because two callers do
 * not hold a scene at all. PVW's Live Source placeholder has only the `resolution`
 * the template carries on `TemplateInfo.liveSources`, and the bridge has the same.
 * Requiring a full `Scene` would have forced them to fabricate one or — far worse —
 * to write their own copy of two lines of arithmetic.
 */
export function outputTranslate(
  scene: { resolution: { width: number; height: number } },
  position: Position,
  frame: Raster = REFERENCE_FRAME,
): { x: number; y: number } {
  const { ax, ay } = ANCHOR_FRACTIONS[position.anchor];
  return {
    x: ax * (frame.width - scene.resolution.width) + position.offset.x,
    y: ay * (frame.height - scene.resolution.height) + position.offset.y,
  };
}

/**
 * R-030 — the ONE uniform scale mapping the reference frame onto a raster:
 * `min(rasterW/refW, rasterH/refH)`.
 *
 * `min` — never a per-axis pair — is what makes this UNIFORM, and uniform is what
 * keeps every anchor and offset calculation above correct unchanged. A non-16:9
 * raster therefore LETTERBOXES rather than distorting.
 *
 * 🔴 **This is also the exact point where the page and `MIXER FILL` disagree, and the
 * reason the contract test needs a non-16:9 case.** The page scales uniformly and
 * pads; `FILL` normalizes PER AXIS and stretches. They agree only where `s = 1` and
 * the pad is zero — i.e. only on 16:9. The bridge reproduces the page's transform
 * exactly, which is what makes them agree on every raster.
 */
export function outputScale(raster: Raster, frame: Raster = REFERENCE_FRAME): number {
  return Math.min(raster.width / frame.width, raster.height / frame.height);
}

/**
 * The letterbox padding that centres the scaled reference frame in the raster.
 * Exactly `{ x: 0, y: 0 }` whenever the raster's aspect matches the reference (every
 * 16:9 channel), so it costs the common case nothing; on a 4:3 channel it is what
 * puts the bars top-and-bottom instead of pinning the picture to a corner.
 */
export function outputLetterbox(
  raster: Raster,
  frame: Raster = REFERENCE_FRAME,
): { x: number; y: number } {
  const scale = outputScale(raster, frame);
  return {
    x: (raster.width - frame.width * scale) / 2,
    y: (raster.height - frame.height * scale) / 2,
  };
}

/** Scene — root of the editor's domain model. */
const SceneObjectSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: IdSchema,
    name: z.string(),
    templateType: TemplateTypeSchema,
    resolution: ResolutionSchema,
    /** Editor-only output reference, independent of each composition's raster. */
    outputRaster: ResolutionSchema.optional(),
    /** Broadcast coordinate reference carried by newly compiled project output. Absent = legacy Full HD. */
    outputReference: ResolutionSchema.optional(),
    frameRate: FrameRateSchema,
    safeAreas: z.object({
      title: z.number().min(0).max(50),
      action: z.number().min(0).max(50),
    }),
    /**
     * The scene's **total** frame count — the full extent the timeline
     * ruler, gridlines, and playhead scrub across. Defaults to [0, 50] in
     * newScene().
     */
    frameRange: FrameRangeSchema,
    /**
     * The **active region** — the play / export / preview window, drawn as
     * the resizable scene (main-layer) bar at the top of the timeline. When
     * absent the active region is the full `frameRange`, so scenes authored
     * before this field validate and play unchanged. Resizing the scene bar
     * narrows this without touching `frameRange`, so the ruler keeps the
     * full frame count and the trailing frames stay visible but inactive.
     * Invariant: `frameRange.in ≤ activeRange.in ≤ activeRange.out ≤
     * frameRange.out` and `activeRange.out > activeRange.in`.
     */
    activeRange: FrameRangeSchema.optional(),
    /** D-020 lifecycle out-point marker (optional; absent = no distinct phases). */
    lifecycle: LifecycleSchema.optional(),
    /** D-020 no-code playout timing (optional; absent = `manual`). */
    playout: PlayoutSchema.optional(),
    /**
     * R-011 — the template's default ON-AIR position (the manifest default
     * the operator can override per item). Consumed by the on-air runtime
     * only — the Designer preview shows the comp at its own resolution.
     * Optional + backward-compatible: absent ⇒ the runtime centers the
     * graphic on the output frame. Auto-populating it from the nested
     * instance position is the D-119 Designer track.
     */
    defaultPosition: PositionSchema.optional(),
    /** B-129 — EDITOR affordance only; never rendered to output. See {@link EditorBackdropSchema}. */
    editorBackdrop: EditorBackdropSchema,
    layers: z.array(LayerSchema),
    fields: z.array(DynamicFieldSchema),
    bindings: z.array(FieldBindingSchema),
    fonts: z.array(FontReferenceSchema),
    /**
     * Reusable sub-compositions (pre-comps). The main scene is the `Scene`
     * itself; these are the extra comps shown in the Compositions panel and
     * resolved when a `composition` element references one by id. Optional so
     * scenes authored before the feature validate unchanged.
     */
    compositions: z.array(CompositionSchema).optional(),
    /**
     * D-115 — the explicitly designated MAIN / entry composition: which composition the editor
     * opens on by default (and the template's intended entry), independent of list order. A
     * `compositions[].id`. Absent ⇒ no designation: fall back to the first composition (the prior
     * default), so scenes authored before this field open + play unchanged. Cleared when the
     * referenced composition is deleted.
     */
    entryCompositionId: IdSchema.optional(),
    /**
     * `multibox-layout-switch` (A′, §12.9.10) — the template's ARRANGEMENTS: one ordered
     * list of cell rects per authored count, each carrying the transition it is ENTERED
     * with and its own per-element visibility opinions.
     *
     * Optional, so every scene authored before the feature validates and plays unchanged;
     * absent and empty both mean "this template has no arrangements", and neither reaches
     * any arrangement machinery.
     *
     * ⚠ On the SCENE and not on a composition. A box is a nested composition INSTANCE and
     * an arrangement positions those instances — so arrangements belong to the thing that
     * contains the instances, which is the scene. Putting them on a composition would make
     * a box able to rearrange itself, which is not a state this feature has.
     */
    arrangements: ArrangementsSchema.optional(),
    /** LOOKS (§14) — see the composition-side field; this is the projection/runtime home. */
    lookGroups: LookGroupsSchema.optional(),
    allowLivePlateOverlap: z.boolean().optional(),
    allowOperatorAutoLayout: z.boolean().optional(),
    metadata: SceneMetadataSchema,
    /** Editable source of a live layout authored in CG Control and compiled to this scene. */
    controlLiveLayout: ControlLiveLayoutSchema.optional(),
  })
  .superRefine(refineLifecycle);
export const SceneSchema = SceneObjectSchema;
export type Scene = z.infer<typeof SceneObjectSchema>;

/** The output's policy also applies to the live plates nested in it. */
export function allowsLivePlateOverlap(document: Pick<Scene, 'allowLivePlateOverlap'>): boolean {
  return document.allowLivePlateOverlap !== false;
}

/**
 * B-129 — the scene as an EXPORTER must emit it: every backdrop forced transparent,
 * on the scene and on every composition.
 *
 * ⚠ **This is DEFENCE IN DEPTH, not the guard.** The guard is the render path, which
 * paints the backdrop only in `author` mode ({@link EditorBackdropSchema}). This makes
 * the artifact unable to carry the value even if a future renderer forgot the mode
 * check — belt to the render path's braces.
 *
 * ONE implementation, exported from here because BOTH exporters need it and two
 * spellings of one rule is how the render path and the artifact come to disagree
 * (golden rule 6).
 */
export function withoutEditorBackdrop(scene: Scene): Scene {
  const compositions = scene.compositions?.map((c) =>
    c.editorBackdrop === 'transparent' ? c : { ...c, editorBackdrop: 'transparent' as const },
  );
  return {
    ...scene,
    editorBackdrop: 'transparent',
    ...(compositions === undefined ? {} : { compositions }),
  };
}

/**
 * The effective active region (play / export / preview window) of a scene:
 * its explicit `activeRange` when set, otherwise the full `frameRange`. This
 * is the single place renderer and runtime resolve the window so an absent
 * `activeRange` always behaves exactly as the full scene.
 */
export function activeRangeOf(scene: Pick<Scene, 'frameRange' | 'activeRange'>): {
  in: number;
  out: number;
} {
  return scene.activeRange ?? scene.frameRange;
}

/** D-032 — map only the child's internal keyframes. Its instance stays on the parent timeline. */
export function compositionKeyframeFrame(
  instance: Pick<CompositionElement, 'keyframesFromLayerStart' | 'lifespan'>,
  parentFrame: number,
  child: Pick<Composition, 'activeRange' | 'frameRange' | 'lifecycle'>,
  parentOutro?: number,
): number {
  if (instance.keyframesFromLayerStart !== true) return parentFrame;
  const range = activeRangeOf(child);
  const start = instance.lifespan?.in ?? 0;
  const local = range.in + Math.max(0, parentFrame - start);
  const childOutro = child.lifecycle?.outPoint;
  if (parentOutro === undefined || childOutro === undefined) return Math.min(range.out, local);

  // Finish the entrance once, then hold at the child's exit pose until the
  // parent reaches its own Outro. Neither leg is stretched by a bar edit.
  return parentFrame < parentOutro
    ? Math.min(childOutro, local)
    : Math.min(range.out, childOutro + parentFrame - parentOutro);
}

/**
 * The effective playout config: the composition's explicit `playout`, or the
 * `manual` default when absent. Single place the runtime resolves timing so an
 * absent `playout` always behaves as `manual` (hold after intro until stop).
 * Defensively normalizes the legacy `mode: 'content-driven'` for scene objects
 * handed straight to `createRuntime` without re-parsing (e.g. old exported
 * `template.json` driven by a NEW runtime bundle).
 */
export function playoutOf(scene: Pick<Scene, 'playout' | 'lifecycle'>): Playout {
  const p = scene.playout;
  const base: Playout =
    p === undefined
      ? { mode: 'manual', holdSource: 'timed', holdBehavior: 'freeze' }
      : (p.mode as string) === 'content-driven'
        ? {
            ...p,
            mode: 'loop-cycle',
            holdSource: 'content-driven',
            holdBehavior: p.holdBehavior ?? 'freeze',
          }
        : {
            ...p,
            holdSource: p.holdSource ?? 'timed',
            holdBehavior: p.holdBehavior ?? 'freeze',
          };
  // D-114 — a composition with NO out-point and the DEFAULT (`manual`) mode is `static`: it plays in,
  // holds until `stop()`, and hard-cuts (no animated exit). Resolve-on-read (non-destructive, like the
  // legacy content-driven normalization above), so the runtime controller, exporter, and inspector
  // agree without a stored migration. SCOPE — only `manual`/absent resolves: an explicit `auto-out` /
  // `loop-cycle` (or normalized `content-driven`) WITHOUT an out-point keeps its timed / content-driven
  // hold + empty (cut) outro (B-032). The designer UI never SETS those without an out-point — clearing
  // the out-point reverts to `static` — so a no-out-point composition authored in the editor IS static;
  // the auto-out-without-out-point case is legacy / programmatic only.
  if (scene.lifecycle === undefined && base.mode === 'manual') return { ...base, mode: 'static' };
  return base;
}

/** D-226 — the same default in the Inspector, Preview and playout, regardless of Hold behaviour. */
export function holdTimerStartOf(
  playout: Pick<Playout, 'holdTimerStart'>,
): NonNullable<Playout['holdTimerStart']> {
  return playout.holdTimerStart ?? 'outro-start';
}

/**
 * Resolve a timed Hold for one forward cycle. `passes` counts complete trips from Hold start
 * to Outro start, including the first one. `waitMs` is time parked at Outro start afterwards.
 * A loop finishes the pass in progress when its timer expires. A Freeze only waits for any
 * time still owed when the first pass ends.
 */
export function timedHoldPlan(
  playout: Pick<Playout, 'holdBehavior' | 'holdTimerStart' | 'holdMs'>,
  middleFrames: number,
  fps: number,
): { passes: number; waitMs: number } {
  const holdMs = Math.max(0, playout.holdMs ?? 0);
  if (middleFrames <= 0 || fps <= 0) return { passes: 1, waitMs: holdMs };

  const middleMs = (middleFrames * 1000) / fps;
  const fromHoldStart = holdTimerStartOf(playout) === 'hold-start';
  // Fractional rates and equivalent frames → ms calculations can differ by a few ULPs.
  // An exact boundary must never add another loop or a tiny positive wait.
  const roundingMs = 4 * Number.EPSILON * Math.max(holdMs, middleMs);
  if (playout.holdBehavior === 'loop') {
    const ratio = holdMs / middleMs;
    const nearest = Math.round(ratio);
    const loops =
      nearest > 0 && Math.abs(holdMs - nearest * middleMs) <= roundingMs
        ? nearest
        : Math.ceil(ratio);
    const initial = fromHoldStart ? 0 : 1;
    return { passes: Math.max(1, initial + loops), waitMs: 0 };
  }

  if (!fromHoldStart) return { passes: 1, waitMs: holdMs };
  const remaining = holdMs - middleMs;
  return { passes: 1, waitMs: remaining > roundingMs ? remaining : 0 };
}

/** D-187 — the one membership rule shared by runtime and authoring mirrors. */
export function elementLoopsOnHold(
  playout: Pick<Playout, 'holdBehavior' | 'holdLoopElementIds'>,
  elementId: string,
): boolean {
  if ((playout.holdBehavior ?? 'freeze') !== 'loop') return false;
  return playout.holdLoopElementIds?.includes(elementId) ?? true;
}

/**
 * 🔴 `TIMING-BUILD-21` §3 — how many passes this playout runs. Absent ⇒ {@link DEFAULT_REPEAT}.
 *
 * THE ONE PLACE THAT ANSWERS IT. Before this existed the answer lived privately in
 * `PlayoutController` as `repeat ?? 1`, so a stored `loop-cycle` with no explicit count played
 * ONCE — a mode named "loop cycle" that did not loop. Reuse this rather than re-deriving; a
 * second local copy is how a default comes to disagree with itself (golden rule 6).
 *
 * ⚠ BEHAVIOUR CHANGE, deliberate and owner-decided: a composition storing `loop-cycle` with no
 * `repeat` now loops until `stop()` where it previously played once. The Designer never wrote
 * `playout.repeat`, so that is every loop-cycle composition authored before `TIMING-BUILD-21`.
 */
export function repeatOf(playout: Pick<Playout, 'repeat'>): number | 'infinite' {
  return playout.repeat ?? DEFAULT_REPEAT;
}

/**
 * 🔴 `TIMING-BUILD-21` §3 — the gap BETWEEN passes in milliseconds. Absent ⇒
 * {@link DEFAULT_DELAY_MS} (no gap). The one place that answers it; see {@link repeatOf}.
 *
 * ⚠ Not the hold WITHIN a pass — that is `holdMs`. See the field's own declaration for the
 * diagram of which span is which.
 */
export function delayMsOf(playout: Pick<Playout, 'delayMs'>): number {
  return playout.delayMs ?? DEFAULT_DELAY_MS;
}

/**
 * 🔴 `TIMING-WIRE-22` — **THE TIMING A CONSOLE SHOULD STATE FOR A WHOLE TEMPLATE.**
 *
 * `playoutOf(scene)` answers for the scene ROOT, and for a real template that is the wrong
 * question. Measured across all five starters: every one has `layers: []`, a set
 * `entryCompositionId`, and a root that therefore resolves to `static` — while the timing that
 * describes the graphic lives on the ENTRY COMPOSITION, and the `loop-cycle` that actually
 * repeats is sometimes a level BELOW that again (`logo-bug`'s entry is `manual`; its
 * `comp-logo-mark` child is the infinite loop).
 *
 * So one scope cannot answer both halves honestly, and this returns both:
 *
 *  - **`mode` / `holdSource` / `holdMs` — the ENTRY composition's.** That is what the ROW does:
 *    "holds until stop", "outro after the hold". Reporting a looping child's mode here would
 *    describe a piece of furniture rather than the graphic the operator took.
 *  - **`loop` — the first LOOPING scope's authored count and gap**, depth-first from the entry,
 *    or absent when nothing loops. That is the thing a pass count can act on, so it is the thing
 *    whose defaults an override inherits from.
 *
 * ⚠ Reading the root instead is not a small error: it makes the console show `Static` for every
 * template in existence and offer no pass control at all. That is how this was first written,
 * and the screenshot is what caught it.
 */
export function templateTimingOf(scene: Scene): {
  mode: PlayoutMode;
  holdSource?: HoldSource;
  holdMs?: number;
  loop?: { repeat?: number | 'infinite'; delayMs?: number };
} {
  /*
    🔴 **THE ROOT IS THE GRAPHIC.** An exported template's root IS the composition the designer
    chose: the exporter flattens it there. Measured on the plant's own saved records
    (`~/.cg-runtime/bridge-templates/*.json`, 2026-09-15) — `میان‌برنامه (روی آنتن)` has
    `layers: 1` at the root with `playout {auto-out, content-driven}` and `lifecycle.outPoint 60`,
    and its `compositions` holds only the three panels it nests.
  */
  const resolved = playoutOf(scene);

  /*
    🔴 **THE LOOPING SCOPES ARE THE ONES THE RUNTIME WOULD WIRE — reachable composition
    INSTANCES, by the same rule `hasEffectiveHoldDrivers` walks.** A `compositions` entry is a
    DEFINITION, not a scope: it becomes one only where a `composition` ELEMENT references it. So
    a flat scan of `compositions` can name a scope that never plays, and `applyPassTiming` —
    which walks the real scope tree — would then act on a different set than the display named.
    One resolution, shared (golden rule 6).
  */
  const comps = scene.compositions ?? [];
  const visited = new Set<string>();
  const reachable: Composition[] = [];
  const walk = (children: readonly Element[]): void => {
    for (const el of children) {
      if (el.visible === false) continue;
      if (el.type === 'container') {
        walk(el.children);
        continue;
      }
      if (el.type === 'composition') {
        if (visited.has(el.compositionId)) continue;
        visited.add(el.compositionId);
        const comp = comps.find((c) => c.id === el.compositionId);
        if (comp === undefined) continue;
        reachable.push(comp);
        for (const layer of comp.layers) walk(layer.children);
      }
    }
  };
  for (const layer of scene.layers) walk(layer.children);

  // The root first — it is the graphic — then its reachable instances in wiring order.
  const loopSource =
    resolved.mode === 'loop-cycle'
      ? { playout: resolved }
      : reachable
          .map((c) => ({ playout: playoutOf(c) }))
          .find((c) => c.playout.mode === 'loop-cycle');

  return {
    mode: resolved.mode,
    // `DELTA B1.3` — a hold only EXISTS under the modes that run one. `manual` ends on `stop()`
    // and `static` hard-cuts, so stating a hold source for either describes a phase that never
    // happens. The same two modes the Designer's own hold select is offered for.
    ...(resolved.holdSource !== undefined && MODES_WITH_A_HOLD.has(resolved.mode)
      ? { holdSource: resolved.holdSource }
      : {}),
    ...(resolved.holdMs !== undefined ? { holdMs: resolved.holdMs } : {}),
    ...(loopSource !== undefined
      ? {
          loop: {
            ...(loopSource.playout.repeat !== undefined
              ? { repeat: loopSource.playout.repeat }
              : {}),
            ...(loopSource.playout.delayMs !== undefined
              ? { delayMs: loopSource.playout.delayMs }
              : {}),
          },
        }
      : {}),
  };
}

/**
 * `DELTA B1.3` — the modes that actually run a hold, so a console does not state a hold source
 * for `manual` (ends on `stop()`) or `static` (hard cut). Mirrors `TIMING_RELEVANT_MODES` in the
 * Designer's preview, which gates the same question from the other side.
 */
const MODES_WITH_A_HOLD: ReadonlySet<PlayoutMode> = new Set<PlayoutMode>([
  'auto-out',
  'loop-cycle',
]);

/**
 * 🔴 `DELTA B1.4` — THE DERIVATION VERSION OF `TemplateInfo.playout`.
 *
 * A record derived by an OLDER resolver is not merely old, it is WRONG: before 2026-09-15 this
 * function read the ENTRY composition and fell back to `comps[0]` on a dangling id, so a
 * per-composition export published the timing of whichever panel happened to be first — a clock
 * panel's `static / timed` over a crawler that is `auto-out / content-driven`.
 *
 * Bump this whenever the derivation changes what it would answer for the same scene. A console
 * that reads a record without the CURRENT version must show the re-import sentence instead of
 * its facts: stale facts here are confidently wrong, which is the worst thing a console can be.
 */
export const TEMPLATE_TIMING_VERSION = 2;

/**
 * B-032 — does this composition tree have any EFFECTIVE content hold driver: a `ticker` /
 * `sequence` / countdown `clock` (absent `drivesHold` ⇒ drives), or an opted-in
 * `lottie` (D-125), `video` (D-128), or `upcomingPrograms` (D-219) in its OWN layers OR reachable
 * through a nested composition instance (recursing containers; cycle-guarded)? A `content-driven`
 * hold with NONE is a zero-length, meaningless hold, so the resolution boundary (this is consumed by
 * the exporter's `buildPlayoutMetadata`, the Designer Playout inspector, and mirrored by the
 * runtime's per-scope `effectivePlayoutFor`) falls `content-driven` back to `timed` — honoring the
 * authored `holdMs` so export + on-air agree. Wall/countup clocks never complete, so they are not
 * drivers. D-112 — effective participation through a nested instance is the instance's
 * `holdOverrides[id]` (force-include / force-exclude per instance) when defined, else the element's
 * own `drivesHold !== false`; so a nested element excluded via an override correctly counts as "no
 * driver" (→ timed), and a `drivesHold:false` element force-included via an override counts as one.
 */
export function hasEffectiveHoldDrivers(
  root: Pick<Scene, 'layers'>,
  compositions: readonly Composition[] | undefined,
  options?: { upcomingProgramsOutputOnly?: boolean },
): boolean {
  const visited = new Set<string>();
  // `overrides` are the per-instance `holdOverrides` governing THIS level's direct content (undefined
  // at the root — the root's own content uses its own `drivesHold`).
  // B-034 — a HIDDEN content element (`visible: false`) is never an effective driver, regardless of
  // `drivesHold` / `holdOverrides`, so a composition whose only content is hidden has no drivers.
  const drives = (
    el: { id: string; drivesHold?: boolean | undefined; visible?: boolean },
    overrides?: Readonly<Record<string, boolean>>,
  ): boolean => el.visible !== false && (overrides?.[el.id] ?? el.drivesHold !== false);
  const walk = (
    children: readonly Element[],
    overrides?: Readonly<Record<string, boolean>>,
  ): boolean =>
    children.some((el) => {
      if (el.type === 'ticker' || el.type === 'sequence') return drives(el, overrides);
      if (el.type === 'clock' && el.mode === 'countdown') return drives(el, overrides);
      // D-125 §D2.1 / D-128 (c) — MEDIA (a Lottie, a video) drives the hold ONLY when it OPTED
      // IN (`drivesHold === true`), the INVERSE default of the kinds above (absent ⇒ drives), so
      // it cannot reuse `drives()`. B-034 — a hidden media element is never an effective driver.
      // Mirrors the runtime's `scopeHasEffectiveHoldDrivers` (which reads video and lottie with
      // the same opt-in), so export metadata, the Playout inspector, and on-air agree.
      if (el.type === 'lottie' || el.type === 'video')
        return el.visible !== false && (overrides?.[el.id] ?? el.drivesHold === true);
      if (el.type === 'upcomingPrograms')
        return (
          el.visible !== false &&
          (overrides?.[el.id] ?? upcomingProgramsDrivesHold(el)) &&
          (options?.upcomingProgramsOutputOnly !== true ||
            upcomingProgramsPreparedItems(el).length > 0)
        );
      // B-034 — a HIDDEN container / composition instance makes its WHOLE subtree inert: SHORT-CIRCUIT
      // before descending, so a visible driver inside a hidden ancestor is not an effective driver
      // (mirrors render's display:none + the runtime's subtree-skip).
      if (el.type === 'container') return el.visible !== false && walk(el.children, overrides);
      if (el.type === 'composition') {
        if (el.visible === false || visited.has(el.compositionId)) return false;
        visited.add(el.compositionId);
        const comp = compositions?.find((c) => c.id === el.compositionId);
        // Sibling instances of one definition can have different hold overrides.
        const hasDriver =
          comp !== undefined && comp.layers.some((l) => walk(l.children, el.holdOverrides));
        visited.delete(el.compositionId);
        return hasDriver;
      }
      return false;
    });
  return root.layers.some((l) => walk(l.children, undefined));
}

/**
 * D-029 / R-028 (5.4) — can `runtime.next()` advance anything in this scene?
 *
 * THE ONE predicate, shared by the Designer's preview transport and the
 * Runtime's per-row NEXT verb. A second copy is exactly the drift this repo
 * forbids (a Designer that greys Next while the Runtime offers it, or worse
 * the reverse: an enabled control that can only no-op — the anti-pattern
 * R-021 stage 2b named).
 *
 * True when the scene contains a reachable, visible sequence with operator steps enabled.
 * Prepared Upcoming Programs may also step through their exported program rows.
 * Designer can opt in to preview-only rehearsal data.
 * The runtime dispatches `next()` to each scope's registered sequence drivers.
 *
 * Reachability follows the runtime's own subtree cascade, so all THREE
 * composition reference kinds are walked (the `collectChildCompositionRefs`
 * set): a plain `composition` instance, a `repeater` (which stamps one subtree
 * per row), and a D-083 sequence COMPOSITION ITEM (which builds its own item
 * subtree). Missing the latter two under-reports — a sequence nested inside a
 * repeater row genuinely IS steppable on air.
 *
 * B-034 — a hidden instance/container SHORT-CIRCUITS its whole subtree before
 * descending: content under a hidden ancestor is inert (render's `display:none`
 * and the runtime's subtree-skip agree), so it must not make a scene steppable.
 * Cycle-guarded like every other instance walk here.
 *
 * NOT gated on `advance` (`'auto'` sequences still respond to `next()`), nor on
 * `items.length` (a bound `list` field REPLACES the authored items at playout,
 * so an empty authored list can still be many steps on air), nor on the
 * `sequence-items` binding (a sequence with authored items and no binding is
 * steppable). Those would each be a different question.
 */
/**
 * 🔴 `D-165` — THE ONE predicate for "does this template make a sound": a REACHABLE, VISIBLE
 * `audio` element. CG Control marks a row with it (`TemplateInfo.hasSound`, derived once at
 * import), and nothing may re-derive it locally (golden rule 6).
 *
 * Reachability is the runtime's, exactly as {@link hasNextStep} walks it — containers, composition
 * instances, repeater rows — plus a sequence's COMPOSITION ITEMS, which build their own subtrees
 * and whose sounds play when the item is on screen. B-034 — a hidden element or instance
 * short-circuits its subtree (the runtime never starts a hidden sound). Cycle-guarded.
 */
export function hasSoundEffects(
  root: Pick<Scene, 'layers'>,
  compositions: readonly Composition[] | undefined,
): boolean {
  const visited = new Set<string>();
  const intoComposition = (compositionId: string): boolean => {
    if (visited.has(compositionId)) return false;
    visited.add(compositionId);
    const comp = compositions?.find((c) => c.id === compositionId);
    return comp !== undefined && comp.layers.some((l) => walk(l.children));
  };
  const walk = (children: readonly Element[]): boolean =>
    children.some((el) => {
      if (el.visible === false) return false;
      if (el.type === 'audio') return true;
      if (el.type === 'container') return walk(el.children);
      if (el.type === 'composition' || el.type === 'repeater') {
        return intoComposition(el.compositionId);
      }
      if (el.type === 'sequence') {
        return el.items.some(
          (item) => item.kind === 'composition' && intoComposition(item.compositionId),
        );
      }
      return false;
    });
  return root.layers.some((l) => walk(l.children));
}

export function hasNextStep(
  root: Pick<Scene, 'layers'>,
  compositions: readonly Composition[] | undefined,
  options?: { showUpcomingProgramsSampleItems?: boolean },
): boolean {
  const visited = new Set<string>();
  const intoComposition = (compositionId: string): boolean => {
    if (visited.has(compositionId)) return false;
    visited.add(compositionId);
    const comp = compositions?.find((c) => c.id === compositionId);
    return comp !== undefined && comp.layers.some((l) => walk(l.children));
  };
  const walk = (children: readonly Element[]): boolean =>
    children.some((el) => {
      if (el.visible === false) return false;
      if (el.type === 'sequence') {
        // The sequence itself is steppable; its composition ITEMS need no
        // further inspection for that answer (a sequence with any items — or a
        // list binding supplying them — is what NEXT advances). `D-163` — unless
        // its author said the operator does not step it (it runs by itself).
        return sequenceStepsByOperator(el);
      }
      if (el.type === 'upcomingPrograms') {
        return options?.showUpcomingProgramsSampleItems === true
          ? upcomingProgramsPreviewCanStep(el)
          : upcomingProgramsCanStep(el, upcomingProgramsPreparedItems(el).length);
      }
      if (el.type === 'container') return walk(el.children);
      if (el.type === 'composition') return intoComposition(el.compositionId);
      // A repeater stamps its composition once per row; a sequence inside one
      // is reached by the runtime's cascade, so it counts.
      if (el.type === 'repeater') return intoComposition(el.compositionId);
      return false;
    });
  return root.layers.some((l) => walk(l.children));
}

/*
 * 🔴 **`single-clock-look-switch` — THE BACKDROP-PUNCH MASK IS GONE, AND ITS ARGUMENT IS NOT
 * REFUTED — ITS PREMISE IS REMOVED.**
 *
 * `MaskHole`, `LiveSourceMask` and `liveSourceMask` lived here from `C-015` / 1.5c. The
 * reasoning they were built on was: _"The whole HTML page is ONE CasparCG layer, so painting
 * nothing at a plate is necessary and not sufficient — the backdrop survives at the plate's
 * rect and the live picture on the layer BELOW is never seen."_ Every word of that stayed
 * true. What changed is that the page is no longer above the plates: a plate-bearing package
 * loads onto the LOW bank and its pictures are composited on top of it, so there is nothing
 * in front of them to punch through.
 *
 * ⚠ **Deleted rather than left behind a flag** (`P-031`: dead compatibility machinery is
 * deleted, not left). With no holes there is nothing to intersect and nothing to punch, so a
 * switch that turned the mask off would be a flag whose both positions do the same thing.
 *
 * The mask was never serialised into `.vcg` — it was computed in the browser, at build and at
 * re-punch — so nothing about the package format changes with it. The `1.5b` plant probe and
 * the `luminance`-vs-`alpha` finding it produced are recorded in `B-174`; they are history
 * now rather than a live constraint.
 */
