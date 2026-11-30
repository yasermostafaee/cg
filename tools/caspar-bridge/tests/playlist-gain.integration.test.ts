import { expect, it } from 'vitest';
import { createMock, defaultHandlers } from '@cg/amcp-mock';
import {
  AUTHZ_ROLE_REFUSAL,
  LOCK_ENGAGED_REFUSAL,
  PlaylistGainGetChannel,
  PlaylistGainMixerActionChannel,
  PlaylistGainSetChannel,
  PlaylistGainSetLayoutMutePolicyChannel,
  authzChannelRefusal,
} from '@cg/shared-ipc';
import { createBridge } from '../src/bridge.js';
import { deadConnection, openClient } from './support/auth-harness.js';
import { startFakePlayout } from './support/fake-playout.js';
import { HEALTH_MS, track } from './support/harness.js';
import { standardBank } from './support/two-channel-rig.js';

it('R-110 reaches only the authorized owning Engine with the acting operator and its read revision', async () => {
  const calls: { method?: string | undefined; url?: string | undefined; body: string }[] = [];
  const actor = { authorization: '' };
  const programme = { revision: 4, gainDb: 0, muted: false };
  let pendingWrite = false;
  let refuseNextWrite: 400 | 403 | undefined;
  let gateNextRead: (() => Promise<void>) | undefined;
  const playout = track(
    await startFakePlayout({
      programmeGain: async (req, res) => {
        if (req.headers.authorization !== actor.authorization) {
          res.writeHead(403).end();
          return;
        }
        if (req.method === 'GET' && gateNextRead !== undefined) {
          const wait = gateNextRead;
          gateNextRead = undefined;
          await wait();
        }
        const chunks: Buffer[] = [];
        for await (const chunk of req as AsyncIterable<Buffer>) chunks.push(chunk);
        const body = Buffer.concat(chunks).toString('utf8');
        calls.push({
          method: req.method,
          url: req.url,
          body,
        });
        const pending = req.method === 'PUT' && pendingWrite;
        if (req.method === 'PUT') {
          if (refuseNextWrite !== undefined) {
            res.writeHead(refuseNextWrite).end();
            refuseNextWrite = undefined;
            return;
          }
          pendingWrite = false;
          const { gainDb, muted, expectedRevision } = JSON.parse(body) as {
            gainDb?: number;
            muted?: boolean;
            expectedRevision: number;
          };
          if (gainDb === undefined) {
            res.writeHead(400).end(JSON.stringify({ error: 'invalid-request' }));
            return;
          }
          if (expectedRevision !== programme.revision) {
            res.writeHead(409).end(JSON.stringify({ error: 'programmeGain.revisionConflict' }));
            return;
          }
          programme.gainDb = gainDb;
          if (muted !== undefined) programme.muted = muted;
          programme.revision += 1;
        }
        const { revision } = programme;
        res.writeHead(pending ? 202 : 200, { 'Content-Type': 'application/json' }).end(
          JSON.stringify({
            contractVersion: 1,
            channelCode: 'fake-programme',
            ...programme,
            target: { casparChannel: 1, layer: 7 },
            application: {
              desiredRevision: revision,
              appliedRevision: pending ? null : revision,
              state: pending ? 'pending' : 'applied',
              ...(!pending && { coreGeneration: 2 }),
            },
          }),
        );
      },
    }),
    (engine) => engine.stop(),
  );
  const engine = track(await createMock({ amcpPort: 0, oscPort: 0, oscHz: 30 }), (mock) =>
    mock.stop(),
  );
  const bridge = track(
    await createBridge({
      port: 0,
      connection: {
        ...deadConnection(),
        servers: { A: { host: '127.0.0.1', amcpPort: engine.amcpPort, oscPort: 0 } },
      },
      fixedLayers: [standardBank(1), standardBank(2)],
      playout: { auth: 'playout', address: playout.baseUrl, issuer: playout.issuer },
      sourceCatalog: {
        layerRange: { start: 60, end: 69 },
        sources: [
          {
            id: 'studio',
            name: 'Studio',
            format: '1080i5000',
            producer: { kind: 'route', channel: 2 },
          },
          {
            id: 'guest',
            name: 'Guest',
            format: '1080i5000',
            producer: { kind: 'route', channel: 3 },
          },
          {
            id: 'playlist-copy',
            name: 'Playlist copy',
            format: '1080i5000',
            producer: { kind: 'route', channel: 1, layer: 7 },
            playlistOf: 1,
          },
        ],
      },
      sourceAssignments: {
        assignments: [
          { templateId: 'test-multiplate', plateId: 'studio', sourceId: 'studio' },
          { templateId: 'test-multiplate', plateId: 'guest', sourceId: 'guest' },
          { templateId: 'test-multiplate', plateId: 'playlist-copy', sourceId: 'playlist-copy' },
        ],
      },
    }),
    (value) => value.close(),
  );
  const operator = await openClient(bridge);
  const viewer = await openClient(bridge);
  const operatorToken = await playout.issueToken({ user: 'operator' });
  actor.authorization = `Bearer ${operatorToken.token}`;
  expect((await operator.authenticate('op', operatorToken.token)).error).toBeUndefined();
  expect(
    (await viewer.authenticate('viewer', (await playout.issueToken({ user: 'viewer' })).token))
      .error,
  ).toBeUndefined();

  const get = PlaylistGainGetChannel.name;
  const set = PlaylistGainSetChannel.name;
  expect((await viewer.ask('viewer-get', get, { channel: 1 })).error).toBe(AUTHZ_ROLE_REFUSAL);
  expect((await operator.ask('other-channel', get, { channel: 2 })).error).toBe(
    authzChannelRefusal(2),
  );
  expect(calls).toEqual([]);

  let response: unknown;
  let reads = 0;
  await expect
    .poll(async () => {
      response = (await operator.ask(`get-${String(++reads)}`, get, { channel: 1 })).payload;
      return response;
    })
    .toMatchObject({
      ok: true,
      state: { gainDb: 0, muted: false, layoutOnAir: false, usage: 'unused' },
    });
  const parsed = PlaylistGainGetChannel.response.parse(response);
  if (!parsed.ok) throw new Error('expected an edit ticket from the fake Engine');
  const request = { channel: 1, editToken: parsed.state.editToken, gainDb: -6 };
  const gain = PlaylistGainSetChannel.response.parse(
    (await operator.ask('apply', set, request)).payload,
  );
  expect(gain).toMatchObject({
    ok: true,
    state: { gainDb: -6, muted: false, application: 'applied' },
  });
  expect((await operator.ask('repeat', set, request)).payload).toEqual({
    ok: false,
    reason: 'conflict',
  });
  if (!gain.ok) throw new Error('expected the gain write to refresh the edit ticket');
  expect(
    (
      await operator.ask('mute-while-off-air', set, {
        channel: 1,
        editToken: gain.state.editToken,
        muted: true,
      })
    ).payload,
  ).toEqual({ ok: false, reason: 'layout-not-on-air' });
  expect(programme).toEqual({ gainDb: -6, muted: false, revision: 5 });

  const runtime = bridge.runtime;
  await runtime.whenServerHealthy(HEALTH_MS);
  const left = { x: 0, y: 0, width: 960, height: 540 };
  const right = { ...left, x: 960 };
  const bottom = { ...left, y: 540 };
  const cut = { mode: 'cut' as const, authored: true as const };
  const noMotion = { motion: 'cut' as const, fade: false, durationMs: 160 };
  expect(
    runtime.templateImport(
      {
        templateId: 'test-multiplate',
        templateType: 'lower-third',
        fields: [],
        liveSources: {
          resolution: { width: 1920, height: 1080 },
          defaultPosition: { anchor: 'center', offset: { x: 0, y: 0 } },
          sources: [
            {
              sourceId: 'studio',
              elementId: 'plate-studio',
              rect: left,
              dynamic: false,
            },
            {
              sourceId: 'guest',
              elementId: 'plate-guest',
              rect: right,
              dynamic: false,
            },
            {
              sourceId: 'playlist-copy',
              elementId: 'plate-playlist-copy',
              rect: bottom,
              dynamic: false,
            },
          ],
          defaultLookId: 'duo',
          looks: [
            {
              id: 'duo',
              name: 'Two plates',
              entered: cut,
              rects: { studio: left, guest: right },
              presetFocus: {
                targets: { studio: 'solo-studio', guest: 'solo-guest' },
                effects: {
                  focus: noMotion,
                  switch: { mode: 'cut', direction: 'left', durationMs: 160 },
                },
              },
            },
            { id: 'solo-studio', name: 'Studio Focus', entered: cut, rects: { studio: left } },
            { id: 'solo-guest', name: 'Guest Focus', entered: cut, rects: { guest: left } },
            {
              id: 'with-playlist',
              name: 'With Playlist copy',
              entered: cut,
              rects: { studio: left, guest: right, 'playlist-copy': bottom },
            },
          ],
        },
      },
      '<!doctype html><html><body>Multi-plate</body></html>',
      1,
    ),
  ).toMatchObject({ registered: true });
  expect(
    await runtime.loadFixed({ channel: 1, layer: 59 }, 'layout-row', 'test-multiplate', {}),
  ).toMatchObject({ accepted: true });
  const clearVerbs = [
    ['stack.stop', { itemId: 'layout-row' }, { accepted: true }],
    ['stack.out', { itemId: 'layout-row' }, { accepted: true }],
    ['stack.stop-all', { channel: 1 }, { ok: true, stopped: 1 }],
    ['stack.clear-all', { channel: 1 }, { ok: true, cleared: 1 }],
  ] as const;
  for (const [verb, body, success] of clearVerbs) {
    expect(await runtime.take('layout-row')).toMatchObject({ accepted: true });
    const beforeMute = programme.revision;
    const bundled = verb === 'stack.out';
    const level = bundled ? 0 : programme.gainDb;
    const read = PlaylistGainGetChannel.response.parse(
      (
        await operator.ask(`${verb}-get`, get, {
          channel: 1,
        })
      ).payload,
    );
    expect(read).toMatchObject({
      ok: true,
      state: { muted: false, layoutOnAir: true, usage: 'unused' },
    });
    if (!read.ok) throw new Error('expected an edit ticket from the live layout');
    pendingWrite = bundled;
    const muted = PlaylistGainSetChannel.response.parse(
      (
        await operator.ask(`${verb}-mute`, set, {
          channel: 1,
          editToken: read.state.editToken,
          ...(bundled && { gainDb: 0 }),
          muted: true,
        })
      ).payload,
    );
    expect(muted).toMatchObject({
      ok: true,
      state: { gainDb: level, muted: true, application: bundled ? 'pending' : 'applied' },
    });
    if (!muted.ok) throw new Error('expected to mute the programme');
    let gainEdits = 0;
    if (bundled) {
      let editToken = muted.state.editToken;
      for (const gainDb of [-3, 0]) {
        const response = PlaylistGainSetChannel.response.parse(
          (await operator.ask(`gain-while-muted-${gainDb}`, set, { channel: 1, gainDb, editToken }))
            .payload,
        );
        expect(response).toMatchObject({ ok: true, state: { gainDb, muted: true } });
        if (!response.ok) throw new Error('expected to retain the mute during a gain edit');
        editToken = response.state.editToken;
        gainEdits += 1;
      }
    }
    expect((await operator.ask(`${verb}-off-air`, verb, body)).payload).toMatchObject(success);
    // The restore lands even when the gain controls are closed and the UI does not reread.
    await expect
      .poll(() => ({ ...programme }))
      .toEqual({
        gainDb: level,
        muted: false,
        revision: beforeMute + 2 + gainEdits,
      });
    expect(
      calls
        .filter(({ method }) => method === 'PUT')
        .slice(-2 - gainEdits)
        .map(({ body }) => JSON.parse(body)),
    ).toEqual([
      { gainDb: level, muted: true, expectedRevision: beforeMute },
      ...(bundled
        ? [
            { gainDb: -3, expectedRevision: beforeMute + 1 },
            { gainDb: 0, expectedRevision: beforeMute + 2 },
          ]
        : []),
      { gainDb: level, muted: false, expectedRevision: beforeMute + 1 + gainEdits },
    ]);
  }
  const policyChannel = PlaylistGainSetLayoutMutePolicyChannel.name;
  const setPolicy = (kind: 'preset' | 'focus', id: string, muted: boolean) =>
    operator.ask(`policy-${kind}-${id}-${muted}`, policyChannel, {
      itemId: 'layout-row',
      target: { kind, id },
      muted,
    });
  expect((await setPolicy('preset', 'solo-guest', true)).payload).toEqual({
    ok: false,
    reason: 'invalid-request',
  });
  expect((await setPolicy('preset', 'duo', true)).payload).toMatchObject({ ok: true });
  expect((await setPolicy('focus', 'guest', true)).payload).toMatchObject({
    ok: true,
    item: { playlistMutePolicy: { presetIds: ['duo'], focusFrameIds: ['guest'] } },
  });
  expect(programme.muted).toBe(false);
  const autoWritesBefore = calls.filter(({ method }) => method === 'PUT').length;
  expect(
    (await operator.ask('auto-take', 'stack.take', { itemId: 'layout-row' })).payload,
  ).toMatchObject({ accepted: true });
  await expect.poll(() => programme.muted).toBe(true);
  let switches = 0;
  const show = (lookId: string) =>
    operator.ask(`show-${++switches}-${lookId}`, 'stack.set-active-look', {
      itemId: 'layout-row',
      lookId,
      transition: noMotion,
    });
  expect((await show('solo-studio')).payload).toMatchObject({ ok: true });
  await expect.poll(() => programme.muted).toBe(false);
  expect((await show('solo-guest')).payload).toMatchObject({ ok: true });
  await expect.poll(() => programme.muted).toBe(true);
  expect((await setPolicy('focus', 'guest', false)).payload).toMatchObject({ ok: true });
  await expect.poll(() => programme.muted).toBe(false);
  expect((await show('duo')).payload).toMatchObject({ ok: true });
  await expect.poll(() => programme.muted).toBe(true);

  const read = PlaylistGainGetChannel.response.parse(
    (await operator.ask('automatic-get', get, { channel: 1 })).payload,
  );
  expect(read).toMatchObject({ ok: true, state: { automaticMute: true, manualMute: false } });
  if (!read.ok) throw new Error('expected to read the automatic mute');
  expect(
    (
      await operator.ask('also-manual', set, {
        channel: 1,
        editToken: read.state.editToken,
        muted: true,
      })
    ).payload,
  ).toMatchObject({ ok: true, state: { muted: true, automaticMute: true, manualMute: true } });
  expect((await show('solo-studio')).payload).toMatchObject({ ok: true });
  expect(programme.muted).toBe(true);
  expect(
    (await operator.ask('clear-manual', 'stack.out', { itemId: 'layout-row' })).payload,
  ).toMatchObject({ accepted: true });
  await expect.poll(() => programme.muted).toBe(false);
  expect(programme.gainDb).toBe(0);
  expect(calls.filter(({ method }) => method === 'PUT').length - autoWritesBefore).toBe(6);
  const writes = calls.filter(({ method }) => method === 'PUT');
  expect(writes).toHaveLength(1 + clearVerbs.length * 2 + 2 + 6);
  expect(writes[0]?.body).toBe(JSON.stringify({ gainDb: -6, expectedRevision: 4 }));

  const itemId = 'layout-row';
  const mixer = PlaylistGainMixerActionChannel.name;
  let mixes = 0;
  const playlistAction = (action: 'on' | 'off' | 'solo') =>
    operator.ask(`playlist-mix-${++mixes}`, mixer, {
      itemId,
      target: { kind: 'playlist' },
      action,
    });
  const plateSolo = () =>
    operator.ask(`plate-solo-${++mixes}`, mixer, {
      itemId,
      target: { kind: 'plate', id: 'studio' },
      action: 'solo',
    });
  expect((await playlistAction('solo')).payload).toEqual({
    ok: false,
    reason: 'layout-not-on-air',
  });
  expect((await show('duo')).payload).toMatchObject({ ok: true });
  expect((await operator.ask('mixer-take', 'stack.take', { itemId })).payload).toMatchObject({
    accepted: true,
  });
  await expect.poll(() => programme.muted).toBe(true);
  const plateSlot = (id: string) => {
    const slot = runtime
      .liveLayers()
      .get(itemId)
      ?.find((record) => record.sourceId === id)?.slot;
    if (slot === undefined) throw new Error('expected the fixture plate to be seated');
    return slot;
  };
  const studio = plateSlot('studio');
  const guest = plateSlot('guest');
  const volume = (slot: typeof studio) => engine.layerState(slot)?.volume;
  const setBoth = () => runtime.setLivePlateVolumes(itemId, { studio: 0.5, guest: 0.75 });
  expect(await setBoth()).toMatchObject({ ok: true });
  expect((await playlistAction('solo')).payload).toEqual({
    ok: false,
    reason: 'automatic-mute-active',
  });
  expect([volume(studio), volume(guest)]).toEqual([0.5, 0.75]);
  expect((await setPolicy('preset', 'duo', false)).payload).toMatchObject({ ok: true });
  await expect.poll(() => programme.muted).toBe(false);

  programme.gainDb = -10;
  programme.revision += 1;
  const beforeRefusal = { ...programme };
  const beforeOff = calls.length;
  refuseNextWrite = 400;
  expect((await playlistAction('off')).payload).toMatchObject({
    ok: false,
    reason: 'invalid-request',
  });
  expect(calls.slice(beforeOff).filter(({ method }) => method === 'PUT')).toHaveLength(1);
  expect(programme).toEqual(beforeRefusal);
  expect([volume(studio), volume(guest)]).toEqual([0.5, 0.75]);
  expect((await playlistAction('off')).payload).toMatchObject({
    ok: true,
    state: { gainDb: -10, muted: true },
  });
  expect((await playlistAction('on')).payload).toMatchObject({
    ok: true,
    state: { gainDb: 0, muted: false },
  });
  expect([volume(studio), volume(guest)]).toEqual([0.5, 0.75]);

  const mixerHandler = defaultHandlers().get('MIXER');
  if (mixerHandler === undefined) throw new Error('expected MIXER handler');
  const soloRaiseChecks: boolean[] = [];
  let refuseGuestMute = false;
  let refuseStudioRaise = false;
  let changePlaylistWhileMuting = false;
  engine.setHandler('MIXER', (command, context, socket) => {
    if (command.raw.startsWith(`MIXER 1-${studio.layer} VOLUME 1`)) {
      soloRaiseChecks.push(programme.muted && volume(guest) === 0);
      if (refuseStudioRaise) return { kind: 'err', code: 502, verb: 'MIXER' };
    }
    if (command.raw.startsWith(`MIXER 1-${guest.layer} VOLUME 0`)) {
      if (refuseGuestMute) return { kind: 'err', code: 502, verb: 'MIXER' };
      if (changePlaylistWhileMuting) {
        changePlaylistWhileMuting = false;
        programme.muted = true;
        programme.revision += 1;
      }
    }
    return mixerHandler(command, context, socket);
  });
  pendingWrite = true;
  expect((await plateSolo()).payload).toMatchObject({
    ok: true,
    state: { muted: true, application: 'applied' },
  });
  expect(soloRaiseChecks).toEqual([true]);
  expect([volume(studio), volume(guest)]).toEqual([1, 0]);

  expect(await setBoth()).toMatchObject({ ok: true });
  refuseGuestMute = true;
  const revisionBeforeRefusal = programme.revision;
  expect((await playlistAction('solo')).payload).toMatchObject({
    ok: false,
    reason: 'sibling-audio-unconfirmed',
  });
  expect(programme).toEqual({ gainDb: 0, muted: true, revision: revisionBeforeRefusal });
  expect([volume(studio), volume(guest)]).toEqual([0, 0.75]);
  expect((await plateSolo()).payload).toMatchObject({
    ok: false,
    reason: 'sibling-audio-unconfirmed',
  });
  expect(soloRaiseChecks).toEqual([true]);
  refuseGuestMute = false;
  refuseStudioRaise = true;
  expect((await plateSolo()).payload).toMatchObject({
    ok: false,
    reason: 'plate-raise-unconfirmed',
    siblingsSilenced: true,
  });
  expect(soloRaiseChecks).toEqual([true, true]);
  refuseStudioRaise = false;

  refuseNextWrite = 403;
  expect((await playlistAction('solo')).payload).toMatchObject({
    ok: false,
    reason: 'forbidden',
    siblingsSilenced: true,
  });
  expect([volume(studio), volume(guest), programme.muted]).toEqual([0, 0, true]);
  expect((await playlistAction('solo')).payload).toMatchObject({
    ok: true,
    state: { gainDb: 0, muted: false },
  });
  expect([volume(studio), volume(guest)]).toEqual([0, 0]);
  expect((await show('with-playlist')).payload).toEqual({ ok: true });
  const playlistCopy = plateSlot('playlist-copy');
  expect(volume(playlistCopy)).toBe(0);
  expect((await playlistAction('solo')).payload).toMatchObject({
    ok: true,
    state: { gainDb: 0, muted: false },
  });
  expect(volume(playlistCopy)).toBe(0);
  changePlaylistWhileMuting = true;
  expect((await playlistAction('solo')).payload).toMatchObject({
    ok: false,
    reason: 'conflict',
    siblingsSilenced: true,
    current: { gainDb: 0, muted: true },
  });
  expect((await playlistAction('on')).payload).toMatchObject({
    ok: true,
    state: { gainDb: 0, muted: false },
  });
  expect((await playlistAction('off')).payload).toMatchObject({ ok: true, state: { muted: true } });
  expect((await operator.ask('mixer-clear', 'stack.out', { itemId })).payload).toMatchObject({
    accepted: true,
  });
  await expect.poll(() => programme.muted).toBe(false);

  expect(
    (await operator.ask('retake-for-clear-race', 'stack.take', { itemId })).payload,
  ).toMatchObject({ accepted: true });
  let signalRead!: () => void;
  let resumeRead!: () => void;
  const readStarted = new Promise<void>((resolve) => {
    signalRead = resolve;
  });
  const readResumed = new Promise<void>((resolve) => {
    resumeRead = resolve;
  });
  gateNextRead = () => {
    signalRead();
    return readResumed;
  };
  const beforeClear = programme.revision;
  const staleSolo = playlistAction('solo');
  await readStarted;
  try {
    expect(
      (await operator.ask('clear-while-solo-reads', 'stack.out', { itemId })).payload,
    ).toMatchObject({ accepted: true });
  } finally {
    resumeRead();
  }
  expect((await staleSolo).payload).toEqual({ ok: false, reason: 'owner-changed' });
  expect(programme).toEqual({ gainDb: 0, muted: false, revision: beforeClear });

  expect((await operator.ask('lock', 'lock.engage', { pin: '1234' })).error).toBeUndefined();
  expect((await operator.ask('locked', get, { channel: 1 })).error).toBe(LOCK_ENGAGED_REFUSAL);
  expect(new Set(calls.map(({ url }) => url))).toEqual(
    new Set(['/api/v1/channels/fake-programme/programme-gain']),
  );
});
