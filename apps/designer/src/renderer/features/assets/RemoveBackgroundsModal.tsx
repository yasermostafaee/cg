import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import {
  Download,
  Scan,
  SkipBack,
  Square,
  SquareCheck,
  StepBack,
  StepForward,
  X,
  ZoomIn,
  ZoomOut,
  Grid2X2,
  SlidersHorizontal,
} from 'lucide-react';
import { Button } from '../../ui/Button.js';
import { Callout } from '../../ui/Callout.js';
import { Control } from '../../ui/Control.js';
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
import { keyBackground, type BackgroundKey, type BackgroundPalette } from './background-key.js';
import { findImageSequences } from './image-sequence.js';
import { clampCrop, type CropRect } from './video-convert-args.js';
import { cropHandle, cropRect } from './VideoImportModal.css.js';
import * as s from './RemoveBackgroundsModal.css.js';

const PREVIEW_SIZE = 640;
const FULL_CROP: BackgroundCrop = { left: 0, top: 0, width: 1, height: 1 };
const CROP_CORNERS = ['nw', 'ne', 'sw', 'se'] as const;
type CropDragMode = 'move' | (typeof CROP_CORNERS)[number];
type KeyOptions = Omit<BackgroundKey, 'color'>;
interface Swatch {
  id: number;
  hex: string;
  region: BackgroundCrop | null;
  settings: KeyOptions | null;
}

function colourKey({ hex, region, settings }: Swatch): BackgroundPalette['colors'][number] {
  return {
    color: [
      Number.parseInt(hex.slice(1, 3), 16),
      Number.parseInt(hex.slice(3, 5), 16),
      Number.parseInt(hex.slice(5, 7), 16),
    ],
    region,
    ...(settings === null ? {} : { settings }),
  };
}

