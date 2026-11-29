import { expect, test } from './fixtures/runtime.js';

interface GainFixture {
  gain: number;
  muted?: boolean;
  manualMute?: boolean;
  automaticMute?: boolean;
  layoutOnAir: boolean;
  unavailable: boolean;
  refuseNext: boolean;
  writes: { channel: number; gainDb?: number; muted?: boolean; editToken: string }[];
}

test.beforeEach(async ({ app: { page } }) => {
  await page.evaluate(() => {
    const state: GainFixture = {
      gain: -6,
      layoutOnAir: false,
      unavailable: false,
      refuseNext: false,
      writes: [],
    };
    Object.assign(window, { playlistGainFixture: state });
    const editToken = '00000000-0000-4000-8000-000000000001';
    const reply = (application: 'applied' | 'pending') => ({
      gainDb: state.gain,
      ...(state.muted !== undefined && { muted: state.muted }),
      ...(state.manualMute !== undefined && { manualMute: state.manualMute }),
      ...(state.automaticMute !== undefined && { automaticMute: state.automaticMute }),
      layoutOnAir: state.layoutOnAir,
      usage: 'unused' as const,
      application,
      editToken,
    });
    window.cg.playlistGain = {
      ...window.cg.playlistGain,
      get: () =>
        Promise.resolve(
          state.unavailable
            ? { ok: false, reason: 'backup-sign-in' }
            : { ok: true, state: reply('applied') },
        ),
      set: ({ channel, gainDb, muted, editToken }) => {
        state.writes.push({
          channel,
          editToken,
          ...(gainDb !== undefined && { gainDb }),
          ...(muted !== undefined && { muted }),
        });
        if (state.refuseNext) {
          state.refuseNext = false;
          return Promise.resolve({ ok: false, reason: 'invalid-request' });
        }
        if (gainDb !== undefined) state.gain = gainDb;
        if (muted !== undefined) {
          if (state.manualMute !== undefined) state.manualMute = muted;
          state.muted = state.automaticMute === true || muted;
        }
        return Promise.resolve({
          ok: true,
          state: reply('pending'),
        });
      },
    };
  });
});

