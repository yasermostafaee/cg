import { SceneSchema } from '@cg/shared-schema';
import { packProject } from '@cg/vcg-format';
import { expect, test } from './fixtures/designer.js';

async function mixedProject(mode: 'manual' | 'auto-out') {
  const savedAt = '2026-12-12T00:00:00.000Z';
  const base = {
    visible: true,
    locked: false,
    zIndex: 0,
    opacity: 1,
    transform: {
      position: { x: 0, y: 0 },
      size: { w: 640, h: 120 },
      scale: { x: 1, y: 1 },
      rotation: 0,
      anchor: { x: 0.5, y: 0.5 },
    },
  };
  const layer = (id: string, ...children: unknown[]) => [
    { id, name: id, visible: true, locked: false, blendMode: 'normal', children },
  ];
  const composition = {
    editorBackdrop: 'transparent',
    resolution: { width: 640, height: 120 },
    frameRange: { in: 0, out: 80 },
  };
  const child = {
    ...composition,
    id: 'title',
    name: 'Title',
    playout: { mode: 'static' },
    layers: layer('caption-layer', {
      ...base,
      id: 'caption',
      name: 'Caption',
      type: 'text',
      text: 'اکنون',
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
    }),
  };
  // Only the exit changes pixels. A trim in the entrance or any root
  // animation would already force a real frame sweep and mask the jump.
  const main = {
    ...composition,
    id: 'main',
    resolution: { width: 640, height: 360 },
    name: 'Main',
    lifecycle: { outPoint: 40 },
    playout: { mode, holdBehavior: 'freeze', holdSource: 'timed', holdMs: 2500 },
    layers: layer(
      'banner',
      {
        ...base,
        id: 'bar',
        name: 'Bar',
        type: 'shape',
        shape: 'rect',
        fill: { kind: 'solid', color: '#33879D' },
      },
      {
        ...base,
        id: 'instance',
        name: child.name,
        type: 'composition',
        compositionId: child.id,
        lifespan: { in: 0, out: 60 },
        zIndex: 1,
      },
    ),
  };
  const scene = SceneSchema.parse({
    ...main,
    schemaVersion: 1,
    id: 'mixed',
    templateType: 'custom',
    frameRate: 25,
    safeAreas: { title: 10, action: 5 },
    layers: [],
    fields: [],
    bindings: [],
    fonts: [],
    entryCompositionId: main.id,
    compositions: [main, child],
    metadata: { createdAt: savedAt, updatedAt: savedAt },
  });
  return packProject({ scene, files: new Map(), index: [], savedAt });
}

for (const mode of ['manual', 'auto-out'] as const) {
  test(
    'B-492 — Rehearse traverses the entrance with an exit-only title trim · ' + mode,
    async ({ app, page }) => {
      const bytes = await mixedProject(mode);
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: 'Import project', exact: true }).click();
      await (
        await chooser
      ).setFiles({
        name: 'mixed.cgproj',
        mimeType: 'application/zip',
        buffer: Buffer.from(bytes),
      });
      await app.expectStudio();
      const transport = page.getByLabel('Playback transport');
      const press = (name: string) => transport.getByRole('button', { name, exact: true }).click();
      const ruler = page.getByRole('slider', { name: 'Frame ruler' });
      const caption = app.canvasFrame.locator('[data-cg-element-id="caption"]');
      const bar = app.canvasFrame.locator('[data-cg-element-id="bar"]');
      const frame = async () => Number(await ruler.getAttribute('aria-valuenow'));
      const inside = (lo: number, hi: number, visible: boolean) =>
        expect
          .poll(
            async () => {
              const f = await frame();
              return (
                f > lo &&
                f < hi &&
                (await caption.isVisible()) === visible &&
                (await bar.isVisible())
              );
            },
            { intervals: [20] },
          )
          .toBe(true);

      await press('Rehearse preview');
      await expect(caption).toBeVisible();
      await press('Play');
      await inside(0, 20, true);
      await inside(20, 40, true);
      await expect(ruler).toHaveAttribute('aria-valuenow', '40');
      if (mode === 'manual') await press('Stop');
      await inside(40, 60, true);
      await inside(60, 80, false);
      await expect(ruler).toHaveAttribute('aria-valuenow', '80');
      await expect(app.canvasFrame.locator('body')).toHaveClass(/cg-rehearse-cleared/);
      await expect(bar).toBeHidden();
    },
  );
}
