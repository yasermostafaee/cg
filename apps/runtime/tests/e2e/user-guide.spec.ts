import { expect, test } from './fixtures/runtime.js';

test('the bundled Control guide starts in the interface language and can be read in all three languages', async ({
  app,
}) => {
  const { page } = app;
  await page.getByRole('button', { name: 'Open Station setup', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Station setup', exact: true });
  await settings.getByRole('tab', { name: 'General', exact: true }).click();
  await settings.getByLabel('Interface language').selectOption('fa');
  await page
    .getByRole('dialog', { name: 'تنظیمات ایستگاه', exact: true })
    .getByRole('button', { name: 'بستن', exact: true })
    .last()
    .click();

  const help = page.getByRole('button', { name: 'راهنمای کاربر', exact: true });
  await help.click();
  const dialog = page.getByRole('dialog', { name: 'راهنمای کاربر', exact: true });
  const frame = dialog.getByLabel('راهنمای کاربر', { exact: true });
  const guide = frame.contentFrame();
  const html = guide.locator('html');
  await expect(html).toHaveAttribute('lang', 'fa');
  await expect(html).toHaveAttribute('dir', 'rtl');
  await expect
    .poll(() =>
      html.evaluate(async () => (await document.fonts.load('16px Vazirmatn', 'راهنما')).length),
    )
    .toBeGreaterThan(0);
  await expect(guide.getByRole('heading', { name: 'آشنایی با CG Control' })).toBeVisible();
  for (const chapter of ['connect-sign-in', 'console-workspace', 'start']) {
    await guide.locator('#adjacent a').last().click();
    await expect(guide.locator('#reading > section')).toHaveAttribute('id', 'fa-' + chapter);
  }
  await expect(guide.getByRole('heading', { name: 'تمرین اول با یک قالب گرافیکی' })).toBeVisible();
  // Chromium can report the boundary crossing to the embedding document.
  await frame.dispatchEvent('pointerover', { pointerType: 'mouse' });
  await expect(frame).toHaveAttribute('title', 'راهنمای کاربر');
  if (!(await guide.locator('#find').isVisible())) await guide.locator('#mobile-topics').click();
  await guide.getByLabel('جست‌وجو در راهنما').fill('فوکوس');
  await guide.locator('a[href="#fa-preset-focus"]').first().click();
  await expect(guide.locator('#reading > section')).toHaveAttribute('id', 'fa-preset-focus');
  await expect.poll(() => html.evaluate(() => location.hash)).toBe('#fa-preset-focus');
  await guide.locator('.shot').first().click();
  await expect
    .poll(() =>
      guide.locator('#lightbox img').evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(100);
  await guide.getByRole('button', { name: 'بستن تصویر' }).click();
  await guide.getByRole('slider').fill('100');
  await expect(guide.locator('.motion output')).toContainText('فوکوس');

  await guide.getByRole('button', { name: 'العربية', exact: true }).click();
  await expect(html).toHaveAttribute('lang', 'ar');
  await expect(guide.locator('#reading > section')).toHaveAttribute('id', 'ar-preset-focus');
  await expect(html).toHaveAttribute('dir', 'rtl');
  await expect(guide.getByRole('heading', { name: 'دليل استخدام CG Control' })).toBeVisible();

  await guide.getByRole('button', { name: 'English', exact: true }).click();
  await expect(html).toHaveAttribute('lang', 'en');
  await expect(html).toHaveAttribute('dir', 'ltr');
  await expect(guide.getByRole('heading', { name: 'CG Control user guide' })).toBeVisible();
  if (!(await guide.locator('#find').isVisible())) await guide.locator('#mobile-topics').click();
  await guide.locator('#find').fill('teams.xlsx');
  await guide.locator('#topics a[href="#en-refresh-file-data"]').click();
  const downloadPromise = page.waitForEvent('download');
  await guide.locator('a[download][href$="teams.xlsx"]').first().click();
  const sample = await downloadPromise;
  expect(sample.suggestedFilename()).toBe('teams.xlsx');
  expect(await sample.failure()).toBeNull();
  await dialog.getByRole('button', { name: 'بستن', exact: true }).last().click();
  await expect(dialog).toHaveCount(0);
  await expect(help).toBeVisible();
});
