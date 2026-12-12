/**
 * D-128 Phase 2 — the PURE half of the in-app video converter: ffmpeg argument
 * construction, probe-log parsing, and the frame-rate conform decision. No wasm,
 * no DOM — everything here is unit-testable without a 40-second browser encode
 * (the wasm-touching half lives in `video-convert.ts` and lazy-loads on first use).
 */

import type { VideoProvenance } from '@cg/shared-ipc';
import {
  MAX_NORMALIZATION_FRAME_PIXELS,
  overConvertBudget,
  validNormalizationSize,
  type SequenceExt,
} from './image-sequence.js';

/** A crop rect in SOURCE pixels (the modal's opt-in crop). */
export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * How a non-square-pixel source should be baked into the square-pixel WebM.
 * `source` trusts the file's display-aspect metadata; `pixels` is the explicit escape hatch for
 * archive files whose metadata is wrong and treats each coded source pixel as square.
 */
export type PixelAspectMode = 'source' | 'pixels';

/** Standard decoded channels, or VLC 3's legacy QuickTime/RV32 presentation. */
export type VideoColorInterpretation = 'standard' | 'legacy-vlc';

/** Match VLC 3's legacy RV32 channel presentation while preserving decoded alpha. */
export const LEGACY_VLC_COLOR_FILTER = 'colorchannelmixer=0:1:0:0:1:0:0:0:0:0:0:1:0:0:0:1';

/** What the probe pass extracts from ffmpeg's banner log for a mounted source. */
export interface SourceProbe {
  /** Native frame rate as ffmpeg reports it (e.g. 25, 29.97). */
  fps: number;
  width: number;
  height: number;
  durationMs: number;
  /** Container names reported by ffmpeg (for example `mov,mp4,m4a,3gp,3g2,mj2`). */
  container?: string | undefined;
  /** The first video stream's decoder name, for operator-facing compatibility details. */
  codec?: string | undefined;
  /** The first video stream's decoded pixel format, when ffmpeg reports one. */
  pixelFormat?: string | undefined;
  /**
   * Non-square source pixels. Crop remains authored in coded source pixels; the canonical output
   * scales the post-crop width by this ratio and stores square pixels.
   */
  sampleAspectRatio?: { numerator: number; denominator: number } | undefined;
}

/**
 * The DECIDED conversion recipe (owner, real CasparCG 2.3.2 hardware,
 * 2026-07-22): VP8+alpha — `libvpx`, `-auto-alt-ref 0` (the alpha stream cannot
 * use alt-ref frames), `yuva420p`, audio STRIPPED (`-an`, decision (h)). VP9 is
 * out until the upstream `@ffmpeg/core` encode OOB is fixed (design.md).
 */
const VP8_ALPHA_ARGS = [
  '-c:v',
  'libvpx',
  '-pix_fmt',
  'yuva420p',
  '-auto-alt-ref',
  '0',
  // D-128 BROADCAST QUALITY (2026-07-24) — the black smudges/halos during MOTION were
  // LOSSY ALPHA COMPRESSION: in WebM the alpha plane is a second VP8 stream encoded with
  // the SAME quality settings (no independent alpha control exists — `ffmpeg -h
  // encoder=libvpx` exposes none), and the old `-crf 12 -b:v 2M` let the quantiser climb
  // during motion until source-transparent pixels (α=0) decoded at α up to 30 over BLACK
  // matte RGB (measured: 56.7% of transparent pixels leaked in moving frames, 77% of the
  // visible leak black). Broadcast cleanliness beats size (owner decision): `-crf 4` +
  // `-qmax 16` BOUND the quantiser so alpha can never crumble (measured leak: max α 6,
  // 0.008% ≥4, zero ≥8 on a 720p particle-burst torture clip), and `-b:v 20M` is a
  // never-binding ceiling, not a target. Measured cost ~5.8× file size on the torture
  // clip (real furniture clips grow less — they are mostly static).
  '-crf',
  '4',
  '-qmax',
  '16',
  '-b:v',
  '20M',
  // ~1s keyframe interval (25fps clips): every seek decodes ≤1s instead of ≤5s (the
  // resume-window finding), +3.5% size measured. One revision bump carries both.
  '-g',
  '25',
  // D-128 ALPHA KEYFRAME ALIGNMENT (2026-07-25, the seek-fragility ROOT fix):
  // with kf_min == kf_max the GOP is FIXED, so BOTH libvpx encoder instances —
  // colour AND the alpha side-stream — place keyframes at exactly the same
  // frames instead of each on its own content-driven schedule. Misaligned alpha
  // keyframes are what made seeks terminal (`PIPELINE_ERROR_DECODE` on a
  // playable file): Chromium's fresh alpha decoder met a reference-less inter
  // frame at the governing main keyframe. Container-verified on the 14.32s
  // repro: 15/15 main keyframes carry alpha keyframes, zero strays, every
  // previously-failing cold seek decodes (29/29), 5% SMALLER output, no encode
  // time cost. Pre-.5 assets remain misaligned — the driver/poster recovery
  // paths stay as belt-and-braces for them.
  '-keyint_min',
  '25',
  '-deadline',
  'good',
  '-cpu-used',
  '5',
  '-an',
] as const;

