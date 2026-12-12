/**
 * 🔴 `D-164` — **the image-sequence step, before the video import modal.** A pick of files or a
 * folder becomes ONE numbered sequence the author has seen: the sequences found (one is chosen when
 * there are several), every problem NAMED by file — a missing number, a frame of another size, an
 * unreadable header, a second file carrying a number — plus frame size and rate choices.
 * Import as video hands the frame plan to `VideoImportModal`.
 *
 * The first and last preview images decode in the browser. The video plan uses frame headers.
 */
import { useEffect, useMemo, useState } from 'react';
import { Modal, ModalActions, ModalButton } from '../shell/Modal.js';
import { Callout } from '../../ui/Callout.js';
import { Select } from '../../ui/Select.js';
import { RealtimeNumberInput } from '../inspector/controls.js';
import { useDesignerSelector } from '../../state/store.js';
import { backgroundFrames } from './background-frames.js';
import {
  findImageSequences,
  framesToConvert,
  MAX_SEQUENCE_FRAMES,
  MAX_NORMALIZATION_DIMENSION,
  MAX_NORMALIZATION_FRAME_PIXELS,
  missingFrameName,
  noSequenceSentence,
  overBudgetSentence,
  overConvertBudget,
  readFrameSize,
  sequenceAssetName,
  sequenceLabel,
  sizeMismatches,
  validNormalizationSize,
  type FoundSequence,
} from './image-sequence.js';
import type { ImageSequenceSource } from './video-convert-args.js';
import * as previews from './ImageSequenceImportModal.css.js';
import * as s from './VideoImportModal.css.js';

/** How many names a problem line lists before it counts the rest. */
const NAMES_SHOWN = 8;

interface FrameSize {
  width: number;
  height: number;
}

