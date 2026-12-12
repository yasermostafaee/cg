/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { AssetMeta } from '@cg/shared-ipc';
import { useImportPending } from '../src/renderer/features/assets/useImportPending.js';
import { ProjectAssetsPanel } from '../src/renderer/features/assets/ProjectAssetsPanel.js';
import { SharedLibraryPanel } from '../src/renderer/features/sharedLibrary/SharedLibraryPanel.js';
import { designerStore } from '../src/renderer/state/store.js';

/**
 * D-067 (add-import-multiselect-prepend) — the pick→store seam. A loading tile is
 * shown per picked file (only after a real selection; cancel shows none), each
 * import is independent (one failing clears only its tile), and fresh imports are
 * prepended (a multi-file batch lands at the top in selection order). Covers the
 * shared `useImportPending` mechanism and both asset panels.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = (): void => undefined;

function meta(filename: string, kind: AssetMeta['kind'] = 'image'): AssetMeta {
  return {
    assetId: filename,
    kind,
    filename,
    sha256: 'a'.repeat(64),
    byteSize: 4,
    workingPath: `x/${filename}`,
  };
}
const fileNamed = (name: string): File => ({ name }) as unknown as File;

let root: Root | null = null;
let container: HTMLDivElement | null = null;
let onAssetsImported: ((m: AssetMeta) => void) | null = null;
let onSharedImported: ((m: AssetMeta) => void) | null = null;
let onSharedFontImported: ((m: AssetMeta) => void) | null = null;
let assetsList: AssetMeta[] = [];
let sharedList: AssetMeta[] = [];
let sharedFontList: AssetMeta[] = [];
let assetsPick: () => Promise<File[]> = () => Promise.resolve([]);
let sharedPick: () => Promise<File[]> = () => Promise.resolve([]);
let sharedFontPick: () => Promise<File[]> = () => Promise.resolve([]);
// store resolves with the meta and fires onImported (the real store emits `imported`);
// a name in `failNames` makes that file's store reject.
let failNames = new Set<string>();
// When true, store() stays pending forever — lets a test observe the loading tiles
// mid-import (the sequential loop holds on the first pending store).
let holdStores = false;
// Every filename store() is CALLED with — lets a test assert that type-rejected files
// (B-021) never reach store at all.
let storedNames: string[] = [];

function storeImpl(panel: 'assets' | 'shared' | 'shared-font', file: File): Promise<unknown> {
  storedNames.push(file.name);
  if (failNames.has(file.name)) return Promise.reject(new Error(`fail ${file.name}`));
  if (holdStores) return new Promise<never>(() => undefined);
  const m = meta(file.name, panel === 'shared-font' ? 'font' : 'image');
  return Promise.resolve().then(() => {
    if (panel === 'assets') onAssetsImported?.(m);
    else if (panel === 'shared') onSharedImported?.(m);
    else onSharedFontImported?.(m);
    return panel === 'assets' ? { asset: m } : panel === 'shared' ? { image: m } : { font: m };
  });
}

function installBridge(): void {
  (window as unknown as { cg: unknown }).cg = {
    assets: {
      list: () => Promise.resolve(assetsList),
      onImported: (h: (m: AssetMeta) => void) => {
        onAssetsImported = h;
        return noop;
      },
      onCleared: () => noop,
      url: () => Promise.resolve(null),
      pick: () => assetsPick(),
      store: (file: File) => storeImpl('assets', file),
      remove: () => Promise.resolve({ ok: true }),
    },
    sharedImages: {
      list: () => Promise.resolve(sharedList),
      onImported: (h: (m: AssetMeta) => void) => {
        onSharedImported = h;
        return noop;
      },
      url: () => Promise.resolve(null),
      pick: () => sharedPick(),
      store: (file: File) => storeImpl('shared', file),
      remove: () => Promise.resolve({ ok: true }),
    },
    sharedFonts: {
      list: () => Promise.resolve(sharedFontList),
      onImported: (h: (m: AssetMeta) => void) => {
        onSharedFontImported = h;
        return noop;
      },
      url: () => Promise.resolve(null),
      pick: () => sharedFontPick(),
      store: (file: File) => storeImpl('shared-font', file),
      remove: () => Promise.resolve({ ok: true }),
    },
  };
}

function render(element: Parameters<typeof createElement>[0]): void {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(element)));
}
function byLabel(label: string): HTMLElement {
  const el = container!.querySelector<HTMLElement>(`[aria-label="${label}"]`);
  if (el === null) throw new Error(`no element with aria-label="${label}"`);
  return el;
}
function buttonByText(text: string): HTMLElement {
  const el = [...container!.querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  if (el === undefined) throw new Error(`no button "${text}"`);
  return el;
}
const tiles = (): number => container!.querySelectorAll('[data-role="importing-thumb"]').length;
/** Current app toast message (where the skipped-files notice is routed), or null. */
function noticeText(): string | null {
  return designerStore.get().notice;
}
/** Visible thumbnail filenames in DOM order (the real thumbs carry title=filename). */
function thumbTitles(role: 'shared' | 'assets'): string[] {
  const sel = role === 'shared' ? '[data-role="shared-library-grid"]' : '[data-role="assets-grid"]';
  return [...(container!.querySelector(sel)?.querySelectorAll('[title]') ?? [])].map(
    (e) => e.getAttribute('title') ?? '',
  );
}
/** Drain microtasks + the sequential store loop. */
const settle = async (): Promise<void> => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
};

