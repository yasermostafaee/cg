import { expect, test } from './fixtures/designer.js';

test('B-483 · Playback help has a separate line for every mode', async ({ app }) => {
  await app.page.setViewportSize({ width: 1116, height: 901 });
  await app.newProject('Playback help');
  const mode = app.inspector.getByRole('combobox', { name: 'Playback mode' });
  const selected = await mode.inputValue();
  const labels = await mode.locator('option').allTextContents();
  await app.inspector.getByRole('button', { name: 'About Playback mode', exact: true }).click();
  const help = app.page.getByRole('dialog', { name: 'Playback mode', exact: true });
  const rows = help.getByTestId('info-tip-body').locator('p');
  await expect(rows).toHaveCount(4);
  await expect(rows.locator('strong')).toHaveText(labels);
  const singleLines = await rows.evaluateAll((elements) =>
    elements.every((p, i) => {
      const row = p.getBoundingClientRect();
      const previous = elements[i - 1]?.getBoundingClientRect();
      const line = parseFloat(getComputedStyle(p).lineHeight);
      return (
        row.height <= line + 1 &&
        (!previous || row.top >= previous.bottom) &&
        p.scrollWidth <= p.clientWidth
      );
    }),
  );
  expect(singleLines).toBe(true);
  await app.page.keyboard.press('Escape');
  await expect(help).toHaveCount(0);
  await expect(mode).toHaveValue(selected);
});
