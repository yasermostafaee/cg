import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { SceneSchema } from '@cg/shared-schema';
import { packProject } from '@cg/vcg-format';
import { expect, test } from './fixtures/designer.js';

// The moving alpha stripe in the committed WebM is 88 frames at 25 fps.
// Scale the owner's 217 → 449 → 542 markers down to this clip for CI.
const fps = 25;
const contentStart = 30;
const outPoint = 66; // Default Outro start at 75% of the clip.
const end = 88;

async function freezeProject(autoOut: boolean) {
  const savedAt = '2026-12-12T00:00:00.000Z';
  const clip = readFileSync(new URL('./fixtures/seek-safe-64x64.webm', import.meta.url));
  const sha256 = createHash('sha256').update(clip).digest('hex');
  const path = `assets/video/${sha256}.webm`;
  const assetId = 'stripe-asset';
  // Keep the video alone. A synthetic keyframe or lifespan would force a sweep
  // even when the lifecycle incorrectly treats the Follow middle as static.
  const stripe = {
    type: 'video',
    id: 'stripe',
    name: 'Stripe',
    assetId,
    durationMs: (end / fps) * 1000,
    phases: { source: 'composition' },
    opacity: 1,
    visible: true,
    locked: false,
    zIndex: 0,
    transform: {
      position: { x: 120, y: 100 },
      size: { w: 128, h: 128 },
      scale: { x: 1, y: 1 },
      rotation: 0,
      anchor: { x: 0.5, y: 0.5 },
    },
  };
  const main = {
    id: 'main',
    name: 'Main',
    editorBackdrop: 'transparent',
    resolution: { width: 640, height: 360 },
    frameRange: { in: 0, out: end },
    ...(autoOut ? { lifecycle: { contentStart, outPoint } } : {}),
    playout: autoOut
      ? { mode: 'auto-out', holdBehavior: 'freeze', holdSource: 'timed', holdMs: 200 }
      : { mode: 'static', holdBehavior: 'freeze' },
    layers: [
      {
        id: 'video-layer',
        name: 'Video',
        blendMode: 'normal',
        visible: true,
        locked: false,
        children: [stripe],
      },
    ],
  };
  const scene = SceneSchema.parse({
    ...main,
    id: 'video-freeze',
    schemaVersion: 1,
    templateType: 'custom',
    frameRate: fps,
    safeAreas: { title: 10, action: 5 },
    layers: [],
    fields: [],
    bindings: [],
    fonts: [],
    entryCompositionId: main.id,
    compositions: [main],
    metadata: { createdAt: savedAt, updatedAt: savedAt },
  });
  return packProject({
    scene,
    index: [
      { assetId, sha256, path, kind: 'video', filename: 'stripe.webm', byteSize: clip.byteLength },
    ],
    files: new Map([[path, clip]]),
    savedAt,
  });
}

