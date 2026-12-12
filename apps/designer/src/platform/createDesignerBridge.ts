import { decodeTextSource } from '@cg/storage';
import { PROJECT_PACKAGE_EXT, type Scene } from '@cg/shared-schema';
import {
  namedPackageId,
  packProject,
  readProjectDocument,
  type ProjectDocument,
} from '@cg/vcg-format';
import { getStarter } from '@cg/starter-templates';
import { closeGuardDoor, windowFullscreenDoor, type ShellInvoke } from '@cg/gesture';
import type { AppInfo, DesignerBridge } from '../shared/designer-bridge.js';
import {
  cgCss,
  cgJs,
  cgJsIife,
  cgJsLottie,
  cgJsLottieIife,
  ExporterSingleFile,
} from '@cg/single-file-export';
// The app's bundled @font-face rules (Vazirmatn / Exo 2) as a raw CSS string,
// injected into the preview iframe so built-in fonts render on the canvas — the
// iframe is srcdoc (same origin), so its `/fonts/…` URLs resolve like the host.
import appFontsCss from '../renderer/fonts.css?inline';
import {
  isOpfsSupported,
  saveFileHandle,
  loadFileHandle,
  ensureHandlePermission,
} from '@cg/storage';
import {
  connectDirectory,
  initWorkspaceWithRoot,
  isDegradedRoot,
  isSessionOnlyRoot,
  prefs,
  isPersistentFolderSupported,
  workspaceRoot,
} from './workspace.js';
import { ProjectStore } from './ProjectStore.js';
import { uuid } from './uuid.js';
import { AssetStore } from './AssetStore.js';
import { SharedImageStore } from './SharedImageStore.js';
import { SharedFontStore } from './SharedFontStore.js';
import { Exporter } from './Exporter.js';
import { Preview } from './preview.js';
import { pickFiles } from './pickFiles.js';
import { rewriteStarterAssetRefs } from './starter-asset-refs.js';
import {
  BrowserTextSourceAccess,
  isBrowserFileAccessBlocked,
  textSourceSampleMimeType,
} from './BrowserTextSourceAccess.js';
import {
  exportFailureOf,
  settleFailedFile,
  writeInChunks,
  writeIntoPicked,
} from './export-file.js';

const APP_INFO: AppInfo = { name: 'cg Designer', version: '0.0.0', platform: 'browser' };

/**
 * Build the browser `DesignerBridge` — the in-process replacement for the
 * Electron preload's `window.cg`. The renderer is unchanged; only the
 * implementation behind the contract differs (browser storage + Blob URLs
 * instead of Electron IPC + a custom protocol).
 */