/**
 * D-128 — the converter revision recorded in each asset's provenance. BUMP this
 * (bump the date, keep the counter monotonic) whenever the conversion OUTPUT
 * changes, so a future item can identify assets produced by an older converter
 * and prompt a re-import. `2026-07-23.2` = the premultiplied-alpha fringe fix;
 * `2026-07-24.3` = broadcast quality (crf 4 / qmax 16), 1s GOP (`-g 25`), and the
 * ALPHA BLEED (transparent-region colour fill) — the lossy-alpha-leak fix;
 * `2026-07-25.4` = FAST PATH BY DEFAULT (owner decision): the pixel-math stages
 * (un-premultiply, alpha bleed) became opt-in corrections — a DEFAULT import's
 * output changes (no bleed), so the bump is required by this contract even though
 * the ENCODER args are untouched. No re-import is forced: bleed-on assets from
 * ≤ .3 are not defective (the bleed is a robustness layer, not a fix);
 * `2026-07-25.5` = ALPHA KEYFRAME ALIGNMENT (`-keyint_min 25` — fixed GOP, both
 * encoder streams keyframe together): seeks stop being terminal on the produced
 * WebM. RE-IMPORT IMPLICATION: assets from ≤ .4 remain seek-fragile — they still
 * play and air correctly, and the recovery paths handle them, but re-importing
 * them under .5 removes their seek fragility at the source;
 * `2026-11-03.6` = appearance-preserving square-pixel output for sources whose sample-aspect ratio
 * is not 1:1, plus explicit picture-shape and legacy VLC 3 colour interpretations. The default
 * remains standards-based; each alternate recipe is recorded separately in provenance/dedupe.
 */
export const CONVERTER_REVISION = '2026-11-03.6';

// Timed stills must never reuse an older sparse WebM with a truncated last picture.
function conversionRevision(timed: boolean | undefined): string {
  return timed === true ? `${CONVERTER_REVISION}-hold.1` : CONVERTER_REVISION;
}

/**
 * D-128 — the geq expressions of the alpha pipeline. Why `geq` and not ffmpeg's
 * `premultiply`/`unpremultiply` filters: those divide/multiply by the FIRST plane
 * (red in packed rgba) — never the actual alpha — a proven no-op/corruption here.
 * `geq` is exact and IS present in the shipped `@ffmpeg/core` 0.12.10 wasm. The
 * single quotes protect the commas inside `if()`/`alpha(X,Y)` from the graph's own
 * comma separator (one argv element to `ffmpeg.exec`, never shell-parsed).
 */
// straight = premult · 255/α, α-guarded; alpha unchanged (the fringe fix).
const GEQ_UNPREMULT =
  'geq=' +
  "r='if(gt(alpha(X,Y),0),255*r(X,Y)/alpha(X,Y),0)':" +
  "g='if(gt(alpha(X,Y),0),255*g(X,Y)/alpha(X,Y),0)':" +
  "b='if(gt(alpha(X,Y),0),255*b(X,Y)/alpha(X,Y),0)':" +
  "a='alpha(X,Y)'";
// premult = straight · α/255 (the bleed branch of a STRAIGHT source needs a premult
// image so blur(premult)/blur(α) is an opacity-weighted average of TRUE colour).
const GEQ_PREMULT =
  'geq=' +
  "r='r(X,Y)*alpha(X,Y)/255':" +
  "g='g(X,Y)*alpha(X,Y)/255':" +
  "b='b(X,Y)*alpha(X,Y)/255':" +
  "a='alpha(X,Y)'";
// bled = blur(premult)/blur(α), OPAQUE output (α=255): the colour of the nearest
// opaque pixels extended into the transparent zone. The α>4 guard avoids amplifying
// noise where the blurred alpha is near zero (far from any content the bled stays
// black — measured leak out there is ≤3/255, invisible).
const GEQ_BLED_OPAQUE =
  'geq=' +
  "r='if(gt(alpha(X,Y),4),255*r(X,Y)/alpha(X,Y),0)':" +
  "g='if(gt(alpha(X,Y),4),255*g(X,Y)/alpha(X,Y),0)':" +
  "b='if(gt(alpha(X,Y),4),255*b(X,Y)/alpha(X,Y),0)':" +
  'a=255';

