import { readFile } from 'node:fs/promises';
import type { Locator, Page } from '@playwright/test';
import { unpack } from '@cg/vcg-format';
import { expect, test } from './fixtures/designer.js';

async function assertOutputRewinds(page: Page, element: Locator): Promise<void> {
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
  const firstPaint = await top();
  await page.clock.runFor(950);
  const nearEnd = await top();
  await page.clock.runFor(340);
  const rewinding = await top();
  await page.clock.runFor(500);
  const nearStart = await top();
  await page.clock.runFor(650);
  const secondPass = await top();
  expect(nearEnd).toBeGreaterThan(firstPaint + 300);
  expect(rewinding).toBeGreaterThan(firstPaint + 150);
  expect(rewinding).toBeLessThan(nearEnd - 80);
  expect(nearStart).toBeLessThan(rewinding - 150);
  expect(secondPass).toBeGreaterThan(nearStart + 70);
  await page.clock.runFor(750);
  await expect(element).toBeHidden();
}

test('Loop direction Ping-pong reverses animated composition frames in both export formats', async ({
  app,
}) => {
  test.setTimeout(90_000);
  await app.newProject('Exported Ping-pong');
  await app.setSceneDuration(50);
  await app.addRectangle();
  const [id] = await app.timelineRowIds();
  if (id === undefined) throw new Error('The animation needs a shape');
  const y = app.inspector.getByLabel('Y position', { exact: true });
  await y.fill('120');
  await y.press('Enter');
  await app.toggleInspectorKeyframe('position.y');
  await app.scrubToFrame(45);
  await y.fill('720');
  await y.press('Enter');
  await app.setPlayoutTiming('loop-cycle');
  const direction = app.inspector.getByRole('combobox', { name: 'Loop direction' });
  await expect(direction).toHaveValue('forward');
  await direction.selectOption('ping-pong');
  await app.inspector.getByRole('checkbox', { name: 'Repeat forever' }).uncheck();
  const passes = app.inspector.getByRole('spinbutton', { name: 'Repeat passes' });
  await passes.fill('2');
  await passes.press('Enter');

  const download = app.page.waitForEvent('download');
  await app.compositionActionBar.getByRole('button', { name: 'Export .vcg' }).click();
  const { scene, manifest, files } = await unpack(await readFile(await (await download).path()));
  expect(manifest.compatibility.minRuntimeVersion).toBe('1.3.6');
  expect(scene.playout).toMatchObject({
    mode: 'loop-cycle',
    repeat: 2,
    loopDirection: 'ping-pong',
  });
  const { html } = await app.exportHtml();
  const selector = `[data-cg-element-id="${id}"]`;

  const packageOutput = await app.page.context().newPage();
  const htmlOutput = await app.page.context().newPage();
  try {
    await packageOutput.clock.install();
    await packageOutput.route('**/ping-pong-output/**', async (route) => {
      const path = new URL(route.request().url()).pathname.slice('/ping-pong-output/'.length);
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
    await packageOutput.goto(new URL('/ping-pong-output/index.html', app.page.url()).href);
    await assertOutputRewinds(packageOutput, packageOutput.locator(selector));

    await htmlOutput.clock.install();
    await htmlOutput.setContent(html);
    await assertOutputRewinds(htmlOutput, htmlOutput.locator(selector));
  } finally {
    await packageOutput.close();
    await htmlOutput.close();
  }
});