afterEach(() => {
  if (root !== null) act(() => root!.unmount());
  root = null;
  container?.remove();
  container = null;
  onAssetsImported = null;
  onSharedImported = null;
  onSharedFontImported = null;
  assetsList = [];
  sharedList = [];
  sharedFontList = [];
  assetsPick = () => Promise.resolve([]);
  sharedPick = () => Promise.resolve([]);
  sharedFontPick = () => Promise.resolve([]);
  failNames = new Set<string>();
  holdStores = false;
  storedNames = [];
  designerStore._reset();
});

describe('useImportPending (D-067)', () => {
  let latest: ReturnType<typeof useImportPending> | null = null;
  function Probe(): null {
    latest = useImportPending();
    return null;
  }
  it('begin() increments; end() decrements and is idempotent', () => {
    render(Probe);
    expect(latest!.pending).toBe(0);
    let end!: () => void;
    act(() => {
      end = latest!.begin();
    });
    expect(latest!.pending).toBe(1);
    act(() => end());
    expect(latest!.pending).toBe(0);
    act(() => end());
    expect(latest!.pending).toBe(0);
    latest = null;
  });
});

describe('SharedLibraryPanel import (D-067 multiselect + prepend)', () => {
  function pickShared(kind: 'Image…' | 'Font…' = 'Image…'): void {
    act(() => byLabel('Add shared asset').click());
    act(() => buttonByText(kind).click());
  }

  it('cancelling the picker shows no loading tile', async () => {
    installBridge();
    sharedPick = () => Promise.resolve([]); // cancelled
    render(SharedLibraryPanel);
    await settle();
    pickShared();
    await settle();
    expect(tiles()).toBe(0);
  });

  it('multi-select shows one loading tile per picked file', async () => {
    installBridge();
    holdStores = true; // keep imports pending so the tiles are observable
    sharedPick = () =>
      Promise.resolve([fileNamed('a.png'), fileNamed('b.png'), fileNamed('c.png')]);
    render(SharedLibraryPanel);
    await settle();
    pickShared();
    await settle();
    expect(tiles()).toBe(3);
  });

  it('multi-select imports all and prepends them in selection order', async () => {
    installBridge();
    sharedPick = () =>
      Promise.resolve([fileNamed('a.png'), fileNamed('b.png'), fileNamed('c.png')]);
    render(SharedLibraryPanel);
    await settle();
    pickShared();
    await settle();
    expect(tiles()).toBe(0);
    expect(thumbTitles('shared')).toEqual(['a.png', 'b.png', 'c.png']); // top, selection order
  });

  it('imports an SVG image into the shared library', async () => {
    installBridge();
    sharedPick = () => Promise.resolve([fileNamed('channel-logo.svg')]);
    render(SharedLibraryPanel);
    await settle();
    pickShared();
    await settle();

    expect(storedNames).toEqual(['channel-logo.svg']);
    expect(thumbTitles('shared')).toEqual(['channel-logo.svg']);
  });

  it('multi-select: one failing import clears its tile; the others still import', async () => {
    installBridge();
    failNames = new Set(['b.png']);
    sharedPick = () =>
      Promise.resolve([fileNamed('a.png'), fileNamed('b.png'), fileNamed('c.png')]);
    render(SharedLibraryPanel);
    await settle();

    pickShared();
    await settle();
    expect(tiles()).toBe(0); // every tile cleared, including the failed one
    expect(thumbTitles('shared')).toEqual(['a.png', 'c.png']); // b skipped, others imported
  });

  it('a freshly imported image is prepended above existing items', async () => {
    installBridge();
    sharedList = [meta('old.png')];
    sharedPick = () => Promise.resolve([fileNamed('new.png')]);
    render(SharedLibraryPanel);
    await settle();
    expect(thumbTitles('shared')).toEqual(['old.png']);

    pickShared();
    await settle();
    expect(thumbTitles('shared')).toEqual(['new.png', 'old.png']); // newest on top
  });

  it('re-importing an existing image moves it to the top (not skipped)', async () => {
    installBridge();
    sharedList = [meta('a.png'), meta('b.png')]; // store oldest→newest
    sharedPick = () => Promise.resolve([fileNamed('a.png')]); // re-pick the older one
    render(SharedLibraryPanel);
    await settle();
    expect(thumbTitles('shared')).toEqual(['b.png', 'a.png']); // newest-first display

    pickShared();
    await settle();
    expect(thumbTitles('shared')).toEqual(['a.png', 'b.png']); // re-imported 'a' moved to top
  });

  it('font import uses the shared font store and renders a font tile', async () => {
    installBridge();
    sharedFontPick = () => Promise.resolve([fileNamed('brand.woff2')]);
    render(SharedLibraryPanel);
    await settle();
    pickShared('Font…');
    await settle();
    expect(storedNames).toEqual(['brand.woff2']);
    expect(thumbTitles('shared')).toEqual(['brand.woff2']);
  });
});