export async function initDesignerPlatform(): Promise<DesignerBridge> {
  const { workspace: ws } = await initWorkspaceWithRoot();
  const projects = new ProjectStore(ws, prefs);
  const assets = new AssetStore(ws);
  // D-040 — the shared image library lives ONCE outside any project. Constructed
  // here and never re-scoped on project change. Both exporters take it so a
  // `source: 'shared'` logo resolves + inlines exactly like a per-project asset.
  const sharedImages = new SharedImageStore(ws);
  const sharedFonts = new SharedFontStore(ws);
  const exporter = new Exporter({ assets, sharedImages, sharedFonts, cgJs, cgJsLottie, cgCss });
  const singleFile = new ExporterSingleFile({
    cgJsIife,
    cgJsLottieIife,
    cgCss,
    fontsCss: appFontsCss,
    assets,
    sharedImages,
    sharedFonts,
  });
  const preview = new Preview({ cgJs, cgJsLottie, cgCss, fontsCss: appFontsCss });
  const assetUrlCache = new Map<string, string>();
  // D-040 — shared-library blob URLs. Separate from `assetUrlCache` and NOT
  // revoked on project change (the library outlives any one project); revoked
  // only when a library image is removed.
  const sharedImageUrlCache = new Map<string, string>();
  // D-126 — like shared images, these URLs outlive project switches.
  const sharedFontUrlCache = new Map<string, string>();
  // Per-scene cache of the native file handle picked the last time the
  // operator hit Save / Save As (for .cg.json) or Export (for .vcg).
  // Lets subsequent Save calls write to the same file silently, without
  // re-prompting via the file dialog. Handles do not persist across
  // page reloads.
  const sceneSaveHandles = new Map<string, FileSystemFileHandle>();
  const browserTextSources = new BrowserTextSourceAccess();

  // Keep the asset store pointed at the active project at all times.
  // The renderer never juggles project IDs explicitly — switching
  // projects via `projects.open`/`projects.create`/starter triggers
  // `activeChanged`, which we relay into `assets.setActiveProject`.
  // Any cached blob URLs from the previous project are revoked so the
  // browser releases the bytes.
  projects.activeChanged.subscribe(({ scene }) => {
    assets.setActiveProject(scene?.id ?? null);
    for (const url of assetUrlCache.values()) URL.revokeObjectURL(url);
    assetUrlCache.clear();
  });

  /**
   * D-150 — build the `.cgproj` bytes for a scene: the authoring scene plus every
   * asset the project holds.
   *
   * The scene is passed WHOLE — no `withoutEditorBackdrop`. That helper belongs to
   * the export path (B-129); running it on a save would delete the author's canvas
   * backdrop every time they pressed Ctrl+S.
   */
  async function buildPackage(scene: Scene): Promise<Uint8Array> {
    const { index, files } = await assets.exportForPackage();
    return packProject({ scene, index, files, savedAt: new Date().toISOString() });
  }

  /**
   * D-150 — make a freshly-read document the active project, assets and all.
   *
   * ORDER IS LOAD-BEARING: `projects.activate` is what emits `activeChanged`, which is
   * what re-points the `AssetStore` at this project. Adopting before activating would
   * write the bytes into the PREVIOUS project's subtree (or throw, at boot, when there
   * is no active project at all).
   *
   * 🔴 The activate call is also a fix in its own right. Before this, the handle-based
   * entry points (`openDisk`, `openRecent`) never activated the opened project, so the
   * asset store stayed scoped to whatever came before — `null` at boot. The scene
   * rendered and the assets panel was empty every time, which is the other half of
   * B-104 and the half that needed no permission subtlety to reproduce.
   */
  async function adoptDocument(
    doc: Pick<ProjectDocument, 'scene' | 'index' | 'files'>,
    path: string | null,
  ): Promise<void> {
    projects.activate(doc.scene, path);
    await assets.adoptFromPackage(doc.index, doc.files);
  }

  /** D-150 — write package bytes to the workspace path-model tier. */
  async function savePackageToWorkspace(
    scene: Scene,
    name: string,
    prebuilt?: Uint8Array,
  ): Promise<{ path: string }> {
    const bytes = prebuilt ?? (await buildPackage(scene));
    return projects.savePackageBytes(scene, bytes, name);
  }

  /**
   * Import a starter's bundled assets into the (now active) project and rewrite
   * the cloned scene's placeholder references to the real assetIds. Image
   * elements and picture Sequence items reference an asset by its `key`; fonts
   * by the family `asset-<key>`.
   * Each placeholder is rewritten to the imported `assetId` (`asset-<id>` for
   * fonts). Failures (a missing seed file) are skipped so the template still
   * loads — just without that asset.
   */
  async function seedStarterAssets(starterId: string, scene: Scene): Promise<void> {
    const starter = getStarter(starterId);
    const manifest = starter?.assets ?? [];
    if (manifest.length === 0) return;
    const imageRemap = new Map<string, string>();
    const fontRemap = new Map<string, string>();
    for (const a of manifest) {
      try {
        const res = await fetch(a.url);
        if (!res.ok) continue;
        const blob = await res.blob();
        const meta = await assets.importFile(
          new File([blob], a.filename, { type: blob.type }),
          a.kind,
        );
        if (a.kind === 'font') fontRemap.set(`asset-${a.key}`, `asset-${meta.assetId}`);
        else imageRemap.set(a.key, meta.assetId);
      } catch {
        /* seed file unreachable — load the template without this asset */
      }
    }
    rewriteStarterAssetRefs(scene, imageRemap, fontRemap);
  }

  return {
    getAppInfo: () => Promise.resolve(APP_INFO),

    openCompanySite: () => {
      const invoke = shellInvoke();
      if (invoke === null) return false;
      void invoke('open_company_site').catch((error: unknown) => console.warn(error));
      return true;
    },

    keyboard: {
      reportsLanguage: () => shellInvoke() !== null,
      language: () => shellInvoke()?.('keyboard_language') ?? Promise.resolve('unknown'),
    },

    textSources: {
      pick: async (includeJson = false) => {
        const invoke = shellInvoke();
        if (invoke !== null) {
          const selected = await invoke('pick_text_source_file', { includeJson });
          if (selected === null) return null;
          if (
            !Array.isArray(selected) ||
            selected.length !== 4 ||
            selected.slice(0, 3).some((part) => typeof part !== 'string') ||
            !Array.isArray(selected[3]) ||
            selected[3].some((part) => typeof part !== 'number')
          ) {
            throw new Error('The native text-file picker returned an invalid result.');
          }
          const [name, bridgePath, sourcePath, bytes] = selected as [
            string,
            string,
            string,
            number[],
          ];
          return {
            name,
            bridgePath,
            sourcePath,
            content: await decodeTextSource(name, Uint8Array.from(bytes)),
          };
        }
        return browserTextSources.pick();
      },
      reload: async (sourcePath) => {
        const invoke = shellInvoke();
        if (invoke !== null) {
          const content = await invoke('reload_text_source_file', { sourcePath });
          if (!Array.isArray(content) || content.some((part) => typeof part !== 'number')) {
            throw new Error('The native text-file reload returned invalid content.');
          }
          return decodeTextSource(sourcePath, Uint8Array.from(content as number[]));
        }
        return browserTextSources.reload(sourcePath);
      },
      pickStructuredRows: async () => {
        const invoke = shellInvoke();
        if (invoke !== null) {
          const selected = await invoke('pick_structured_rows_file');
          if (
            !Array.isArray(selected) ||
            selected.length !== 4 ||
            selected.slice(0, 3).some((part) => typeof part !== 'string') ||
            !Array.isArray(selected[3]) ||
            selected[3].some((part) => typeof part !== 'number')
          ) {
            if (selected === null) return null;
            throw new Error('The native row-data picker returned an invalid result.');
          }
          const [name, bridgePath, sourcePath, raw] = selected as [
            string,
            string,
            string,
            number[],
          ];
          const bytes = Uint8Array.from(raw);
          return {
            name,
            bridgePath,
            sourcePath,
            content: bytes,
          };
        }
        return browserTextSources.pickStructuredRows();
      },
      reloadStructuredRows: async (sourcePath) => {
        const invoke = shellInvoke();
        if (invoke !== null) {
          const raw = await invoke('reload_structured_rows_file', { sourcePath });
          if (!Array.isArray(raw) || raw.some((part) => typeof part !== 'number')) {
            throw new Error('The native row-data reload returned invalid content.');
          }
          const bytes = Uint8Array.from(raw as number[]);
          return bytes;
        }
        return browserTextSources.reloadStructuredRows(sourcePath);
      },
      saveSample: async ({ suggestedName, content, format }) => {
        // File System Access accepts MIME essence values only. Parameters such as `charset` make
        // Chromium reject the picker options before the save dialog can open.
        const mimeType = textSourceSampleMimeType(format);
        const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content;
        const invoke = shellInvoke();
        if (invoke !== null) {
          const saved = await invoke('save_text_source_sample', {
            suggestedName,
            content: Array.from(bytes),
            format,
          });
          if (saved !== null && typeof saved !== 'string') {
            throw new Error('The native data sample save returned an invalid result.');
          }
          return saved === null ? null : { kind: 'saved', path: saved };
        }
        const picker = window.showSaveFilePicker;
        if (picker !== undefined) {
          let handle: FileSystemFileHandle;
          try {
            handle = await picker({
              suggestedName,
              types: [
                {
                  description: 'Sequence page data',
                  accept: {
                    [mimeType]: [format === 'csv' ? '.csv' : format === 'xlsx' ? '.xlsx' : '.json'],
                  },
                },
              ],
            });
          } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') return null;
            if (!isBrowserFileAccessBlocked(err)) throw err;
            triggerSampleDownload(bytes, suggestedName, mimeType);
            return { kind: 'downloaded' };
          }
          try {
            await writeInChunks(handle, bytes, () => undefined);
            browserTextSources.rememberStructuredRowsHandle(handle);
            return { kind: 'saved', path: handle.name };
          } catch (err) {
            if (!isBrowserFileAccessBlocked(err)) throw err;
          }
        }
        triggerSampleDownload(bytes, suggestedName, mimeType);
        return { kind: 'downloaded' };
      },
    },

    // `D-162` — the window's close, held by CG Designer's shell for the page to answer. In a
    // browser there is no shell and this holds nothing: the tab's `beforeunload` is the warning.
    closeGuard: closeGuardDoor(shellInvoke(), window),
    windowFullscreen: windowFullscreenDoor(shellInvoke(), document),

    projects: {
      create: (req) =>
        Promise.resolve(
          projects.newScene(req.name, req.templateType, {
            ...(req.resolution !== undefined ? { resolution: req.resolution } : {}),
            ...(req.frameRate !== undefined ? { frameRate: req.frameRate } : {}),
            ...(req.durationFrames !== undefined ? { durationFrames: req.durationFrames } : {}),
          }),
        ),
      open: async (req) => {
        if (req.path !== undefined) {
          const bytes = await projects.readBytes(req.path);
          if (bytes === null) return { scene: null, path: null };
          const doc = await readProjectDocument(bytes);
          await adoptDocument(doc, req.path);
          return { scene: doc.scene, path: req.path };
        }
        const picked = await pickProjectFile();
        if (picked === null) return { scene: null, path: null };
        const doc = await readProjectDocument(picked.bytes);
        await adoptDocument(doc, null);
        const { path } = await savePackageToWorkspace(doc.scene, picked.name);
        return { scene: doc.scene, path };
      },
      save: (req) => projects.save(req.scene, req.path ?? req.scene.name),
      // D-088 — desktop document Save / Save As. The chosen FileSystemFileHandle is the
      // project's file, persisted in IndexedDB keyed by project id so Save keeps writing to
      // the same on-disk file across reloads. Tiered fallback: handle -> OPFS (reopenable
      // via Recent) -> download.
      //
      // D-150 — every tier now writes the SAME self-contained `.cgproj` package. A weaker
      // storage mechanism may not produce a weaker document: that asymmetry is what let a
      // project exist as a scene with no assets in the first place (B-104).
      saveDisk: async (req) => {
        const { askPath } = req;
        /*
          🔴 `B-352` — **SAVE AS MAKES A COPY, AND A COPY IS ANOTHER PROJECT.** It kept the project's
          id, so the copy's compositions exported as the original's templates and replaced them in
          CG Control — and the copy's file handle and Recent entry were filed under the original's
          id, so reopening the original from Recent opened the copy. The copy gets its own id; once
          written it becomes the open project, activated under that id with its assets written there
          (the same adoption an Open does). The original file is not touched.
        */
        const asCopy = req.asCopy === true;
        const scene: Scene = asCopy ? { ...req.scene, id: uuid() } : req.scene;
        const sfp = window.showSaveFilePicker;
        const { index, files } = await assets.exportForPackage();
        const bytes = await packProject({ scene, index, files, savedAt: new Date().toISOString() });
        const copied = asCopy ? { projectId: scene.id } : {};
        /*
         * P-031 — THE FORCED-SAVE-AS RULE IS GONE WITH THE PATH THAT NEEDED IT, and
         * this is the judgment rather than a mechanical deletion.
         *
         * D-150 forced a converted project's first Save through the picker so a package
         * was never written over the `.cg.json` it came from. That rule earned its place
         * because opening produced a document in a DIFFERENT format from the one Save
         * writes — and that mismatch is the only thing it ever protected against.
         * Reading a `.cg.json` is no longer possible, so the mismatch is unreachable:
         * every document this app opens is already the format it saves. Keeping the
         * `Set` would leave a mechanism nothing can ever add to — precisely the dead
         * code that advertises itself as a safeguard that `P-031` exists to end.
         *
         * A real Save As is unaffected: `askPath` still forces the picker.
         */
        const forcePicker = askPath;

        if (sfp !== undefined) {
          // Save (not Save As): reuse the project's persisted handle when usable.
          if (!forcePicker) {
            const cached = sceneSaveHandles.get(scene.id) ?? (await loadFileHandle(scene.id));
            if (cached !== null && (await ensureHandlePermission(cached))) {
              try {
                await writeBytesToHandle(cached, bytes);
                sceneSaveHandles.set(scene.id, cached);
                projects.recordRecentHandle(scene);
                return { ok: true, filename: cached.name, handleKey: scene.id };
              } catch {
                // The write THREW — permission revoked, disk error, or an otherwise
                // invalid handle. Don't crash the save: tell the renderer to notice and
                // retry as Save As. (A merely deleted file does NOT land here — the
                // browser silently recreates it at the same handle location.)
                return { ok: false, filename: null, reason: 'write-failed' };
              }
            }
            // No usable handle (none, or permission denied) -> fall through to Save As.
          }
          // Save As: pick a new file, persist its handle.
          let handle: FileSystemFileHandle;
          try {
            handle = await sfp({
              suggestedName: `${slugifyName(scene.name) || 'untitled'}${PROJECT_PACKAGE_EXT}`,
              types: [
                {
                  description: 'cg Designer project',
                  accept: { 'application/zip': [PROJECT_PACKAGE_EXT] },
                },
              ],
            });
          } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') {
              return { ok: false, filename: null };
            }
            throw err;
          }
          // BOOK-EXPORT Q4 — the dialog made the file EMPTY; a write that fails is answered, and an
          // empty file it leaves is removed — the export's own handling (`B-349`).
          const failure = await writeIntoPicked(handle, bytes);
          if (failure !== null) return { ok: false, filename: handle.name, failure };
          if (asCopy) await adoptDocument({ scene, index, files }, null);
          sceneSaveHandles.set(scene.id, handle);
          await saveFileHandle(scene.id, handle);
          projects.recordRecentHandle(scene);
          return { ok: true, filename: handle.name, handleKey: scene.id, ...copied };
        }

        // No File System Access -> workspace path-model (reopenable via Recent) -> download.
        if (isOpfsSupported()) {
          // Activates the scene it saves — for a copy, under its new id: its assets go there.
          const { path } = await savePackageToWorkspace(scene, scene.name, bytes);
          if (asCopy) await assets.adoptFromPackage(index, files);
          return { ok: true, filename: path, ...copied };
        }
        const filename = `${slugifyName(scene.name) || 'untitled'}${PROJECT_PACKAGE_EXT}`;
        triggerPackageDownload(bytes, filename);
        if (asCopy) await adoptDocument({ scene, index, files }, null);
        return { ok: true, filename, ...copied };
      },
      // D-088 — open via showOpenFilePicker so the file carries a writable handle.
      openDisk: async () => {
        const sop = window.showOpenFilePicker;
        if (sop === undefined) {
          // No File System Access — hidden input yields a File with no handle.
          const picked = await pickProjectFile();
          if (picked === null) return { scene: null, handleKey: null };
          const doc = await readProjectDocument(picked.bytes);
          await adoptDocument(doc, null);
          return { scene: doc.scene, handleKey: null };
        }
        let handles: FileSystemFileHandle[];
        try {
          handles = await sop({
            multiple: false,
            types: [
              {
                description: 'cg Designer project',
                // Legacy `.cg.json` stays openable — it must, or every project authored
                // before the package format becomes unreachable.
                accept: {
                  'application/zip': [PROJECT_PACKAGE_EXT],
                  'application/json': ['.json', '.cg.json'],
                },
              },
            ],
          });
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return { scene: null, handleKey: null };
          }
          throw err;
        }
        const handle = handles[0];
        if (handle === undefined) return { scene: null, handleKey: null };
        const doc = await readProjectDocument(await readBytesFromHandle(handle));
        await adoptDocument(doc, null);
        sceneSaveHandles.set(doc.scene.id, handle);
        await saveFileHandle(doc.scene.id, handle);
        projects.recordRecentHandle(doc.scene);
        return { scene: doc.scene, handleKey: doc.scene.id };
      },
      // D-088 — reopen a Recent entry: re-acquire permission in the click, else needsPicker.
      openRecent: async (req) => {
        if (req.handleKey !== undefined) {
          const handle = await loadFileHandle(req.handleKey);
          if (handle !== null && (await ensureHandlePermission(handle))) {
            try {
              const doc = await readProjectDocument(await readBytesFromHandle(handle));
              await adoptDocument(doc, null);
              sceneSaveHandles.set(doc.scene.id, handle);
              projects.recordRecentHandle(doc.scene);
              return { scene: doc.scene, handleKey: doc.scene.id, needsPicker: false };
            } catch {
              /* file moved / deleted / unreadable — fall back to the picker */
            }
          }
          return { scene: null, handleKey: null, needsPicker: true };
        }
        if (req.path !== undefined) {
          // Legacy path-keyed entry -> workspace path-model (upgrades to a handle on save).
          const bytes = await projects.readBytes(req.path);
          if (bytes === null) return { scene: null, handleKey: null, needsPicker: true };
          const doc = await readProjectDocument(bytes);
          await adoptDocument(doc, req.path);
          return { scene: doc.scene, handleKey: null, needsPicker: false };
        }
        return { scene: null, handleKey: null, needsPicker: true };
      },
      recent: () => Promise.resolve(projects.recent()),
      // D-093 — remove a Recent entry (non-destructive: drops the entry + forgets the
      // handle/permission, never the file) / empty the whole list.
      forgetRecent: (req) => projects.forgetRecent(req),
      clearRecent: () => projects.clearRecent(),
      starters: () => Promise.resolve(projects.starters()),
      starter: async (req) => {
        const result = projects.loadStarter(req.starterId);
        if (result === null) throw new Error(`Unknown starter: ${req.starterId}`);
        // loadStarter has already activated the project, so the AssetStore is
        // now scoped to it. Seed any bundled font/image assets into that
        // project (they appear in the Assets panel) and rewrite the scene's
        // placeholder references in place to the freshly-minted assetIds.
        await seedStarterAssets(req.starterId, result.scene);
        return result;
      },
      onActiveChanged: (handler) => projects.activeChanged.subscribe(handler),
    },

    /**
     * D-150 — the storage ROOT, surfaced. `initWorkspace` used to swallow both of its
     * failure legs in bare `catch {}`s, so the author was moved to a different root
     * without a word — and `projects/<id>/assets/...` then resolved somewhere else
     * entirely. That silence is half of B-104; this namespace is what ends it.
     */
    storage: {
      state: () => {
        const root = workspaceRoot();
        return Promise.resolve({
          kind: root.kind,
          label: root.label,
          reason: root.reason,
          degraded: isDegradedRoot(root),
          sessionOnly: isSessionOnlyRoot(root),
          canConnectFolder: isPersistentFolderSupported(),
          ...(root.folderName !== undefined ? { folderName: root.folderName } : {}),
          ...(root.detail !== undefined ? { detail: root.detail } : {}),
        });
      },
      /**
       * Re-grant the connected folder. MUST be called from a user GESTURE: Chromium
       * refuses `requestPermission()` without one, and boot has none. That is exactly
       * why a lost folder cannot be repaired at startup and has to become an action
       * the author takes.
       */
      reconnectFolder: async () => {
        await connectDirectory();
        const root = workspaceRoot();
        return { ok: true, label: root.label };
      },
    },

    assets: {
      // D-067 — split pick + store so the caller drives multi-file imports: pick
      // returns the chosen files (one tile each), store imports one independently.
      pick: (kind, opts) => pickFiles(kind, opts),
      saveArchive: async (archive, filename) => {
        const picker = window.showSaveFilePicker;
        if (picker !== undefined) {
          let chosen: FileSystemFileHandle | undefined;
          try {
            chosen = await picker({
              suggestedName: filename,
              types: [{ description: 'ZIP archive', accept: { 'application/zip': ['.zip'] } }],
            });
          } catch (error) {
            if (error instanceof DOMException && error.name === 'AbortError') return null;
            if (!isBrowserFileAccessBlocked(error)) throw error;
          }
          if (chosen !== undefined) {
            try {
              const output = await chosen.createWritable();
              await archive.stream().pipeTo(output);
              return { kind: 'saved', filename: chosen.name };
            } catch (error) {
              if (!isBrowserFileAccessBlocked(error)) throw error;
            }
          }
        }
        triggerBlobDownload(archive, filename);
        return { kind: 'downloaded' };
      },
      store: async (file, kind) => ({ asset: await assets.importFile(file, kind) }),
      // D-128 — raw-bytes ingest for the in-app video converter's canonical WebM
      // (+ optional source provenance). Same dedupe/index path as store().
      storeBytes: async (req) => ({
        asset: await assets.importBytes(
          req.bytes,
          req.filename,
          req.kind,
          req.provenance,
          req.audio,
          req.upcomingPosterFor,
        ),
      }),
      list: () => assets.list(),
      remove: async (req) => ({ ok: await assets.remove(req.assetId) }),
      onImported: (handler) => assets.imported.subscribe(handler),
      onCleared: (handler) => assets.cleared.subscribe(handler),
      // D-011 — renderer-side blob URL lookup. Reads workspace bytes
      // and caches a blob URL per assetId so the preview / panel
      // thumbnails can reference `url(blob:...)` directly.
      url: async (assetId) => {
        const cached = assetUrlCache.get(assetId);
        if (cached !== undefined) return cached;
        const meta = await assets.get(assetId);
        if (meta === null) return null;
        const bytes = await assets.bytes(assetId);
        if (bytes === null) return null;
        const mime = mimeOf(meta.kind, meta.filename);
        // Copy to a fresh ArrayBuffer so the Blob owns its own backing
        // store (Uint8Array views can outlive the original buffer).
        const ab = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(ab).set(bytes);
        const blob = new Blob([ab], { type: mime });
        const url = URL.createObjectURL(blob);
        assetUrlCache.set(assetId, url);
        return url;
      },
    },

    sharedImages: {
      // D-067 — split pick + store (mirrors assets) for multi-file imports.
      pick: () => pickFiles('image'),
      store: async (file) => ({ image: await sharedImages.importFile(file) }),
      list: () => sharedImages.list(),
      remove: async (req) => {
        const cached = sharedImageUrlCache.get(req.assetId);
        if (cached !== undefined) {
          URL.revokeObjectURL(cached);
          sharedImageUrlCache.delete(req.assetId);
        }
        return { ok: await sharedImages.remove(req.assetId) };
      },
      onImported: (handler) => sharedImages.imported.subscribe(handler),
      // D-040 — blob URL lookup for the library panel / inspector / preview.
      // Mirrors `assets.url` but reads the shared store and its own cache.
      url: async (assetId) => {
        const cached = sharedImageUrlCache.get(assetId);
        if (cached !== undefined) return cached;
        const meta = await sharedImages.get(assetId);
        if (meta === null) return null;
        const bytes = await sharedImages.bytes(assetId);
        if (bytes === null) return null;
        const mime = mimeOf(meta.kind, meta.filename);
        const ab = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(ab).set(bytes);
        const blob = new Blob([ab], { type: mime });
        const url = URL.createObjectURL(blob);
        sharedImageUrlCache.set(assetId, url);
        return url;
      },
    },

    sharedFonts: {
      pick: () => pickFiles('font'),
      store: async (file) => ({ font: await sharedFonts.importFile(file) }),
      list: () => sharedFonts.list(),
      remove: async (req) => {
        const cached = sharedFontUrlCache.get(req.assetId);
        if (cached !== undefined) {
          URL.revokeObjectURL(cached);
          sharedFontUrlCache.delete(req.assetId);
        }
        return { ok: await sharedFonts.remove(req.assetId) };
      },
      onImported: (handler) => sharedFonts.imported.subscribe(handler),
      url: async (assetId) => {
        const cached = sharedFontUrlCache.get(assetId);
        if (cached !== undefined) return cached;
        const meta = await sharedFonts.get(assetId);
        if (meta === null) return null;
        const bytes = await sharedFonts.bytes(assetId);
        if (bytes === null) return null;
        const ab = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(ab).set(bytes);
        const url = URL.createObjectURL(new Blob([ab], { type: mimeOf('font', meta.filename) }));
        sharedFontUrlCache.set(assetId, url);
        return url;
      },
    },

    export: {
      preflight: async (req) => ({ issues: await exporter.preflight(req.scene) }),
      run: (req) => exporter.run(req.scene, req.outputPath),
      /*
        🔴 `BOOK-EXPORT-01` (`B-349`) — **EVERY EXPORT ENDS IN AN ANSWER, AND NO EMPTY FILE IS LEFT
        BEHIND.** Measured on the owner's dev server: the save dialog made `telavat.vcg` (EMPTY — Chrome
        creates the file when the name is chosen), `produce` then threw, and the rejection reached no
        one: no word to the author, a 0-byte file on disk, and CG Control's "Corrupted zip ?" later.

        - The template is VALIDATED BEFORE THE DIALOG: an error is answered as `blocked` and no file
          is made (it used to be found after the file existed).
        - After the dialog, every throw is caught and answered as `failed`, with what became of the
          file: removed only when it is empty and the browser can, checked by reading it back.
      */
      runDisk: async (req) => {
        const { scene, suggestedName } = req;
        const filename = `${deliveryFilenameStem(suggestedName)}.vcg`;
        const blocking = (await exporter.preflight(scene)).filter((i) => i.severity === 'error');
        if (blocking.length > 0) return { outcome: 'blocked', issues: blocking };
        const sfp = window.showSaveFilePicker;
        if (sfp === undefined) {
          // No save dialog: a download, which makes no file until the bytes are complete.
          try {
            const result = await exporter.run(scene, filename);
            return { outcome: 'written', filename: result.path, bytes: result.bytes };
          } catch (err) {
            return { outcome: 'failed', filename: null, ...exportFailureOf(err), file: 'none' };
          }
        }
        let handle: FileSystemFileHandle;
        try {
          handle = await sfp({
            suggestedName: filename,
            types: [
              {
                description: 'cg Template package',
                accept: { 'application/octet-stream': ['.vcg'] },
              },
            ],
          });
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return { outcome: 'cancelled' };
          }
          return { outcome: 'failed', filename: null, ...exportFailureOf(err), file: 'none' };
        }
        const chosen = handle;
        try {
          const chosenStem = chosen.name
            .replace(/\.vcg$/i, '')
            .trim()
            .normalize('NFC');
          const suggestedStem = filename.slice(0, -4).normalize('NFC');
          const exportScene =
            chosenStem !== '' && chosenStem.toLowerCase() !== suggestedStem.toLowerCase()
              ? { ...scene, id: namedPackageId(scene.id, chosenStem), name: chosenStem }
              : scene;
          const { vcg } = await exporter.produce(exportScene);
          // The write is the last tenth: a chunk at a time, so it shows (and holds no second copy).
          await writeInChunks(chosen, vcg, (share) =>
            exporter.progress.emit({ step: 'write', progress: 0.9 + 0.1 * share }),
          );
          exporter.progress.emit({ step: 'done', progress: 1 });
          return { outcome: 'written', filename: chosen.name, bytes: vcg.byteLength };
        } catch (err) {
          return {
            outcome: 'failed',
            filename: chosen.name,
            ...exportFailureOf(err),
            file: await settleFailedFile(chosen),
          };
        }
      },
      // `B-349` — the HTML export answers too: a download makes no file until it is complete.
      runSingleFileHtml: async (req) => {
        try {
          const result = await singleFile.run(req.scene, req.suggestedName);
          return {
            outcome: 'written',
            filename: result.filename,
            bytes: result.bytes,
            warnings: result.issues.map((i) => i.message),
          };
        } catch (err) {
          return { outcome: 'failed', ...exportFailureOf(err) };
        }
      },
      onProgress: (handler) => exporter.progress.subscribe(handler),
    },

    preview: {
      load: (req) =>
        Promise.resolve(
          preview.load(req.scene, req.broadcast, req.authoring, req.frameOffset, req.transparent),
        ),
      update: (req) => Promise.resolve(preview.update(req.fields)),
      reload: () => Promise.resolve(preview.reload()),
    },
  };
}