/**
 * D-128 ALPHA BLEED (2026-07-24) — fill the RGB of transparent/near-transparent
 * regions with colour EXTENDED from the nearest opaque pixels, instead of leaving
 * it black. VP8 compresses the alpha plane LOSSILY with the same quantiser as
 * colour, so motion leaks small non-zero alpha into source-transparent pixels; over
 * a black matte that leak reads as smudges/halos exactly where there is motion.
 * After the bleed, ANY residual leak shows plausible LOCAL COLOUR instead of black,
 * and chroma subsampling can't drag black into edges either (standard game/VFX
 * asset-pipeline practice). Measured: black share of visible leak 77% → 0%.
 *
 * The graph (all filters verified present in the wasm core):
 *
 *   [in] crop? → format=rgba → split=3 [fs][fb][fa]
 *   [fb] (premult if straight source) → boxblur=12:2 → GEQ_BLED_OPAQUE   → [bled]
 *   [fs] (GEQ_UNPREMULT if premultiplied source)                          → [straight]
 *   [bled][straight] overlay  — per-pixel straight-α mix: opaque keeps its own
 *                                colour, transparent shows the bled colour → [comp]
 *   [fa] alphaextract → [am];  [comp][am] alphamerge — the ORIGINAL alpha,
 *                                bit-exact, never altered by the bleed      → [out]
 *
 * blur(premult)/blur(α) is mathematically an opacity-weighted average of the TRUE
 * (un-matted) colour — the bleed extends true colour, not the crushed matte, which
 * is why the premultiplied path branches BEFORE its unpremultiply (the premult
 * input IS truecolour·α) and the straight path premultiplies first.
 */
function geometryStages(
  crop: CropRect | undefined,
  sampleAspectRatio: SourceProbe['sampleAspectRatio'],
  pixelAspectMode: PixelAspectMode = 'source',
  colorInterpretation: VideoColorInterpretation = 'standard',
  normalization?: SequenceNormalization,
): string[] {
  const stages: string[] = [];
  if (normalization !== undefined) stages.push(sequenceNormalizationFilter(normalization));
  if (crop !== undefined) stages.push(`crop=${crop.width}:${crop.height}:${crop.x}:${crop.y}`);
  if (
    normalization === undefined &&
    sampleAspectRatio !== undefined &&
    sampleAspectRatio.numerator !== sampleAspectRatio.denominator
  ) {
    // Crop is deliberately first: its coordinates stay in the source's coded-pixel grid. Source
    // mode then bakes the file's display shape into square pixels. Pixel mode deliberately skips
    // that scale, but still clears SAR so the MOV metadata cannot stretch the stored WebM again.
    if (pixelAspectMode === 'source') {
      stages.push(
        `scale=max(1\\,round(iw*${String(sampleAspectRatio.numerator)}/${String(sampleAspectRatio.denominator)})):ih`,
      );
    }
    stages.push('setsar=1');
  }
  if (colorInterpretation === 'legacy-vlc') {
    // Pin RGBA before the legacy permutation: the MOV decoder exposes ARGB and the mixer must not
    // inherit a packed/native layout whose channel order varies by platform.
    stages.push('format=rgba', LEGACY_VLC_COLOR_FILTER);
  }
  return stages;
}

function buildAlphaGraph(
  geometryChain: string,
  premultiplied: boolean,
  colorInterpretation: VideoColorInterpretation,
  timing: string,
): string {
  const geometryStage = geometryChain !== '' ? `${geometryChain},` : '';
  const bleedBranch = premultiplied
    ? `[fb]boxblur=12:2,${GEQ_BLED_OPAQUE}[bled]`
    : `[fb]${GEQ_PREMULT},boxblur=12:2,${GEQ_BLED_OPAQUE}[bled]`;
  const straightBranch = premultiplied ? `[fs]${GEQ_UNPREMULT}[straight]` : `[fs]null[straight]`;
  return (
    `[0:v:0]${geometryStage}${colorInterpretation === 'standard' ? 'format=rgba,' : ''}split=3[fs][fb][fa];` +
    `${bleedBranch};` +
    `${straightBranch};` +
    `[bled][straight]overlay=format=auto[comp];` +
    `[fa]alphaextract[am];` +
    `[comp][am]alphamerge${timing ? ',' + timing : ''}[out]`
  );
}

/**
 * Build the conversion command. The optional crop is BAKED via ffmpeg's `crop`
 * filter (decision (c) — never a playback-time crop) and the output is ALWAYS
 * CONFORMED to the project channel's frame rate via `-r` (decision (d) — a
 * non-matching rate judders on air; conforming once at import fixes it cleanly).
 *
 * FAST PATH BY DEFAULT (owner decision 2026-07-25): a default import runs NO
 * pixel-math — no un-premultiply, no alpha bleed — exactly the spike's shape,
 * with the QUALITY settings kept (crf 4 / qmax 16 / -g 25 cost under a second
 * and are what fixed the alpha leak from 56.7% to ~0%). Measured on the 5 s
 * 1920×282 ladder: no-filter 5.4 s → +unpremultiply geq 17.1 s → +bleed 31.2 s
 * — the two geq stages are ~6× the whole cost, so each is a separate OPT-IN:
 *
 * - `premultipliedAlpha` — un-premultiplies a matted archive (black-fringe fix);
 *   a single linear `-vf` chain when it is the only correction.
 * - `alphaBleed` — the transparent-region colour fill (residual-leak robustness);
 *   needs the full split/overlay/alphamerge graph (`-filter_complex`).
 *
 * The two compose orthogonally in `buildAlphaGraph` when both are on. With
 * neither, the crop (if any) rides a plain `-vf crop` — no format round-trip.
 */