export function ImageSequenceImportModal(props: {
  files: readonly File[];
  onPick: (folder: boolean) => Promise<boolean>;
  onRemoveBackgrounds: () => void;
  onClose: () => void;
  onContinue: (source: ImageSequenceSource) => void;
}): JSX.Element {
  const projectFps = useDesignerSelector((st) => st.scene?.frameRate) ?? 50;
  const found = useMemo(() => findImageSequences(props.files), [props.files]);
  const backgroundInputs = useMemo(() => backgroundFrames(props.files), [props.files]);
  const [selectionFiles, setSelectionFiles] = useState(props.files);
  const [chosen, setChosen] = useState(0);
  const [frameRate, setFrameRate] = useState<number>(projectFps);
  const [timed, setTimed] = useState(false);
  const [inFrames, setInFrames] = useState(false);
  const [perImage, setPerImage] = useState(2);
  const [extendComposition, setExtendComposition] = useState(true);
  const fps = timed ? (inFrames ? projectFps : 1) / perImage : frameRate;

  function changeUnit(frames: boolean): void {
    if (frames === inFrames) return;
    setPerImage(frames ? Math.max(1, Math.round(perImage * projectFps)) : perImage / projectFps);
    setInFrames(frames);
  }
  const [read, setRead] = useState<{
    sequence: FoundSequence<File>;
    sizes: (FrameSize | null)[];
  } | null>(null);
  const [resize, setResize] = useState(false);
  const [outputSize, setOutputSize] = useState<FrameSize | null>(null);
  // A new file selection (including prepared PNGs) has its own groups and dimensions.
  if (selectionFiles !== props.files) {
    setSelectionFiles(props.files);
    setChosen(0);
    setResize(false);
    setOutputSize(null);
  }
  const seq = found.sequences[chosen];
  const firstPreview = seq === undefined ? backgroundInputs[0] : seq.frames[0]?.file;
  const lastPreview = seq === undefined ? backgroundInputs.at(-1) : seq.frames.at(-1)?.file;
  const thumbnails =
    firstPreview === undefined ? null : (
      <div className={previews.thumbnails}>
        <FrameThumbnail
          file={firstPreview}
          label={firstPreview === lastPreview ? 'Frame' : 'First frame'}
          videoFrame={seq !== undefined}
        />
        {lastPreview !== undefined && lastPreview !== firstPreview && (
          <FrameThumbnail file={lastPreview} label="Last frame" videoFrame={seq !== undefined} />
        )}
      </div>
    );

  // Every frame's header, read once per chosen sequence (24 bytes each).
  useEffect(() => {
    if (seq === undefined) return;
    let alive = true;
    void Promise.all(seq.frames.map((f) => readFrameSize(f.file, seq.ext).catch(() => null))).then(
      (sizes) => {
        if (alive) setRead({ sequence: seq, sizes });
      },
    );
    return () => {
      alive = false;
    };
  }, [seq]);

  const sizes = read !== null && read.sequence === seq ? read.sizes : null;
  const check = useMemo(
    () =>
      seq === undefined || sizes === null
        ? null
        : sizeMismatches(
            seq.frames.map((f) => f.file),
            sizes,
          ),
    [seq, sizes],
  );
  const plan = useMemo(
    () =>
      seq === undefined || check === null
        ? null
        : framesToConvert(
            seq,
            new Set(check.mismatches.filter((m) => !resize || m.width === 0).map((m) => m.file)),
          ),
    [seq, check, resize],
  );
  const matchingSize = check?.size ?? null;
  const firstReadable = sizes?.find((size) => size !== null) ?? null;
  const targetSize = resize ? (outputSize ?? firstReadable) : null;
  const size = targetSize ?? matchingSize;
  const unreadable = check?.mismatches.filter((m) => m.width === 0) ?? [];
  const otherSize = check?.mismatches.filter((m) => m.width !== 0) ?? [];
  const readableCount = (seq?.frames.length ?? 0) - unreadable.length;
  const matchingCount = readableCount - otherSize.length;
  const oversizedSource = useMemo(() => {
    if (!resize || seq === undefined || sizes === null) return null;
    const index = sizes.findIndex(
      (size) => size !== null && size.width * size.height > MAX_NORMALIZATION_FRAME_PIXELS,
    );
    return seq.frames[index]?.file.name ?? null;
  }, [resize, seq, sizes]);
  const invalidTarget =
    targetSize !== null && !validNormalizationSize(targetSize.width, targetSize.height);
  // DELTA-RUN-NEXT-VERSION-01-G — a sequence is two frames or more; one is a picture.
  const single = seq !== undefined && seq.frames.length < 2;
  // DELTA-RUN-NEXT-VERSION-01-I — a job too large is refused here, before it starts.
  // D-225 — round the whole run once. At 29.97 fps rounding each still separately drifts.
  const slots = plan?.frames.length ?? 0;
  const invalidTime =
    timed &&
    (inFrames ? !Number.isSafeInteger(perImage) || perImage < 1 : perImage < 1 / projectFps);
  const outputFrames = inFrames ? slots * perImage : Math.round(slots * projectFps * perImage);
  const conversionFrames = timed ? outputFrames : slots;
  const tooLarge = size !== null && overConvertBudget(conversionFrames, size.width, size.height);
  const sizeIssue = invalidTime ? (
    inFrames ? (
      <>Enter a whole number of frames, at least 1.</>
    ) : (
      <>Each image must last at least one project frame ({String(projectFps)} fps).</>
    )
  ) : oversizedSource !== null ? (
    <>
      <bdi>{oversizedSource}</bdi> exceeds the 8K UHD frame pixel limit. Pick smaller source frames.
    </>
  ) : invalidTarget ? (
    <>
      Use whole-pixel dimensions up to {String(MAX_NORMALIZATION_DIMENSION)} px per side and within
      the 8K UHD frame pixel limit.
    </>
  ) : timed && outputFrames > MAX_SEQUENCE_FRAMES ? (
    <>
      This video exceeds {String(MAX_SEQUENCE_FRAMES)} frames. Reduce the time per image or select
      fewer images.
    </>
  ) : tooLarge && size !== null ? (
    overBudgetSentence(conversionFrames, size.width, size.height, timed ? projectFps : fps)
  ) : null;
  const ready = plan !== null && plan.frames.length > 0 && fps > 0 && !single && sizeIssue === null;

  function continueImport(): void {
    if (seq === undefined || plan === null || !ready) return;
    const first = seq.frames[0];
    const last = seq.frames[seq.frames.length - 1];
    if (first === undefined || last === undefined) return;
    props.onContinue({
      kind: 'image-sequence',
      frames: plan.frames,
      ext: seq.ext,
      fps,
      ...(timed
        ? {
            hold: {
              outputFrames,
              extendComposition,
              ...(inFrames ? { framesPerImage: perImage } : {}),
            },
          }
        : {}),
      label: sequenceLabel(seq, timed ? 'images' : 'frames'),
      assetName: sequenceAssetName(seq),
      firstFile: first.file.name,
      lastFile: last.file.name,
      ...(targetSize !== null ? { normalization: { ...targetSize, fit: 'contain' } } : {}),
    });
  }

  const footer = (
    <ModalActions>
      <ModalButton variant="secondary" onClick={props.onClose}>
        Cancel
      </ModalButton>
      {backgroundInputs.length > 0 && (
        <ModalButton onClick={props.onRemoveBackgrounds}>Crop or remove backgrounds…</ModalButton>
      )}
      <ModalButton variant="primary" onClick={continueImport} disabled={!ready}>
        Import as video…
      </ModalButton>
    </ModalActions>
  );

  return (
    <Modal title="Image sequence" onClose={props.onClose} footer={footer} width="min(560px, 94vw)">
      <div className={s.body}>
        <div className={s.fieldsRow}>
          <ModalButton onClick={() => void props.onPick(false)}>Choose images…</ModalButton>
          <ModalButton onClick={() => void props.onPick(true)}>Choose folder…</ModalButton>
          <span className={s.meta}>PNG, JPEG, WebP</span>
        </div>
        {props.files.length > 0 && (
          <div className={s.meta}>
            {String(props.files.length)} {props.files.length === 1 ? 'file' : 'files'} selected
          </div>
        )}
        {props.files.length === 0 ? null : seq === undefined ? (
          <>
            {thumbnails}
            <Callout variant="caution">{noSequenceSentence(found.refused, frameRate)}</Callout>
          </>
        ) : (
          <>
            {found.sequences.length > 1 && (
              <div className={s.fieldsRow}>
                <span className={s.fieldLabel}>Sequence</span>
                <Select
                  aria-label="Sequence"
                  data-testid="sequence-choice"
                  value={String(chosen)}
                  onChange={(e) => {
                    setChosen(Number(e.target.value));
                    setResize(false);
                    setOutputSize(null);
                  }}
                >
                  {found.sequences.map((q, i) => (
                    <option key={`${q.folder}/${q.prefix}/${q.suffix}.${q.ext}`} value={String(i)}>
                      {q.folder !== '' ? `${q.folder}/ ` : ''}
                      {sequenceLabel(q)}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className={s.meta} data-testid="sequence-summary">
              <bdi>{sequenceLabel(seq, timed ? 'images' : 'frames')}</bdi>
              {size !== null ? ` — ${String(size.width)}×${String(size.height)}` : ''}
              {slots > 0 &&
                fps > 0 &&
                !invalidTime &&
                (!timed || Number.isFinite(outputFrames)) &&
                (timed ? (
                  <div className={previews.duration}>
                    {String(outputFrames)} video frames · {(outputFrames / projectFps).toFixed(2)} s
                    at {String(projectFps)} fps
                  </div>
                ) : (
                  ` · ${String(slots)} frames · ${(slots / fps).toFixed(2)} s`
                ))}
            </div>
            {thumbnails}

            {check === null && (
              <div className={s.meta} role="status">
                <span className={s.spinner} aria-hidden />
                Reading {String(seq.frames.length)} frames…
              </div>
            )}

            {(seq.missing.length > 0 ||
              otherSize.length > 0 ||
              unreadable.length > 0 ||
              seq.duplicates.length > 0) && (
              <Callout variant="caution">
                <div data-testid="sequence-problems">
                  {seq.missing.length > 0 && (
                    <div data-testid="sequence-missing">
                      Missing — the frame before is held:{' '}
                      <NameList names={seq.missing.map((n) => missingFrameName(seq, n))} />
                    </div>
                  )}
                  {otherSize.length > 0 && matchingSize !== null && (
                    <div data-testid="sequence-size">
                      {String(matchingCount)} of {String(readableCount)} readable frames match{' '}
                      {String(matchingSize.width)}×{String(matchingSize.height)}. Different sizes (
                      {String(otherSize.length)}) —{' '}
                      <NameList
                        names={otherSize.map(
                          (m) => `${m.file.name} (${String(m.width)}×${String(m.height)})`,
                        )}
                      />
                    </div>
                  )}
                  {unreadable.length > 0 && (
                    <div data-testid="sequence-unreadable">
                      Unreadable — the frame before is held:{' '}
                      <NameList names={unreadable.map((m) => m.file.name)} />
                    </div>
                  )}
                  {seq.duplicates.length > 0 && (
                    <div data-testid="sequence-duplicates">
                      Same number as another frame — not used:{' '}
                      <NameList names={seq.duplicates.map((f) => f.name)} />
                    </div>
                  )}
                </div>
              </Callout>
            )}

            {otherSize.length > 0 && matchingSize !== null && (
              <>
                <div className={s.fieldsRow}>
                  <span className={s.fieldLabel}>Frame sizes</span>
                  <Select
                    aria-label="Frame sizes"
                    value={resize ? 'resize' : 'matching'}
                    onChange={(e) => setResize(e.target.value === 'resize')}
                  >
                    <option value="matching">
                      Keep {String(matchingCount)} matching{' '}
                      {matchingCount === 1 ? 'frame' : 'frames'}
                    </option>
                    <option value="resize">Resize all readable frames</option>
                  </Select>
                </div>
                {targetSize === null ? (
                  <div className={s.meta}>Different-size slots repeat a matching frame.</div>
                ) : (
                  <>
                    <div className={s.fieldsRow}>
                      <span className={s.fieldLabel}>Output width</span>
                      <RealtimeNumberInput
                        className={s.numInput}
                        value={targetSize.width}
                        min={1}
                        step={1}
                        ariaLabel="Output width"
                        onCommit={(width) => setOutputSize({ ...targetSize, width })}
                      />
                      <span className={s.fieldLabel}>Output height</span>
                      <RealtimeNumberInput
                        className={s.numInput}
                        value={targetSize.height}
                        min={1}
                        step={1}
                        ariaLabel="Output height"
                        onCommit={(height) => setOutputSize({ ...targetSize, height })}
                      />
                      <span className={s.fieldLabel}>px</span>
                    </div>
                    <div className={s.meta}>Fit with transparent padding.</div>
                  </>
                )}
              </>
            )}

            {plan !== null && plan.frames.length === 0 && (
              <Callout variant="danger">No frame of this sequence can be read.</Callout>
            )}

            {sizeIssue !== null && (
              <Callout variant="danger">
                <span data-testid="sequence-too-large">{sizeIssue}</span>
              </Callout>
            )}

            {single && (
              <Callout variant="caution">
                <span data-testid="sequence-single">
                  One picture is not a sequence. Pick two or more numbered frames to import a video.
                  For one picture use Image….
                </span>
              </Callout>
            )}

            {found.ignored.length > 0 && (
              <div className={s.meta} data-testid="sequence-ignored">
                Left out: {String(found.ignored.length)}{' '}
                {found.ignored.length === 1 ? 'file' : 'files'} that{' '}
                {found.ignored.length === 1 ? 'is' : 'are'} not a supported numbered frame.
              </div>
            )}

            <div className={s.fieldsRow}>
              <span className={s.fieldLabel}>Timing</span>
              <Select
                wrapperClassName={previews.timingMode}
                aria-label="Timing"
                value={timed ? 'duration' : 'rate'}
                onChange={(e) => setTimed(e.target.value === 'duration')}
              >
                <option value="rate">Frame rate</option>
                <option value="duration">Time per image</option>
              </Select>
              <RealtimeNumberInput
                key={!timed ? 'rate' : inFrames ? 'frames' : 'seconds'}
                className={s.numInput}
                value={timed ? perImage : frameRate}
                min={timed && !inFrames ? 1 / projectFps : 1}
                max={timed ? undefined : 240}
                step={timed && !inFrames ? 0.1 : 1}
                ariaLabel={timed ? 'Time per image' : 'Frame rate'}
                onCommit={timed ? setPerImage : setFrameRate}
              />
              {timed ? (
                <Select
                  aria-label="Time unit"
                  wrapperClassName={previews.timeUnit}
                  value={inFrames ? 'frames' : 'seconds'}
                  onChange={(e) => changeUnit(e.target.value === 'frames')}
                >
                  <option value="seconds">Seconds</option>
                  <option value="frames">Frames</option>
                </Select>
              ) : (
                <span className={s.fieldLabel}>fps</span>
              )}
            </div>
            {timed && (
              <label className={previews.extend}>
                <input
                  type="checkbox"
                  checked={extendComposition}
                  onChange={(e) => setExtendComposition(e.target.checked)}
                />
                Extend composition if needed
              </label>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

function FrameThumbnail({
  file,
  label,
  videoFrame,
}: {
  file: File;
  label: string;
  videoFrame: boolean;
}): JSX.Element {
  const [preview, setPreview] = useState<{ file: File; url: string }>();
  const [failedUrl, setFailedUrl] = useState<string>();

  useEffect(() => {
    if (typeof URL.createObjectURL !== 'function') return;
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const url = preview?.file === file ? preview.url : undefined;
  return (
    <figure className={previews.thumbnail}>
      <div className={previews.imageBox}>
        {url !== undefined && url === failedUrl ? (
          <span className={previews.unavailable}>Preview unavailable</span>
        ) : url !== undefined ? (
          <img
            src={url}
            onError={() => setFailedUrl(url)}
            className={videoFrame ? previews.videoFrame : previews.image}
            alt={label}
          />
        ) : null}
      </div>
      <figcaption className={previews.caption}>
        <span>{label}</span>
        <bdi className={previews.filename} title={file.name}>
          {file.name}
        </bdi>
      </figcaption>
    </figure>
  );
}

/** Names, each isolated (a Persian name beside a Latin one), the rest counted. */
function NameList({ names }: { names: readonly string[] }): JSX.Element {
  const shown = names.slice(0, NAMES_SHOWN);
  const more = names.length - shown.length;
  return (
    <>
      {shown.map((name, i) => (
        <span key={`${String(i)}-${name}`}>
          {i > 0 ? ', ' : ''}
          <bdi>{name}</bdi>
        </span>
      ))}
      {more > 0 ? `, +${String(more)} more` : ''}
    </>
  );
}