describe('ProjectAssetsPanel import (D-067)', () => {
  function pickKind(label: 'Image…' | 'Font…'): void {
    act(() => byLabel('Add asset').dispatchEvent(new Event('pointerdown', { bubbles: true })));
    act(() => buttonByText(label).click());
  }

  it('image path shows a loading tile while importing', async () => {
    installBridge();
    holdStores = true;
    assetsPick = () => Promise.resolve([fileNamed('pic.png')]);
    render(ProjectAssetsPanel);
    await settle();
    pickKind('Image…');
    await settle();
    expect(tiles()).toBe(1);
  });

  it('image path: a freshly imported asset lands at the top', async () => {
    installBridge();
    assetsList = [meta('existing.png')];
    assetsPick = () => Promise.resolve([fileNamed('pic.png')]);
    render(ProjectAssetsPanel);
    await settle();
    pickKind('Image…');
    await settle();
    expect(tiles()).toBe(0);
    expect(thumbTitles('assets')[0]).toBe('pic.png'); // freshly imported on top
  });

  it('imports an SVG image into project assets', async () => {
    installBridge();
    assetsPick = () => Promise.resolve([fileNamed('weather-icon.svg')]);
    render(ProjectAssetsPanel);
    await settle();
    pickKind('Image…');
    await settle();

    expect(storedNames).toEqual(['weather-icon.svg']);
    expect(thumbTitles('assets')[0]).toBe('weather-icon.svg');
  });

  it('cancelling shows no tile', async () => {
    installBridge();
    assetsPick = () => Promise.resolve([]);
    render(ProjectAssetsPanel);
    await settle();
    pickKind('Image…');
    await settle();
    expect(tiles()).toBe(0);
  });

  it('font path also shows a loading tile', async () => {
    installBridge();
    holdStores = true;
    assetsPick = () => Promise.resolve([fileNamed('brand.ttf')]);
    render(ProjectAssetsPanel);
    await settle();
    pickKind('Font…');
    await settle();
    expect(tiles()).toBe(1);
  });
});

/**
 * B-021 — `accept` is a bypassable picker hint ("All files" lets the operator pick a
 * pdf/mp3/mp4), so the SELECTION is validated after pick(): unsupported files are
 * rejected BEFORE store (no store call, no tile, no broken thumbnail) and reported via
 * the app's existing toast (`designerStore.showNotice` → `notice`); valid files in the
 * same batch still import + prepend.
 */
