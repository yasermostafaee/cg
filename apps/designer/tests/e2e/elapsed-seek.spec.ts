import { expect, test } from './fixtures/designer.js';

test('D-217 — the idle clock tracks ruler clicks, live drags and stepping at 25 fps', async ({
  app,
  page,
}) => {
  await page.getByRole('button', { name: 'New project' }).click();
  const project = page.getByRole('dialog', { name: 'New project' });
  await project.getByLabel('Project name').fill('Elapsed seek');
  await project.getByRole('combobox', { name: 'Frame rate' }).selectOption('25');
  await project.getByRole('button', { name: 'Create' }).click();
  await app.expectStudio();
  await app.setSceneDuration(271);

  const ruler = page.getByRole('slider', { name: 'Frame ruler' });
  const transport = page.getByLabel('Playback transport');
  const clock = transport.getByRole('timer');
  const at = async (frame: number, time: string) => {
    await expect(ruler).toHaveAttribute('aria-valuenow', String(frame));
    await expect(clock).toContainText(time);
  };
  await expect(ruler).toHaveAttribute('aria-valuemax', '271');
  await expect(clock).toBeVisible();
  await at(0, '00:00:00');
  await app.scrubToFrame(136);
  await at(136, '00:05:44');
  await transport.getByRole('button', { name: 'Step back', exact: true }).click();
  await at(135, '00:05:40');

  const box = await ruler.boundingBox();
  if (!box) throw new Error('Frame ruler is missing');
  const point = (frame: number) => box.x + (box.width * frame) / 271;
  const y = box.y + box.height / 2;
  await page.mouse.move(point(135), y);
  await page.mouse.down();
  await page.mouse.move(point(225), y, { steps: 4 });
  // Check before releasing the pointer, while the slider is still moving.
  await at(225, '00:09:00');
  await page.mouse.move(point(37), y, { steps: 4 });
  await at(37, '00:01:48');
  await page.mouse.up();
  await at(37, '00:01:48');
  await transport.getByRole('button', { name: 'Go to start' }).click();
  await at(0, '00:00:00');
});

test('D-217 — manual seeks replace a paused or completed session time at 50 fps', async ({
  app,
  page,
}) => {
  await page.clock.install();
  await app.newProject('Elapsed after playback');
  await app.setSceneDuration(100);
  await app.addRectangle({ x: 240, y: 130 });
  await app.setPlayoutTiming('manual');
  const ruler = page.getByRole('slider', { name: 'Frame ruler' });
  const transport = page.getByLabel('Playback transport');
  const clock = transport.getByRole('timer');
  const press = (name: string) => transport.getByRole('button', { name, exact: true }).click();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500);

  await app.scrubToFrame(75);
  await expect(clock).toContainText('00:01:50');
  await press('Play');
  await page.clock.runFor(320);
  await press('Pause');
  await expect(clock).toContainText('00:00:32');
  await page.clock.runFor(500);
  await expect(clock).toContainText('00:00:32');
  await app.scrubToFrame(37);
  await expect(clock).toContainText('00:00:74');

  await press('Rehearse preview');
  await app.scrubToFrame(40);
  await expect(clock).toContainText('00:00:80');
  await press('Play');
  await page.clock.runFor(2300);
  await expect(transport.getByRole('button', { name: 'Stop', exact: true })).toBeEnabled();
  await expect(clock).toContainText('00:02:30');
  await press('Stop');
  await page.clock.runFor(1000);
  await expect(ruler).toHaveAttribute('aria-valuenow', '100');
  await expect(clock).toContainText('00:00:00');
  await app.scrubToFrame(62);
  await expect(ruler).toHaveAttribute('aria-valuenow', '62');
  await expect(clock).toContainText('00:01:24');
});