test('B-492 · Manual Follow plays from zero with automatic Hold start and exits on Stop', async ({
  app,
}) => {
  const bytes = await freezeProject(false);
  const chooser = app.page.waitForEvent('filechooser');
  await app.page.getByRole('button', { name: 'Import project', exact: true }).click();
  await (
    await chooser
  ).setFiles({
    name: 'manual-auto-hold.cgproj',
    mimeType: 'application/zip',
    buffer: Buffer.from(bytes),
  });
  await app.expectStudio();
  const transport = app.page.getByLabel('Playback transport');
  const press = (name: string) => transport.getByRole('button', { name, exact: true }).click();
  const ruler = app.page.getByRole('slider', { name: 'Frame ruler' });
  const video = app.canvasFrame.locator('video[data-cg-element-id="stripe"]');
  await expect(video).toBeVisible();
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState))
    .toBeGreaterThanOrEqual(2);
  // Only author Outro start. Setting even one Hold marker masks this regression.
  await app.addOutPoint();
  await app.setPlayoutTiming('manual');
  await expect(app.inspector.getByRole('button', { name: 'Set hold start' })).toBeVisible();
  await expect(app.inspector.getByRole('combobox', { name: 'On hold' })).toHaveValue('freeze');
  await press('Rehearse preview');

  // Capture the ruler and actual alpha stripe together, including the short exit.
  const trace = await ruler.evaluateHandle((node) => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    const samples: { frame: number; time: number; stripe: string }[] = [];
    const sample = () => {
      const doc = document.querySelector<HTMLIFrameElement>(
        'iframe[title="cgpreview"]',
      )?.contentDocument;
      if (doc?.body.classList.contains('cg-rehearse-cleared')) return;
      const media = doc?.querySelector<HTMLVideoElement>('video[data-cg-element-id="stripe"]');
      if (
        media &&
        !media.paused &&
        !media.seeking &&
        media.readyState >= 2 &&
        media.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      ) {
        ctx.clearRect(0, 0, 64, 1);
        ctx.drawImage(media, 0, 32, 64, 1, 0, 0, 64, 1);
        const row = ctx.getImageData(0, 0, 64, 1).data;
        const stripe = Array.from({ length: 64 }, (_, x) =>
          row[x * 4 + 3]! > 127 ? '1' : '0',
        ).join('');
        samples.push({
          frame: Number(node.getAttribute('aria-valuenow')),
          time: media.currentTime,
          stripe,
        });
      }
      requestAnimationFrame(sample);
    };
    sample();
    return samples;
  });
  const started = await app.page.evaluate(() => performance.now());
  await press('Play');
  await expect(ruler).toHaveAttribute('aria-valuenow', String(outPoint));
  const elapsed = (await app.page.evaluate(() => performance.now())) - started;
  expect(elapsed).toBeGreaterThan(((outPoint - 3) * 1000) / fps);
  await expect
    .poll(() =>
      video.evaluate((v: HTMLVideoElement) => (v.paused && !v.seeking ? v.currentTime : -1)),
    )
    .toBeCloseTo(outPoint / fps, 2);

  await press('Stop');
  await expect(app.canvasFrame.locator('body')).toHaveClass(/cg-rehearse-cleared/);
  await expect(ruler).toHaveAttribute('aria-valuenow', String(end));
  await expect(video).not.toBeVisible();
  const samples = await trace.jsonValue();
  await trace.dispose();
  for (const [from, to] of [
    [0, outPoint / 2],
    [outPoint / 2, outPoint],
    [outPoint, end],
  ] as const) {
    const moving = samples.filter(
      ({ frame, time }) => frame > from && frame < to && time * fps > from && time * fps < to,
    );
    expect(new Set(moving.map(({ frame }) => frame)).size).toBeGreaterThan(1);
    expect(new Set(moving.map(({ stripe }) => stripe)).size).toBeGreaterThan(1);
  }
});

