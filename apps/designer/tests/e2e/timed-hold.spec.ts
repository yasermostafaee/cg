import { readFile } from 'node:fs/promises';
import type { Locator, Page } from '@playwright/test';
import { unpack } from '@cg/vcg-format';
import { expect, test } from './fixtures/designer.js';

async function assertTimedExit(page: Page, element: Locator): Promise<void> {
  await page.waitForFunction(
    () => typeof (window as unknown as { play?: unknown }).play === 'function',
  );
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 100);
  await page.evaluate(async () => {
    await (window as unknown as { play: () => void | Promise<void> }).play();
  });
  await expect(element).toBeVisible();
  const top = (): Promise<number> =>
    element.evaluate((node) => Number.parseFloat(getComputedStyle(node).top));
  // Frames 25–75 at 50 fps give a one-second Middle. The timer expires
  // halfway through pass two. The Y position must continue through that seam.
  await page.clock.runFor(1360);
  const first = await top();
  await page.clock.runFor(340);
  const second = await top();
  expect(second).toBeLessThan(first - 90);
  await page.clock.runFor(460);
  const afterExpiry = await top();
  expect(afterExpiry).toBeGreaterThan(second + 70);
  await page.clock.runFor(240);
  expect(await top()).toBeGreaterThan(afterExpiry + 35);
  await page.clock.runFor(320);
  await expect(element).toBeVisible();
  expect(await top()).toBeGreaterThan(first + 20);
  await page.clock.runFor(500);
  await expect(element).toBeHidden();
}

test('D-226 · timer origin and forward exit survive VCG and single-file export', async ({
  app,
}) => {
  test.setTimeout(90_000);
  await app.newProject('Timed Hold');
  await app.setSceneDuration(100);
  await app.addRectangle();
  const [id] = await app.timelineRowIds();
  if (id === undefined) throw new Error('The animation needs a shape');
  const y = app.inspector.getByLabel('Y position', { exact: true });
  await y.fill('120');
  await y.press('Enter');
  await app.toggleInspectorKeyframe('position.y');
  await app.scrubToFrame(99);
  await y.fill('720');
  await y.press('Enter');
  await app.setPlayoutTiming('auto-out');
  await app.setHoldSource('timed');
  const start = app.inspector.getByRole('combobox', { name: 'Hold timer start' });
  const behavior = app.inspector.getByRole('combobox', { name: 'On hold' });
  await expect(start.locator('option')).toHaveText(['Hold start', 'Outro start']);
  await expect(start).toHaveValue('outro-start');
  await behavior.selectOption('loop');
  await expect(start.locator('option')).toHaveText(['Hold start', 'Outro start']);
  await expect(start).toHaveValue('outro-start');
  await start.selectOption('hold-start');
  await behavior.selectOption('freeze');
  await expect(start).toHaveValue('hold-start');
  await behavior.selectOption('loop');
  await expect(start).toHaveValue('hold-start');
  await start.selectOption('outro-start');
  await behavior.selectOption('freeze');
  await behavior.selectOption('loop');
  await expect(start).toHaveValue('outro-start');
  await start.selectOption('hold-start');
  await app.inspector.getByRole('button', { name: 'Set hold start' }).click();
  await app.dragContentStartMarkerToFraction(0.25);
  const duration = app.inspector.getByLabel('Hold duration in milliseconds');
  await duration.fill('1500');
  await duration.press('Enter');

  const download = app.page.waitForEvent('download');
  await app.compositionActionBar.getByRole('button', { name: 'Export .vcg' }).click();
  const { scene, manifest, files } = await unpack(await readFile(await (await download).path()));
  expect(manifest.compatibility.minRuntimeVersion).toBe('1.3.9');
  expect(scene.playout).toMatchObject({
    mode: 'auto-out',
    holdBehavior: 'loop',
    holdTimerStart: 'hold-start',
    holdMs: 1500,
  });
  expect(scene.lifecycle).toMatchObject({ contentStart: 25, outPoint: 75 });
  const { html } = await app.exportHtml();
  const selector = `[data-cg-element-id="${id}"]`;

  const packageOutput = await app.page.context().newPage();
  const htmlOutput = await app.page.context().newPage();
  try {
    await packageOutput.clock.install();
    await packageOutput.route('**/timed-output/**', async (route) => {
      const path = new URL(route.request().url()).pathname.slice('/timed-output/'.length);
      const body = files.get(path);
      if (body === undefined) {
        await route.fulfill({ status: 404 });
        return;
      }
      const contentType = path.endsWith('.html')
        ? 'text/html'
        : path.endsWith('.json')
          ? 'application/json'
          : path.endsWith('.css')
            ? 'text/css'
            : 'text/javascript';
      await route.fulfill({ body: Buffer.from(body), contentType });
    });
    await packageOutput.goto(new URL('/timed-output/index.html', app.page.url()).href);
    await assertTimedExit(packageOutput, packageOutput.locator(selector));

    await htmlOutput.clock.install();
    await htmlOutput.setContent(html);
    await assertTimedExit(htmlOutput, htmlOutput.locator(selector));
  } finally {
    await packageOutput.close();
    await htmlOutput.close();
  }
});

