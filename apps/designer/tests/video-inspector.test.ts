/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { AssetMeta } from '@cg/shared-ipc';
import type { Scene, VideoElement } from '@cg/shared-schema';
import { MemoryKv, MemoryWorkspace } from '@cg/storage';
import { ProjectStore } from '../src/platform/ProjectStore.js';
import { designerStore, editSceneOf } from '../src/renderer/state/store.js';
import { defaultVideo } from '../src/renderer/state/element-defaults.js';
import { StyleSection } from '../src/renderer/features/inspector/StyleSection.js';

/**
 * D-128 Phase 3 / D-187 — the video element Inspector: poster preview, the
 * preserved timing in older projects, and the read-only provenance note. Hold behaviour
 * and Hold participation are authored once in the composition Playback panel.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noUnsub = (): void => undefined;
const VIDEO_ASSET: AssetMeta = {
  assetId: 'asset-clip',
  kind: 'video',
  filename: 'Lower_Default.webm',
  sha256: 'a'.repeat(64),
  byteSize: 4096,
  workingPath: 'projects/p/assets/video/x.webm',
  provenance: {
    sourceFilename: 'Lower_Default.avi',
    sourceFps: 25,
    targetFps: 50,
    sourceWidth: 1920,
    sourceHeight: 282,
    sourceSha256: 'b'.repeat(64),
  },
};

(window as unknown as { cg: unknown }).cg = {
  assets: {
    list: () => Promise.resolve([VIDEO_ASSET]),
    url: () => Promise.resolve('blob:vid'),
    onImported: () => noUnsub,
    onCleared: () => noUnsub,
  },
  sharedImages: {
    list: () => Promise.resolve([]),
    url: () => Promise.resolve(null),
    onImported: () => noUnsub,
  },
};

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  const projects = new ProjectStore(new MemoryWorkspace(), new MemoryKv());
  const { scene } = projects.newScene('demo', 'custom');
  designerStore.setScene({ ...scene, frameRate: 50 } as Scene, null);
});

afterEach(() => {
  if (root !== null) act(() => root!.unmount());
  root = null;
  container?.remove();
  container = null;
  designerStore._reset();
});

async function render(el: VideoElement): Promise<HTMLDivElement> {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(createElement(StyleSection, { element: el, selectedKeyframe: null }));
  });
  await act(async () => {
    await Promise.resolve(); // let useAssets.list() + useAssetUrl() resolve
  });
  return container;
}

const el = (over: Partial<VideoElement> = {}): VideoElement => ({
  ...defaultVideo('v1', 960, 540, 'asset-clip', 40_000, { width: 1920, height: 282 }),
  ...over,
});

describe('VideoSections inspector (D-128 Phase 3)', () => {
  it('shows the poster and read-only provenance without duplicating composition Hold controls', async () => {
    const c = await render(el());
    // poster preview is a seeked <video>, not a placeholder
    expect(c.querySelector('video')?.getAttribute('src')).toBe('blob:vid');
    // D-176 / D-187 — both controls have one authoring surface: composition Playback.
    expect(c.querySelector('[aria-label="on hold"]')).toBeNull();
    expect(c.querySelector('[aria-label="drives hold"]')).toBeNull();
    // decision (e) — provenance surfaced READ-ONLY, naming the source + the conform
    const prov = c.querySelector('[data-testid="video-provenance"]');
    expect(prov?.textContent).toContain('Lower_Default.avi');
    expect(prov?.textContent).toContain('1920×282');
    expect(prov?.textContent).toContain('25→50 fps');
  });

  it('with NO phase marks: offers Follow composition only and the whole-clip explanation', async () => {
    const c = await render(el());
    expect(c.textContent).toContain('No phase marks');
    const addBtn = [...c.querySelectorAll('button')].find((b) =>
      (b.textContent ?? '').includes('Add phase marks'),
    );
    const followBtn = [...c.querySelectorAll('button')].find((b) =>
      (b.textContent ?? '').includes('Follow composition'),
    );
    expect(addBtn).toBeUndefined();
    expect(followBtn).toBeTruthy();
    expect(c.querySelector('[aria-label="in point"]')).toBeNull();
    expect(c.querySelector('[aria-label="out point"]')).toBeNull();
  });

  it('preserves legacy timing and seeks its poster without offering manual edits', async () => {
    const video = el({ phases: { introEnd: 8000, outroStart: 30_000 } });
    designerStore.addElement(video);
    const stored = () => {
      const state = designerStore.get();
      const scene = editSceneOf(state.scene, state.activeCompositionId);
      const clip = scene?.layers.flatMap((layer) => layer.children).find((v) => v.id === video.id);
      if (clip?.type !== 'video') throw new Error('Missing video layer');
      return clip.phases;
    };
    const c = await render(video);
    expect(stored()).toEqual({ introEnd: 8000, outroStart: 30_000 });
    expect(c.textContent).toContain('Saved video timing');
    expect(c.textContent).not.toContain('Add phase marks');
    expect(c.textContent).not.toContain('Poster frame:');
    expect(c.querySelector('[aria-label="in point"]')).toBeNull();
    expect(c.querySelector('[aria-label="out point"]')).toBeNull();
    // Signal metadata availability and verify the actual seek request for the old In point.
    const poster = c.querySelector('video');
    if (!poster) throw new Error('Missing video poster');
    Object.defineProperty(poster, 'duration', { value: 40 });
    Object.defineProperty(poster, 'readyState', { value: 2 });
    poster.dispatchEvent(new Event('loadedmetadata'));
    await Promise.resolve();
    expect(poster.currentTime).toBe(8);
    poster.dispatchEvent(new Event('seeked'));
    const buttons = [...c.querySelectorAll('button')];
    expect(buttons.some((b) => b.textContent?.trim() === 'Clear phase marks')).toBe(false);
    const follow = buttons.find((b) => b.textContent?.trim() === 'Follow composition');
    if (!follow) throw new Error('Missing Follow composition');
    act(() => follow.click());
    expect(stored()).toEqual({ source: 'composition', introEnd: 8000, outroStart: 30_000 });
  });

  it('never exposes the clip inner content (opaque by design) — no source-editing field', async () => {
    const c = await render(el());
    // the section is titled "Video" and shows no crop/source editor
    expect(c.textContent).toContain('Video');
    expect(c.textContent).not.toContain('Re-crop');
    expect(c.textContent).not.toContain('Edit source');
  });
});
