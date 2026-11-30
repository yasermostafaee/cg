import { expect, test } from './fixtures/designer.js';

test('native Print from Designer paginates the open guide through its last section', async ({
  app,
}) => {
  const { page } = app;
  await page.getByRole('button', { name: 'User guide', exact: true }).click();
  const guide = page.frameLocator('iframe[aria-label="CG Designer user guide"]');
  await guide.locator('#reading h2').evaluate(() => {
    window.location.hash = 'en-weather-graphic';
  });
  const chapter = guide.locator('#en-weather-graphic');
  await expect(chapter.locator('h3').last()).toHaveText('Check the result');
  const pictures = chapter.locator('figure img');
  await expect(pictures).toHaveCount(2);
  await pictures.evaluateAll(async (images) => {
    await Promise.all(images.map((image) => (image as HTMLImageElement).decode()));
  });

  // The browser prints its top-level document even when the operator is reading a modal.
  const pdf = (await page.pdf({ format: 'A4', outline: true, tagged: true })).toString('latin1');
  expect(pdf.match(/\/Type \/Page\b/g)?.length ?? 0).toBeGreaterThan(1);
  expect(pdf).toContain('/Title (Check the result)');
  expect(pdf.match(/\/Subtype \/Image\b/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
  await expect(chapter).toBeVisible();
});