export function buildConvertArgs(opts: {
  inputPath: string;
  /**
   * `D-164` — options that must come BEFORE `-i` (an image sequence's `-framerate` and
   * `-start_number`). Absent for a clip, whose args are exactly as before.
   */
  inputOptions?: readonly string[] | undefined;
  outputPath: string;
  targetFps: number;
  crop?: CropRect | undefined;
  sampleAspectRatio?: SourceProbe['sampleAspectRatio'];
  pixelAspectMode?: PixelAspectMode | undefined;
  colorInterpretation?: VideoColorInterpretation | undefined;
  premultipliedAlpha?: boolean | undefined;
  alphaBleed?: boolean | undefined;
  sequenceNormalization?: SequenceNormalization | undefined;
  holdFrames?: number | undefined;
}): string[] {
  const premultiplied = opts.premultipliedAlpha === true;
  const bleed = opts.alphaBleed === true;
  const pixelAspectMode = opts.pixelAspectMode ?? 'source';
  const colorInterpretation = opts.colorInterpretation ?? 'standard';
  const geometryChain = geometryStages(
    opts.crop,
    opts.sampleAspectRatio,
    pixelAspectMode,
    colorInterpretation,
    opts.sequenceNormalization,
  ).join(',');
  // D-225 — -r alone may end the WebM one frame after the last still starts.
  // Pad past the last timestamp even after alphamerge, sample on the project clock
  // and stop at the planned end. Costly colour corrections run once per input.
  const timing =
    opts.holdFrames === undefined
      ? ''
      : `tpad=stop=1:stop_mode=clone,fps=fps=${String(opts.targetFps)}:round=near`;
  const linearChain = [
    geometryChain,
    premultiplied
      ? `${colorInterpretation === 'standard' ? 'format=rgba,' : ''}${GEQ_UNPREMULT}`
      : '',
    timing,
  ]
    .filter(Boolean)
    .join(',');
  const filterArgs: string[] = bleed
    ? [
        '-filter_complex',
        buildAlphaGraph(geometryChain, premultiplied, colorInterpretation, timing),
        '-map',
        '[out]',
      ]
    : linearChain !== ''
      ? ['-vf', linearChain]
      : [];
  const mapArgs = bleed ? [] : ['-map', '0:v:0'];
  return [
    '-y',
    // A frame whose header looked valid can still fail to decode. Do not produce a
    // shortened normalized clip after silently dropping that frame.
    ...(opts.sequenceNormalization !== undefined || opts.holdFrames !== undefined
      ? ['-xerror']
      : []),
    ...(opts.inputOptions ?? []),
    '-i',
    opts.inputPath,
    ...filterArgs,
    ...mapArgs,
    ...VP8_ALPHA_ARGS,
    ...(opts.holdFrames !== undefined ? ['-frames:v', String(opts.holdFrames)] : []),
    '-r',
    String(opts.targetFps),
    opts.outputPath,
  ];
}

/**
 * 🔴 `D-164` — **a numbered IMAGE SEQUENCE as a conversion source**, beside a picked clip. The
 * frames arrive already in NATURAL order (`image-sequence.ts` decided it, gaps and all, and told
 * the author); the converter mounts them renamed `000001.png …` so ffmpeg's `image2` input reads a
 * contiguous run whatever the original names, padding or digit set were.
 */
export interface ImageSequenceSource {
  readonly kind: 'image-sequence';
  /**
   * The frames, in the order they are converted — one per number, a held frame repeated
   * (`framesToConvert`), so the same File may appear more than once.
   */
  readonly frames: readonly File[];
  readonly ext: SequenceExt;
  /** The rate the author gave the frames — a sequence has none of its own. */
  readonly fps: number;
  /** D-225 — only the timed stills mode carries the project-frame count and placement choice. */
  readonly hold?: {
    readonly outputFrames: number;
    readonly extendComposition: boolean;
    readonly framesPerImage?: number;
  };
  /** What the author reads: `frame_001.png … frame_300.png (300 frames)`. */
  readonly label: string;
  /** The converted WebM's name: `frame.webm`. */
  readonly assetName: string;
  /** The sequence's first and last file names, as picked — for provenance. */
  readonly firstFile: string;
  readonly lastFile: string;
  /** Opt-in: fit each decoded frame inside this transparent canvas before cropping. */
  readonly normalization?: SequenceNormalization;
}

