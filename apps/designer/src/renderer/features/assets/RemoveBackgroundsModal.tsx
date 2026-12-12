import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Download } from 'lucide-react';
import { Button } from '../../ui/Button.js';
import { Callout } from '../../ui/Callout.js';
import { Icon } from '../../ui/Icon.js';
import { Select } from '../../ui/Select.js';
import { ColorPicker } from '../inspector/ColorPopover.js';
import { RealtimeNumberInput } from '../inspector/controls.js';
import { Modal, ModalActions, ModalButton } from '../shell/Modal.js';
import {
  backgroundCropBounds,
  backgroundFrames,
  exportBackgroundFrames,
  readBackgroundPreview,
  type BackgroundCrop,
  type PreparedBackgroundImages,
} from './background-frames.js';
import { keyBackground, type BackgroundKey } from './background-key.js';
import { findImageSequences } from './image-sequence.js';
import { clampCrop, type CropRect } from './video-convert-args.js';
import { cropHandle, cropRect } from './VideoImportModal.css.js';
import * as s from './RemoveBackgroundsModal.css.js';

const PREVIEW_SIZE = 640;
const FULL_CROP: BackgroundCrop = { left: 0, top: 0, width: 1, height: 1 };
const CROP_CORNERS = ['nw', 'ne', 'sw', 'se'] as const;
type CropDragMode = 'move' | (typeof CROP_CORNERS)[number];
type BackgroundPreview = Awaited<ReturnType<typeof readBackgroundPreview>>;

function paint(canvas: HTMLCanvasElement | null, frame: ImageData): void {
  if (canvas === null) return;
  canvas.width = frame.width;
  canvas.height = frame.height;
  canvas.getContext('2d')?.putImageData(frame, 0, 0);
}

function moveCrop(
  rect: CropRect,
  mode: CropDragMode,
  dx: number,
  dy: number,
  sourceWidth: number,
  sourceHeight: number,
): CropRect {
  if (mode === 'move') return { ...rect, x: rect.x + dx, y: rect.y + dy };
  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;
  const west = mode === 'nw' || mode === 'sw';
  const north = mode === 'nw' || mode === 'ne';
  const x = west ? Math.min(right - 1, Math.max(0, rect.x + dx)) : rect.x;
  const y = north ? Math.min(bottom - 1, Math.max(0, rect.y + dy)) : rect.y;
  const nextRight = west ? right : Math.min(sourceWidth, Math.max(x + 1, right + dx));
  const nextBottom = north ? bottom : Math.min(sourceHeight, Math.max(y + 1, bottom + dy));
  return { x, y, width: nextRight - x, height: nextBottom - y };
}

