import { buildValidVcg, cssColour, expect, test } from './fixtures/runtime.js';

/**
 * 🔴 `INSPECTOR-AUDIT-05` §3 — **GREEN IS THE ON-AIR CASE, AND NOTHING ELSE.**
 *
 * The owner's decision: the Inspector's commit control is green ONLY while the row is on
 * air, and says `Update on air` when it is; off air it takes the ordinary accented
 * treatment — the accent this panel's section actions wear — and the
 * `.target-hint` sub-line ("Saves this row’s configuration. No Take is sent.") comes out.
 *
 * ── WHY THIS IS AN E2E AND NOT A DOM SPEC ─────────────────────────────────────────────
 *
 * The whole claim is a COMPUTED BACKGROUND, and golden rule 12 says where that may be
 * measured. jsdom's cascade is not Chrome's, and the value here comes from a class in
 * `controls.css` resolving a `var(--r-*)` written by `applyThemeVars()` — three layers
 * jsdom does not reproduce the same way. So the hue is read in a real engine.
 *
 * ⚠ AND THE COMPARISON IS BETWEEN THE TWO STATES, never against a pinned hex. A pinned
 * colour would go red the day the owner retunes `--r-verb-play` and would say nothing
 * about the thing that actually matters — that the two states are DIFFERENT, and that the
 * off-air one is the panel's ordinary accent. Same reason
 * `bar-icon-composition.spec.ts` compares two button families rather than pinning 8 px.
 */
test('the commit control is accented off air, green and named `Update on air` on air, and carries no sub-line in either state', async ({
  app,
}) => {
  const page = app.page;
  const templateId = 'tpl-e2e-commit';
  const layer = await app.importVcg('commit.vcg', await buildValidVcg(templateId));
  await app.selectLayerRow(layer);

  const commit = app.inspector.locator('[data-inspector-commit]');

  // ── OFF AIR ────────────────────────────────────────────────────────────────────────
  await expect(commit).toHaveAttribute('data-inspector-commit', 'off-air');
  await expect(commit).toHaveText('Update');
  // Binding can open the Inspector under the pointer that clicked the Templates footer.
  await page.mouse.move(0, 0);
  // The Inspector supplies its own accent to its fields and actions.
  const offAir = await cssColour(commit, 'var(--r-accent-fill)');
  await expect(commit).toHaveCSS('background-color', offAir);

  // THE SUB-LINE IS GONE — asserted, so a parity pass cannot paste it back quietly.
  await expect(app.inspector.getByText(/No Take is sent/i)).toHaveCount(0);

  // ── ON AIR ─────────────────────────────────────────────────────────────────────────
  const row = app.layerRow(layer);
  await row.getByRole('button', { name: 'PLAY' }).click();
  await expect(row.getByText('ON AIR')).toBeVisible({ timeout: 3000 });

  await expect(commit).toHaveAttribute('data-inspector-commit', 'on-air');
  await expect(commit).toHaveText('Update on air');
  const onAir = await cssColour(commit, 'var(--r-verb-play)');
  expect(onAir, 'the live and off-air fills must be distinct').not.toBe(offAir);
  await expect(commit).toHaveCSS('background-color', onAir);

  // Still no sub-line on the live row either — this is where the reference puts a second one.
  await expect(app.inspector.getByText(/No Take is sent/i)).toHaveCount(0);
  await expect(app.inspector.locator('.cg-inspector-actions__hint')).toHaveCount(0);

  // ⚠ AND NOTHING ABOUT THE PRESS MOVED: same accessible name family, same enabled state.
  await expect(app.inspector.getByRole('button', { name: 'Apply staged edits' })).toBeEnabled();
});
