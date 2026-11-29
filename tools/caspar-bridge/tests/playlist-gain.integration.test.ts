import { expect, it } from 'vitest';
import { createMock } from '@cg/amcp-mock';
import {
  AUTHZ_ROLE_REFUSAL,
  LOCK_ENGAGED_REFUSAL,
  PlaylistGainGetChannel,
  PlaylistGainSetChannel,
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
  const playout = track(
    await startFakePlayout({
      programmeGain: async (req, res) => {
        if (req.headers.authorization !== actor.authorization) {
          res.writeHead(403).end();
          return;
        }
        const chunks: Buffer[] = [];
        for await (const chunk of req as AsyncIterable<Buffer>) chunks.push(chunk);
        const body = Buffer.concat(chunks).toString('utf8');
        calls.push({
          method: req.method,
          url: req.url,
          body,
        });
        if (req.method === 'PUT') {
          const { gainDb, muted } = JSON.parse(body) as { gainDb?: number; muted?: boolean };
          if (gainDb !== undefined) programme.gainDb = gainDb;
          if (muted !== undefined) programme.muted = muted;
          programme.revision += 1;
        }
        const { revision } = programme;
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(
          JSON.stringify({
            contractVersion: 1,
            channelCode: 'fake-programme',
            ...programme,
            target: { casparChannel: 1, layer: 7 },
            application: { desiredRevision: revision, appliedRevision: revision, state: 'applied' },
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
        ],
      },
      sourceAssignments: {
        assignments: [
          { templateId: 'test-multiplate', plateId: 'studio', sourceId: 'studio' },
          { templateId: 'test-multiplate', plateId: 'guest', sourceId: 'guest' },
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
              rect: { x: 0, y: 0, width: 960, height: 540 },
              dynamic: false,
            },
            {
              sourceId: 'guest',
              elementId: 'plate-guest',
              rect: { x: 960, y: 0, width: 960, height: 540 },
              dynamic: false,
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
    expect(
      (
        await operator.ask(`${verb}-mute`, set, {
          channel: 1,
          editToken: read.state.editToken,
          muted: true,
        })
      ).payload,
    ).toMatchObject({
      ok: true,
      state: { gainDb: -6, muted: true, application: 'applied' },
    });
    expect((await operator.ask(`${verb}-off-air`, verb, body)).payload).toMatchObject(success);
    // The restore lands even when the gain controls are closed and the UI does not reread.
    await expect
      .poll(() => ({ ...programme }))
      .toEqual({
        gainDb: -6,
        muted: false,
        revision: beforeMute + 2,
      });
    expect(
      calls
        .filter(({ method }) => method === 'PUT')
        .slice(-2)
        .map(({ body }) => JSON.parse(body)),
    ).toEqual([
      { muted: true, expectedRevision: beforeMute },
      { muted: false, expectedRevision: beforeMute + 1 },
    ]);
  }
  expect((await operator.ask('lock', 'lock.engage', { pin: '1234' })).error).toBeUndefined();
  expect((await operator.ask('locked', get, { channel: 1 })).error).toBe(LOCK_ENGAGED_REFUSAL);
  expect(new Set(calls.map(({ url }) => url))).toEqual(
    new Set(['/api/v1/channels/fake-programme/programme-gain']),
  );
  const writes = calls.filter(({ method }) => method === 'PUT');
  expect(writes).toHaveLength(1 + clearVerbs.length * 2);
  expect(writes[0]?.body).toBe(JSON.stringify({ gainDb: -6, expectedRevision: 4 }));
});