test('R-110 · operate the original Playlist gain without an on-air frame', async ({ app }) => {
  const page = app.page;
  const writes = () =>
    page.evaluate(
      () => (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture.writes,
    );

  await page.getByRole('tab', { name: 'Live plates' }).click();
  const button = page.getByRole('button', { name: 'Playlist audio', exact: true }).filter({
    hasText: 'Playlist audio',
  });
  await button.click();
  const modal = page.getByRole('dialog', { name: 'Playlist audio' });
  await expect(modal.getByText('No live frame uses this output')).toBeVisible();
  await expect(
    modal.getByText('This Playout does not report Playlist mute support.'),
  ).toBeVisible();
  await expect(modal.getByText('-6 dB · Applied')).toBeVisible();
  const field = modal.getByRole('textbox', { name: 'Programme gain (dB)' });
  const apply = modal.getByRole('button', { name: 'Apply' });
  await expect(field).toHaveValue('-6');
  await expect(field).toHaveAccessibleDescription('-60 to +12 dB');
  await expect(modal.getByText('-60 to +12 dB', { exact: true })).toBeVisible();
  await expect(apply).toBeDisabled();
  await field.fill('13');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(apply).toBeDisabled();
  await modal.getByRole('button', { name: '0 dB', exact: true }).click();
  await expect(field).toHaveValue('0');
  expect(await writes()).toEqual([]);

  await apply.click();
  await expect(modal.getByText('0 dB · Saved · waiting for Playout')).toBeVisible();
  await expect(modal.getByText('0 dB · Applied')).toBeVisible();
  expect(await writes()).toEqual([
    { channel: 1, gainDb: 0, editToken: '00000000-0000-4000-8000-000000000001' },
  ]);

  await modal.locator('[data-modal-role="cancel"]').click();
  await page.evaluate(() => {
    (
      window as unknown as { playlistGainFixture: { unavailable: boolean } }
    ).playlistGainFixture.unavailable = true;
  });
  await button.click();
  await expect(
    modal.getByText('Server B owns this channel and needs its own authorized operator session.'),
  ).toBeVisible();
  await expect(apply).toBeDisabled();
  await expect(field).toHaveCount(0);
});

test('R-110 · Live plate audio keeps Playlist controls after a refused edit', async ({ app }) => {
  const page = app.page;
  await page.evaluate(() => {
    const fixture = (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture;
    Object.assign(fixture, {
      muted: true,
      manualMute: false,
      automaticMute: true,
      layoutOnAir: true,
      refuseNext: true,
    });
  });
  await app.liveSourcesTab.click();
  await app.liveSourceRow('1-60').click({ button: 'right' });
  const modal = page.getByRole('dialog', { name: 'Live plate audio' });
  const playlist = modal.getByRole('region', { name: 'Playlist audio' });
  const manual = playlist.getByRole('checkbox', { name: 'Mute Playlist output on air' });
  const gain = playlist.getByRole('textbox', { name: 'Programme gain (dB)' });
  const apply = playlist.getByRole('button', { name: 'Apply', exact: true });
  await expect(playlist.getByText('Automatic mute active')).toBeVisible();
  await expect(manual).not.toBeChecked();
  await expect(gain).toHaveValue('-6');
  await gain.fill('12');
  await manual.check();
  await apply.click();
  await expect(playlist.getByRole('alert')).toHaveText('Playout refused that gain value.');
  await expect(playlist.getByText('-6 dB · Last read')).toBeVisible();
  await expect(gain).toHaveValue('12');
  await expect(gain).toBeDisabled();
  await expect(manual).toBeChecked();
  await expect(apply).toBeDisabled();
  await playlist.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(gain).toBeEnabled();
  await expect(gain).toHaveValue('12');
  await apply.click();
  await expect(playlist.getByText('12 dB · Applied')).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture.writes,
    ),
  ).toEqual(
    Array.from({ length: 2 }, () => ({
      channel: 1,
      gainDb: 12,
      muted: true,
      editToken: '00000000-0000-4000-8000-000000000001',
    })),
  );
});

test('R-110 · PGM mutes and restores Playlist audio while its picture is outside the look', async ({
  app,
}) => {
  await app.showMonitors();
  const page = app.page;
  await page.evaluate(() => {
    const fixture = (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture;
    fixture.muted = false;
  });
  const button = page.getByRole('button', { name: 'Playlist audio', exact: true });
  const modal = page.getByRole('dialog', { name: 'Playlist audio' });
  const checkbox = modal.getByRole('checkbox', { name: 'Mute Playlist output on air' });
  const apply = modal.getByRole('button', { name: 'Apply' });

  await button.click();
  await expect(checkbox).toBeDisabled();
  await page.evaluate(() => {
    const fixture = (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture;
    fixture.layoutOnAir = true;
  });
  await modal.getByRole('button', { name: 'Refresh' }).click();
  await expect(checkbox).toBeEnabled();
  await expect(modal.getByText('No live frame uses this output')).toBeVisible();
  await checkbox.check();
  await apply.click();
  await expect(modal.getByText('-6 dB · Applied')).toBeVisible();
  await expect(checkbox).toBeChecked();

  await checkbox.uncheck();
  await apply.click();
  await expect(modal.getByText('-6 dB · Applied')).toBeVisible();
  await expect(checkbox).not.toBeChecked();
  expect(
    await page.evaluate(
      () => (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture.writes,
    ),
  ).toEqual([
    { channel: 1, muted: true, editToken: '00000000-0000-4000-8000-000000000001' },
    { channel: 1, muted: false, editToken: '00000000-0000-4000-8000-000000000001' },
  ]);
});