/**
 * CG Designer's shell, reached through Tauri's IPC: `TEXT-DIGITS-01`'s one read-only command,
 * `keyboard_language` (`src-tauri/src/keyboard_language.rs`), and `D-162`'s three close-guard
 * commands (`src-tauri/src/close_window.rs`). A browser has no shell, so there is nothing to ask:
 * `null`.
 */
function shellInvoke(): ShellInvoke | null {
  const internals = (globalThis as { __TAURI_INTERNALS__?: { invoke?: ShellInvoke } })
    .__TAURI_INTERNALS__;
  if (internals === undefined || typeof internals.invoke !== 'function') return null;
  return (command, args) => internals.invoke?.(command, args) ?? Promise.resolve('unknown');
}

function mimeOf(kind: 'image' | 'font' | 'lottie' | 'video' | 'audio', filename: string): string {
  const ext = filename.slice(filename.lastIndexOf('.') + 1).toLowerCase();
  if (kind === 'image') {
    if (ext === 'svg') return 'image/svg+xml';
    if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
    if (ext === 'png') return 'image/png';
    if (ext === 'webp') return 'image/webp';
    if (ext === 'gif') return 'image/gif';
    return 'application/octet-stream';
  }
  if (kind === 'font') {
    if (ext === 'ttf') return 'font/ttf';
    if (ext === 'otf') return 'font/otf';
    if (ext === 'woff') return 'font/woff';
    if (ext === 'woff2') return 'font/woff2';
    return 'application/octet-stream';
  }
  if (kind === 'lottie') return 'application/json';
  if (kind === 'video') return ext === 'webm' ? 'video/webm' : 'video/mp4';
  // `D-165` — a sound is always stored as WAV.
  if (kind === 'audio') return 'audio/wav';
  return 'application/octet-stream';
}

