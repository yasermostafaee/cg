import { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid, List, Plus } from 'lucide-react';
import type { AssetMeta } from '@cg/shared-ipc';
import type { Element } from '@cg/shared-schema';
import { importLottie } from '@cg/lottie-bridge';
import { designerStore, useDesignerSelector } from '../../state/store.js';
import { AssetThumb } from './AssetThumb.js';
import { ImportingThumb } from './ImportingThumb.js';
import { useImportPending } from './useImportPending.js';
import { partitionSupported, skippedFilesMessage } from '../../../shared/asset-types.js';
import { emitAssetRemoved, useAssets } from './useAssets.js';
import { hiddenUpcomingPosterAssetIds } from './upcoming-poster-assets.js';
import { clearAll as clearAllAssetUrls, revoke as revokeAssetUrl } from './assetUrlCache.js';
import { clearAll as clearAllLottieAssets } from './lottieAssetCache.js';
import { Modal, ModalButton } from '../shell/Modal.js';
import { VideoImportModal, loadConverter } from './VideoImportModal.js';
import { wavStats } from './wav-stats.js';
import { loudnessInfo, measureLoudness } from './loudness.js';
import { ImageSequenceImportModal } from './ImageSequenceImportModal.js';
import { RemoveBackgroundsModal } from './RemoveBackgroundsModal.js';
import { SEQUENCE_ACCEPT } from './image-sequence.js';
import {
  isImageSequence,
  type ImageSequenceSource,
  type VideoSource,
} from './video-convert-args.js';
import {
  unsupportedVideoSelectionMessage,
  VIDEO_ACCEPTED_CONTAINERS,
  VIDEO_FORMATS_OPAQUE,
  VIDEO_FORMATS_SUMMARY,
  VIDEO_FORMATS_WITH_ALPHA,
} from './video-import-policy.js';
import { fitVideoElement } from '../../state/element-defaults.js';
import { guardedAddVideo } from '../addGuard/duration-guard.js';
import { cx } from '../../cx.js';
import { Button } from '../../ui/Button.js';
import { Control } from '../../ui/Control.js';
import { Icon } from '../../ui/Icon.js';
import { InfoTip } from '../inspector/InfoTip.js';
import * as s from './ProjectAssetsPanel.css.js';

/**
 * Module-level FontFace registry. The assets panel registers a
 * `@font-face` for every imported font asset and keeps the handle so
 * the right-click delete flow can `document.fonts.delete(face)` without
 * a page reload.
 */
const fontFaces = new Map<string, FontFace>();

/** Persisted grid/list preference for the assets panel. */
const ASSET_VIEW_KEY = 'cg.designer.assetsView';

/**
 * D-011 — left-side Project Assets panel. Title + add menu (image / font)
 * on top, a search box, and a grid of asset thumbnails below. Image
 * thumbnails are draggable onto the canvas; font assets register a CSS
 * `@font-face` and surface in the Text inspector's font dropdown.
 *
 * Right-clicking a thumbnail opens a small context menu with a Delete
 * action that warns about in-scene usages before removing the asset.
 */
