import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { deflateSync } from 'node:zlib';
import { expect, test } from './fixtures/designer.js';
import type { Page } from '@playwright/test';

/**
 * 🔴 `D-164` — **A NUMBERED PNG SEQUENCE IMPORTS AS ONE VIDEO LAYER**, in the REAL built app: pick
 * a folder (or files) → the sequence step names every gap → the SAME crop/convert modal a clip uses
 * (real ffmpeg.wasm, the `image2` input) → ONE stored WebM and ONE `video` element.
 *
 * The frames are made here, as real RGBA PNGs: a horizontal WHITE-TO-TRANSPARENT ramp (alpha 255 at
 * the left edge to 0 at the right), white under every alpha. Straight alpha survives only if, after
 * the conversion, the ramp composites over BLACK as its own alpha and over WHITE as white — a
 * premultiply or a matte would darken the second, which is the dirty edge the hard stop forbids.
 */

const SIZE = 64;

/** CRC-32 (PNG's), table-driven. */
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(bytes: Buffer): number {
  let c = 0xffffffff;
  for (const b of bytes) c = (CRC_TABLE[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** The ramp's alpha at column `x`: 255 at the left edge, 0 at the right. */
const rampAlpha = (x: number): number => Math.round(255 * (1 - x / (SIZE - 1)));

type Pixel = readonly [number, number, number, number];

function rgbaPng(width: number, height: number, pixel: (x: number, y: number) => Pixel): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.writeUInt8(8, 8); // bit depth
  ihdr.writeUInt8(6, 9); // RGBA
  const rowBytes = 1 + width * 4;
  const raw = Buffer.alloc(height * rowBytes); // row filter bytes stay 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) raw.set(pixel(x, y), y * rowBytes + 1 + x * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** A white alpha ramp, with a distinct opaque black mark on each numbered frame. */
function rampPng(mark?: number): Buffer {
  return rgbaPng(SIZE, SIZE, (x, y) => {
    const inMark = mark !== undefined && y >= SIZE - 4 && x >= mark * 4 && x < mark * 4 + 4;
    return inMark ? [0, 0, 0, 255] : [255, 255, 255, rampAlpha(x)];
  });
}

async function openSequencePicker(page: Page, source: 'Choose images…' | 'Choose folder…') {
  await page.getByRole('button', { name: 'Add asset' }).dispatchEvent('pointerdown');
  await page.getByRole('menuitem', { name: 'Image sequence…', exact: true }).click();
  const chooser = page.waitForEvent('filechooser');
  await page
    .getByRole('dialog', { name: 'Image sequence' })
    .getByRole('button', { name: source })
    .click();
  return chooser;
}

/** Decode the stored WebM and read one row of the ramp composited over black and over white. */
async function readRamp(page: Page) {
  return page.evaluate(async (size) => {
    const assets = await window.cg.assets.list();
    const vid = assets.find((a) => a.kind === 'video');
    if (vid === undefined) return { ok: false as const, why: 'no stored video asset' };
    const url = await window.cg.assets.url(vid.assetId);
    if (url === null) return { ok: false as const, why: 'no url' };
    const v = document.createElement('video');
    v.muted = true;
    v.preload = 'auto';
    const loaded = await new Promise<boolean>((resolve) => {
      const t = setTimeout(() => resolve(false), 10_000);
      v.onloadeddata = () => {
        clearTimeout(t);
        resolve(true);
      };
      v.onerror = () => {
        clearTimeout(t);
        resolve(false);
      };
      v.src = url;
    });
    if (!loaded) return { ok: false as const, why: 'decode failed' };
    await new Promise<void>((res) => {
      v.onseeked = () => res();
      v.currentTime = v.duration / 2;
    });
    const over = (bg: string): number[] => {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');
      if (g === null) return [];
      g.fillStyle = bg;
      g.fillRect(0, 0, size, size);
      g.drawImage(v, 0, 0);
      const row = g.getImageData(0, size / 2, size, 1).data;
      return Array.from({ length: size }, (_, x) => row[x * 4] ?? -1);
    };
    return {
      ok: true as const,
      width: v.videoWidth,
      height: v.videoHeight,
      duration: v.duration,
      overBlack: over('#000'),
      overWhite: over('#fff'),
      provenance: vid.provenance ?? null,
      filename: vid.filename,
    };
  }, SIZE);
}

test.describe('D-164 — a numbered image sequence imports as ONE video layer', () => {
  test('🔴 a FOLDER with a gap: the gap is named, one video asset + element, and the alpha ramp survives exactly', async ({
    app,
    page,
  }) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cg-pngseq-'));
    try {
      // f_01 … f_10 with f_05 missing; written out of order (the folder's order is not the frames').
      for (const n of [10, 3, 1, 7, 2, 9, 4, 6, 8]) {
        fs.writeFileSync(path.join(dir, `f_${String(n).padStart(2, '0')}.png`), rampPng(n));
      }
      fs.writeFileSync(path.join(dir, 'notes.txt'), 'not a frame');
      await app.newProject('PngSequence');
      await app.setSceneDuration(250);
      await page.getByRole('button', { name: 'Project assets' }).click();

      await (await openSequencePicker(page, 'Choose folder…')).setFiles(dir);

      // ---- the sequence step: the gap NAMED before anything converts ----
      const step = page.getByRole('dialog', { name: 'Image sequence' });
      await expect(step.getByTestId('sequence-summary')).toContainText('64×64');
      const firstThumbnail = step.getByRole('img', { name: 'First frame', exact: true });
      const lastThumbnail = step.getByRole('img', { name: 'Last frame', exact: true });
      await expect(firstThumbnail).toHaveJSProperty('naturalWidth', SIZE);
      await expect(lastThumbnail).toHaveJSProperty('naturalWidth', SIZE);
      await expect(step.locator('figure').filter({ hasText: 'First frame' })).toContainText(
        'f_01.png',
      );
      await expect(step.locator('figure').filter({ hasText: 'Last frame' })).toContainText(
        'f_10.png',
      );
      await expect(step.getByTestId('sequence-missing')).toContainText('f_05.png');
      await expect(step.getByTestId('sequence-ignored')).toContainText('Left out: 1 file');
      await expect(step.getByRole('spinbutton', { name: 'Frame rate' })).toHaveValue('50');
      await step.getByRole('button', { name: 'Import as video…', exact: true }).click();

      // ---- the SAME modal a clip uses ----
      const convert = page.getByRole('dialog', { name: 'Import image sequence' });
      await expect(convert.getByTestId('video-probe-meta')).toContainText('64×64');
      await convert.getByRole('button', { name: 'Convert & import' }).click();
      await convert.getByRole('button', { name: 'Place element' }).click({ timeout: 30_000 });
      await expect(convert).not.toBeAttached();

      // ---- ONE video asset; its provenance says it was a sequence ----
      const ramp = await readRamp(page);
      expect(ramp, JSON.stringify(ramp).slice(0, 400)).toMatchObject({ ok: true });
      if (!ramp.ok) return;
      expect(ramp.filename).toBe('f.webm');
      expect(ramp.provenance?.sequence).toEqual({
        firstFile: 'f_01.png',
        lastFile: 'f_10.png',
        frameCount: 10, // 1 … 10, the gap HELD — never closed up
        fps: 50,
      });
      expect([ramp.width, ramp.height]).toEqual([SIZE, SIZE]);
      expect(ramp.duration).toBeGreaterThan(0.15);
      expect(ramp.duration).toBeLessThan(0.3); // 10 frames at 50 fps = 0.2 s

      // ---- 🔴 THE ALPHA: straight, exact within VP8's lossy alpha plane ----
      // Over BLACK the white ramp reads as its own alpha; over WHITE it stays white (no darkening —
      // a premultiplied or matted path would put ~191 at the midpoint here).
      const blackErr = ramp.overBlack.map((v, x) => Math.abs(v - rampAlpha(x)));
      const worstWhite = Math.min(...ramp.overWhite);
      expect(Math.max(...blackErr), `over black: ${ramp.overBlack.join(',')}`).toBeLessThanOrEqual(
        8,
      );
      expect(worstWhite, `over white: ${ramp.overWhite.join(',')}`).toBeGreaterThanOrEqual(247);
      // The instrument is live: the ramp really spans opaque → transparent.
      expect(ramp.overBlack[0]).toBeGreaterThanOrEqual(247);
      expect(ramp.overBlack[SIZE - 1]).toBeLessThanOrEqual(8);

      // ---- ONE video element on the canvas, rendering a real <video> ----
      await expect(app.inspector.getByRole('textbox', { name: 'Element name' })).toHaveValue(
        'Video',
      );
      await expect(app.inspector.getByTestId('video-provenance-sequence')).toContainText(
        '10 frames · 50 fps',
      );
      await expect(
        page.frameLocator('iframe[title="cgpreview"]').locator('video[data-cg-asset-id]'),
      ).toBeAttached({ timeout: 15_000 });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('a mixed-size PNG sequence fits into the selected output with alpha and keeps each picture in order', async ({
    app,
    page,
  }) => {
    test.setTimeout(120_000);
    const files = [
      { name: 'mixed_01.png', buffer: rgbaPng(64, 32, () => [240, 24, 24, 255]) },
      { name: 'mixed_02.png', buffer: rgbaPng(32, 64, () => [24, 240, 24, 255]) },
      { name: 'mixed_03.png', buffer: rgbaPng(64, 64, () => [24, 24, 240, 128]) },
    ].map((file) => ({ ...file, mimeType: 'image/png' }));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cg-pngseq-mixed-'));
    try {
      for (const file of files) fs.writeFileSync(path.join(dir, file.name), file.buffer);
      await app.newProject('Mixed PNG sequence');
      await app.setSceneDuration(250);
      await page.getByRole('button', { name: 'Project assets' }).click();

      const step = page.getByRole('dialog', { name: 'Image sequence', exact: true });
      const convert = page.getByRole('dialog', { name: 'Import image sequence', exact: true });
      const width = step.getByRole('spinbutton', { name: 'Output width' });
      const height = step.getByRole('spinbutton', { name: 'Output height' });
      async function chooseOutput(outputWidth: number): Promise<void> {
        await expect(step.getByTestId('sequence-size')).toContainText(
          '1 of 3 readable frames match 64×32. Different sizes (2)',
        );
        await step.getByRole('combobox', { name: 'Frame sizes' }).selectOption('resize');
        await expect(width).toHaveValue('64');
        await expect(height).toHaveValue('32');
        await width.fill(String(outputWidth));
        await height.fill('80');
        await step.getByRole('spinbutton', { name: 'Frame rate' }).fill('2');
        await step.getByRole('button', { name: 'Import as video…', exact: true }).click();
        await expect(convert.getByTestId('video-probe-meta')).toContainText(`${outputWidth}×80`);
        await convert.getByRole('button', { name: 'Convert & import' }).click();
      }

      await (await openSequencePicker(page, 'Choose folder…')).setFiles(dir);
      await chooseOutput(80);
      await convert.getByRole('button', { name: 'Place element' }).click({ timeout: 30_000 });
      await expect(convert).not.toBeAttached();

      const video = app.canvasFrame.locator('video[data-cg-element-id]');
      const readPixels = () =>
        video.evaluate((media: HTMLVideoElement) => {
          if (media.readyState < 2 || media.seeking) return null;
          const canvas = document.createElement('canvas');
          canvas.width = media.videoWidth;
          canvas.height = media.videoHeight;
          const context = canvas.getContext('2d')!;
          context.drawImage(media, 0, 0);
          function sample(x: number, y: number): string {
            const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(x, y, 1, 1).data;
            if (a < 8) return 'transparent';
            if (r > 160 && g < 64 && b < 64 && a > 245) return 'red';
            if (g > 160 && r < 64 && b < 64 && a > 245) return 'green';
            if (b > 160 && r < 64 && g < 64 && a > 116 && a < 140) return 'half-blue';
            return [r, g, b, a].join(',');
          }
          return {
            size: [media.videoWidth, media.videoHeight],
            center: sample(40, 40),
            top: sample(40, 8),
            left: sample(8, 40),
          };
        });
      for (const sample of [
        { frame: 12, center: 'red', top: 'transparent', left: 'red' },
        { frame: 37, center: 'green', top: 'green', left: 'transparent' },
        { frame: 62, center: 'half-blue', top: 'half-blue', left: 'half-blue' },
      ]) {
        const { frame, ...pixels } = sample;
        await app.scrubToFrame(frame);
        await expect.poll(readPixels).toEqual({ size: [80, 80], ...pixels });
      }

      // Selecting the files directly uses the same size settings in the duplicate key.
      await (await openSequencePicker(page, 'Choose images…')).setFiles(files);
      await chooseOutput(80);
      await expect(convert.getByRole('button', { name: 'Use existing' })).toBeVisible();
      await convert.getByRole('button', { name: 'Use existing' }).click();
      await expect(convert).not.toBeAttached();

      await (await openSequencePicker(page, 'Choose images…')).setFiles(files);
      await chooseOutput(96);
      await convert.getByRole('button', { name: 'Place element' }).click({ timeout: 30_000 });
      await expect(convert).not.toBeAttached();
      const settings = await page.evaluate(async () =>
        (await window.cg.assets.list())
          .filter((asset) => asset.kind === 'video')
          .map((asset) => asset.provenance?.sequence?.normalization)
          .sort((a, b) => (a?.width ?? 0) - (b?.width ?? 0)),
      );
      expect(settings).toEqual([
        { width: 80, height: 80, fit: 'contain' },
        { width: 96, height: 80, fit: 'contain' },
      ]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('🔴 TWO sequences in one pick: the author picks one; the SAME frames again are offered back, not re-encoded', async ({
    app,
    page,
  }) => {
    const files = [
      ...[1, 2, 3, 4].map((n) => ({ name: `a_${String(n)}.png`, buffer: rampPng(n) })),
      ...[1, 2, 3].map((n) => ({ name: `b_${String(n)}.png`, buffer: rampPng(n + 5) })),
    ].map((f) => ({ ...f, mimeType: 'image/png' }));
    await app.newProject('PngSequenceTwice');
    await app.setSceneDuration(250);
    await page.getByRole('button', { name: 'Project assets' }).click();

    for (const attempt of [1, 2]) {
      await (await openSequencePicker(page, 'Choose images…')).setFiles(files);
      const step = page.getByRole('dialog', { name: 'Image sequence' });
      const choice = step.getByRole('combobox', { name: 'Sequence' });
      await expect(choice.locator('option')).toHaveText([
        'a_1.png … a_4.png (4 frames)',
        'b_1.png … b_3.png (3 frames)',
      ]);
      await choice.selectOption({ label: 'b_1.png … b_3.png (3 frames)' });
      await expect(step.getByTestId('sequence-summary')).toContainText('b_1.png … b_3.png');
      const firstFrame = step.getByRole('img', { name: 'First frame', exact: true });
      const lastFrame = step.getByRole('img', { name: 'Last frame', exact: true });
      await expect(firstFrame).toHaveJSProperty('naturalWidth', SIZE);
      await expect(lastFrame).toHaveJSProperty('naturalWidth', SIZE);
      await expect(step.locator('figure').filter({ hasText: 'First frame' })).toContainText(
        'b_1.png',
      );
      await expect(step.locator('figure').filter({ hasText: 'Last frame' })).toContainText(
        'b_3.png',
      );
      await step.getByRole('button', { name: 'Import as video…', exact: true }).click();

      const convert = page.getByRole('dialog', { name: 'Import image sequence' });
      await expect(convert.getByTestId('video-probe-meta')).toContainText('64×64');
      await convert.getByRole('button', { name: 'Convert & import' }).click();
      if (attempt === 1) {
        await convert.getByRole('button', { name: 'Place element' }).click({ timeout: 30_000 });
      } else {
        // 🔴 The same frames at the same rate: offered back BEFORE any encode.
        await expect(convert.getByText('already imported')).toBeVisible({ timeout: 25_000 });
        await convert.getByRole('button', { name: 'Use existing' }).click();
      }
      await expect(convert).not.toBeAttached();
    }
    const videos = await page.evaluate(
      async () => (await window.cg.assets.list()).filter((a) => a.kind === 'video').length,
    );
    expect(videos, 'the second import stored a second copy').toBe(1);
  });

  test('🔴 Cancel leaves the project unchanged — at the sequence step and at the convert step', async ({
    app,
    page,
  }) => {
    const files = [1, 2, 3].map((n) => ({
      name: `c_${String(n)}.png`,
      mimeType: 'image/png',
      buffer: rampPng(n),
    }));
    await app.newProject('PngSequenceCancel');
    await page.getByRole('button', { name: 'Project assets' }).click();

    // At the sequence step.
    await (await openSequencePicker(page, 'Choose images…')).setFiles(files);
    const step = page.getByRole('dialog', { name: 'Image sequence' });
    await step.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(step).not.toBeAttached();

    // At the convert step, after the probe.
    await (await openSequencePicker(page, 'Choose images…')).setFiles(files);
    await step.getByRole('button', { name: 'Import as video…', exact: true }).click();
    const convert = page.getByRole('dialog', { name: 'Import image sequence' });
    await expect(convert.getByTestId('video-probe-meta')).toContainText('64×64');
    await convert.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(convert).not.toBeAttached();

    const stored = await page.evaluate(async () => (await window.cg.assets.list()).length);
    expect(stored).toBe(0);
    await expect(app.inspector.getByRole('textbox', { name: 'Element name' })).not.toBeAttached();
  });
});

/** Alternate RGB24 with RGBA to catch a graph reset dropping pictures mid-hold. */
function solidRgbPng(colour: Pixel): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(SIZE, 0);
  header.writeUInt32BE(SIZE, 4);
  header[8] = 8;
  header[9] = 2;
  const scanline = Buffer.alloc(1 + SIZE * 3);
  scanline.fill(Buffer.from(colour.slice(0, 3)), 1);
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(Array.from({ length: SIZE }, () => scanline)))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

test('D-225 — five two-second pictures hold through the last frame and extend the composition in one undo step', async ({
  app,
  page,
}) => {
  test.setTimeout(120_000);
  const colours: Pixel[] = [
    [240, 24, 24, 255],
    [24, 240, 24, 255],
    [24, 24, 240, 255],
    [240, 240, 24, 255],
    [24, 240, 240, 255],
  ];
  const files = colours.map((colour, index) => ({
    name: `hold_${String(index + 1)}.png`,
    mimeType: 'image/png',
    buffer: index % 2 === 0 ? rgbaPng(SIZE, SIZE, () => colour) : solidRgbPng(colour),
  }));
  await app.newProject('Two seconds per picture');
  const duration = page.getByLabel('Scene duration in frames', { exact: true });
  await expect(duration).toHaveValue('50');
  await page.getByRole('button', { name: 'Project assets' }).click();
  const step = page.getByRole('dialog', { name: 'Image sequence', exact: true });
  const convert = page.getByRole('dialog', { name: 'Import image sequence', exact: true });
  async function importPictures(unit: 'seconds' | 'frames'): Promise<void> {
    await (await openSequencePicker(page, 'Choose images…')).setFiles(files);
    const summary = step.getByTestId('sequence-summary');
    await expect(summary).toContainText('0.10 s');
    await step.getByRole('combobox', { name: 'Timing', exact: true }).selectOption('duration');
    await expect(step.getByLabel('Time per image', { exact: true })).toHaveValue('2');
    const units = step.getByRole('combobox', { name: 'Time unit' });
    await expect(units).toHaveValue('seconds');
    if (unit === 'frames') {
      await units.selectOption('frames');
      const hold = step.getByLabel('Time per image', { exact: true });
      await expect(hold).toHaveValue('100');
      await hold.fill('25');
      await expect(summary).toContainText('125 video frames · 2.50 s');
      await units.selectOption('seconds');
      await expect(hold).toHaveValue('0.5');
      await units.selectOption('frames');
      await hold.fill('100');
    }
    await expect(
      step.getByRole('checkbox', { name: 'Extend composition if needed' }),
    ).toBeChecked();
    await expect(summary).toContainText('10.00 s');
    await step.getByRole('button', { name: 'Import as video…', exact: true }).click();
    await expect(convert.getByTestId('video-probe-meta')).toContainText('10.00 s');
    await expect(convert.getByTestId('video-probe-meta')).toContainText(
      unit === 'frames' ? '100 frames per image' : '2 s per image',
    );
    await convert.getByRole('button', { name: 'Convert & import' }).click();
  }
  await importPictures('frames');
  await convert.getByRole('button', { name: 'Place element' }).click({ timeout: 30_000 });
  await expect(convert).not.toBeAttached();
  const placed = app.canvasFrame.locator('video[data-cg-element-id]');
  await expect(placed).toHaveCount(1);
  await expect.poll(() => app.timelineRowIds()).toHaveLength(1);
  await app.deselect();
  await expect(duration).toHaveValue('500');

  // Decode the stored WebM independently of the timeline and its poster. Check the last
  // frame of each hold and the first frame of the next, including frame 499 of the clip.
  const decoded = await page.evaluate(async () => {
    const videos = (await window.cg.assets.list()).filter((asset) => asset.kind === 'video');
    const [asset] = videos;
    if (!asset || videos.length !== 1) throw new Error('Expected one stored clip');
    const url = await window.cg.assets.url(asset.assetId);
    if (url === null) throw new Error('Missing stored WebM');
    const video = document.createElement('video');
    video.muted = true;
    video.preload = 'auto';
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error('Cannot decode the stored WebM'));
      video.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('Cannot read the decoded pixels');
    const samples: number[][] = [];
    for (const frame of [0, 99, 100, 199, 200, 299, 300, 399, 400, 499]) {
      if (frame > 0) {
        await new Promise<void>((resolve, reject) => {
          video.onseeked = () => resolve();
          video.onerror = () => reject(new Error(`Seek failed at frame ${String(frame)}`));
          video.currentTime = (frame + 0.25) / 50;
        });
      }
      context.drawImage(video, 0, 0, 1, 1);
      samples.push(Array.from(context.getImageData(0, 0, 1, 1).data));
    }
    return { duration: video.duration, samples };
  });
  expect(decoded.duration).toBe(10);
  // VP8 is lossy. Compare the bright and dark channels of each colour, including alpha.
  const brightChannels = (values: readonly number[]) => values.map((value) => value > 128);
  expect(decoded.samples.map(brightChannels)).toEqual(
    colours.flatMap((colour) => [brightChannels(colour), brightChannels(colour)]),
  );

  await app.undo();
  await expect(placed).toHaveCount(0);
  await expect.poll(() => app.timelineRowIds()).toHaveLength(0);
  await expect(duration).toHaveValue('50');
  await app.setSceneDuration(600);
  await importPictures('seconds');
  await convert.getByRole('button', { name: 'Use existing' }).click({ timeout: 30_000 });
  await expect(convert).not.toBeAttached();
  await expect(placed).toHaveCount(1);
  await app.deselect();
  await expect(duration).toHaveValue('600');
});
