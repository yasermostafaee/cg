import { expect, test } from './fixtures/designer.js';

test('B-486 — Auto disables fixed-box controls and Fixed restores the authored choices', async ({
  app,
}) => {
  await app.newProject('Auto text controls');
  await app.addTextElement();
  const button = (name: string) => app.inspector.getByRole('button', { name, exact: true });
  const field = (name: string) => app.inspector.getByLabel(name, { exact: true });
  const wrap = app.inspector.getByText('Text Wrap', { exact: true }).locator('..');
  const yes = wrap.getByRole('button', { name: 'Yes', exact: true });
  const no = wrap.getByRole('button', { name: 'No', exact: true });
  const shrink = app.inspector.getByText('Shrink to Fit', { exact: true });
  const text = app.firstCanvasElement;

  await no.click();
  await button('Vertical bottom').click();
  await field('Text vertical offset').fill('-6');
  await field('Text vertical offset').press('Enter');
  await expect(text).toHaveCSS('white-space', 'nowrap');

  await button('Auto').click();
  await expect(text).toHaveCSS('white-space', 'pre');
  await expect(yes).toBeDisabled();
  await expect(no).toBeDisabled();
  await expect(shrink).toHaveCount(0);
  await expect(button('Vertical bottom')).toBeDisabled();
  await expect(field('Text vertical offset')).toBeDisabled();
  for (const axis of ['Width', 'Height']) await expect(field(axis)).toBeDisabled();
  for (const property of ['size.w', 'size.h']) {
    await expect(app.inspectorDiamond(property)).toHaveCount(0);
  }

  // Typography and horizontal alignment still affect an intrinsic multi-line box.
  await expect(field('Font size')).toBeEnabled();
  await expect(field('Scale X')).toBeEnabled();
  await button('Align center').click();
  await expect(text).toHaveCSS('text-align', 'center');

  await button('Fixed').click();
  await expect(yes).toBeEnabled();
  await expect(no).toBeEnabled();
  await expect(no).toHaveAttribute('aria-pressed', 'true');
  await expect(text).toHaveCSS('white-space', 'nowrap');
  await expect(shrink).toBeVisible();
  await expect(button('Vertical bottom')).toBeEnabled();
  await expect(button('Vertical bottom')).toHaveAttribute('aria-pressed', 'true');
  await expect(field('Text vertical offset')).toBeEnabled();
  await expect(field('Text vertical offset')).toHaveValue('-6');
  await expect(button('Align center')).toHaveAttribute('aria-pressed', 'true');
  for (const axis of ['Width', 'Height']) await expect(field(axis)).toBeEnabled();
  for (const property of ['size.w', 'size.h']) {
    await expect(app.inspectorDiamond(property)).toBeEnabled();
  }
  await yes.click();
  await expect(yes).toHaveAttribute('aria-pressed', 'true');
});
