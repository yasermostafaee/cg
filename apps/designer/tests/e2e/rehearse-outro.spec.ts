import { SceneSchema } from '@cg/shared-schema';
import { packProject } from '@cg/vcg-format';
import { expect, test, type DesignerApp } from './fixtures/designer.js';

async function openRehearsal(app: DesignerApp, loop: boolean) {
  const savedAt = '2026-12-12T00:00:00.000Z';
  const picture = {
    type: 'shape',
    shape: 'rect',
    id: 'mark',
    name: 'Mark',
    opacity: 1,
    visible: true,
    locked: false,
    zIndex: 0,
    transform: {
      position: { x: 120, y: 100 },
      size: { w: 150, h: 150 },
      scale: { x: 1, y: 1 },
      rotation: 0,
      anchor: { x: 0.5, y: 0.5 },
    },
    fill: { kind: 'solid', color: '#1188CC' },
    ...(loop
      ? {
          animation: {
            tracks: {
              opacity: {
                keyframes: [
                  { id: 'full', frame: 180, value: 1, easing: 'linear' },
                  { id: 'gone', frame: 240, value: 0, easing: 'linear' },
                ],
              },
            },
          },
        }
      : { lifespan: { in: 0, out: 221 } }),
  };
  const main = {
    id: 'main',
    name: 'Main',
    editorBackdrop: 'transparent',
    resolution: { width: 640, height: 360 },
    frameRange: { in: 0, out: 240 },
    lifecycle: { contentStart: 60, outPoint: 180 },
    playout: loop
      ? { mode: 'manual', holdBehavior: 'loop', holdLoopElementIds: [] }
      : { mode: 'manual', holdBehavior: 'freeze' },
    layers: [
      {
        id: 'graphic',
        name: 'Graphic',
        blendMode: 'normal',
        visible: true,
        locked: false,
        children: [picture],
      },
    ],
  };
  const scene = SceneSchema.parse({
    ...main,
    id: 'rehearsal',
    schemaVersion: 1,
    name: 'Rehearsal',
    templateType: 'custom',
    frameRate: 30,
    safeAreas: { title: 10, action: 5 },
    layers: [],
    fields: [],
    bindings: [],
    fonts: [],
    entryCompositionId: main.id,
    compositions: [main],
    metadata: { createdAt: savedAt, updatedAt: savedAt },
  });
  const bytes = await packProject({ scene, index: [], files: new Map(), savedAt });
  const chooser = app.page.waitForEvent('filechooser');
  await app.page.getByRole('button', { name: 'Import project', exact: true }).click();
  await (
    await chooser
  ).setFiles({ name: 'rehearsal.cgproj', mimeType: 'application/zip', buffer: Buffer.from(bytes) });
  await app.expectStudio();
  const transport = app.page.getByLabel('Playback transport');
  const press = (name: string) => transport.getByRole('button', { name, exact: true }).click();
  const ruler = app.page.getByRole('slider', { name: 'Frame ruler' });
  const frame = async () => Number(await ruler.getAttribute('aria-valuenow'));
  const mark = app.canvasFrame.locator('[data-cg-element-id="mark"]');
  await press('Rehearse preview');
  await press('Play');
  await expect(mark).toBeVisible();
  await expect.poll(frame).toBeGreaterThan(0);
  expect(await frame()).toBeLessThan(180);
  await press('Stop');
  return { frame, mark, ruler };
}

for (const loop of [false, true]) {
  const kind = loop ? 'unchecked Loop middle fade' : 'visibility change without keyframes';
  test('B-479 · Rehearse Stop plays the Outro before clearing · ' + kind, async ({ app }) => {
    const { frame, mark, ruler } = await openRehearsal(app, loop);
    await expect
      .poll(async () => {
        const f = await frame();
        if (f <= 180 || f >= 240 || !(await mark.isVisible())) return false;
        const opacity = await mark.evaluate((el) => Number(getComputedStyle(el).opacity));
        return loop ? opacity > 0 && opacity < 1 : f <= 221;
      })
      .toBe(true);
    await expect(app.canvasFrame.locator('body')).toHaveClass(/cg-rehearse-cleared/);
    await expect(ruler).toHaveAttribute('aria-valuenow', '240');
    await expect(mark).not.toBeVisible();
  });
}
