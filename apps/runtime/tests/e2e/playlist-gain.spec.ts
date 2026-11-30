import { expect, test } from './fixtures/runtime.js';

interface GainFixture {
  gain: number;
  muted?: boolean;
  manualMute?: boolean;
  automaticMute?: boolean;
  layoutOnAir: boolean;
  unavailable: boolean;
  refuseNext: boolean;
  refuseFinalSolo?: boolean;
  missingMixer?: boolean;
  writes: { channel: number; gainDb?: number; muted?: boolean; editToken: string }[];
  mixerWrites: Parameters<typeof window.cg.playlistGain.mixerAction>[0][];
}

test.beforeEach(async ({ app: { page } }) => {
  await page.evaluate(() => {
    const state: GainFixture = {
      gain: -6,
      layoutOnAir: false,
      unavailable: false,
      refuseNext: false,
      writes: [],
      mixerWrites: [],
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
      mixerAction: (request) => {
        state.mixerWrites.push(request);
        if (state.missingMixer === true)
          return Promise.resolve({ ok: false, reason: 'mixer-unavailable' });
        if (request.action === 'solo' && state.refuseFinalSolo === true) {
          return Promise.resolve({
            ok: false,
            reason: 'playlist-unconfirmed',
            siblingsSilenced: true,
          });
        }
        const mute = request.action === 'off' || request.target.kind === 'plate';
        if (!mute) state.gain = 0;
        state.muted = mute;
        state.manualMute = mute;
        return Promise.resolve({ ok: true, state: reply('applied') });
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
  await expect(modal.getByRole('button', { name: 'OFF', exact: true })).toHaveAttribute(
    'title',
    'This Playout does not report Playlist mute support.',
  );
  const field = modal.getByRole('slider', { name: 'Playlist volume' });
  await expect(field).toHaveAttribute('aria-valuetext', '50.1%');
  await expect(field).toHaveAccessibleDescription('100% = unity · Maximum 398.1%');
  await expect(modal.getByRole('button', { name: 'SOLO', exact: true })).toHaveCount(0);
  expect(await writes()).toEqual([]);
  await field.press('Home');
  await expect(field).toHaveAttribute('aria-valuetext', '0.1%');
  await expect(modal.getByText('Saved · waiting for Playout', { exact: true })).toBeVisible();
  await expect(modal.getByText('Applied', { exact: true })).toBeVisible();
  await field.press('End');
  await expect(field).toHaveAttribute('aria-valuetext', '398.1%');
  await expect(modal.getByText('Applied', { exact: true })).toBeVisible();
  await modal.getByRole('button', { name: 'ON', exact: true }).click();
  await expect(field).toHaveAttribute('aria-valuetext', '100%');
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
  await page.evaluate(async () => {
    const fixture = (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture;
    Object.assign(fixture, {
      muted: false,
      manualMute: false,
      layoutOnAir: true,
      refuseNext: true,
    });
    const item = (await window.cg.stack.snapshot()).find(
      ({ itemId }) => itemId === 'item-irib-news',
    );
    if (item?.slot === undefined) throw new Error('Missing live row fixture');
    const channel = item.slot.channel;
    const template = await window.cg.templates.get({ templateId: item.templateId, channel });
    if (template?.liveSources === undefined) throw new Error('Missing Live Source carrier');
    const sources = ['guest-1', 'guest-2'].map((sourceId, index) => ({
      elementId: `studio-frame-${index + 1}`,
      sourceId,
      rect: { x: 180 + 780 * index, y: 335, width: 760, height: 428 },
      dynamic: false,
    }));
    await window.cg.templates.import({
      channel,
      html: '<!doctype html><html><body>Two studio plates</body></html>',
      template: { ...template, liveSources: { ...template.liveSources, sources } },
    });
    window.cg.link.status = () => 'live';
  });
  const itemId = 'item-irib-news';
  const fixtureStatus = () =>
    page.evaluate(
      async (id) => (await window.cg.stack.snapshot()).find((item) => item.itemId === id)?.status,
      itemId,
    );
  expect(await page.evaluate((id) => window.cg.stack.stop({ itemId: id }), itemId)).toMatchObject({
    accepted: true,
  });
  await expect.poll(fixtureStatus).toBe('loaded');
  expect(await page.evaluate((id) => window.cg.stack.take({ itemId: id }), itemId)).toMatchObject({
    accepted: true,
  });
  await expect.poll(fixtureStatus).toBe('on-air');
  await app.liveSourcesTab.click();
  await app.liveSourceRow('1-60').click({ button: 'right' });
  const modal = page.getByRole('dialog', { name: 'Live plate audio' });
  const playlist = modal.getByRole('group', { name: 'Playlist audio' });
  const gain = playlist.getByRole('slider', { name: 'Playlist volume' });
  await expect(gain).toHaveAttribute('aria-valuetext', '50.1%');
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
  await expect(gain).toHaveAttribute('aria-valuetext', '50.1%');
  await expect(gain).toBeEnabled();
  await gain.press('End');
  await expect(playlist.getByText('Applied', { exact: true })).toBeVisible();
  await expect(gain).toHaveAttribute('aria-valuetext', '398.1%');
  expect(await writes()).toEqual([
    { channel: 1, gainDb: 12, editToken: '00000000-0000-4000-8000-000000000001' },
    { channel: 1, gainDb: 12, editToken: '00000000-0000-4000-8000-000000000001' },
  ]);
  await gain.press('Home');
  await expect(playlist.getByText('Muted', { exact: true })).toBeVisible();
  await expect(gain).toBeDisabled();
  await playlist.getByRole('button', { name: 'ON', exact: true }).click();
  await expect(gain).toHaveAttribute('aria-valuetext', '100%');
  await playlist.getByRole('button', { name: 'SOLO', exact: true }).click();
  await modal
    .locator('[data-audio-plate="guest-1"]')
    .getByRole('button', { name: /^Solo Plate 1/ })
    .click();
  await expect(playlist.getByText('Muted', { exact: true })).toBeVisible();
  await page.evaluate(() => {
    const fixture = (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture;
    fixture.refuseFinalSolo = true;
  });
  await playlist.getByRole('button', { name: 'SOLO', exact: true }).click();
  await expect(playlist.getByRole('alert')).toContainText(
    'The other frames were silenced. Playlist audio could not be confirmed.',
  );
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture.mixerWrites,
    ),
  ).toEqual([
    { itemId: 'item-irib-news', target: { kind: 'playlist' }, action: 'off' },
    { itemId: 'item-irib-news', target: { kind: 'playlist' }, action: 'on' },
    { itemId: 'item-irib-news', target: { kind: 'playlist' }, action: 'solo' },
    { itemId: 'item-irib-news', target: { kind: 'plate', id: 'guest-1' }, action: 'solo' },
    { itemId: 'item-irib-news', target: { kind: 'playlist' }, action: 'solo' },
  ]);
  await page.evaluate(() => {
    const fixture = (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture;
    fixture.missingMixer = true;
    fixture.refuseFinalSolo = false;
  });
  await playlist.getByRole('button', { name: 'ON', exact: true }).click();
  await expect(gain).toBeEnabled();
  await expect(gain).toHaveAttribute('aria-valuetext', '100%');
  await playlist.getByRole('button', { name: 'OFF', exact: true }).click();
  await expect(gain).toBeDisabled();
  await playlist.getByRole('button', { name: 'SOLO', exact: true }).click();
  await expect(playlist.getByRole('alert')).toContainText(
    'This Bridge does not support the linked Playlist mixer.',
  );
  expect((await writes()).slice(-2)).toEqual([
    { channel: 1, gainDb: 0, muted: false, editToken: '00000000-0000-4000-8000-000000000001' },
    { channel: 1, muted: true, editToken: '00000000-0000-4000-8000-000000000001' },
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
  const mute = modal.getByRole('button', { name: 'OFF', exact: true });
  const unmute = modal.getByRole('button', { name: 'ON', exact: true });
  const gain = modal.getByRole('slider', { name: 'Playlist volume' });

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
  await expect(gain).toHaveAttribute('aria-valuetext', '50.1%');
  await expect(gain).toBeDisabled();
  await expect(modal.getByText('Muted', { exact: true })).toBeVisible();

  await unmute.click();
  await expect(mute).toBeEnabled();
  await expect(gain).toHaveAttribute('aria-valuetext', '100%');
  await expect(gain).toBeEnabled();
  await page.evaluate(() => {
    const fixture = (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture;
    Object.assign(fixture, { automaticMute: true, manualMute: false, muted: true });
  });
  await modal.getByRole('button', { name: 'Refresh' }).click();
  await expect(modal.getByText('Automatic mute active', { exact: true })).toBeVisible();
  await expect(gain).toBeDisabled();
  await expect(unmute).toBeDisabled();
  await mute.click();
  await expect(gain).toBeDisabled();
  await expect(modal.getByText('Muted', { exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as unknown as { playlistGainFixture: GainFixture }).playlistGainFixture.writes,
    ),
  ).toEqual([
    { channel: 1, muted: true, editToken: '00000000-0000-4000-8000-000000000001' },
    { channel: 1, gainDb: 0, muted: false, editToken: '00000000-0000-4000-8000-000000000001' },
    { channel: 1, muted: true, editToken: '00000000-0000-4000-8000-000000000001' },
  ]);
});
