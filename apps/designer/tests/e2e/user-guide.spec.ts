import { expect, test } from './fixtures/designer.js';

test('the bundled Designer guide opens from Home, Help, and Start Tutorial', async ({ app }) => {
  const { page } = app;
  await app.goto();
  await page.setViewportSize({ width: 1040, height: 660 });
  await page.getByRole('button', { name: 'User guide', exact: true }).click();

  const dialog = page.getByRole('dialog', { name: 'User guide', exact: true });
  const guide = dialog.frameLocator('iframe[aria-label="CG Designer user guide"]');
  const html = guide.locator('html');
  await expect(html).toHaveAttribute('lang', 'en');
  await expect(html).toHaveAttribute('dir', 'ltr');
  await expect(guide.getByRole('heading', { name: 'CG Designer user guide' })).toBeVisible();

  await guide.getByRole('button', { name: 'فارسی', exact: true }).click();
  await expect(html).toHaveAttribute('lang', 'fa');
  await expect(html).toHaveAttribute('dir', 'rtl');
  await expect(guide.getByRole('heading', { name: 'راهنمای CG Designer' })).toBeVisible();
  await guide.getByRole('link', { name: 'متغیرها و متن قابل ویرایش', exact: true }).click();
  await expect(guide.locator('section:target')).toHaveAttribute('id', 'fa-variables');
  expect(await html.evaluate((root) => root.scrollWidth)).toBe(
    await html.evaluate((root) => root.clientWidth),
  );

  await guide.getByRole('button', { name: 'العربية', exact: true }).click();
  await expect(html).toHaveAttribute('lang', 'ar');
  await expect(guide.getByRole('heading', { name: 'دليل CG Designer' })).toBeVisible();
  const close = dialog.getByRole('button', { name: 'Close', exact: true }).last();
  await close.click();
  await expect(dialog).toHaveCount(0);

  await page.setViewportSize({ width: 1280, height: 800 });
  await app.newProject('Guide exercise');
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Documentation', exact: true }).click();
  await expect(guide.getByRole('heading', { name: 'CG Designer user guide' })).toBeVisible();
  await close.click();

  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Start Tutorial', exact: true }).click();
  await expect(guide.locator('section:target')).toHaveAttribute('id', 'en-start');
  await expect(guide.getByRole('heading', { name: 'First lower-third exercise' })).toBeInViewport();
});