type BackgroundPreview = Awaited<ReturnType<typeof readBackgroundPreview>> & {
  file: File;
  zoom: number;
};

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
  const [colours, setColours] = useState<Swatch[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const nextId = useRef(0);
  const activeChip = useRef<HTMLButtonElement>(null);
  const colour = colours[activeIndex];
  const hex = colour?.hex ?? null;
  const region = colour?.region ?? null;
  const [editingArea, setEditingArea] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [backdrop, setBackdrop] = useState<string | null>(null);
  const originalFrame = useRef<HTMLDivElement>(null);
  const [sampleOffset, setSampleOffset] = useState<number | null>(null);
  const scopeHintId = useId();
  const [shared, setShared] = useState<KeyOptions>({
    tolerance: 18,
    softness: 12,
    connectedToEdges: false,
  });
  const options = colour?.settings ?? shared;
  const { tolerance, softness, connectedToEdges } = options;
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
    mode: CropDragMode | 'draw';
    clientX: number;
    clientY: number;
    scaleX: number;
    scaleY: number;
    rect: CropRect;
    moved: boolean;
  } | null>(null);
  const samplingPointer = useRef<number | null>(null);
  const selected = files[index];
  const previewPending = preview?.file !== selected || preview?.zoom !== zoom;
  const converting = progress !== null;
  const busy = converting || saving || importing;
  const sampling = pickerOpen && !editingArea && removeMatchingColour && !busy && !previewPending;
  const canUseForVideo = useMemo(
    () =>
      prepared !== null &&
      findImageSequences(prepared.images).sequences.some((seq) => seq.frames.length >= 2),
    [prepared],
  );
  const selection = editingArea ? region : crop;
  const sourceRect =
    preview !== null && (selection !== null || editingArea)
      ? backgroundCropBounds(preview.width, preview.height, selection)
      : null;
  const settings = useMemo<BackgroundPalette | null>(() => {
    if (!removeMatchingColour || colours.length === 0) return null;
    return { ...shared, colors: colours.map(colourKey) };
  }, [removeMatchingColour, colours, shared]);

  useLayoutEffect(() => {
    const chip = activeChip.current;
    const strip = chip?.parentElement;
    if (!chip || !strip) return;
    // Keep the new swatch visible without scrolling the preview out of view.
    const { left, right } = chip.getBoundingClientRect();
    const box = strip.getBoundingClientRect();
    if (left < box.left) strip.scrollLeft += left - box.left;
    else if (right > box.right) strip.scrollLeft += right - box.right;
  }, [colour?.id, removeMatchingColour]);

  // The key operates on the original perimeter. Moving the crop only changes
  // the portion we paint, so it needn't repeat the flood fill.
  const processed = useMemo(() => {
    if (preview === null) return null;
    const { frame } = preview;
    if (settings === null) return frame;
    const keyed = new ImageData(new Uint8ClampedArray(frame.data), frame.width, frame.height);
    keyBackground(keyed.data, keyed.width, keyed.height, settings);
    return keyed;
  }, [preview, settings]);
  // An exact, non-transparent sample can only survive the key if it is enclosed.
  const enclosed =
    removeMatchingColour &&
    connectedToEdges &&
    sampleOffset !== null &&
    processed !== null &&
    processed.data[sampleOffset + 3] !== 0;

  useEffect(() => {
    if (selected === undefined) return;
    let active = true;
    void readBackgroundPreview(selected, PREVIEW_SIZE * zoom).then(
      (frame) => {
        if (active) setPreview({ ...frame, file: selected, zoom });
      },
      (failure: unknown) => {
        if (!active) return;
        setPreview(null);
        setPreviewError(failure instanceof Error ? failure.message : String(failure));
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
    if (processed === null || canvas === null) return;
    const bounds = backgroundCropBounds(processed.width, processed.height, crop);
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
  }, [processed, crop]);

  useEffect(() => () => operation.current?.abort(), []);

  function invalidateOutput(): void {
    setPrepared(null);
    setOutputNotice(null);
    setError(null);
  }

  function selectFrame(next: number): void {
    if (next === index || next < 0 || next >= files.length) return;
    setSampleOffset(null);
    setPreviewError(null);
    setIndex(next);
  }

  function changeZoom(next: number): void {
    if (next === zoom) return;
    setSampleOffset(null);
    setPreviewError(null);
    setZoom(next);
  }

  function applyCrop(next: BackgroundCrop | null): void {
    invalidateOutput();
    setCrop(next);
  }

  function chooseColour(index: number): void {
    setSampleOffset(null);
    setEditingArea(false);
    setPickerOpen(false);
    setActiveIndex(index);
  }

  function updateColour(patch: Partial<Pick<Swatch, 'settings' | 'region' | 'hex'>>): void {
    invalidateOutput();
    setColours((all) =>
      all.map((entry, i) => (i === activeIndex ? { ...entry, ...patch } : entry)),
    );
  }

  function clearColour(): void {
    invalidateOutput();
    setColours(colours.filter((_, i) => i !== activeIndex));
    chooseColour(Math.max(0, Math.min(activeIndex, colours.length - 2)));
  }

  function changeOptions(patch: Partial<KeyOptions>): void {
    const next = { ...options, ...patch };
    if (options === shared) {
      invalidateOutput();
      setShared(next);
    } else updateColour({ settings: next });
  }

  function changeArea(next: BackgroundCrop | null): void {
    setSampleOffset(null);
    updateColour({ region: next });
  }

  function commitPixelRect(next: Partial<CropRect>): void {
    if (previewPending || preview === null || sourceRect === null) return;
    const nextCrop = clampCrop(
      {
        x: sourceRect.left,
        y: sourceRect.top,
        width: sourceRect.width,
        height: sourceRect.height,
        ...next,
      },
      preview.width,
      preview.height,
    );
    const normalized = {
      left: nextCrop.x / preview.width,
      top: nextCrop.y / preview.height,
      width: nextCrop.width / preview.width,
      height: nextCrop.height / preview.height,
    };
    if (editingArea) changeArea(normalized);
    else applyCrop(normalized);
  }

  function beginDrag(event: PointerEvent<HTMLSpanElement>, mode: CropDragMode | 'draw'): void {
    const box = original.current?.getBoundingClientRect();
    if (
      busy ||
      previewPending ||
      preview === null ||
      sourceRect === null ||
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
        x:
          mode === 'draw'
            ? ((event.clientX - box.left) * preview.width) / box.width
            : sourceRect.left,
        y:
          mode === 'draw'
            ? ((event.clientY - box.top) * preview.height) / box.height
            : sourceRect.top,
        width: sourceRect.width,
        height: sourceRect.height,
      },
    };
  }

  function dragSelection(event: PointerEvent<HTMLSpanElement>): void {
    const drag = cropDrag.current;
    if (busy || preview === null || drag === null || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.clientX;
    const dy = event.clientY - drag.clientY;
    if (!drag.moved && Math.hypot(dx, dy) < 2) return;
    drag.moved = true;
    if (drag.mode === 'draw') {
      const { x, y } = drag.rect;
      const endX = Math.min(preview.width, Math.max(0, x + dx * drag.scaleX));
      const endY = Math.min(preview.height, Math.max(0, y + dy * drag.scaleY));
      commitPixelRect({
        x: Math.min(x, endX),
        y: Math.min(y, endY),
        width: Math.abs(x - endX),
        height: Math.abs(y - endY),
      });
      return;
    }
    commitPixelRect(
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

  function changeHex(next: string, offset: number | null = null): void {
    if (busy || !removeMatchingColour) return;
    setSampleOffset(offset);
    const opaque = next.slice(0, 7).toUpperCase();
    // Dragging a picker slider edits the active colour. Only the eyedropper
    // appends samples, even if a matching colour already has its own area.
    if (offset === null && colour !== undefined) {
      if (opaque !== hex) updateColour({ hex: opaque });
      return;
    }
    invalidateOutput();
    setActiveIndex(colours.length);
    setColours([...colours, { id: nextId.current++, hex: opaque, region: null, settings: null }]);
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
    if (!sampling || preview === null || x < 0 || x >= 1 || y < 0 || y >= 1) return;
    const { frame } = preview;
    const offset = (Math.floor(y * frame.height) * frame.width + Math.floor(x * frame.width)) * 4;
    if (frame.data[offset + 3] === 0) return;
    const rgb = frame.data.slice(offset, offset + 3);
    changeHex(
      '#' + Array.from(rgb, (channel) => channel.toString(16).padStart(2, '0')).join(''),
      offset,
    );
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
    setPickerOpen(false);
    setEditingArea(false);
    operation.current = controller;
    invalidateOutput();
    setProgress(0);
    try {
      const output = await exportBackgroundFrames(
        files,
        settings,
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
          disabled={previewPending || converting || (!removeMatchingColour && crop === null)}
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
      title="Crop or remove backgrounds"
      width="min(900px, 94vw)"
      maxHeight="96vh"
      onClose={close}
      footer={footer}
    >
      <div className={s.body}>
        {skipped > 0 && <span className={s.meta}>{String(skipped)} unsupported files skipped</span>}
        {selected !== undefined && (
          <>
            <div className={s.framePicker}>
              <label className={s.frameSelect}>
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
                <span className={s.position} aria-live="polite">
                  {index + 1} / {files.length}
                </span>
                <div className={s.actions} role="group" aria-label="Frame navigation">
                  {(
                    [
                      ['First frame', SkipBack, 0],
                      ['Previous frame', StepBack, index - 1],
                      ['Next frame', StepForward, index + 1],
                    ] as const
                  ).map(([label, icon, target]) => (
                    <Control
                      key={label}
                      variant="secondary"
                      aria-label={label}
                      title={label}
                      disabled={busy || target === index || target < 0 || target >= files.length}
                      onClick={() => selectFrame(target)}
                    >
                      <Icon icon={icon} size={16} />
                    </Control>
                  ))}
                </div>
              </div>
              <div className={s.field}>
                <span className={s.meta}>Original zoom</span>
                <div className={s.actions} role="group" aria-label="Zoom">
                  <Control
                    variant="secondary"
                    aria-label="Zoom out"
                    title="Zoom out"
                    disabled={busy || zoom === 1}
                    onClick={() => changeZoom(zoom / 2)}
                  >
                    <Icon icon={ZoomOut} size={16} />
                  </Control>
                  <span className={s.zoomLevel} aria-live="polite">
                    {zoom === 1 ? 'Fit' : String(zoom) + '×'}
                  </span>
                  <Control
                    variant="secondary"
                    aria-label="Zoom in"
                    title="Zoom in"
                    disabled={busy || zoom === 4}
                    onClick={() => changeZoom(zoom * 2)}
                  >
                    <Icon icon={ZoomIn} size={16} />
                  </Control>
                </div>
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
                    setPickerOpen(false);
                    setEditingArea(false);
                    setRemoveMatchingColour(event.target.checked);
                  }}
                />
                Remove matching colour
              </label>
              <label className={s.toggle}>
                <input
                  type="checkbox"
                  checked={crop !== null}
                  disabled={busy || previewPending}
                  onChange={(event) => {
                    setEditingArea(false);
                    applyCrop(event.target.checked ? FULL_CROP : null);
                  }}
                />
                Crop
              </label>
            </div>
            {preview !== null && (
              <div className={s.comparison} aria-busy={previewPending}>
                <figure className={s.figure}>
                  <figcaption className={s.caption}>
                    {editingArea
                      ? 'Original · drag to mark the colour area'
                      : sampling
                        ? 'Original · click to add colours'
                        : 'Original'}
                  </figcaption>
                  <div className={s.frame} data-testid="original-preview-frame" ref={originalFrame}>
                    <div className={s.sourceScroll}>
                      <Button
                        variant="bare"
                        className={preview.zoom === 1 ? s.original : s.zoomedOriginal}
                        disabled={
                          busy || previewPending || (!removeMatchingColour && crop === null)
                        }
                        aria-label="Original image"
                        data-sampling={sampling || editingArea || undefined}
                        tabIndex={sampling ? 0 : -1}
                        onPointerDownCapture={(event) => {
                          if (sampling && event.isPrimary && event.button === 0) {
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
                          onPointerDown={
                            editingArea ? (event) => beginDrag(event, 'draw') : undefined
                          }
                          onPointerMove={dragSelection}
                          style={{
                            width:
                              'min(' +
                              String(100 * preview.zoom) +
                              'cqw, ' +
                              String(Math.min(PREVIEW_SIZE, preview.width) * preview.zoom) +
                              'px, ' +
                              String((100 * preview.zoom * preview.width) / preview.height) +
                              'cqh)',
                          }}
                        >
                          <canvas className={s.originalCanvas} ref={original} />
                          {removeMatchingColour && !editingArea && region !== null && (
                            <span
                              className={s.areaOutline}
                              style={{
                                left: String(region.left * 100) + '%',
                                top: String(region.top * 100) + '%',
                                width: String(region.width * 100) + '%',
                                height: String(region.height * 100) + '%',
                              }}
                            />
                          )}
                          {selection !== null && (
                            <span
                              className={editingArea ? s.areaRect : cropRect}
                              data-testid={editingArea ? 'colour-area-rect' : 'image-crop-rect'}
                              style={{
                                cursor: sampling ? 'crosshair' : undefined,
                                left: String(selection.left * 100) + '%',
                                top: String(selection.top * 100) + '%',
                                width: String(selection.width * 100) + '%',
                                height: String(selection.height * 100) + '%',
                              }}
                              onPointerDown={(event) => beginDrag(event, 'move')}
                            >
                              {CROP_CORNERS.map((corner) => (
                                <span
                                  key={corner}
                                  className={editingArea ? s.areaHandle : cropHandle}
                                  data-testid={
                                    (editingArea ? 'colour-area-handle-' : 'image-crop-handle-') +
                                    corner
                                  }
                                  style={{
                                    left: corner.includes('w') ? 0 : '100%',
                                    top: corner.includes('n') ? 0 : '100%',
                                    cursor:
                                      corner === 'nw' || corner === 'se'
                                        ? 'nwse-resize'
                                        : 'nesw-resize',
                                  }}
                                  onPointerDown={(event) => beginDrag(event, corner)}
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
                  <figcaption className={s.caption}>
                    {removeMatchingColour ? 'Transparent preview' : 'Cropped preview'}
                    <div className={s.actions}>
                      <span>Background</span>
                      <ColorPicker
                        ariaLabel="Preview background colour"
                        rgbOnly
                        value={backdrop}
                        size={18}
                        onChange={setBackdrop}
                      />
                      <Control
                        size="sm"
                        title="Checkerboard"
                        aria-label="Checkerboard"
                        aria-pressed={backdrop === null}
                        selected={backdrop === null}
                        onClick={() => setBackdrop(null)}
                      >
                        <Icon icon={Grid2X2} size={15} />
                      </Control>
                    </div>
                  </figcaption>
                  <div
                    className={s.frame}
                    data-testid="result-preview-frame"
                    style={
                      backdrop === null
                        ? undefined
                        : { backgroundImage: 'none', backgroundColor: backdrop }
                    }
                  >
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
            {preview !== null && sourceRect !== null && (
              <div className={s.cropFields}>
                {(
                  [
                    ['X', 'x', sourceRect.left, 0, preview.width - 1],
                    ['Y', 'y', sourceRect.top, 0, preview.height - 1],
                    ['W', 'width', sourceRect.width, 1, preview.width],
                    ['H', 'height', sourceRect.height, 1, preview.height],
                  ] as const
                ).map(([label, key, value, min, max]) => (
                  <Fragment key={key}>
                    <span className={editingArea ? s.enclosed : s.meta}>
                      {editingArea ? 'Area ' : ''}
                      {label} · px
                    </span>
                    <RealtimeNumberInput
                      ariaLabel={(editingArea ? 'Area ' : 'Crop ') + label}
                      value={value}
                      min={min}
                      max={max}
                      step={1}
                      disabled={busy || previewPending}
                      onCommit={(next) => commitPixelRect({ [key]: next })}
                    />
                  </Fragment>
                ))}
                <div className={s.resetCrop}>
                  {editingArea ? (
                    <Button disabled={busy} onClick={() => changeArea(null)}>
                      Reset area
                    </Button>
                  ) : (
                    <Button disabled={busy} onClick={() => applyCrop(FULL_CROP)}>
                      Reset crop
                    </Button>
                  )}
                </div>
              </div>
            )}
            {removeMatchingColour && (
              <div className={s.colourSettings}>
                <div className={s.paletteRow}>
                  <div className={s.swatches} role="group" aria-label="Selected colours">
                    {colours.length === 0 && (
                      <span className={s.meta}>Pick colours with the eyedropper</span>
                    )}
                    {colours.map((entry, i) => {
                      const label = 'Colour ' + String(i + 1) + ' ' + entry.hex;
                      return (
                        <Button
                          key={entry.id}
                          ref={activeIndex === i ? activeChip : undefined}
                          size="sm"
                          aria-label={label}
                          aria-pressed={i === activeIndex}
                          selected={i === activeIndex}
                          title={
                            label +
                            (entry.region ? ' · Limited area' : ' · Entire image') +
                            (entry.settings ? ' · Custom settings' : ' · Shared settings')
                          }
                          disabled={busy}
                          onClick={() => chooseColour(i)}
                        >
                          <span className={s.colourDot} style={{ backgroundColor: entry.hex }} />
                          {i + 1}
                          {entry.region && <Icon icon={Scan} size={12} />}
                          {entry.settings && <Icon icon={SlidersHorizontal} size={12} />}
                        </Button>
                      );
                    })}
                  </div>
                  <div className={s.actions}>
                    <Button
                      size="sm"
                      disabled={busy || previewPending || colour === undefined}
                      selected={editingArea}
                      aria-pressed={editingArea}
                      onClick={() => {
                        setPickerOpen(false);
                        setEditingArea(!editingArea);
                      }}
                    >
                      <Icon icon={Scan} size={14} />
                      {editingArea
                        ? 'Done editing area'
                        : region === null
                          ? 'Limit to area'
                          : 'Edit area'}
                    </Button>
                    {region !== null && !editingArea && (
                      <Button size="sm" disabled={busy} onClick={() => changeArea(null)}>
                        Entire image
                      </Button>
                    )}
                    <Button
                      size="sm"
                      role="checkbox"
                      aria-checked={options !== shared}
                      selected={options !== shared}
                      disabled={busy || colour === undefined}
                      title="Use separate tolerance, edge softness and removal scope for this colour"
                      onClick={() =>
                        updateColour({ settings: options === shared ? { ...shared } : null })
                      }
                    >
                      <Icon icon={options === shared ? Square : SquareCheck} size={14} />
                      Custom settings
                    </Button>
                  </div>
                </div>
                <div className={s.fields}>
                  <div className={s.field}>
                    <span className={s.meta}>Background colour</span>
                    <div className={s.actions}>
                      <ColorPicker
                        value={hex}
                        rgbOnly
                        disabled={busy || previewPending}
                        eyedropper={{
                          source: originalFrame,
                          open: pickerOpen,
                          onOpenChange: (open) => {
                            if (open) setEditingArea(false);
                            setPickerOpen(open);
                          },
                        }}
                        ariaLabel="Background colour"
                        size={24}
                        onChange={changeHex}
                      />
                      <bdi>{hex ?? 'None'}</bdi>
                      {hex !== null && (
                        <Control
                          size="sm"
                          aria-label="Clear background colour"
                          title="Clear background colour"
                          disabled={busy}
                          onClick={clearColour}
                        >
                          <Icon icon={X} size={14} />
                        </Control>
                      )}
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
                      onCommit={(value) => changeOptions({ tolerance: value })}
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
                      onCommit={(value) => changeOptions({ softness: value })}
                    />
                  </div>
                  <div className={s.field}>
                    <span className={s.meta}>Remove from</span>
                    <Select
                      aria-label="Remove from"
                      aria-describedby={scopeHintId}
                      value={connectedToEdges ? 'edges' : 'all'}
                      disabled={busy}
                      onChange={(event) =>
                        changeOptions({ connectedToEdges: event.target.value === 'edges' })
                      }
                    >
                      <option value="edges">Connected to edges</option>
                      <option value="all">All matching pixels</option>
                    </Select>
                  </div>
                </div>
                <div className={s.scopeHint}>
                  <span
                    id={scopeHintId}
                    aria-live="polite"
                    className={enclosed ? s.enclosed : s.meta}
                  >
                    {enclosed
                      ? 'This sample is enclosed and will stay visible.'
                      : region !== null
                        ? connectedToEdges
                          ? 'Within the marked area, only matches connected to the original image edges.'
                          : 'All matching pixels within the marked area.'
                        : connectedToEdges
                          ? 'Only matching areas connected to the original image edges.'
                          : 'Matching colours anywhere in the image, including enclosed areas.'}
                  </span>
                  {enclosed && (
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => changeOptions({ connectedToEdges: false })}
                    >
                      Use all matching pixels
                    </Button>
                  )}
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