export function ProjectAssetsPanel(): JSX.Element {
  const assets = useAssets();
  const scene = useDesignerSelector((s) => s.scene);
  // D-067 — pending import count drives the in-grid loading tile(s).
  const { pending: importing, begin } = useImportPending();
  const [query, setQuery] = useState('');
  const [addMenu, setAddMenu] = useState<{ x: number; y: number } | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ asset: AssetMeta; x: number; y: number } | null>(null);
  const [confirm, setConfirm] = useState<{
    asset: AssetMeta;
    fontUses: number;
    imageUses: number;
    lottieUses: number;
    videoUses: number;
    audioUses: number;
  } | null>(null);
  // D-128 — a picked video file (or, D-164, a chosen image sequence) awaiting the crop/convert modal.
  const [videoImport, setVideoImport] = useState<VideoSource | null>(null);
  // An empty selection opens the shared image-sequence step before either picker runs.
  const [sequenceFiles, setSequenceFiles] = useState<readonly File[] | null>(null);
  const [showBackgroundRemoval, setShowBackgroundRemoval] = useState(false);
  const addBtnRef = useRef<HTMLButtonElement | null>(null);
  const [assetView, setAssetView] = useState<'grid' | 'list'>(() =>
    typeof localStorage !== 'undefined' && localStorage.getItem(ASSET_VIEW_KEY) === 'list'
      ? 'list'
      : 'grid',
  );
  function changeAssetView(next: 'grid' | 'list'): void {
    setAssetView(next);
    try {
      localStorage.setItem(ASSET_VIEW_KEY, next);
    } catch {
      /* storage unavailable (private mode) — keep the choice in memory only */
    }
  }

  // Register `@font-face` for every imported font so the thumbnail
  // sample text — and the iframe preview, and the Text inspector — can
  // render them. The renderer document is the source of truth; the
  // iframe inherits styles via a separate registration in the runtime.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const asset of assets) {
        if (asset.kind !== 'font' || fontFaces.has(asset.assetId)) continue;
        const url = await window.cg.assets.url(asset.assetId);
        if (cancelled || url === null) continue;
        try {
          // Fetch the bytes ourselves and feed an ArrayBuffer to
          // FontFace. Going through `url(blob:…)` triggered the
          // Chromium "Slow network is detected. Fallback font will be
          // used while loading" intervention even for trivially local
          // blob URLs — the operator briefly saw the wrong font on
          // every project open. ArrayBuffer skips the network heuristic
          // entirely.
          const buffer = await (await fetch(url)).arrayBuffer();
          if (cancelled) continue;
          const family = `asset-${asset.assetId}`;
          const face = new FontFace(family, buffer);
          await face.load();
          if (cancelled) continue;
          (document as Document & { fonts: FontFaceSet }).fonts.add(face);
          fontFaces.set(asset.assetId, face);
          // Persist the font in `scene.fonts` so the Text inspector
          // dropdown lists it.
          designerStore.addSceneFont({
            family,
            displayName: stripExt(asset.filename),
            assetId: asset.assetId,
          });
        } catch {
          /* failed to load — silently skip; future PRD covers errors */
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [assets]);

  // Project switch — drop the previous project's font faces from
  // `document.fonts` and clear the renderer-side blob URL cache so the
  // canvas / iframe don't accidentally paint stale images. The next
  // `assets` change (driven by the new project's list) will register
  // fresh faces and re-prime URLs.
  useEffect(() => {
    const off = window.cg.assets.onCleared(() => {
      const docFonts = (document as Document & { fonts: FontFaceSet }).fonts;
      for (const face of fontFaces.values()) docFonts.delete(face);
      fontFaces.clear();
      clearAllAssetUrls();
      clearAllLottieAssets();
    });
    return off;
  }, []);

  useEffect(() => {
    if (addMenu === null && ctxMenu === null) return;
    function close(): void {
      setAddMenu(null);
      setCtxMenu(null);
    }
    function onKey(e: KeyboardEvent): void {
      if (e.key === 'Escape') close();
    }
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [addMenu, ctxMenu]);

  const hiddenPosters = useMemo(() => hiddenUpcomingPosterAssetIds(assets, scene), [assets, scene]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter(
      (asset) => !hiddenPosters.has(asset.assetId) && asset.filename.toLowerCase().includes(q),
    );
  }, [assets, hiddenPosters, query]);

  async function importKind(kind: 'image' | 'font' | 'lottie'): Promise<void> {
    setAddMenu(null);
    const files = await window.cg.assets.pick(kind);
    if (files.length === 0) return; // cancelled — no tiles shown
    // B-021 — `accept` is a bypassable hint, so validate the SELECTION against the
    // chosen kind: reject the wrong type (e.g. a pdf/mp3 picked into Image…, or a
    // non-font into Font…) BEFORE store so it never becomes a broken tile, and report
    // it in a non-blocking notice. Valid files of the chosen kind still import.
    const { valid, rejected } = partitionSupported(kind, files);
    if (rejected.length > 0) {
      designerStore.showNotice(skippedFilesMessage(rejected.map((file) => file.name)));
    }
    if (valid.length === 0) return; // every pick was unsupported — only the notice
    // D-125 — a Lottie must additionally pass the allowlist validator BEFORE it
    // becomes an asset (3D / expressions / effects / audio are rejected, and
    // malformed JSON is skipped with a notice). Image/font take no extra step.
    const toStore = kind === 'lottie' ? await validateLottieFiles(valid) : valid;
    await storeProjectAssets(kind, toStore);
  }

  async function storeProjectAssets(
    kind: 'image' | 'font' | 'lottie',
    files: readonly File[],
  ): Promise<string[]> {
    // One loading tile per file we will store (shown only after a real selection).
    // Import in REVERSE selection order so the prepend (newest on top) lands the batch
    // in selection order; each file is independent — a failure clears only its own tile
    // and the rest still import.
    const items = files.map((file) => ({ file, end: begin() }));
    const failed: string[] = [];
    for (const { file, end } of items.reverse()) {
      try {
        await window.cg.assets.store(file, kind);
      } catch {
        failed.push(file.name);
      } finally {
        end();
      }
    }
    return failed.reverse();
  }

  /**
   * D-128 — video import: pick → the crop/convert modal (VideoImportModal) →
   * `storeBytes` of the converted WebM. One clip at a time — the modal is a
   * per-clip surface (crop + progress), unlike the batch image/font path. Video
   * is a per-PROJECT asset ONLY, never a device-level library entry (the
   * converted WebM is conformed to THIS project's frame rate, so it is not
   * portable the way a library resource must be).
   */
  async function importVideo(): Promise<void> {
    setAddMenu(null);
    const files = await window.cg.assets.pick('video');
    if (files.length === 0) return; // cancelled
    const { valid, rejected } = partitionSupported('video', files);
    if (rejected.length > 0) {
      designerStore.showNotice(unsupportedVideoSelectionMessage(rejected.map((file) => file.name)));
    }
    const first = valid[0];
    if (first === undefined) return;
    if (valid.length > 1) {
      designerStore.showNotice('Video clips import one at a time — taking the first selection.');
    }
    setVideoImport(first);
  }

  /**
   * 🔴 D-165 — SOUNDS import as a batch, like images: each picked file (WAV, MP3, OGG, M4A, …) is
   * converted by the in-app converter to the ONE stored form — a 48 kHz stereo 16-bit WAV — and
   * measured from those bytes (length, peak dBFS — and, `RUN-NEXT-VERSION-02` Q10, loudness and true
   * peak); a loading tile per file meanwhile. Nothing is normalised here: the Sound section OFFERS it
   * per sound. A file that does not convert is skipped and named in one notice; the others still
   * import. The sound is placed by dragging its tile onto the canvas.
   */
  async function importAudio(): Promise<void> {
    setAddMenu(null);
    const files = await window.cg.assets.pick('audio');
    if (files.length === 0) return; // cancelled
    const { valid, rejected } = partitionSupported('audio', files);
    if (rejected.length > 0) {
      designerStore.showNotice(skippedFilesMessage(rejected.map((file) => file.name)));
    }
    if (valid.length === 0) return;
    const items = valid.map((file) => ({ file, end: begin() }));
    const failed: string[] = [];
    let conv: Awaited<ReturnType<typeof loadConverter>>;
    try {
      conv = await loadConverter();
    } catch {
      for (const { end } of items) end();
      designerStore.showNotice('The sound converter could not be loaded. Try the import again.');
      return;
    }
    for (const { file, end } of [...items].reverse()) {
      try {
        const converted = await conv.convertAudioToWav(file);
        const stats = converted.ok ? wavStats(converted.bytes) : null;
        if (!converted.ok || stats === null || !(stats.durationMs > 0)) {
          failed.push(file.name);
          continue;
        }
        await window.cg.assets.storeBytes({
          bytes: converted.bytes,
          filename: `${stripExt(file.name)}.wav`,
          kind: 'audio',
          audio: {
            sourceFilename: file.name,
            durationMs: stats.durationMs,
            peakDbfs: stats.peakDbfs,
            sampleRate: stats.sampleRate,
            channels: stats.channels,
            ...loudnessInfo(measureLoudness(converted.bytes)),
          },
        });
      } catch {
        failed.push(file.name);
      } finally {
        end();
      }
    }
    if (failed.length > 0) {
      designerStore.showNotice(`Could not be read as sound: ${failed.join(', ')}`);
    }
  }

  async function pickSequenceFiles(folder: boolean): Promise<boolean> {
    const files = await window.cg.assets.pick(
      undefined,
      folder ? { folder: true } : { accept: SEQUENCE_ACCEPT },
    );
    if (files.length === 0) return false;
    setSequenceFiles(files);
    return true;
  }

  /**
   * D-125 — validate each picked `.json` through the lottie-bridge allowlist before
   * it is stored. A file that isn't valid JSON, or whose animation uses an
   * unsupported feature (3D / expressions / effects / audio), is skipped with a
   * readable notice built from the first rejection; only passing files are returned.
   */
  async function validateLottieFiles(files: readonly File[]): Promise<File[]> {
    const ok: File[] = [];
    for (const file of files) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(await file.text());
      } catch {
        designerStore.showNotice(`“${file.name}” is not valid JSON — skipped.`);
        continue;
      }
      const result = importLottie(parsed);
      if (!result.ok) {
        const reason = result.rejected[0]?.message ?? 'unsupported Lottie features';
        designerStore.showNotice(`“${file.name}” can’t be imported: ${reason}`);
        continue;
      }
      ok.push(file);
    }
    return ok;
  }

  function openContextMenu(asset: AssetMeta, x: number, y: number): void {
    setAddMenu(null);
    setCtxMenu({ asset, x, y });
  }

  function openDeleteConfirm(asset: AssetMeta): void {
    setCtxMenu(null);
    const { fontUses, imageUses, lottieUses, videoUses, audioUses } = countUsages(
      asset,
      scene?.layers ?? [],
    );
    setConfirm({ asset, fontUses, imageUses, lottieUses, videoUses, audioUses });
  }

  async function runDelete(asset: AssetMeta): Promise<void> {
    setConfirm(null);
    // 1. Cascade through the scene first so the canvas / timeline /
    //    inspector all stop referencing the asset on the same render.
    designerStore.removeAssetFromScene(asset.assetId);
    // 2. Unregister the @font-face (no-op for image assets).
    const face = fontFaces.get(asset.assetId);
    if (face !== undefined) {
      (document as Document & { fonts: FontFaceSet }).fonts.delete(face);
      fontFaces.delete(asset.assetId);
    }
    // 3. Drop the cached blob URL so the bytes can be released.
    revokeAssetUrl(asset.assetId);
    // 4. Persist the removal in the workspace.
    try {
      await window.cg.assets.remove({ assetId: asset.assetId });
    } catch {
      /* index already gone — ignore */
    }
    // 5. Tell live `useAssets` subscribers (the panel itself) to drop
    //    the row.
    emitAssetRemoved(asset.assetId);
  }

  return (
    <aside className={s.panel} aria-label="Project assets">
      <div className={s.header}>
        <span className={s.title}>Project Assets</span>
        <Control
          variant="bare"
          className={s.iconButton}
          aria-label={assetView === 'grid' ? 'Switch to list view' : 'Switch to grid view'}
          title={assetView === 'grid' ? 'List view' : 'Grid view'}
          aria-pressed={assetView === 'list'}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => changeAssetView(assetView === 'grid' ? 'list' : 'grid')}
        >
          {assetView === 'grid' ? (
            <Icon icon={List} size={14} />
          ) : (
            <Icon icon={LayoutGrid} size={14} />
          )}
        </Control>
        <Control
          ref={addBtnRef}
          variant="bare"
          className={s.iconButton}
          aria-label="Add asset"
          title="Add asset"
          onPointerDown={(e) => {
            e.stopPropagation();
            const r = e.currentTarget.getBoundingClientRect();
            setAddMenu({ x: r.left, y: r.bottom + 4 });
          }}
        >
          <Icon icon={Plus} size={16} />
        </Control>
      </div>
      <div className={s.searchWrap}>
        <input
          className={s.search}
          type="search"
          placeholder="Search…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search assets"
        />
      </div>
      {visible.length === 0 && importing === 0 ? (
        <div className={s.emptyWrap} data-role="assets-grid">
          <p className={s.empty}>
            No assets yet.
            <br />
            Click + to add an image or font.
          </p>
        </div>
      ) : (
        <div className={assetView === 'list' ? s.list : s.grid} data-role="assets-grid">
          {Array.from({ length: importing }, (_, i) => (
            <ImportingThumb key={`importing-${String(i)}`} layout={assetView} />
          ))}
          {visible.map((a) => (
            <AssetThumb
              key={a.assetId}
              asset={a}
              layout={assetView}
              onContextMenu={openContextMenu}
            />
          ))}
        </div>
      )}
      {addMenu !== null && (
        <div
          className={s.menu}
          style={{ left: addMenu.x, top: addMenu.y }}
          role="menu"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <Button
            variant="bare"
            role="menuitem"
            className={s.menuItem}
            onClick={() => void importKind('image')}
          >
            Image…
          </Button>
          <Button
            variant="bare"
            role="menuitem"
            className={s.menuItem}
            onClick={() => void importKind('font')}
          >
            Font…
          </Button>
          <div className={s.videoMenuRow}>
            <Button
              variant="bare"
              role="menuitem"
              className={cx(s.menuItem, s.videoMenuButton)}
              onClick={() => void importVideo()}
            >
              <span>Video…</span>
              <span className={s.menuHint}>{VIDEO_FORMATS_SUMMARY}</span>
            </Button>
            <InfoTip title="Video import formats" ariaLabel="Video import formats">
              <p>
                <strong>Recommended with transparency</strong>
                <br />
                {VIDEO_FORMATS_WITH_ALPHA}.
              </p>
              <p>
                <strong>Recommended without transparency</strong>
                <br />
                {VIDEO_FORMATS_OPAQUE}.
              </p>
              <p>
                <strong>File extensions you can select</strong>
                <br />
                {VIDEO_ACCEPTED_CONTAINERS}. Designer checks the codec before conversion.
              </p>
              <p>
                For numbered images, use <strong>Image sequence…</strong>. Video imports without
                audio.
              </p>
            </InfoTip>
          </div>
          <Button
            variant="bare"
            role="menuitem"
            className={s.menuItem}
            onClick={() => {
              setAddMenu(null);
              setSequenceFiles([]);
            }}
          >
            Image sequence…
          </Button>
          <Button
            variant="bare"
            role="menuitem"
            className={s.menuItem}
            onClick={() => void importAudio()}
          >
            Audio…
          </Button>
          <Button
            variant="bare"
            role="menuitem"
            className={s.menuItem}
            onClick={() => void importKind('lottie')}
          >
            Lottie…
          </Button>
        </div>
      )}
      {sequenceFiles !== null && (
        <ImageSequenceImportModal
          files={sequenceFiles}
          onPick={pickSequenceFiles}
          onRemoveBackgrounds={() => setShowBackgroundRemoval(true)}
          onClose={() => setSequenceFiles(null)}
          onContinue={(source) => {
            setSequenceFiles(null);
            setVideoImport(source);
          }}
        />
      )}
      {videoImport !== null && (
        <VideoImportModal
          file={videoImport}
          onClose={() => setVideoImport(null)}
          onDone={(result) => {
            setVideoImport(null);
            placeVideoElement(
              result,
              scene,
              isImageSequence(videoImport) ? videoImport.hold : undefined,
            );
          }}
        />
      )}
      {showBackgroundRemoval && sequenceFiles !== null && (
        <RemoveBackgroundsModal
          initialFiles={sequenceFiles}
          onImportImages={(files) => storeProjectAssets('image', files)}
          onUseForVideo={(files) => {
            setSequenceFiles(files);
            setShowBackgroundRemoval(false);
          }}
          onClose={() => setShowBackgroundRemoval(false)}
        />
      )}
      {ctxMenu !== null && (
        <div
          className={s.menu}
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          role="menu"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <Button
            variant="bare"
            role="menuitem"
            className={cx(s.menuItem, s.menuItemDanger)}
            onClick={() => openDeleteConfirm(ctxMenu.asset)}
          >
            Delete asset
          </Button>
        </div>
      )}
      {confirm !== null && (
        <DeleteConfirmDialog
          asset={confirm.asset}
          fontUses={confirm.fontUses}
          imageUses={confirm.imageUses}
          lottieUses={confirm.lottieUses}
          videoUses={confirm.videoUses}
          audioUses={confirm.audioUses}
          onCancel={() => setConfirm(null)}
          onConfirm={() => void runDelete(confirm.asset)}
        />
      )}
    </aside>
  );
}

