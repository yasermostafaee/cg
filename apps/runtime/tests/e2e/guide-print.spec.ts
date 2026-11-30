import { expect, test } from './fixtures/runtime.js';

test('native Print from CG Control includes the end of an Arabic multi-plate chapter', async ({
  app,
}) => {
  const { page } = app;
  await page.getByRole('button', { name: 'User guide', exact: true }).click();
  const guide = page.frameLocator('iframe[src*="user-guide/control/"]');
  await guide.locator('#reading h2').evaluate(() => {
    window.location.hash = 'ar-multiplate-editor';
  });
  const chapter = guide.locator('#ar-multiplate-editor');
  await expect(guide.locator('html')).toHaveAttribute('dir', 'rtl');
  const lastHeading = (await chapter.locator('h3').last().innerText()).trim();
  expect(lastHeading).toMatch(/[\u0600-\u06ff]/);
  const pictures = chapter.locator('figure img');
  await expect(pictures).toHaveCount(2);
  await pictures.evaluateAll(async (images) => {
    await Promise.all(images.map((image) => (image as HTMLImageElement).decode()));
  });

  const pdf = (await page.pdf({ format: 'A4', outline: true, tagged: true })).toString('latin1');
  // Chromium can serialize Arabic outline labels in visual word order. Match the complete
  // heading in either representation while preserving every character in each word.
  const outlineTitles = Array.from(pdf.matchAll(/\/Title <FEFF([\dA-F]+)>/gi), ([, hex = '']) =>
    Buffer.from(hex, 'hex').swap16().toString('utf16le'),
  );
  const reversedHeading = lastHeading.split(/\s+/).reverse().join(' ');
  expect(outlineTitles.some((title) => title === lastHeading || title === reversedHeading)).toBe(
    true,
  );
  expect(pdf.match(/\/Type \/Page\b/g)?.length ?? 0).toBeGreaterThan(1);
  expect(pdf.match(/\/Subtype \/Image\b/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
  await expect(chapter).toBeVisible();
});

test('the Arabic Control guide offers a single keyboard-accessible Print command', async ({
  app,
}) => {
  const { page } = app;
  await page.getByRole('button', { name: 'User guide', exact: true }).click();
  const guide = page.frameLocator('iframe[src*="user-guide/control/"]');
  await guide.getByRole('button', { name: 'العربية', exact: true }).click();
  await expect(guide.locator('html')).toHaveAttribute('lang', 'ar');
  const heading = guide.locator('#reading h2');
  const title = await heading.innerText();
  await page.evaluate(() => {
    window.print = () => {
      const printed = document.querySelector('#cg-guide-paper .print-chapter h2');
      document.body.dataset.printedTitle = printed?.textContent ?? '';
    };
  });
  await heading.focus();
  await page.keyboard.press('Shift+F10');
  const menu = guide.getByRole('menu');
  const print = menu.getByRole('menuitem', { name: 'طباعة', exact: true });
  await expect(menu.getByRole('menuitem')).toHaveCount(1);
  await expect(print).toBeFocused();
  await expect(menu).toHaveCSS('direction', 'rtl');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(heading).toBeFocused();
  await guide.locator('.shot').first().click();
  const image = guide.locator('#lightbox img');
  await image.click({ button: 'right' });
  await expect(print).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(image).toBeVisible();
  await guide.getByRole('button', { name: 'إغلاق الصورة', exact: true }).click();
  await heading.focus();
  await page.keyboard.press('Shift+F10');
  await expect(print).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('body')).toHaveAttribute('data-printed-title', title);
  await expect(page.locator('#cg-guide-paper .print-chapter')).toHaveCount(1);
  await expect(menu).toBeHidden();
});
