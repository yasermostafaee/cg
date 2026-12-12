import { readFile } from 'node:fs/promises';
import { expect, test } from './fixtures/designer.js';

test.use({ viewport: { width: 1228, height: 901 } });
test('B-487 · the Follow composition action stands out above the video source', async ({
  app,
  page,
}) => {
  await app.newProject('Follow action');
  await app.setSceneDuration(150);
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

  const button = app.inspector.getByRole('button', { name: 'Follow composition', exact: true });
  await expect(button).toBeVisible();
  const metrics = await button.evaluate((node) => {
    const b = node.getBoundingClientRect();
    return {
      height: b.height,
      fits: node.scrollWidth <= node.clientWidth,
      width: b.width,
      fill: getComputedStyle(node).backgroundColor,
    };
  });
  expect(metrics.height).toBeGreaterThanOrEqual(28);
  expect(metrics.width).toBeGreaterThan(240);
  expect(metrics.fits).toBe(true);
  expect(metrics.fill).not.toBe('rgba(0, 0, 0, 0)');
  await expect(button.locator('svg')).toBeVisible();
  await button.click();
  await expect(button).toHaveCount(0);
});
