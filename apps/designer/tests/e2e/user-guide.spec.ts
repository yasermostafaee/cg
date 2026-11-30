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

  await expect(guide.locator('#reading > section')).toHaveAttribute('id', 'en-introduction');
  const openingPhoto = guide.locator('.shot img').first();
  for (const [language, path] of [
    ['English', 'en/workspace'],
    ['العربية', 'ar/workspace'],
    ['فارسی', 'workspace'],
  ] as const) {
    await guide.getByRole('button', { name: language, exact: true }).click();
    await expect(openingPhoto).toHaveAttribute('src', 'pictures/' + path + '.webp');
    await guide.locator('.shot').first().click();
    const enlarged = guide.locator('#lightbox img');
    await expect(enlarged).toHaveAttribute('src', new RegExp('/pictures/' + path + '\\.webp$'));
    await expect
      .poll(() => enlarged.evaluate((img) => (img as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(100);
    await guide.locator('#close-photo').click();
  }
  for (const chapter of ['projects', 'workspace', 'start']) {
    await guide.locator('#adjacent a').last().click();
    await expect(guide.locator('#reading > section')).toHaveAttribute('id', 'fa-' + chapter);
  }
  await expect(html).toHaveAttribute('lang', 'fa');
  await expect(html).toHaveAttribute('dir', 'rtl');
  await expect
    .poll(() =>
      html.evaluate(async () => (await document.fonts.load('16px Vazirmatn', 'راهنما')).length),
    )
    .toBeGreaterThan(0);
  await expect(guide.getByRole('heading', { name: 'راهنمای CG Designer' })).toBeVisible();
  if (!(await guide.locator('#find').isVisible())) await guide.locator('#mobile-topics').click();
  await guide.getByLabel('جست‌وجو در راهنما').fill('پیش نمایش');
  await expect(guide.locator('#topics a[href="#fa-preview"]')).toBeVisible();
  await guide.getByLabel('جست‌وجو در راهنما').fill('keyframes');
  await guide.locator('a[href="#fa-keyframes"]').first().click();
  await expect(guide.locator('#reading > section')).toHaveAttribute('id', 'fa-keyframes');
  await expect.poll(() => html.evaluate(() => location.hash)).toBe('#fa-keyframes');
  const photo = guide.locator('.shot').first();
  await photo.click();
  await expect(
    guide.getByRole('dialog', { name: 'بزرگ‌نمایی تصویر' }).locator('img'),
  ).toHaveJSProperty('complete', true);
  await expect
    .poll(() =>
      guide.locator('#lightbox img').evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(100);
  await guide.getByRole('button', { name: 'بستن تصویر' }).click();
  await guide.getByRole('slider').fill('100');
  await expect(guide.locator('.motion output')).toContainText('25');
  expect(await html.evaluate((root) => root.scrollWidth)).toBe(
    await html.evaluate((root) => root.clientWidth),
  );

  await guide.getByRole('button', { name: 'العربية', exact: true }).click();
  await expect(html).toHaveAttribute('lang', 'ar');
  await expect(guide.locator('#reading > section')).toHaveAttribute('id', 'ar-keyframes');
  await expect(guide.getByRole('heading', { name: 'دليل CG Designer' })).toBeVisible();
  if (!(await guide.locator('#find').isVisible())) await guide.locator('#mobile-topics').click();
  await guide.locator('#find').fill('teams.xlsx');
  await guide.locator('#topics a[href="#ar-repeater-file"]').click();
  const downloadPromise = page.waitForEvent('download');
  await guide.locator('a[download][href$="teams.xlsx"]').first().click();
  const sample = await downloadPromise;
  expect(sample.suggestedFilename()).toBe('teams.xlsx');
  expect(await sample.failure()).toBeNull();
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
  await expect(guide.locator('#reading > section')).toHaveAttribute('id', 'en-start');
  await expect(guide.getByRole('heading', { name: 'First lower-third exercise' })).toBeInViewport();
  const projectDownload = page.waitForEvent('download');
  await guide.getByRole('link', { name: 'Guest lower third project' }).click();
  const project = await projectDownload;
  expect(project.suggestedFilename()).toBe('guest-lower-third.cgproj');
  expect(await project.failure()).toBeNull();
});