export type SequenceNormalization = NonNullable<
  NonNullable<VideoProvenance['sequence']>['normalization']
>;

export function sequenceNormalizationFilter({ width, height }: SequenceNormalization): string {
  // Scale and pad evaluate with the current frame's dimensions. Pin RGBA between
  // them so even an opaque first frame gets transparent padding, and so changes
  // between RGB and RGBA inputs do not reach the rest of the filter graph.
  const factor = `min(${String(width)}/iw\\,${String(height)}/ih)`;
  return [
    `scale=w=max(1\\,round(${factor}*iw)):h=max(1\\,round(${factor}*ih)):eval=frame`,
    'format=rgba',
    `pad=${String(width)}:${String(height)}:(ow-iw)/2:(oh-ih)/2:color=black@0:eval=frame`,
    'setsar=1',
  ].join(',');
}

/** What the converter takes: a picked clip, or (`D-164`) a numbered image sequence. */
export type VideoSource = File | ImageSequenceSource;

export function isImageSequence(source: VideoSource): source is ImageSequenceSource {
  return (source as { kind?: unknown }).kind === 'image-sequence';
}

/** The name the `index`-th frame (0-based) is mounted under: `000001.png …`. */
export function sequenceFrameName(index: number, ext: ImageSequenceSource['ext']): string {
  return `${String(index + 1).padStart(6, '0')}.${ext}`;
}

/**
 * The `image2` input for a mounted sequence: its pattern, and the options that must precede `-i`
 * — its rate (`-framerate`, not `-r`, which would RE-time the input) and where its numbering starts.
 */
export function sequenceInput(
  seq: ImageSequenceSource,
  dir: string,
): { inputPath: string; inputOptions: string[] } {
  const inputOptions = ['-framerate', String(seq.fps), '-start_number', '1'];
  // The sequence uses its coded raster for frame-size checks and cropping. EXIF orientation
  // must not rotate the encoded output after those dimensions have already been established.
  if (seq.ext === 'jpg' || seq.ext === 'webp') inputOptions.push('-noautorotate');
  // Even equal-sized PNGs may alternate RGB and RGBA. Restarting the filter
  // graph there discards pictures queued in the scale, alpha or timing stages.
  if (seq.normalization !== undefined || seq.hold !== undefined) {
    inputOptions.push('-reinit_filter', '0');
  }
  if (seq.normalization !== undefined) {
    const { width, height } = seq.normalization;
    if (
      !validNormalizationSize(width, height) ||
      overConvertBudget(seq.hold?.outputFrames ?? seq.frames.length, width, height)
    ) {
      throw new Error('Image sequence exceeds the resize limits.');
    }
    inputOptions.push('-max_pixels', String(MAX_NORMALIZATION_FRAME_PIXELS));
  }
  return {
    inputPath: `${dir}/%06d.${seq.ext}`,
    inputOptions,
  };
}

/** `D-164` — the frame count in one of ffmpeg's progress lines (`frame=  123 fps=…`), or null. */
export function encodedFrameOf(logLine: string): number | null {
  const m = /\bframe=\s*(\d+)/.exec(logLine);
  return m === null ? null : Number(m[1]);
}

/** The source's name and size, for the modal and the dedupe pre-filter. */
export function sourceDisplayName(source: VideoSource): string {
  return isImageSequence(source) ? source.label : source.name;
}
export function sourceByteSize(source: VideoSource): number {
  return isImageSequence(source) ? source.frames.reduce((sum, f) => sum + f.size, 0) : source.size;
}
/** The stored WebM's file name: a clip's name with `.webm`, a sequence's own. */
export function sourceWebmName(source: VideoSource): string {
  return isImageSequence(source) ? source.assetName : source.name.replace(/\.[^.]*$/, '') + '.webm';
}
/** What `hashSourceFile` reads: the clip, or the sequence's frames in order. */
export function sourceHashInput(source: VideoSource): File | readonly File[] {
  return isImageSequence(source) ? source.frames : source;
}
/** `D-164` — the dedupe key's rate half: a sequence's given rate; absent for a clip. */
export function sourceSequenceFps(source: VideoSource): number | undefined {
  return isImageSequence(source) ? source.fps : undefined;
}
/** `D-164` — the provenance record of a sequence; absent for a clip. */
export function sourceSequenceProvenance(
  source: VideoSource,
): NonNullable<VideoProvenance['sequence']> | undefined {
  if (!isImageSequence(source)) return undefined;
  return {
    firstFile: source.firstFile,
    lastFile: source.lastFile,
    frameCount: source.frames.length,
    fps: source.fps,
    ...(source.normalization !== undefined ? { normalization: source.normalization } : {}),
  };
}