for (const mode of ['manual', 'auto-out'] as const) {
  test(`B-482 · ${mode} plays visible Follow frames from Hold to Out, exits and scrubs again`, async ({
    app,
  }) => {
    const bytes = await freezeProject(mode === 'auto-out');
    const chooser = app.page.waitForEvent('filechooser');
    await app.page.getByRole('button', { name: 'Import project', exact: true }).click();
    await (
      await chooser
    ).setFiles({
      name: 'freeze.cgproj',
      mimeType: 'application/zip',
      buffer: Buffer.from(bytes),
    });
    await app.expectStudio();
    const transport = app.page.getByLabel('Playback transport');
    const press = (name: string) => transport.getByRole('button', { name, exact: true }).click();
    const ruler = app.page.getByRole('slider', { name: 'Frame ruler' });
    const video = app.canvasFrame.locator('video[data-cg-element-id="stripe"]');

    await expect(video).toBeVisible();
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState))
      .toBeGreaterThanOrEqual(2);

    if (mode === 'manual') {
      // Set the markers AFTER the preview decoder is warm, as when importing a new video.
      await app.addOutPoint();
      await app.setPlayoutTiming('manual');
      await app.inspector.getByRole('button', { name: 'Set hold start' }).click();
      await app.dragContentStartMarkerToFraction(contentStart / end);
    }
    await press('Rehearse preview');
    // Sample both the real ruler and the decoded picture in the same paint. A
    // currentTime seek alone cannot prove that the stripe actually moved.
    const trace = await ruler.evaluateHandle((node) => {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 1;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas 2D context unavailable');
      const samples: { frame: number; time: number; paused: boolean; stripe: string }[] = [];
      const sample = () => {
        const doc = document.querySelector<HTMLIFrameElement>(
          'iframe[title="cgpreview"]',
        )?.contentDocument;
        if (doc?.body.classList.contains('cg-rehearse-cleared')) return;
        const media = doc?.querySelector<HTMLVideoElement>('video[data-cg-element-id="stripe"]');
        if (
          media &&
          media.readyState >= 2 &&
          !media.seeking &&
          media.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        ) {
          ctx.clearRect(0, 0, 64, 1);
          ctx.drawImage(media, 0, 32, 64, 1, 0, 0, 64, 1);
          const row = ctx.getImageData(0, 0, 64, 1).data;
          const stripe = Array.from({ length: 64 }, (_, x) =>
            row[x * 4 + 3]! > 127 ? '1' : '0',
          ).join('');
          samples.push({
            frame: Number(node.getAttribute('aria-valuenow')),
            time: media.currentTime,
            paused: media.paused,
            stripe,
          });
        }
        requestAnimationFrame(sample);
      };
      sample();
      return samples;
    });
    await press('Play');
    if (mode === 'manual') {
      await expect(ruler).toHaveAttribute('aria-valuenow', String(outPoint));
      await expect
        .poll(() =>
          video.evaluate((v: HTMLVideoElement) => (v.paused && !v.seeking ? v.currentTime : -1)),
        )
        .toBeCloseTo(outPoint / fps, 2);

      const heldFrom = await trace.evaluate((samples) => samples.length);
      // Stay parked for several source frames before the operator requests the exit.
      await app.page.waitForTimeout(320);
      const held = await trace.evaluate((samples, start) => samples.slice(start), heldFrom);
      expect(held.length).toBeGreaterThan(1);
      expect(
        held.every(
          ({ frame, time, paused }) =>
            frame === outPoint && paused && Math.round(time * fps) === outPoint,
        ),
      ).toBe(true);
      expect(new Set(held.map(({ stripe }) => stripe)).size).toBe(1);
      expect(held[0]?.stripe).toContain('1');

      await press('Stop');
    }
    await expect(app.canvasFrame.locator('body')).toHaveClass(/cg-rehearse-cleared/, {
      timeout: 12_000,
    });
    await expect(ruler).toHaveAttribute('aria-valuenow', String(end));
    await expect(video).not.toBeVisible();
    const samples = await trace.jsonValue();
    await trace.dispose();
    for (const [from, to] of [
      [outPoint, end],
      [0, contentStart],
      [contentStart, outPoint],
    ] as const) {
      const moving = samples.filter(
        ({ frame, time, paused }) =>
          !paused && frame > from && frame < to && time * fps > from && time * fps < to,
      );
      expect(
        new Set(moving.map(({ stripe }) => stripe)).size,
        `Decoded motion from ${String(from)} to ${String(to)}`,
      ).toBeGreaterThan(1);
    }
    // Remain in Rehearse while a deliberate seek restores the frame after the exit.
    for (const f of [13, 43]) {
      await app.scrubToFrame(f);
      await expect(video).toBeVisible();
      await expect
        .poll(() =>
          video.evaluate((v: HTMLVideoElement) =>
            v.paused && !v.seeking ? Math.round(v.currentTime * 25) : -1,
          ),
        )
        .toBe(f);
    }
    await expect(transport.getByRole('button', { name: 'Rehearse preview' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(
      app.page.getByRole('combobox', { name: 'On hold' }).locator('option:checked'),
    ).toHaveText('Freeze at stop');
  });
}

test('B-492 · Follow ruler traverses Static and Manual Loop with automatic or marked Hold', async ({
  app,
}) => {
  const chooser = app.page.waitForEvent('filechooser');
  await app.page.getByRole('button', { name: 'Import project', exact: true }).click();
  await (
    await chooser
  ).setFiles({
    name: 'follow-loop.cgproj',
    mimeType: 'application/zip',
    buffer: Buffer.from(await freezeProject(false)),
  });
  await app.expectStudio();
  const transport = app.page.getByLabel('Playback transport');
  const press = (name: string) => transport.getByRole('button', { name, exact: true }).click();
  const ruler = app.page.getByRole('slider', { name: 'Frame ruler' });
  const video = app.canvasFrame.locator('video[data-cg-element-id="stripe"]');
  for (const mode of ['Static', 'Manual Loop', 'Manual Loop with marker']) {
    await test.step(mode, async () => {
      const marked = mode === 'Manual Loop with marker';
      if (mode === 'Manual Loop') {
        await app.setPlayoutTiming('manual');
        await app.inspector.getByRole('combobox', { name: 'On hold' }).selectOption('loop');
      } else if (marked) {
        await app.inspector.getByRole('button', { name: 'Set hold start' }).click();
        await app.dragContentStartMarkerToFraction(contentStart / end);
      }
      await press('Rehearse preview');
      await expect(ruler).toHaveAttribute('aria-valuenow', '0');
      await expect
        .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState))
        .toBeGreaterThanOrEqual(2);
      // Capture every committed ruler change, including a terminal flash between paints.
      const trace = await ruler.evaluateHandle((node) => {
        const samples = [{ frame: 0, at: performance.now() }];
        const observer = new MutationObserver((changes) => {
          const at = performance.now();
          for (const change of changes) samples.push({ frame: Number(change.oldValue), at });
          samples.push({ frame: Number(node.getAttribute('aria-valuenow')), at });
        });
        observer.observe(node, { attributeFilter: ['aria-valuenow'], attributeOldValue: true });
        return { samples, observer };
      });
      await press('Play');
      const target = mode === 'Static' ? end : outPoint;
      if (marked) {
        await expect
          .poll(() =>
            trace.evaluate(({ samples }) =>
              samples.some(({ frame }, i) => frame < (samples[i - 1]?.frame ?? 0)),
            ),
          )
          .toBe(true);
      } else {
        await expect(ruler).toHaveAttribute('aria-valuenow', String(target));
      }
      const samples = await trace.evaluate(({ observer, samples }) => {
        observer.disconnect();
        return samples;
      });
      await trace.dispose();
      const wrap = samples.findIndex(({ frame }, i) => frame < (samples[i - 1]?.frame ?? 0));
      const firstPass = marked ? samples.slice(0, wrap) : samples;
      if (marked) {
        expect(firstPass.at(-1)?.frame).toBeGreaterThanOrEqual(outPoint - 5);
        expect(samples[wrap]?.frame).toBeGreaterThanOrEqual(contentStart);
        expect(samples[wrap]?.frame).toBeLessThan(contentStart + 6);
      } else expect(wrap).toBe(-1);
      const first = firstPass[0]!;
      expect(firstPass.every(({ frame, at }) => frame <= ((at - first.at) * fps) / 1000 + 3)).toBe(
        true,
      );
      for (const [lo, hi] of [
        [0, contentStart],
        [contentStart, target],
      ] as const) {
        const frames = firstPass.map(({ frame }) => frame).filter((f) => f > lo && f < hi);
        expect(new Set(frames).size).toBeGreaterThan(1);
      }
      await press('Stop');
      await expect(app.canvasFrame.locator('body')).toHaveClass(/cg-rehearse-cleared/);
      await press('Rehearse preview');
      await expect(video).toBeVisible();
    });
  }
});