describe('post-pick file-type validation (B-021)', () => {
  function pickSharedImage(): void {
    act(() => byLabel('Add shared asset').click());
    act(() => buttonByText('Image…').click());
  }

  it('shared library: all-unsupported selection → no store, no tile, only a notice', async () => {
    installBridge();
    sharedPick = () =>
      Promise.resolve([fileNamed('a.pdf'), fileNamed('b.mp3'), fileNamed('c.mp4')]);
    render(SharedLibraryPanel);
    await settle();
    pickSharedImage();
    await settle();
    expect(storedNames).toEqual([]); // nothing reached the store
    expect(tiles()).toBe(0); // no loading/broken tiles
    const notice = noticeText();
    expect(notice).toContain('a.pdf');
    expect(notice).toContain('b.mp3');
    expect(notice).toContain('c.mp4');
  });

  it('shared library: mixed batch → valid imports + prepends, unsupported skipped + noticed', async () => {
    installBridge();
    sharedList = [meta('old.png')];
    sharedPick = () =>
      Promise.resolve([fileNamed('logo.png'), fileNamed('doc.pdf'), fileNamed('song.mp3')]);
    render(SharedLibraryPanel);
    await settle();
    pickSharedImage();
    await settle();
    expect(storedNames).toEqual(['logo.png']); // only the image was stored
    expect(tiles()).toBe(0);
    expect(thumbTitles('shared')).toEqual(['logo.png', 'old.png']); // valid prepended, no broken tile
    const notice = noticeText();
    expect(notice).toContain('doc.pdf');
    expect(notice).toContain('song.mp3');
    expect(notice).not.toContain('logo.png'); // the valid file is not in the skip notice
  });

  it('project assets, Image…: a pdf alongside an image is skipped + noticed', async () => {
    installBridge();
    assetsPick = () => Promise.resolve([fileNamed('pic.png'), fileNamed('manual.pdf')]);
    render(ProjectAssetsPanel);
    await settle();
    act(() => byLabel('Add asset').dispatchEvent(new Event('pointerdown', { bubbles: true })));
    act(() => buttonByText('Image…').click());
    await settle();
    expect(storedNames).toEqual(['pic.png']);
    expect(tiles()).toBe(0);
    expect(thumbTitles('assets')[0]).toBe('pic.png');
    expect(noticeText()).toContain('manual.pdf');
  });

  it('project assets, Font…: a non-font is skipped + noticed, the font still imports', async () => {
    installBridge();
    assetsPick = () => Promise.resolve([fileNamed('brand.ttf'), fileNamed('evil.exe')]);
    render(ProjectAssetsPanel);
    await settle();
    act(() => byLabel('Add asset').dispatchEvent(new Event('pointerdown', { bubbles: true })));
    act(() => buttonByText('Font…').click());
    await settle();
    expect(storedNames).toEqual(['brand.ttf']);
    expect(tiles()).toBe(0);
    expect(noticeText()).toContain('evil.exe');
    expect(noticeText()).not.toContain('brand.ttf');
  });

  it('project assets, Video…: proven formats are visible and an unknown extension is refused before the modal', async () => {
    installBridge();
    assetsPick = () => Promise.resolve([fileNamed('broadcast-source.mxf')]);
    render(ProjectAssetsPanel);
    await settle();
    act(() => byLabel('Add asset').dispatchEvent(new Event('pointerdown', { bubbles: true })));
    const menuItems = [...container!.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
    expect(menuItems.at(-1)?.textContent?.trim()).toBe('Lottie…');
    const videoButton = menuItems.find((button) => button.textContent?.includes('Video…'));
    if (videoButton === undefined) throw new Error('no Video… button');
    expect(videoButton.textContent?.trim()).toMatch(/MOV · MP4 · WebM · AVI · more$/u);

    const helpButton = byLabel('Video import formats');
    expect(helpButton.title).toBe('Video import formats');
    act(() => helpButton.click());
    const help = document.querySelector<HTMLElement>(
      '[role="dialog"][aria-label="Video import formats"]',
    );
    if (help === null) throw new Error('no video import format help');
    expect([...help.querySelectorAll('p strong')].map((heading) => heading.textContent)).toEqual([
      'Recommended with transparency',
      'Recommended without transparency',
      'File extensions you can select',
      'Image sequence…',
    ]);
    expect(help.textContent).toContain(
      'MOV / QuickTime Animation (QTRLE) or uncompressed AVI / BGRA',
    );
    expect(help.textContent).toContain('MP4 or MOV / H.264, or WebM / VP8 or VP9');
    expect(help.textContent).toContain(
      'MP4, WebM, AVI, MOV, MKV, MPG/MPEG, WMV, FLV, M4V, TS/MTS/M2TS, 3GP and OGV',
    );
    expect(help.textContent).toContain('For numbered images, use Image sequence…');
    const close = help.querySelector<HTMLButtonElement>('button[aria-label="Close"]');
    if (close === null) throw new Error('no Close button in video import format help');
    act(() => close.click());

    act(() => videoButton.click());
    await settle();
    expect(noticeText()).toContain('broadcast-source.mxf');
    expect(noticeText()).toContain('MP4 or MOV / H.264');
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(storedNames).toEqual([]);
  });
});