/**
 * Extract ONE source frame as a PNG — the modal's crop-preview image. When
 * `atSec` is given, seek there first with a FAST keyframe seek (`-ss` BEFORE
 * `-i`; poster accuracy is irrelevant) so the preview is a MID-CLIP frame, not
 * frame 0 — D-128 decision (a): furniture clips often open on a transparent
 * frame, so a frame-0 poster reads as a blank box. Omit `atSec` (or ≤ 0) to
 * keep the frame-0 behaviour (e.g. a source whose duration is unknown).
 */
export function buildPosterArgs(
  inputPath: string,
  outputPath: string,
  atSec?: number,
  /** `D-164` — an image sequence's input options (they precede `-i`, as the seek does). */
  inputOptions: readonly string[] = [],
  sampleAspectRatio?: SourceProbe['sampleAspectRatio'],
  colorInterpretation: VideoColorInterpretation = 'standard',
  normalization?: SequenceNormalization,
): string[] {
  const seek = atSec !== undefined && atSec > 0 ? ['-ss', atSec.toFixed(3)] : [];
  const geometry = geometryStages(
    undefined,
    sampleAspectRatio,
    'source',
    colorInterpretation,
    normalization,
  );
  return [
    '-y',
    ...inputOptions,
    ...seek,
    '-i',
    inputPath,
    '-map',
    '0:v:0',
    ...(geometry.length > 0 ? ['-vf', geometry.join(',')] : []),
    '-frames:v',
    '1',
    '-f',
    'image2',
    outputPath,
  ];
}

/**
 * A tiny real decode used by the compatibility preflight when the optional mid-clip poster fails.
 * Scaling one decoded frame to 1×1 keeps memory bounded while proving the bundled decoder can start.
 */
export function buildDecodeCheckArgs(
  inputPath: string,
  outputPath: string,
  inputOptions: readonly string[] = [],
): string[] {
  return [
    '-y',
    ...inputOptions,
    '-i',
    inputPath,
    '-map',
    '0:v:0',
    '-frames:v',
    '1',
    '-vf',
    'scale=1:1',
    '-pix_fmt',
    'rgba',
    '-f',
    'rawvideo',
    outputPath,
  ];
}

/** Display/stored square-pixel dimensions for a full source or a coded-pixel crop. */
export function displayDimensions(
  probe: Pick<SourceProbe, 'width' | 'height' | 'sampleAspectRatio'>,
  crop?: CropRect,
  pixelAspectMode: PixelAspectMode = 'source',
): { width: number; height: number } {
  const codedWidth = crop?.width ?? probe.width;
  const height = crop?.height ?? probe.height;
  const sar = probe.sampleAspectRatio;
  const width =
    sar === undefined || pixelAspectMode === 'pixels'
      ? codedWidth
      : Math.max(1, Math.round((codedWidth * sar.numerator) / sar.denominator));
  return { width, height };
}

/**
 * D-128 decision (a) — the poster / at-rest frame TIME (ms) for a video, shared
 * by the import-modal source preview, the canvas at-rest render, the Inspector,
 * and the assets-panel thumbnail. Mirrors the D-125 Lottie poster rule
 * (`runtime.ts` — `phases.introEnd ?? midpoint`): use the IN-point when the
 * element carries one (that authored hold frame is meaningful), else the clip
 * midpoint (~50%). A clip's opening frame is frequently transparent, so neither
 * frame 0 nor a stored poster is used — the frame is DERIVED from these facts.
 */
export function posterTimeMs(durationMs: number, introEndMs?: number): number {
  if (introEndMs !== undefined && introEndMs > 0 && introEndMs < durationMs) return introEndMs;
  return durationMs > 0 ? Math.round(durationMs / 2) : 0;
}

/**
 * Parse ffmpeg's banner/stream log lines (a probe run: `-i <input>` with no
 * output — it exits non-zero by design, the LOG carries the metadata).
 * Returns null when no video stream is found.
 */