function stripExt(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot === -1 ? filename : filename.slice(0, dot);
}

/**
 * Count how many in-scene elements reference the asset. For a font
 * asset we count text elements whose `font.family` matches the
 * `asset-<assetId>` family that the panel registered; for an image
 * asset we count `<image>` elements bound to the assetId. Containers
 * are recursed.
 */
function countUsages(
  asset: AssetMeta,
  layers: readonly { children: readonly Element[] }[],
): {
  fontUses: number;
  imageUses: number;
  lottieUses: number;
  videoUses: number;
  audioUses: number;
} {
  let fontUses = 0;
  let imageUses = 0;
  let lottieUses = 0;
  let videoUses = 0;
  let audioUses = 0;
  const family = `asset-${asset.assetId}`;

  function walk(children: readonly Element[]): void {
    for (const el of children) {
      if (el.type === 'text' && el.font.family === family) fontUses += 1;
      else if (el.type === 'image' && el.assetId === asset.assetId) imageUses += 1;
      else if (el.type === 'lottie' && el.assetId === asset.assetId) lottieUses += 1;
      else if (el.type === 'video' && el.assetId === asset.assetId) videoUses += 1;
      else if (el.type === 'audio' && el.assetId === asset.assetId) audioUses += 1;
      else if (el.type === 'container') walk(el.children);
    }
  }
  for (const layer of layers) walk(layer.children);
  return { fontUses, imageUses, lottieUses, videoUses, audioUses };
}