export function RemoveBackgroundsModal({
  initialFiles,
  onImportImages,
  onUseForVideo,
  onClose,
}: {
  initialFiles: readonly File[];
  onImportImages: (files: readonly File[]) => Promise<readonly string[]>;
  onUseForVideo: (files: readonly File[]) => void;
  onClose: () => void;
}): JSX.Element {
  const files = useMemo(() => backgroundFrames(initialFiles), [initialFiles]);
  const skipped = initialFiles.length - files.length;
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [preview, setPreview] = useState<BackgroundPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hex, setHex] = useState('#FFFFFF');
  const [tolerance, setTolerance] = useState(18);
  const [softness, setSoftness] = useState(12);
  const [connectedToEdges, setConnectedToEdges] = useState(false);
  const [removeMatchingColour, setRemoveMatchingColour] = useState(true);
  const [crop, setCrop] = useState<BackgroundCrop | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [prepared, setPrepared] = useState<PreparedBackgroundImages | null>(null);
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [outputNotice, setOutputNotice] = useState<string | null>(null);
  const original = useRef<HTMLCanvasElement>(null);
  const result = useRef<HTMLCanvasElement>(null);
  const operation = useRef<AbortController | null>(null);
  const cropDrag = useRef<{
    pointerId: number;
    mode: CropDragMode;
    clientX: number;
    clientY: number;
    scaleX: number;
    scaleY: number;
    rect: CropRect;
    moved: boolean;
  } | null>(null);
  const samplingPointer = useRef<number | null>(null);
  const selected = files[index];
  const converting = progress !== null;
  const busy = converting || saving || importing;
  const canUseForVideo = useMemo(
    () =>
      prepared !== null &&
      findImageSequences(prepared.images).sequences.some((seq) => seq.frames.length >= 2),
    [prepared],
  );
  const sourceCrop =
    preview !== null && crop !== null
      ? backgroundCropBounds(preview.width, preview.height, crop)
      : null;
  const settings = useMemo<BackgroundKey>(
    () => ({
      color: [
        Number.parseInt(hex.slice(1, 3), 16),
        Number.parseInt(hex.slice(3, 5), 16),
        Number.parseInt(hex.slice(5, 7), 16),
      ],
      tolerance,
      softness,
      connectedToEdges,
    }),
    [hex, tolerance, softness, connectedToEdges],
  );

  useEffect(() => {
    if (selected === undefined) return;
    let active = true;
    void readBackgroundPreview(selected, PREVIEW_SIZE * zoom).then(
      (frame) => {
        if (active) setPreview(frame);
      },
      (failure: unknown) => {
        if (active) setPreviewError(failure instanceof Error ? failure.message : String(failure));
      },
    );
    return () => {
      active = false;
    };
  }, [selected, zoom]);

  useLayoutEffect(() => {
    if (preview !== null) paint(original.current, preview.frame);
  }, [preview]);

  useLayoutEffect(() => {
    const canvas = result.current;
    if (preview === null || canvas === null) return;
    const { frame } = preview;
    const processed = removeMatchingColour
      ? new ImageData(new Uint8ClampedArray(frame.data), frame.width, frame.height)
      : frame;
    if (removeMatchingColour) {
      keyBackground(processed.data, processed.width, processed.height, settings);
    }
    const bounds = backgroundCropBounds(frame.width, frame.height, crop);
    canvas.width = bounds.width;
    canvas.height = bounds.height;
    canvas
      .getContext('2d')
      ?.putImageData(
        processed,
        -bounds.left,
        -bounds.top,
        bounds.left,
        bounds.top,
        bounds.width,
        bounds.height,
      );
  }, [preview, settings, crop, removeMatchingColour]);

  useEffect(() => () => operation.current?.abort(), []);

  function invalidateOutput(): void {
    setPrepared(null);
    setOutputNotice(null);
    setError(null);
  }

  function selectFrame(next: number): void {
    if (next === index) return;
    setPreview(null);
    setPreviewError(null);
    setIndex(next);
  }

  function changeZoom(next: number): void {
    if (next === zoom) return;
    setPreview(null);
    setPreviewError(null);
    setZoom(next);
  }

  function applyCrop(next: BackgroundCrop | null): void {
    invalidateOutput();
    setCrop(next);
  }

  function commitPixelCrop(next: Partial<CropRect>): void {
    if (preview === null || sourceCrop === null) return;
    const nextCrop = clampCrop(
      {
        x: sourceCrop.left,
        y: sourceCrop.top,
        width: sourceCrop.width,
        height: sourceCrop.height,
        ...next,
      },
      preview.width,
      preview.height,
    );
    applyCrop({
      left: nextCrop.x / preview.width,
      top: nextCrop.y / preview.height,
      width: nextCrop.width / preview.width,
      height: nextCrop.height / preview.height,
    });
  }

  function beginCropDrag(event: PointerEvent<HTMLSpanElement>, mode: CropDragMode): void {
    const box = original.current?.getBoundingClientRect();
    if (
      busy ||
      preview === null ||
      sourceCrop === null ||
      box === undefined ||
      box.width === 0 ||
      box.height === 0 ||
      event.button !== 0 ||
      cropDrag.current !== null
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    cropDrag.current = {
      pointerId: event.pointerId,
      mode,
      clientX: event.clientX,
      clientY: event.clientY,
      scaleX: preview.width / box.width,
      scaleY: preview.height / box.height,
      moved: false,
      rect: {
        x: sourceCrop.left,
        y: sourceCrop.top,
        width: sourceCrop.width,
        height: sourceCrop.height,
      },
    };
  }

  function dragCrop(event: PointerEvent<HTMLSpanElement>): void {
    const drag = cropDrag.current;
    if (busy || preview === null || drag === null || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.clientX;
    const dy = event.clientY - drag.clientY;
    if (!drag.moved && Math.hypot(dx, dy) < 2) return;
    drag.moved = true;
    commitPixelCrop(
      moveCrop(
        drag.rect,
        drag.mode,
        dx * drag.scaleX,
        dy * drag.scaleY,
        preview.width,
        preview.height,
      ),
    );
  }

  function clearPointer(event: PointerEvent<HTMLButtonElement>): void {
    if (cropDrag.current?.pointerId === event.pointerId) cropDrag.current = null;
    if (samplingPointer.current === event.pointerId) samplingPointer.current = null;
  }

  function changeHex(next: string): void {
    if (busy || !removeMatchingColour) return;
    const opaque = next.slice(0, 7);
    if (opaque === hex) return;
    invalidateOutput();
    setHex(opaque);
  }

  function sampleOnPointerUp(event: PointerEvent<HTMLButtonElement>): void {
    const canSample = samplingPointer.current === event.pointerId;
    const drag = cropDrag.current;
    clearPointer(event);
    if (!canSample || (drag !== null && (drag.moved || drag.mode !== 'move'))) return;
    const box = original.current?.getBoundingClientRect();
    if (box === undefined || box.width === 0 || box.height === 0) return;
    // The pointer event preserves fractional coordinates, even inside the crop overlay.
    sampleAt((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  }

  function sampleAt(x: number, y: number): void {
    if (!removeMatchingColour || preview === null || x < 0 || x >= 1 || y < 0 || y >= 1) return;
    const { frame } = preview;
    const offset = (Math.floor(y * frame.height) * frame.width + Math.floor(x * frame.width)) * 4;
    if (frame.data[offset + 3] === 0) return;
    const rgb = frame.data.slice(offset, offset + 3);
    changeHex('#' + Array.from(rgb, (channel) => channel.toString(16).padStart(2, '0')).join(''));
  }

  async function prepare(): Promise<void> {
    if (
      operation.current !== null ||
      files.length === 0 ||
      (!removeMatchingColour && crop === null)
    ) {
      return;
    }
    const controller = new AbortController();
    operation.current = controller;
    invalidateOutput();
    setProgress(0);
    try {
      const output = await exportBackgroundFrames(
        files,
        removeMatchingColour ? settings : null,
        setProgress,
        controller.signal,
        crop,
      );
      if (!controller.signal.aborted) setPrepared(output);
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure instanceof Error ? failure.message : String(failure));
      }
    } finally {
      operation.current = null;
      setProgress(null);
    }
  }

  async function save(): Promise<void> {
    if (prepared === null || busy) return;
    setSaving(true);
    setOutputNotice(null);
    setError(null);
    try {
      const outcome = await window.cg.assets.saveArchive(
        prepared.archive,
        'transparent-images.zip',
      );
      if (outcome === null) setOutputNotice('Save cancelled. The PNG ZIP is still ready.');
      if (outcome?.kind === 'saved') setOutputNotice(`Saved ${outcome.filename}.`);
      if (outcome?.kind === 'downloaded') {
        setOutputNotice(
          'Download requested. If the file does not appear, save it in Chrome or Edge.',
        );
      }
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : String(failure);
      setError(`Could not save PNG ZIP. ${message}`);
    } finally {
      setSaving(false);
    }
  }

  async function importImages(): Promise<void> {
    if (prepared === null || busy) return;
    setImporting(true);
    setOutputNotice(null);
    setError(null);
    try {
      const failed = await onImportImages(prepared.images);
      const imported = prepared.images.length - failed.length;
      if (imported > 0) {
        setOutputNotice(
          'Imported ' +
            String(imported) +
            (imported === 1 ? ' image' : ' images') +
            ' into Project Assets.',
        );
      }
      if (failed.length > 0) setError('Could not import: ' + failed.join(', ') + '.');
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : String(failure);
      setError('Could not import images. ' + message);
    } finally {
      setImporting(false);
    }
  }

  function close(): void {
    if (saving || importing) return;
    operation.current?.abort();
    onClose();
  }

  const footer = (
    <ModalActions>
      <ModalButton
        disabled={saving || importing}
        onClick={converting ? () => operation.current?.abort() : close}
      >
        {converting ? 'Cancel conversion' : 'Close'}
      </ModalButton>
      {prepared === null ? (
        <ModalButton
          variant="primary"
          disabled={preview === null || converting || (!removeMatchingColour && crop === null)}
          onClick={() => void prepare()}
        >
          Prepare PNGs
        </ModalButton>
      ) : (
        <>
          <ModalButton disabled={busy} onClick={() => void save()}>
            <Icon icon={Download} size={14} /> Download PNG ZIP
          </ModalButton>
          {canUseForVideo && (
            <ModalButton disabled={busy} onClick={() => onUseForVideo(prepared.images)}>
              Use for video…
            </ModalButton>
          )}
          <ModalButton variant="primary" disabled={busy} onClick={() => void importImages()}>
            Import images
          </ModalButton>
        </>
      )}
    </ModalActions>
  );

  return (
    <Modal
      title="Remove image backgrounds"
      width="min(900px, 94vw)"
      onClose={close}
      footer={footer}
    >
      <div className={s.body}>
        <span className={s.meta}>
          {String(files.length)} images
          {skipped > 0 && ` · ${String(skipped)} unsupported files skipped`}
        </span>
        {selected !== undefined && (
          <>
            <div className={s.framePicker}>
              <label className={s.field}>
                <span className={s.meta}>Preview frame</span>
                <Select
                  value={index}
                  disabled={busy}
                  onChange={(event) => selectFrame(Number(event.target.value))}
                >
                  {files.map((file, i) => (
                    <option key={i} value={i}>
                      {file.name}
                    </option>
                  ))}
                </Select>
              </label>
              <div className={s.field}>
                <span className={s.meta}>Zoom</span>
                <Select
                  aria-label="Zoom"
                  value={zoom}
                  disabled={busy}
                  onChange={(event) => changeZoom(Number(event.target.value))}
                >
                  <option value="1">Fit</option>
                  <option value="2">2×</option>
                  <option value="4">4×</option>
                </Select>
              </div>
            </div>
            <div className={s.actions}>
              <label className={s.toggle}>
                <input
                  type="checkbox"
                  checked={removeMatchingColour}
                  disabled={busy}
                  onChange={(event) => {
                    invalidateOutput();
                    setRemoveMatchingColour(event.target.checked);
                  }}
                />
                Remove matching colour
              </label>
              <label className={s.toggle}>
                <input
                  type="checkbox"
                  checked={crop !== null}
                  disabled={busy || preview === null}
                  onChange={(event) => applyCrop(event.target.checked ? FULL_CROP : null)}
                />
                Crop
              </label>
            </div>
            {preview !== null && (
              <div className={s.comparison}>
                <figure className={s.figure}>
                  <figcaption className={s.meta}>
                    {removeMatchingColour
                      ? 'Original · click to sample the background'
                      : 'Original'}
                  </figcaption>
                  <div className={s.frame}>
                    <div className={s.sourceScroll}>
                      <Button
                        variant="bare"
                        className={zoom === 1 ? s.original : s.zoomedOriginal}
                        disabled={busy || (!removeMatchingColour && crop === null)}
                        aria-label="Sample colour from original"
                        onPointerDownCapture={(event) => {
                          if (event.isPrimary && event.button === 0) {
                            samplingPointer.current = event.pointerId;
                          }
                        }}
                        onPointerUp={sampleOnPointerUp}
                        onPointerCancel={clearPointer}
                        onLostPointerCapture={clearPointer}
                        onPointerLeave={(event) => {
                          if (cropDrag.current === null) clearPointer(event);
                        }}
                        onClick={(event) => {
                          if (event.detail === 0) sampleAt(0.5, 0.5);
                        }}
                      >
                        <span
                          className={s.cropImage}
                          style={{
                            width:
                              'min(' +
                              String(100 * zoom) +
                              'cqw, ' +
                              String(Math.min(PREVIEW_SIZE, preview.width) * zoom) +
                              'px, ' +
                              String((40 * zoom * preview.width) / preview.height) +
                              'vh)',
                          }}
                        >
                          <canvas className={s.originalCanvas} ref={original} />
                          {crop !== null && (
                            <span
                              className={cropRect}
                              data-testid="image-crop-rect"
                              style={{
                                left: String(crop.left * 100) + '%',
                                top: String(crop.top * 100) + '%',
                                width: String(crop.width * 100) + '%',
                                height: String(crop.height * 100) + '%',
                              }}
                              onPointerDown={(event) => beginCropDrag(event, 'move')}
                              onPointerMove={dragCrop}
                            >
                              {CROP_CORNERS.map((corner) => (
                                <span
                                  key={corner}
                                  className={cropHandle}
                                  data-testid={'image-crop-handle-' + corner}
                                  style={{
                                    left: corner.includes('w') ? 0 : '100%',
                                    top: corner.includes('n') ? 0 : '100%',
                                    cursor:
                                      corner === 'nw' || corner === 'se'
                                        ? 'nwse-resize'
                                        : 'nesw-resize',
                                  }}
                                  onPointerDown={(event) => beginCropDrag(event, corner)}
                                />
                              ))}
                            </span>
                          )}
                        </span>
                      </Button>
                    </div>
                  </div>
                </figure>
                <figure className={s.figure}>
                  <figcaption className={s.meta}>
                    {removeMatchingColour ? 'Transparent preview' : 'Cropped preview'}
                  </figcaption>
                  <div className={s.frame}>
                    <canvas
                      role="img"
                      aria-label={removeMatchingColour ? 'Transparent preview' : 'Cropped preview'}
                      className={s.canvas}
                      ref={result}
                    />
                  </div>
                </figure>
              </div>
            )}
            {preview === null && previewError === null && (
              <span role="status">Reading preview…</span>
            )}
            {preview !== null && sourceCrop !== null && (
              <div className={s.fields}>
                {(
                  [
                    ['X', 'x', sourceCrop.left, 0, preview.width - 1],
                    ['Y', 'y', sourceCrop.top, 0, preview.height - 1],
                    ['W', 'width', sourceCrop.width, 1, preview.width],
                    ['H', 'height', sourceCrop.height, 1, preview.height],
                  ] as const
                ).map(([label, key, value, min, max]) => (
                  <div key={key} className={s.field}>
                    <span className={s.meta}>{label} · px</span>
                    <RealtimeNumberInput
                      ariaLabel={'Crop ' + label}
                      value={value}
                      min={min}
                      max={max}
                      step={1}
                      disabled={busy}
                      onCommit={(next) => commitPixelCrop({ [key]: next })}
                    />
                  </div>
                ))}
                <div className={s.actions}>
                  <Button disabled={busy} onClick={() => applyCrop(FULL_CROP)}>
                    Reset crop
                  </Button>
                </div>
              </div>
            )}
            {removeMatchingColour && (
              <div className={s.fields}>
                <div className={s.field}>
                  <span className={s.meta}>Background colour</span>
                  <div className={s.actions}>
                    <ColorPicker
                      value={hex}
                      disabled={busy}
                      ariaLabel="Background colour"
                      size={24}
                      onChange={changeHex}
                    />
                    <bdi>{hex.toUpperCase()}</bdi>
                  </div>
                </div>
                <div className={s.field}>
                  <span className={s.meta}>Tolerance</span>
                  <RealtimeNumberInput
                    ariaLabel="Tolerance"
                    value={tolerance}
                    min={0}
                    max={255}
                    step={1}
                    disabled={busy}
                    onCommit={(value) => {
                      invalidateOutput();
                      setTolerance(value);
                    }}
                  />
                </div>
                <div className={s.field}>
                  <span className={s.meta}>Edge softness</span>
                  <RealtimeNumberInput
                    ariaLabel="Edge softness"
                    value={softness}
                    min={0}
                    max={255}
                    step={1}
                    disabled={busy}
                    onCommit={(value) => {
                      invalidateOutput();
                      setSoftness(value);
                    }}
                  />
                </div>
                <div className={s.field}>
                  <span className={s.meta}>Remove from</span>
                  <Select
                    aria-label="Remove from"
                    value={connectedToEdges ? 'edges' : 'all'}
                    disabled={busy}
                    onChange={(event) => {
                      invalidateOutput();
                      setConnectedToEdges(event.target.value === 'edges');
                    }}
                  >
                    <option value="edges">Connected to edges</option>
                    <option value="all">All matching pixels</option>
                  </Select>
                </div>
              </div>
            )}
          </>
        )}
        {previewError !== null && <Callout variant="danger">{previewError}</Callout>}
        {error !== null && <Callout variant="danger">{error}</Callout>}
        {progress !== null && (
          <div className={s.field}>
            <progress aria-label="PNG conversion" value={progress} max={files.length} />
            <span role="status">
              {progress === files.length
                ? 'Creating ZIP…'
                : `${String(progress)} / ${String(files.length)} images converted`}
            </span>
          </div>
        )}
        {prepared !== null && (
          <span role="status">
            {saving
              ? 'Saving PNG ZIP…'
              : importing
                ? 'Importing images…'
                : (outputNotice ?? 'PNGs ready.')}
          </span>
        )}
      </div>
    </Modal>
  );
}