export function parseProbeLog(lines: readonly string[]): SourceProbe | null {
  let fps: number | null = null;
  let width: number | null = null;
  let height: number | null = null;
  let durationMs: number | null = null;
  let container: string | undefined;
  let codec: string | undefined;
  let pixelFormat: string | undefined;
  let sampleAspectRatio: SourceProbe['sampleAspectRatio'];
  let foundVideoStream = false;
  for (const line of lines) {
    const input = /^Input #\d+,\s*(.+?),\s+from\s/.exec(line.trim());
    if (input !== null) container = input[1]?.trim();
    const dur = /Duration:\s*(\d+):(\d{2}):(\d{2})\.(\d{2})/.exec(line);
    if (dur !== null) {
      durationMs =
        Number(dur[1]) * 3_600_000 +
        Number(dur[2]) * 60_000 +
        Number(dur[3]) * 1000 +
        Number(dur[4]) * 10;
    }
    if (line.includes('Video:') && !foundVideoStream) {
      foundVideoStream = true;
      // FFmpeg can append scan metadata directly to the pixel-format token
      // (`argb(progressive)`). Keep the canonical base format so capability
      // checks such as the opt-in VLC 3 QTRLE colour mapping remain stable.
      const stream = /Video:\s*([^\s,(]+)(?:\s*\([^)]*\))?,\s*([^,\s(]+)/.exec(line);
      if (stream !== null) {
        codec = stream[1];
        pixelFormat = stream[2];
      }
      const dims = /,\s*(\d{1,5})x(\d{1,5})(?:\s*\[|,|\s*$)/.exec(line);
      if (dims !== null) {
        width = Number(dims[1]);
        height = Number(dims[2]);
      }
      const rate = /,\s*([\d.]+)\s+fps/.exec(line);
      if (rate !== null) fps = Number(rate[1]);
      const sar = /\bSAR\s+(\d+):(\d+)/.exec(line);
      if (sar !== null) {
        const numerator = Number(sar[1]);
        const denominator = Number(sar[2]);
        if (numerator > 0 && denominator > 0 && numerator !== denominator) {
          sampleAspectRatio = { numerator, denominator };
        }
      }
    }
  }
  if (width === null || height === null) return null;
  // Some containers omit an fps figure on the stream line, and some report
  // `Duration: N/A` — neither may abort the import. fps 0 = "unknown" (the
  // conform proceeds warning-free); durationMs 0 = "unknown" (the modal measures
  // the CONVERTED output instead, which is authoritative anyway).
  return {
    fps: fps ?? 0,
    width,
    height,
    durationMs: durationMs ?? 0,
    ...(container !== undefined ? { container } : {}),
    ...(codec !== undefined ? { codec } : {}),
    ...(pixelFormat !== undefined ? { pixelFormat } : {}),
    ...(sampleAspectRatio !== undefined ? { sampleAspectRatio } : {}),
  };
}

/**
 * Decision (d) — CONFORM + WARN. The conversion always proceeds and the output
 * is always written at the project channel's rate; when the source rate is known
 * and differs, the modal shows this explicit consequence-stating warning so the
 * operator proceeds with eyes open. Returns null when no warning is needed
 * (rates match within tolerance, or the source rate is unknown).
 */
export function fpsConformNotice(sourceFps: number, targetFps: number): string | null {
  if (sourceFps <= 0) return null; // unknown source rate — conform silently
  if (Math.abs(sourceFps - targetFps) < 0.01) return null;
  return (
    `Source is ${String(sourceFps)} fps; conforming to the project channel's ` +
    `${String(targetFps)} fps. Motion may show minor judder / duplicated or dropped ` +
    `frames; re-export the source at ${String(targetFps)} fps for best results.`
  );
}

/** Assemble the provenance record stored with the converted asset (owner decision). */
export function buildProvenance(opts: {
  sourceFilename: string;
  probe: SourceProbe;
  targetFps: number;
  crop?: CropRect | undefined;
  pixelAspectMode?: PixelAspectMode | undefined;
  colorInterpretation?: VideoColorInterpretation | undefined;
  /** sha256 of the source bytes — the pre-convert dedupe key (D-128). */
  sourceSha256?: string | undefined;
  /** Source file size in bytes. */
  sourceBytes?: number | undefined;
  /** Whether the source was treated as premultiplied (un-premultiplied at conversion). */
  premultipliedAlpha?: boolean | undefined;
  /** Whether the ALPHA BLEED (transparent-region colour fill) ran at conversion. */
  alphaBleed?: boolean | undefined;
  /** `D-164` — the image sequence this asset was made from (first / last file, count, rate). */
  sequence?: NonNullable<VideoProvenance['sequence']> | undefined;
  timedSequence?: boolean;
}): VideoProvenance {
  return {
    sourceFilename: opts.sourceFilename,
    sourceFps: opts.probe.fps,
    targetFps: opts.targetFps,
    sourceWidth: opts.probe.width,
    sourceHeight: opts.probe.height,
    // The CURRENT converter revision — always recorded so a future item can spot
    // assets produced by an older converter (e.g. those carrying the pre-fix fringe).
    converterRevision: conversionRevision(opts.timedSequence),
    ...(opts.sourceSha256 !== undefined ? { sourceSha256: opts.sourceSha256 } : {}),
    ...(opts.sourceBytes !== undefined ? { sourceBytes: opts.sourceBytes } : {}),
    ...(opts.crop !== undefined ? { crop: opts.crop } : {}),
    ...(opts.pixelAspectMode !== undefined ? { pixelAspectMode: opts.pixelAspectMode } : {}),
    ...(opts.colorInterpretation !== undefined
      ? { colorInterpretation: opts.colorInterpretation }
      : {}),
    ...(opts.premultipliedAlpha !== undefined
      ? { premultipliedAlpha: opts.premultipliedAlpha }
      : {}),
    ...(opts.alphaBleed !== undefined ? { alphaBleed: opts.alphaBleed } : {}),
    ...(opts.sequence !== undefined ? { sequence: opts.sequence } : {}),
  };
}

/**
 * Are two crop rects the same for dedupe purposes? Both absent ⇒ equal (full
 * frame); one absent ⇒ different; else an exact x/y/w/h match. (D-128 dedupe:
 * the same source with a DIFFERENT crop is genuinely a different output.)
 */
export function cropsEqual(a: CropRect | undefined, b: CropRect | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

/**
 * Find a video asset already imported from the SAME source with the SAME
 * conversion parameters (source hash + target fps + crop + corrections) — the
 * pre-convert duplicate. A matching source with a DIFFERENT crop, fps, or
 * correction set is NOT a duplicate: its output genuinely differs, so it must
 * still convert. The match is also GATED ON THE CURRENT CONVERTER REVISION —
 * an asset produced by an older converter is a genuinely different output (and
 * for revisions ≤ 2026-07-24.3 the bleed ran implicitly, unrecorded), so a
 * re-import correctly re-encodes under the current algorithm instead of
 * offering the stale bytes. Returns the first match, or null.
 */
/**
 * The HASH-FREE half of the duplicate predicate: everything except the source
 * digest — current converter revision, target fps, crop, and the exact
 * correction set. Split out (2026-07-25, the main-thread-freeze fix) so the
 * modal can decide "is a duplicate even POSSIBLE?" BEFORE paying for the
 * multi-hundred-MB source hash: when no size-matched asset also passes THIS
 * predicate, the up-front hash is skipped entirely — the exact trap was a
 * re-import of an archive clip whose only candidates were stale-revision
 * assets the hash-gated match would have rejected anyway.
 */
export function matchesConversionParams(
  p: VideoProvenance,
  match: {
    targetFps: number;
    crop: CropRect | undefined;
    pixelAspectMode?: PixelAspectMode;
    colorInterpretation?: VideoColorInterpretation;
    premultipliedAlpha?: boolean;
    alphaBleed?: boolean;
    /**
     * `D-164` — the rate an image sequence was given; absent for a clip. Part of the key: the same
     * frames at 25 and at 50 are two different clips, and a clip never matches a sequence.
     */
    sequenceFps?: number | undefined;
    timedSequence?: boolean;
    sequenceNormalization?: SequenceNormalization | undefined;
  },
): boolean {
  const storedNormalization = p.sequence?.normalization;
  const normalization = match.sequenceNormalization;
  return (
    p.converterRevision === conversionRevision(match.timedSequence) &&
    p.targetFps === match.targetFps &&
    cropsEqual(p.crop, match.crop) &&
    (p.pixelAspectMode ?? 'source') === (match.pixelAspectMode ?? 'source') &&
    (p.colorInterpretation ?? 'standard') === (match.colorInterpretation ?? 'standard') &&
    (p.premultipliedAlpha === true) === (match.premultipliedAlpha === true) &&
    (p.alphaBleed === true) === (match.alphaBleed === true) &&
    (p.sequence?.fps ?? null) === (match.sequenceFps ?? null) &&
    storedNormalization?.width === normalization?.width &&
    storedNormalization?.height === normalization?.height &&
    storedNormalization?.fit === normalization?.fit
  );
}

export function findDuplicateVideoAsset<
  A extends { kind: string; provenance?: VideoProvenance | undefined },
>(
  assets: readonly A[],
  match: {
    sourceSha256: string;
    targetFps: number;
    crop: CropRect | undefined;
    pixelAspectMode?: PixelAspectMode;
    colorInterpretation?: VideoColorInterpretation;
    premultipliedAlpha?: boolean;
    alphaBleed?: boolean;
    sequenceFps?: number | undefined;
    timedSequence?: boolean;
    sequenceNormalization?: SequenceNormalization | undefined;
  },
): A | null {
  for (const a of assets) {
    const p = a.provenance;
    if (a.kind !== 'video' || p === undefined) continue;
    if (p.sourceSha256 === match.sourceSha256 && matchesConversionParams(p, match)) {
      return a;
    }
  }
  return null;
}

/** Clamp a crop rect inside the source bounds (the modal's single clamp rule). */
export function clampCrop(crop: CropRect, sourceW: number, sourceH: number): CropRect {
  const width = Math.min(Math.max(1, Math.round(crop.width)), sourceW);
  const height = Math.min(Math.max(1, Math.round(crop.height)), sourceH);
  const x = Math.min(Math.max(0, Math.round(crop.x)), sourceW - width);
  const y = Math.min(Math.max(0, Math.round(crop.y)), sourceH - height);
  return { x, y, width, height };
}