/**
 * D-128 — place a freshly-imported clip as a `video` element at the scene
 * centre, sized to the stored clip (post-crop), scaled down to fit when larger
 * than the frame. The drag-from-assets drop is the other entry point to the
 * same element (CanvasOverlay) — BOTH go through {@link fitVideoElement} so the
 * two paths produce an identical element for the same asset.
 *
 * 🔴 `B-342` — CENTRED means the BOX's centre: `position` is the element's
 * top-left, and handing it the scene centre put a full-frame clip's top-left
 * there, three quarters of it off the frame (measured on air, `D-164` §0.4: a
 * 1920×1080 sequence drew at left 960, top 540). The fitted size is known only
 * after the fit, so the box is fitted first and then centred.
 */
export function placeVideoElement(
  result: { asset: AssetMeta; durationMs: number; width: number; height: number },
  scene: { resolution: { width: number; height: number } } | null,
  hold?: ImageSequenceSource['hold'],
): void {
  const res = scene?.resolution ?? { width: 1920, height: 1080 };
  const id = `el-${String(Date.now())}`;
  const fitted = fitVideoElement({
    id,
    x: 0,
    y: 0,
    assetId: result.asset.assetId,
    durationMs: result.durationMs,
    sourceWidth: result.width,
    sourceHeight: result.height,
    resolution: res,
  });
  const { w, h } = fitted.transform.size;
  // D-151 — through the add-time duration guard (door V1/V2): a clip longer than the host
  // prompts unless the sequence step already selected Extend. The guard commits via
  // `addElement`, which also selects — the old trailing `setSelection` would have selected an
  // id that a deferred or cancelled add never inserts.
  guardedAddVideo(
    {
      ...fitted,
      transform: {
        ...fitted.transform,
        position: { x: Math.round((res.width - w) / 2), y: Math.round((res.height - h) / 2) },
      },
    },
    hold,
  );
}