/** D-150 — write raw package bytes to an open file handle. */
async function writeBytesToHandle(handle: FileSystemFileHandle, bytes: Uint8Array): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(new Blob([bytes as BlobPart], { type: 'application/zip' }));
  await writable.close();
}

/** D-150 — read raw bytes from an open file handle. */
async function readBytesFromHandle(handle: FileSystemFileHandle): Promise<Uint8Array> {
  const file = await handle.getFile();
  return new Uint8Array(await file.arrayBuffer());
}

/**
 * D-150 — trigger a download of the project package (the last-resort save tier).
 * The bytes are the SAME package every other tier writes: degrading the storage
 * mechanism must never degrade the document.
 */
function triggerPackageDownload(bytes: Uint8Array, filename: string): void {
  triggerBlobDownload(new Blob([bytes as BlobPart], { type: 'application/zip' }), filename);
}

function triggerSampleDownload(content: Uint8Array, filename: string, mimeType: string): void {
  triggerBlobDownload(new Blob([Uint8Array.from(content).buffer], { type: mimeType }), filename);
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}

async function pickProjectFile(): Promise<{ bytes: Uint8Array; name: string } | null> {
  const file = await new Promise<File | null>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    // Both forms: the package, and the pre-package JSON that must still open.
    input.accept = '.cgproj,.json,application/json,application/zip';
    input.onchange = () => {
      resolve(input.files?.[0] ?? null);
    };
    input.click();
  });
  if (file === null) return null;
  return { bytes: new Uint8Array(await file.arrayBuffer()), name: file.name };
}

/** File-system-safe slug — lower-case, ascii, hyphens, no extension. */
function slugifyName(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[^\p{Letter}\p{Number}\s.-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-{2,}/g, '-')
    .toLowerCase()
    .replace(/\.cg\.json$/i, '')
    .replace(/\.json$/i, '')
    .replace(/^-+|-+$/g, '');
}

/** Case-preserving, Unicode-safe delivery name; package identity still comes from the scene. */
function deliveryFilenameStem(name: string): string {
  const stem = (name || 'template')
    .trim()
    .replace(/\.(?:vcg|html)$/i, '')
    .normalize('NFKC')
    .replace(/[^\p{Letter}\p{Number}._-]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '');
  return stem || 'template';
}
