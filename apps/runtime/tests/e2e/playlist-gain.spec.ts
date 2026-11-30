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
    modal.getByRole('button', { name: 'Mute Playlist output on air', exact: true }),
  ).toHaveAttribute('title', 'This Playout does not report Playlist mute support.');
  const field = modal.getByRole('slider', { name: 'Programme gain (dB)' });
  await expect(field).toHaveValue('-6');
  await expect(field).toHaveAccessibleDescription('-60 to +12 dB');
  await expect(modal.getByText('-60 to +12 dB', { exact: true })).toBeVisible();
  expect(await writes()).toEqual([]);
  await field.press('Home');
  await expect(field).toHaveValue('-60');
  await expect(modal.getByText('Saved · waiting for Playout', { exact: true })).toBeVisible();
  await expect(modal.getByText('Applied', { exact: true })).toBeVisible();
  await field.press('End');
  await expect(field).toHaveValue('12');
  await expect(modal.getByText('Applied', { exact: true })).toBeVisible();
  await modal.getByRole('button', { name: '0 dB', exact: true }).click();
  await expect(field).toHaveValue('0');
  await expect(modal.getByText('Applied', { exact: true })).toBeVisible();
  expect(await writes()).toEqual([
    { channel: 1, gainDb: -60, editToken: '00000000-0000-4000-8000-000000000001' },
    { channel: 1, gainDb: 12, editToken: '00000000-0000-4000-8000-000000000001' },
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
  await expect(field).toBeDisabled();
});

test('R-110 · Live plate audio aligns Playlist with frame faders and recovers from a refusal', async ({
  app,
}) => {
  const page = app.page;
  const writes = () =>
    page.evaluate(
      () => (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture.writes,
    );
  await page.evaluate(() => {
    const fixture = (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture;
    Object.assign(fixture, {
      muted: false,
      manualMute: false,
      layoutOnAir: true,
      refuseNext: true,
    });
  });
  await app.liveSourcesTab.click();
  await app.liveSourceRow('1-60').click({ button: 'right' });
  const modal = page.getByRole('dialog', { name: 'Live plate audio' });
  const playlist = modal.getByRole('group', { name: 'Playlist audio' });
  const gain = playlist.getByRole('slider', { name: 'Programme gain (dB)' });
  await expect(gain).toHaveValue('-6');
  await expect(gain).toBeEnabled();
  await expect(playlist.getByText('Original programme output')).toBeVisible();
  const audioScreenshot = test.info().outputPath('audio.png');
  await modal.screenshot({ path: audioScreenshot });
  await test.info().attach('audio', { path: audioScreenshot, contentType: 'image/png' });
  const frameGain = modal.locator('[data-audio-plate="guest-1"]').getByRole('slider');
  const [track, frameTrack] = await Promise.all([gain.boundingBox(), frameGain.boundingBox()]);
  if (track === null || frameTrack === null) throw new Error('Missing audio fader geometry');
  expect(track.x).toBeCloseTo(frameTrack.x, 0);
  expect(track.width).toBeCloseTo(frameTrack.width, 0);
  const y = track.y + track.height / 2;
  await page.mouse.move(track.x + track.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(track.x + track.width - 1, y, { steps: 3 });
  expect(await writes()).toEqual([]);
  await page.mouse.up();
  await expect(playlist.getByRole('alert')).toContainText('Playout refused that gain value.');
  await expect(gain).toHaveValue('-6');
  await expect(gain).toBeEnabled();
  await gain.press('End');
  await expect(playlist.getByText('Applied', { exact: true })).toBeVisible();
  await expect(gain).toHaveValue('12');
  expect(await writes()).toEqual([
    { channel: 1, gainDb: 12, editToken: '00000000-0000-4000-8000-000000000001' },
    { channel: 1, gainDb: 12, editToken: '00000000-0000-4000-8000-000000000001' },
  ]);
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
  const mute = modal.getByRole('button', { name: 'Mute Playlist output on air' });
  const unmute = modal.getByRole('button', { name: 'Unmute Playlist output' });
  const gain = modal.getByRole('slider', { name: 'Programme gain (dB)' });
  const unity = modal.getByRole('button', { name: '0 dB', exact: true });

  await button.click();
  await expect(mute).toBeDisabled();
  await page.evaluate(() => {
    const fixture = (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture;
    fixture.layoutOnAir = true;
  });
  await modal.getByRole('button', { name: 'Refresh' }).click();
  await expect(mute).toBeEnabled();
  await expect(modal.getByText('No live frame uses this output')).toBeVisible();
  const playlistScreenshot = test.info().outputPath('playlist.png');
  await modal.screenshot({ path: playlistScreenshot });
  await test.info().attach('playlist', { path: playlistScreenshot, contentType: 'image/png' });
  await mute.click();
  await expect(unmute).toBeEnabled();
  await expect(gain).toHaveValue('-6');
  await expect(gain).toBeDisabled();
  await expect(unity).toBeDisabled();
  await expect(modal.getByText('Muted', { exact: true })).toBeVisible();

  await unmute.click();
  await expect(mute).toBeEnabled();
  await expect(gain).toHaveValue('-6');
  await expect(gain).toBeEnabled();
  await page.evaluate(() => {
    const fixture = (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture;
    Object.assign(fixture, { automaticMute: true, manualMute: false, muted: true });
  });
  await modal.getByRole('button', { name: 'Refresh' }).click();
  await expect(modal.getByText('Automatic mute active', { exact: true })).toBeVisible();
  await expect(gain).toBeDisabled();
  await mute.click();
  await unmute.click();
  await expect(gain).toBeDisabled();
  await expect(modal.getByText('Muted', { exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture.writes,
    ),
  ).toEqual([
    { channel: 1, muted: true, editToken: '00000000-0000-4000-8000-000000000001' },
    { channel: 1, muted: false, editToken: '00000000-0000-4000-8000-000000000001' },
    { channel: 1, muted: true, editToken: '00000000-0000-4000-8000-000000000001' },
    { channel: 1, muted: false, editToken: '00000000-0000-4000-8000-000000000001' },
  ]);
});