for (const loop of [true, false]) {
  test(
    loop
      ? 'D-226 · timed Follow video plays two complete passes and one visible exit'
      : 'D-226 · Freeze starts counting at Outro start even without an explicit Hold start',
    async ({ app, page }) => {
      test.setTimeout(60_000);
      await app.newProject('Timed Follow');
      await app.setSceneDuration(80);
      await app.setPlayoutTiming('auto-out');
      await app.setHoldSource('timed');
      if (loop) {
        await app.inspector.getByRole('button', { name: 'Set hold start' }).click();
        await app.dragContentStartMarkerToFraction(0.25);
        await app.inspector.getByRole('combobox', { name: 'On hold' }).selectOption('loop');
        const start = app.inspector.getByRole('combobox', { name: 'Hold timer start' });
        await expect(start).toHaveValue('outro-start');
        await start.selectOption('hold-start');
      }
      const hold = app.inspector.getByLabel('Hold duration in milliseconds');
      await hold.fill('1200');
      await hold.press('Enter');
      await page.getByRole('button', { name: 'Project assets', exact: true }).click();
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: 'Add asset' }).dispatchEvent('pointerdown');
      await page.getByRole('menuitem', { name: 'Video…' }).click();
      await (
        await chooser
      ).setFiles({
        name: 'timed.avi',
        mimeType: 'video/x-msvideo',
        buffer: await readFile(new URL('./fixtures/box-64x64-bgra.avi', import.meta.url)),
      });
      await page.getByRole('button', { name: 'Convert & import' }).click();
      await page.getByRole('button', { name: 'Place element' }).click({ timeout: 25_000 });
      const bar = page.getByLabel('Playback transport');
      await app.inspector.getByRole('button', { name: 'Follow composition', exact: true }).click();
      await expect(app.inspector.getByTestId('follow-window')).toContainText(
        loop ? 'loops middle' : 'freezes',
      );
      await bar.getByRole('button', { name: 'Rehearse preview' }).click();
      const video = app.canvasFrame.locator('video[data-cg-element-id]');
      await expect
        .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState))
        .toBeGreaterThanOrEqual(2);
      const handle = await video.evaluateHandle((v: HTMLVideoElement) => {
        const values: number[] = [];
        const sample = () => {
          if (v.ownerDocument.body.classList.contains('cg-rehearse-cleared')) return;
          if (
            !v.seeking &&
            !v.paused &&
            v.checkVisibility({ opacityProperty: true, visibilityProperty: true })
          )
            values.push(v.currentTime);
          requestAnimationFrame(sample);
        };
        sample();
        return values;
      });
      const startTime = await page.evaluate(() => performance.now());
      await bar.getByRole('button', { name: 'Play', exact: true }).click();
      await expect(app.canvasFrame.locator('body')).toHaveClass(/cg-rehearse-cleared/, {
        timeout: 10_000,
      });
      const times = await handle.jsonValue();
      await handle.dispose();
      if (!loop) {
        expect(times.some((t) => t > 0.4 && t < 0.7)).toBe(true);
        expect(times.some((t) => t > 1.3)).toBe(true);
        // 1.2 s entrance + 1.2 s timed Hold + 0.4 s Outro.
        expect((await page.evaluate(() => performance.now())) - startTime).toBeGreaterThan(2600);
        return;
      }
      // The 1.6s clip has a .4–1.2s Middle. Only the first seam may wrap.
      const wraps = times.flatMap((time, i) => (i > 0 && time < times[i - 1]! - 0.3 ? [i] : []));
      expect(wraps).toHaveLength(1);
      expect(Math.max(...times.slice(0, wraps[0]))).toBeGreaterThan(1.05);
      const second = times.slice(wraps[0]);
      for (const time of [0.55, 0.9, 1.1, 1.4]) {
        expect(
          second.some((t) => Math.abs(t - time) < 0.1),
          'Second pass and Outro at ' + String(time),
        ).toBe(true);
      }
    },
  );
}
