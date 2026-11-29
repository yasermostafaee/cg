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
  const guide = dialog.frameLocator('iframe[title="راهنمای کاربر"]');
  const html = guide.locator('html');
  await expect(html).toHaveAttribute('lang', 'fa');
  await expect(html).toHaveAttribute('dir', 'rtl');
  await expect(guide.getByRole('heading', { name: 'تمرین اول با یک قالب گرافیکی' })).toBeVisible();
  await guide.getByRole('link', { name: 'چند قاب و فوکوس', exact: true }).click();
  await expect(guide.locator('section:target')).toHaveAttribute('id', 'fa-plates');

  await guide.getByRole('button', { name: 'العربية', exact: true }).click();
  await expect(html).toHaveAttribute('lang', 'ar');
  await expect(html).toHaveAttribute('dir', 'rtl');
  await expect(guide.getByRole('heading', { name: 'دليل استخدام CG Control' })).toBeVisible();

  await guide.getByRole('button', { name: 'English', exact: true }).click();
  await expect(html).toHaveAttribute('lang', 'en');
  await expect(html).toHaveAttribute('dir', 'ltr');
  await expect(guide.getByRole('heading', { name: 'CG Control user guide' })).toBeVisible();
  await dialog.getByRole('button', { name: 'بستن', exact: true }).last().click();
  await expect(dialog).toHaveCount(0);
  await expect(help).toBeVisible();
});
