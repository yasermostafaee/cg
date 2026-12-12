import { expect, test } from './fixtures/designer.js';

for (const kind of ['Crawl', 'Sequence'] as const) {
  test(`B-492 · ${kind} runs through the Rehearse entrance with automatic Hold start`, async ({
    app,
    page,
  }) => {
    await app.newProject(kind);
    await app.setSceneDuration(100);
    if (kind === 'Crawl') await app.addTicker();
    else {
      await app.addSequence();
      await app.setSequenceDwell(30);
    }
    await app.setPlayoutTiming(kind === 'Crawl' ? 'auto-out' : 'loop-cycle');
    await app.setHoldSource('content-driven');
    await app.inspector.getByRole('combobox', { name: 'On hold' }).selectOption('freeze');
    await expect(app.inspector.getByRole('button', { name: 'Set hold start' })).toBeVisible();

    const transport = page.getByLabel('Playback transport');
    const press = (name: string) => transport.getByRole('button', { name, exact: true }).click();
    const ruler = page.getByRole('slider', { name: 'Frame ruler' });
    const selector = kind === 'Crawl' ? '.cg-ticker-track' : '[data-cg-sequence-text]';
    await press('Rehearse preview');
    await expect(app.canvasFrame.locator(selector).first()).toBeAttached();

    // Observe the actual slider changes, including transient jumps that polling can miss.
    const trace = await ruler.evaluateHandle((node, selector) => {
      const samples: { frame: number; t: number; visible: boolean; transform: string }[] = [];
      const observer = new MutationObserver(() => {
        const doc = document.querySelector<HTMLIFrameElement>(
          'iframe[title="cgpreview"]',
        )?.contentDocument;
        const el = doc?.querySelector<HTMLElement>(selector);
        const frame = Number(node.getAttribute('aria-valuenow'));
        samples.push({
          frame,
          t: performance.now(),
          visible:
            !!el?.textContent &&
            el.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
          transform: el?.style.transform ?? '',
        });
        if (frame === 75) observer.disconnect();
      });
      observer.observe(node, { attributes: true, attributeFilter: ['aria-valuenow'] });
      return samples;
    }, selector);
    const start = await page.evaluate(() => performance.now());
    await press('Play');
    await expect(ruler).toHaveAttribute('aria-valuenow', '75');
    const samples = await trace.jsonValue();
    await trace.dispose();
    // At 50 fps the 75-frame entrance lasts 1.5 s, even without animation tracks.
    expect(samples.at(-1)?.frame).toBe(75);
    let previous = 0;
    for (const { frame, t } of samples) {
      expect(frame).toBeGreaterThanOrEqual(previous);
      expect(frame).toBeLessThanOrEqual((t - start) / 20 + 2);
      previous = frame;
    }
    for (const from of [0, 25, 50]) {
      const visible = samples.filter((s) => s.visible && s.frame > from && s.frame < from + 25);
      expect(visible.length).toBeGreaterThan(1);
      if (kind === 'Crawl')
        expect(new Set(visible.map((s) => s.transform)).size).toBeGreaterThan(1);
    }
    if (kind === 'Sequence') {
      await press('Next');
      await expect(app.canvasFrame.getByText('Then: second item')).toBeVisible();
    }
    await expect(ruler).toHaveAttribute('aria-valuenow', '75');
    await press('Stop');
    await expect(app.canvasFrame.locator('body')).toHaveClass(/cg-rehearse-cleared/);
  });
}
