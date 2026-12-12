import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { Download } from 'lucide-react';
import { Button } from '../../ui/Button.js';
import { Callout } from '../../ui/Callout.js';
import { Icon } from '../../ui/Icon.js';
import { Select } from '../../ui/Select.js';
import { ColorPicker } from '../inspector/ColorPopover.js';
import { RealtimeNumberInput } from '../inspector/controls.js';
import { Modal, ModalActions, ModalButton } from '../shell/Modal.js';
import {
  backgroundFrames,
  exportBackgroundFrames,
  readBackgroundFrame,
} from './background-frames.js';
import { keyBackground, type BackgroundKey } from './background-key.js';
import * as s from './RemoveBackgroundsModal.css.js';

const PREVIEW_SIZE = 640;

function paint(canvas: HTMLCanvasElement | null, frame: ImageData): void {
  if (canvas === null) return;
  canvas.width = frame.width;
  canvas.height = frame.height;
  canvas.getContext('2d')?.putImageData(frame, 0, 0);
}

export function RemoveBackgroundsModal({
  initialFiles,
  onClose,
}: {
  initialFiles: readonly File[];
  onClose: () => void;
}): JSX.Element {
  const files = useMemo(() => backgroundFrames(initialFiles), [initialFiles]);
  const skipped = initialFiles.length - files.length;
  const [index, setIndex] = useState(0);
  const [preview, setPreview] = useState<ImageData | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hex, setHex] = useState('#FFFFFF');
  const [tolerance, setTolerance] = useState(18);
  const [softness, setSoftness] = useState(12);
  const [connectedToEdges, setConnectedToEdges] = useState(true);
  const [progress, setProgress] = useState<number | null>(null);
  const [archive, setArchive] = useState<Blob | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const original = useRef<HTMLCanvasElement>(null);
  const result = useRef<HTMLCanvasElement>(null);
  const operation = useRef<AbortController | null>(null);
  const selected = files[index];
  const converting = progress !== null;
  const busy = converting || saving;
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
    void readBackgroundFrame(selected, PREVIEW_SIZE).then(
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
  }, [selected]);

  useLayoutEffect(() => {
    if (preview !== null) paint(original.current, preview);
  }, [preview]);

  useLayoutEffect(() => {
    if (preview === null) return;
    const processed = new ImageData(
      new Uint8ClampedArray(preview.data),
      preview.width,
      preview.height,
    );
    keyBackground(processed.data, processed.width, processed.height, settings);
    paint(result.current, processed);
  }, [preview, settings]);

  useEffect(() => () => operation.current?.abort(), []);

  function invalidateArchive(): void {
    setArchive(null);
    setSaveNotice(null);
    setError(null);
  }

  function selectFrame(next: number): void {
    if (next === index) return;
    setPreview(null);
    setPreviewError(null);
    setIndex(next);
  }

  function changeHex(next: string): void {
    if (busy) return;
    const opaque = next.slice(0, 7);
    if (opaque === hex) return;
    invalidateArchive();
    setHex(opaque);
  }

  function sample(event: MouseEvent<HTMLButtonElement>): void {
    const box = original.current?.getBoundingClientRect();
    if (box === undefined || preview === null || box.width === 0 || box.height === 0) return;
    const x = event.detail === 0 ? 0.5 : (event.clientX - box.left) / box.width;
    const y = event.detail === 0 ? 0.5 : (event.clientY - box.top) / box.height;
    if (x < 0 || x >= 1 || y < 0 || y >= 1) return;
    const offset =
      (Math.floor(y * preview.height) * preview.width + Math.floor(x * preview.width)) * 4;
    if (preview.data[offset + 3] === 0) return;
    const rgb = preview.data.slice(offset, offset + 3);
    changeHex('#' + Array.from(rgb, (channel) => channel.toString(16).padStart(2, '0')).join(''));
  }

  async function prepare(): Promise<void> {
    if (operation.current !== null || files.length === 0) return;
    const controller = new AbortController();
    operation.current = controller;
    invalidateArchive();
    setProgress(0);
    try {
      const prepared = await exportBackgroundFrames(
        files,
        settings,
        setProgress,
        controller.signal,
      );
      if (!controller.signal.aborted) setArchive(prepared);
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
    if (archive === null || saving) return;
    setSaving(true);
    setSaveNotice(null);
    setError(null);
    try {
      const outcome = await window.cg.assets.saveArchive(archive, 'transparent-images.zip');
      if (outcome === null) setSaveNotice('Save cancelled. The PNG ZIP is still ready.');
      if (outcome?.kind === 'saved') setSaveNotice(`Saved ${outcome.filename}.`);
      if (outcome?.kind === 'downloaded') {
        setSaveNotice(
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

  function close(): void {
    if (saving) return;
    operation.current?.abort();
    onClose();
  }

  const footer = (
    <ModalActions>
      <ModalButton
        disabled={saving}
        onClick={converting ? () => operation.current?.abort() : close}
      >
        {converting ? 'Cancel conversion' : 'Close'}
      </ModalButton>
      {archive === null ? (
        <ModalButton
          variant="primary"
          disabled={preview === null || converting}
          onClick={() => void prepare()}
        >
          Prepare PNG ZIP
        </ModalButton>
      ) : (
        <ModalButton variant="primary" disabled={saving} onClick={() => void save()}>
          <Icon icon={Download} size={14} /> Download PNG ZIP
        </ModalButton>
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
            {preview !== null && (
              <div className={s.comparison}>
                <figure className={s.figure}>
                  <figcaption className={s.meta}>
                    Original · click to sample the background
                  </figcaption>
                  <div className={s.frame}>
                    <Button
                      variant="bare"
                      className={s.original}
                      disabled={busy}
                      aria-label="Sample colour from original"
                      onClick={sample}
                    >
                      <canvas className={s.canvas} ref={original} />
                    </Button>
                  </div>
                </figure>
                <figure className={s.figure}>
                  <figcaption className={s.meta}>Transparent preview</figcaption>
                  <div className={s.frame}>
                    <canvas
                      role="img"
                      aria-label="Transparent preview"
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
                    invalidateArchive();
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
                    invalidateArchive();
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
                    invalidateArchive();
                    setConnectedToEdges(event.target.value === 'edges');
                  }}
                >
                  <option value="edges">Connected to edges</option>
                  <option value="all">All matching pixels</option>
                </Select>
              </div>
            </div>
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
        {archive !== null && (
          <span role="status">
            {saving ? 'Saving PNG ZIP…' : (saveNotice ?? 'PNG ZIP ready to save.')}
          </span>
        )}
      </div>
    </Modal>
  );
}