function DeleteConfirmDialog({
  asset,
  fontUses,
  imageUses,
  lottieUses,
  videoUses,
  audioUses,
  onCancel,
  onConfirm,
}: {
  asset: AssetMeta;
  fontUses: number;
  imageUses: number;
  lottieUses: number;
  videoUses: number;
  audioUses: number;
  onCancel: () => void;
  onConfirm: () => void;
}): JSX.Element {
  const displayName = stripExt(asset.filename);
  const message = buildWarningMessage(asset, fontUses, imageUses, lottieUses, videoUses, audioUses);
  return (
    <Modal
      title={`Delete “${displayName}”?`}
      onClose={onCancel}
      footer={
        <>
          <ModalButton onClick={onCancel} autoFocus>
            Cancel
          </ModalButton>
          <ModalButton variant="danger" onClick={onConfirm}>
            Delete
          </ModalButton>
        </>
      }
    >
      <div className={s.modalBody}>{message}</div>
    </Modal>
  );
}

function buildWarningMessage(
  asset: AssetMeta,
  fontUses: number,
  imageUses: number,
  lottieUses: number,
  videoUses: number,
  audioUses: number,
): string {
  if (asset.kind === 'font') {
    if (fontUses === 0) {
      return 'This font is not used anywhere in the scene. It will be removed from the project assets and the Text inspector’s font list.';
    }
    const noun = fontUses === 1 ? 'text element' : 'text elements';
    return `This font is used by ${String(fontUses)} ${noun}. Deleting it will revert those text elements to the default font (Inter).`;
  }
  if (asset.kind === 'image') {
    if (imageUses === 0) {
      return 'This image is not used anywhere in the scene. It will be removed from the project assets.';
    }
    const noun = imageUses === 1 ? 'image element' : 'image elements';
    return `This image is used by ${String(imageUses)} ${noun}. Deleting it will remove ${imageUses === 1 ? 'that element' : 'those elements'} from the canvas and the timeline.`;
  }
  if (asset.kind === 'lottie') {
    if (lottieUses === 0) {
      return 'This animation is not used anywhere in the scene. It will be removed from the project assets.';
    }
    const noun = lottieUses === 1 ? 'Lottie element' : 'Lottie elements';
    return `This animation is used by ${String(lottieUses)} ${noun}. Deleting it will remove ${lottieUses === 1 ? 'that element' : 'those elements'} from the canvas and the timeline.`;
  }
  if (asset.kind === 'video') {
    if (videoUses === 0) {
      return 'This clip is not used anywhere in the scene. It will be removed from the project assets.';
    }
    const noun = videoUses === 1 ? 'video element' : 'video elements';
    return `This clip is used by ${String(videoUses)} ${noun}. Deleting it will remove ${videoUses === 1 ? 'that element' : 'those elements'} from the canvas and the timeline.`;
  }
  if (asset.kind === 'audio') {
    if (audioUses === 0) {
      return 'This sound is not used anywhere in the scene. It will be removed from the project assets.';
    }
    const noun = audioUses === 1 ? 'sound element' : 'sound elements';
    return `This sound is used by ${String(audioUses)} ${noun}. Deleting it will remove ${audioUses === 1 ? 'that element' : 'those elements'} from the timeline.`;
  }
  return 'This asset will be removed from the project. Any references in the scene will be cleared.';
}
