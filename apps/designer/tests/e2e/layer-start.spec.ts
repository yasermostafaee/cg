import { readFile } from 'node:fs/promises';
import type { Locator } from '@playwright/test';
import { unpack } from '@cg/vcg-format';
import { expect, test } from './fixtures/designer.js';

// The canvas may paint animated positions via translate while Preview uses top.
function titleY(node: Locator): Promise<number> {
  return node.evaluate((el) => {
    const css = getComputedStyle(el);
    return (
      Number.parseFloat(css.top) + (css.transform === 'none' ? 0 : new DOMMatrix(css.transform).m42)
    );
  });
}

test('D-032 — a nested title restarts at its own layer start after both trimming and moving', async ({
  app,
  page,
}) => {
  await page.clock.install();
  await page.getByRole('button', { name: 'New project' }).click();
  const project = page.getByRole('dialog', { name: 'New project' });
  await project.getByLabel('Project name').fill('Layer start');
  await project.getByRole('combobox', { name: 'Frame rate' }).selectOption('25');
  await project.getByRole('button', { name: 'Create' }).click();
  await app.expectStudio();
  await app.setSceneDuration(50);

  const local = app.inspector.getByRole('checkbox', {
    name: 'Keyframes from layer start',
    exact: true,
  });
  await expect(local).toHaveCount(0);
  await app.newComposition('Reveal');
  await app.openComposition('Reveal');
  await app.setSceneDuration(50);
  await app.addTextElement({ x: 90, y: 120 });
  await expect(local).toHaveCount(0);
  const [title] = await app.timelineRowIds();
  if (!title) throw new Error('Missing nested title');
  await app.setInspectorNumber('Y position', 120);
  await app.toggleInspectorKeyframe('position.y');
  await app.scrubToFrame(10);
  await app.setInspectorNumber('Y position', 30);
  await app.openComposition('comp1');
  await app.scrubToFrame(0);
  await app.nestCompositionInstance('Reveal');
  const [first] = await app.timelineRowIds();
  await app.nestCompositionInstance('Reveal');
  const second = (await app.timelineRowIds()).find((id) => id !== first);
  if (!first || !second) throw new Error('Missing nested instances');
  await app.selectElementById(second);
  await app.setInspectorNumber('Y position', 300);

  const element = (id: string) => `[data-cg-element-id="${id}"]`;
  const reference = app.canvasFrame.locator(element(first)).locator(element(title));
  const delayed = app.canvasFrame.locator(element(second)).locator(element(title));
  const bar = page.getByTestId(`lifespan-trim-start-${second}`).locator('..');
  const full = await bar.boundingBox();
  if (!full) throw new Error('Missing instance bar');
  const dx = full.width / 50;

  // A legacy instance inherits the parent frame even after trimming.
  await expect(local).not.toBeChecked();
  await app.trimElementStart(second, 15 * dx);
  await app.scrubToFrame(15);
  await expect.poll(() => titleY(delayed)).toBe(30);
  await app.selectElementById(second);
  await local.check();
  await expect.poll(() => titleY(delayed)).toBe(120);
  await expect.poll(() => titleY(reference)).toBe(30);
  await local.uncheck();
  await expect.poll(() => titleY(delayed)).toBe(30);
  await local.check();
  await expect.poll(() => titleY(delayed)).toBe(120);

  // Drag the left edge from 15 to 22, then move the entire 22–50 bar to 19–47.
  await app.scrubToFrame(0);
  await app.trimElementStart(second, 7 * dx);
  await app.scrubToFrame(22);
  await expect(delayed).toBeVisible();
  await expect.poll(() => titleY(delayed)).toBe(120);
  await app.scrubToFrame(0);
  const trimmed = await bar.boundingBox();
  if (!trimmed) throw new Error('Missing trimmed bar');
  const x = trimmed.x + trimmed.width / 2;
  const y = trimmed.y + trimmed.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 3 * dx, y, { steps: 6 });
  await page.mouse.up();
  await app.scrubToFrame(18);
  await expect(delayed).toBeHidden();
  await app.scrubToFrame(19);
  await expect(delayed).toBeVisible();
  await expect.poll(() => titleY(delayed)).toBe(120);
  await expect.poll(() => titleY(reference)).toBe(30);
  await app.scrubToFrame(29);
  await expect.poll(() => titleY(delayed)).toBe(30);
  await app.scrubToFrame(48);
  await expect(delayed).toBeHidden();
  await app.scrubToFrame(0);
  await app.selectElementById(first);
  await expect(local).not.toBeChecked();
  await app.selectElementById(second);
  await expect(local).toBeChecked();

  const download = page.waitForEvent('download');
  await app.compositionActionBar.getByRole('button', { name: 'Export .vcg' }).click();
  const { scene } = await unpack(await readFile(await (await download).path()));
  const saved = [...scene.layers, ...(scene.compositions ?? []).flatMap((c) => c.layers)]
    .flatMap((layer) => layer.children)
    .find((el) => el.id === second);
  expect(saved).toMatchObject({ keyframesFromLayerStart: true, lifespan: { in: 19, out: 47 } });

  // Exercise the real preview player and sample away from frame boundaries.
  await app.openPreviewModal();
  const liveReference = app.previewElement(first).locator(element(title));
  const liveDelayed = app.previewElement(second).locator(element(title));
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500);
  await app.play();
  await expect(liveReference).toBeVisible();
  await page.clock.runFor(600);
  await expect.poll(() => titleY(liveReference)).toBe(30);
  await expect(liveDelayed).toBeHidden();
  await page.clock.runFor(360);
  await expect(liveDelayed).toBeVisible();
  const top = await titleY(liveDelayed);
  expect(top).toBeGreaterThan(30);
  expect(top).toBeLessThan(120);
  await expect.poll(() => titleY(liveReference)).toBe(30);
  await page.clock.runFor(360);
  await expect.poll(() => titleY(liveDelayed)).toBe(30);
  await page.clock.runFor(660);
  await expect(liveDelayed).toBeHidden();
});
