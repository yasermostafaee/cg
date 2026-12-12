import { SceneSchema } from '@cg/shared-schema';
import { packProject } from '@cg/vcg-format';
import { expect, test } from './fixtures/designer.js';

async function freezeProject(nested: boolean, manual: boolean) {
  const savedAt = '2026-12-12T00:00:00.000Z';
  const base = {
    visible: true,
    locked: false,
    zIndex: 0,
    opacity: 1,
    transform: {
      position: { x: 150, y: 630 },
      size: { w: 940, h: 120 },
      scale: { x: 1, y: 1 },
      rotation: 0,
      anchor: { x: 0.5, y: 0.5 },
    },
  };
  const layer = (id: string, ...children: unknown[]) => [
    { id, name: id, visible: true, locked: false, blendMode: 'normal', children },
  ];
  // Deliberately no lifespan or animation on the rectangle. Either could mask the bug.
  const bar = {
    ...base,
    id: 'bar',
    name: 'Rectangle',
    type: 'shape',
    shape: 'rect',
    fill: { kind: 'solid', color: '#33879D' },
  };
  const title = {
    ...base,
    id: 'caption',
    name: 'Title',
    type: 'text',
    text: 'اکنون',
    transform: { ...base.transform, position: { x: 0, y: 120 }, size: { w: 940, h: 60 } },
    align: 'center',
    verticalAlign: 'middle',
    direction: 'rtl',
    fitMode: 'fixed',
    overflow: 'clip',
    wrap: false,
    color: '#FFFFFF',
    font: {
      family: 'Vazirmatn',
      weight: 700,
      style: 'normal',
      size: 44,
      lineHeight: 1.15,
      letterSpacing: 0,
    },
    animation: {
      tracks: {
        'position.y': {
          keyframes: [
            { id: 'below', frame: 19, value: 120, easing: 'linear' },
            { id: 'inside', frame: 29, value: 30, easing: 'linear' },
          ],
        },
      },
    },
  };
  const frameRange = { in: 0, out: 50 };
  const child = {
    id: 'title-window',
    name: 'Title window',
    editorBackdrop: 'transparent',
    resolution: { width: 940, height: 120 },
    frameRange,
    playout: { mode: 'static' },
    layers: layer('caption-layer', title),
  };
  // Legacy placement. Its child's own Y keys cannot force a parent frame sweep.
  const instance = {
    ...base,
    zIndex: 1,
    id: 'instance',
    name: child.name,
    type: 'composition',
    compositionId: child.id,
    lifespan: { in: 19, out: 47 },
  };
  const main = {
    id: 'main',
    name: 'Main',
    editorBackdrop: 'transparent',
    resolution: { width: 1920, height: 1080 },
    frameRange,
    lifecycle: { contentStart: 19, outPoint: 41 },
    playout: manual
      ? { mode: 'manual', holdBehavior: 'freeze' }
      : { mode: 'auto-out', holdBehavior: 'freeze', holdSource: 'timed', holdMs: 3000 },
    layers: nested ? layer('banner', bar, instance) : layer('banner', bar),
  };
  const scene = SceneSchema.parse({
    ...main,
    schemaVersion: 1,
    id: 'static-outro',
    templateType: 'custom',
    frameRate: 25,
    safeAreas: { title: 10, action: 5 },
    layers: [],
    fields: [],
    bindings: [],
    fonts: [],
    entryCompositionId: main.id,
    compositions: nested ? [main, child] : [main],
    metadata: { createdAt: savedAt, updatedAt: savedAt },
  });
  return packProject({ scene, files: new Map(), index: [], savedAt });
}

for (const [nested, manual] of [
  [false, false],
  [true, false],
  [true, true],
] as const) {
  const name =
    (manual ? 'Manual' : 'Auto-out') +
    (nested ? ' with a trimmed title' : ' with just a rectangle');
  test(
    'B-490 — Freeze plays the full Middle and visible Outro in Rehearse · ' + name,
    async ({ app, page }) => {
      await page.clock.install();
      const bytes = await freezeProject(nested, manual);
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: 'Import project', exact: true }).click();
      await (
        await chooser
      ).setFiles({
        name: 'static-outro.cgproj',
        mimeType: 'application/zip',
        buffer: Buffer.from(bytes),
      });
      await app.expectStudio();
      const transport = page.getByLabel('Playback transport');
      const press = (label: string) =>
        transport.getByRole('button', { name: label, exact: true }).click();
      const ruler = page.getByRole('slider', { name: 'Frame ruler' });
      const body = app.canvasFrame.locator('body');
      const bar = app.canvasFrame.locator('[data-cg-element-id="bar"]');
      const title = app.canvasFrame.locator('[data-cg-element-id="caption"]');

      // The projected static ruler can advance over a blank stage. Assert actual artwork too.
      async function visibleAt(frame: RegExp | string) {
        await expect(ruler).toHaveAttribute('aria-valuenow', frame);
        await expect(body).not.toHaveClass(/cg-rehearse-cleared/);
        expect(
          await bar.evaluate((node) =>
            node.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
          ),
        ).toBe(true);
      }

      await expect(bar).toBeVisible();
      await press('Rehearse preview');
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500);
      // Play and Stop cross the iframe via postMessage. Wait for the runtime
      // before advancing its virtual time, including the async font load on Play.
      const events = await body.evaluateHandle(() => {
        const { cg } = window as unknown as {
          cg: { on(event: string, handler: () => void): void };
        };
        const flags = { playing: false, stopping: false };
        cg.on('play.start', () => {
          flags.playing = true;
        });
        cg.on('stop.start', () => {
          flags.stopping = true;
        });
        return flags;
      });
      await press('Play');
      await expect.poll(() => events.evaluate((flags) => flags.playing)).toBe(true);
      await expect(transport.getByRole('button', { name: 'Play', exact: true })).toBeDisabled();

      // At 25 fps, frame 19 is at 760 ms. The next 22 frames take 880 ms.
      // Allow a single display tick at each phase boundary.
      await page.clock.runFor(640);
      await visibleAt(/^(1[45]|16)$/);
      if (nested) await expect(title).toBeHidden();
      await page.clock.runFor(480);
      await visibleAt(/^2[6-8]$/);
      if (nested) await expect(title).toBeVisible();
      await page.clock.runFor(440);
      await visibleAt(/^3[7-9]$/);
      await page.clock.runFor(160);
      await visibleAt('41');
      if (nested) {
        const y = await title.evaluate((node) => {
          const css = getComputedStyle(node);
          return (
            Number.parseFloat(css.top) +
            (css.transform === 'none' ? 0 : new DOMMatrix(css.transform).m42)
          );
        });
        expect(y).toBe(30);
      }

      // The three-second Freeze counts from 1640 ms, not the first marker.
      await page.clock.runFor(2880);
      await visibleAt('41');
      if (manual) {
        await press('Stop');
        await expect.poll(() => events.evaluate((flags) => flags.stopping)).toBe(true);
      }
      await events.dispose();

      // 41→50 takes another 360 ms. The trimmed instance ends after 47,
      // but even the last two frames must still show the static rectangle.
      await page.clock.runFor(manual ? 160 : 200);
      await visibleAt(/^4[3-5]$/);
      if (nested) await expect(title).toBeVisible();
      await page.clock.runFor(170);
      await visibleAt(/^4[89]$/);
      if (nested) await expect(title).toBeHidden();
      await page.clock.runFor(140);
      await expect(ruler).toHaveAttribute('aria-valuenow', '50');
      await expect(body).toHaveClass(/cg-rehearse-cleared/);
      await expect(bar).toBeHidden();
    },
  );
}
