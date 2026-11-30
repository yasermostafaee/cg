import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthSession } from '../src/auth-session.js';
import type { LiveLayerRecord } from '../src/live-layers.js';
import { PlayoutProgrammeGain } from '../src/playout-programme-gain.js';
import { PlaylistGainService, playlistFrameUsage } from '../src/playlist-gain-service.js';
import { track } from './support/harness.js';

const primary = {
  origin: 'https://fixture.example',
  code: 'SIM',
  casparChannel: 3,
  bearer: 'fixture-operator',
  generation: 'primary',
};
const snapshot = (revision: number, gainDb: number, pending = false, muted?: boolean | null) =>
  ({
    ok: true,
    status: pending ? 202 : 200,
    state: {
      contractVersion: 1,
      channelCode: primary.code,
      gainDb,
      ...(muted !== undefined && { muted }),
      revision,
      target: { casparChannel: primary.casparChannel, layer: 26 },
      application: {
        desiredRevision: revision,
        appliedRevision: pending ? null : revision,
        state: pending ? 'pending' : 'applied',
      },
    },
  }) as const;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('R-110 programme gain service', () => {
  it('writes the verified revision exactly once with a token bound to the console and channel', async () => {
    const read = vi.spyOn(PlayoutProgrammeGain.prototype, 'get').mockResolvedValue(snapshot(4, 0));
    const write = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'set')
      .mockResolvedValue(snapshot(5, -6, true));
    const service = new PlaylistGainService(
      () => ({ ok: true, target: primary }),
      () => 'used',
    );
    const owner = new AuthSession();
    const current = await service.get(owner, 3);
    if (!current.ok) throw new Error('the fixture read failed');
    const edit = { channel: 3, gainDb: -6, editToken: current.state.editToken };
    expect(await service.set(new AuthSession(), edit)).toMatchObject({
      ok: false,
      reason: 'conflict',
    });
    expect(await service.set(owner, { ...edit, channel: 4 })).toMatchObject({
      ok: false,
      reason: 'conflict',
    });
    expect(write).not.toHaveBeenCalled();
    expect(await service.set(owner, edit)).toMatchObject({
      ok: true,
      state: { gainDb: -6, application: 'pending', usage: 'used' },
    });
    expect(await service.set(owner, edit)).toMatchObject({ ok: false, reason: 'conflict' });
    expect(read).toHaveBeenCalledTimes(1);
    expect(write.mock.calls).toEqual([[{ gainDb: -6, expectedRevision: 4 }]]);
  });

  it('rereads a revision conflict without replaying a write', async () => {
    const read = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'get')
      .mockResolvedValueOnce(snapshot(4, 0))
      .mockResolvedValueOnce(snapshot(7, -3));
    const write = vi.spyOn(PlayoutProgrammeGain.prototype, 'set').mockResolvedValue({
      ok: false,
      status: 409,
      reason: 'conflict',
      currentRevision: 7,
      reconcile: true,
    });
    const service = new PlaylistGainService(
      () => ({ ok: true, target: primary }),
      () => 'unused',
    );
    const owner = new AuthSession();
    const current = await service.get(owner, 3);
    if (!current.ok) throw new Error('the fixture read failed');
    expect(
      await service.set(owner, { channel: 3, gainDb: -6, editToken: current.state.editToken }),
    ).toMatchObject({ ok: false, reason: 'conflict', current: { gainDb: -3, usage: 'unused' } });
    expect(read).toHaveBeenCalledTimes(2);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('controls programme mute with the same owner in both frame-usage states', async () => {
    vi.spyOn(PlayoutProgrammeGain.prototype, 'get').mockResolvedValue(
      snapshot(4, -6, false, false),
    );
    const write = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'set')
      .mockResolvedValueOnce(snapshot(5, -6, true, true))
      .mockResolvedValueOnce(snapshot(6, -6, false, false));
    let used = false;
    const service = new PlaylistGainService(
      () => ({ ok: true, target: primary }),
      () => (used ? 'used' : 'unused'),
      Date.now,
      () => 'on-air',
    );
    const owner = new AuthSession();
    const current = await service.get(owner, 3);
    if (!current.ok) throw new Error('the fixture read failed');
    expect(current.state).toMatchObject({ gainDb: -6, muted: false, usage: 'unused' });

    const muted = await service.set(owner, {
      channel: 3,
      muted: true,
      editToken: current.state.editToken,
    });
    expect(muted).toMatchObject({
      ok: true,
      state: { gainDb: -6, muted: true, application: 'pending', usage: 'unused' },
    });
    if (!muted.ok) throw new Error('the fixture write failed');

    used = true;
    expect(
      await service.set(owner, {
        channel: 3,
        muted: false,
        editToken: muted.state.editToken,
      }),
    ).toMatchObject({ ok: true, state: { gainDb: -6, muted: false, usage: 'used' } });
    expect(write.mock.calls).toEqual([
      [{ gainDb: -6, muted: true, expectedRevision: 4 }],
      [{ gainDb: -6, muted: false, expectedRevision: 5 }],
    ]);
  });

  it('queues a confirmed Stop behind an in-flight mute without restoring the gain', async () => {
    let resolveMute: (result: ReturnType<typeof snapshot>) => void = () => undefined;
    let signalMuteStarted: () => void = () => undefined;
    const muteWritten = new Promise<ReturnType<typeof snapshot>>((resolve) => {
      resolveMute = resolve;
    });
    const muteStarted = new Promise<void>((resolve) => {
      signalMuteStarted = resolve;
    });
    vi.spyOn(PlayoutProgrammeGain.prototype, 'get')
      .mockResolvedValueOnce(snapshot(4, -6, false, false))
      .mockResolvedValueOnce(snapshot(5, -6, true, true));
    const write = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'set')
      .mockImplementationOnce(() => {
        signalMuteStarted();
        return muteWritten;
      })
      .mockResolvedValueOnce(snapshot(6, -6, false, false));
    let onAir = true;
    const service = new PlaylistGainService(
      () => ({ ok: true, target: primary }),
      () => 'unused',
      Date.now,
      () => (onAir ? 'on-air' : 'off-air'),
    );
    const owner = new AuthSession();
    const current = await service.get(owner, 3);
    if (!current.ok) throw new Error('the fixture read failed');
    const muting = service.set(owner, {
      channel: 3,
      muted: true,
      editToken: current.state.editToken,
    });
    await muteStarted;
    onAir = false;
    const stopping = service.layoutEnded(3, owner);
    resolveMute(snapshot(5, -6, true, true));
    await expect(muting).resolves.toMatchObject({ ok: true, state: { muted: true } });
    await stopping;
    expect(write.mock.calls).toEqual([
      [{ gainDb: -6, muted: true, expectedRevision: 4 }],
      [{ gainDb: -6, muted: false, expectedRevision: 5 }],
    ]);
  });

  it('restores the latest CG-owned revision only after the last layout comes off air', async () => {
    vi.spyOn(PlayoutProgrammeGain.prototype, 'get')
      .mockResolvedValueOnce(snapshot(4, -6, false, false))
      .mockResolvedValueOnce(snapshot(6, -12, false, true));
    const write = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'set')
      .mockResolvedValueOnce(snapshot(5, -6, false, true))
      .mockResolvedValueOnce(snapshot(6, -12, false, true))
      .mockResolvedValueOnce(snapshot(7, -12, false, false));
    let state: 'on-air' | 'unsettled' | 'off-air' = 'on-air';
    const service = new PlaylistGainService(
      () => ({ ok: true, target: primary }),
      () => 'unused',
      Date.now,
      () => state,
    );
    const owner = new AuthSession();
    const current = await service.get(owner, 3);
    if (!current.ok) throw new Error('the fixture read failed');
    const muted = await service.set(owner, {
      channel: 3,
      muted: true,
      editToken: current.state.editToken,
    });
    if (!muted.ok) throw new Error('the fixture write failed');
    await service.layoutEnded(3, owner);
    expect(write).toHaveBeenCalledTimes(1);
    const gain = await service.set(owner, {
      channel: 3,
      gainDb: -12,
      editToken: muted.state.editToken,
    });
    expect(gain).toMatchObject({ ok: true, state: { gainDb: -12, muted: true } });
    state = 'unsettled';
    await service.layoutEnded(3, owner);
    expect(write).toHaveBeenCalledTimes(2);
    state = 'off-air';
    await service.layoutEnded(3, new AuthSession());
    expect(write.mock.calls).toEqual([
      [{ gainDb: -6, muted: true, expectedRevision: 4 }],
      [{ gainDb: -12, expectedRevision: 5 }],
      [{ gainDb: -12, muted: false, expectedRevision: 6 }],
    ]);
  });

  it('retries an owned unity mute when Clear settles without a console read', async () => {
    const initial = snapshot(4, -6, false, false);
    const pending = snapshot(5, 0, true, true);
    const confirmed = snapshot(5, 0, false, true);
    const withGeneration = (result: ReturnType<typeof snapshot>) => ({
      ...result,
      state: { ...result.state, application: { ...result.state.application, coreGeneration: 14 } },
    });
    const read = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'get')
      .mockResolvedValueOnce(withGeneration(initial))
      .mockResolvedValueOnce(withGeneration(confirmed));
    const write = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'set')
      .mockResolvedValueOnce(pending)
      .mockResolvedValueOnce(withGeneration(snapshot(6, 0, false, false)));
    let air: 'on-air' | 'unsettled' | 'off-air' = 'on-air';
    const service = new PlaylistGainService(
      () => ({ ok: true, target: primary }),
      () => 'unused',
      Date.now,
      () => air,
    );
    const owner = new AuthSession();
    const current = await service.get(owner, 3);
    if (!current.ok) throw new Error('the fixture read failed');
    expect(
      await service.set(owner, {
        channel: 3,
        gainDb: 0,
        muted: true,
        editToken: current.state.editToken,
      }),
    ).toMatchObject({ ok: true, state: { gainDb: 0, muted: true, application: 'pending' } });
    air = 'unsettled';
    await service.layoutEnded(3, owner);
    expect(read).toHaveBeenCalledTimes(1);
    air = 'off-air';
    service.retryLayoutRestores();
    await expect
      .poll(() => write.mock.calls)
      .toEqual([
        [{ gainDb: 0, muted: true, expectedRevision: 4 }],
        [{ gainDb: 0, muted: false, expectedRevision: 5 }],
      ]);
  });

  it('does not claim a mute that Playout owned before an automatic request', async () => {
    const read = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'get')
      .mockResolvedValue(snapshot(4, 0, false, true));
    const write = vi.spyOn(PlayoutProgrammeGain.prototype, 'set');
    let automatic = true;
    const service = new PlaylistGainService(
      () => ({ ok: true, target: primary }),
      () => 'unused',
      Date.now,
      () => 'on-air',
      () => automatic,
    );
    const owner = new AuthSession();
    await service.layoutChanged(3, owner);
    automatic = false;
    await service.layoutChanged(3, owner);
    expect(read).toHaveBeenCalledTimes(1);
    expect(write).not.toHaveBeenCalled();
  });

  it('keeps the confirmed look action through transitional programme status and releases only its own mute', async () => {
    let automatic: boolean | undefined;
    let air: 'on-air' | 'off-air' | 'unsettled' = 'unsettled';
    const read = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'get')
      .mockResolvedValueOnce(snapshot(4, -13.5, false, false))
      .mockResolvedValueOnce(snapshot(5, -13.5, false, true));
    const write = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'set')
      .mockResolvedValueOnce(snapshot(5, -13.5, false, true))
      .mockResolvedValueOnce(snapshot(6, -13.5, false, false));
    const service = new PlaylistGainService(
      () => ({ ok: true, target: primary }),
      () => 'unused',
      Date.now,
      () => air,
      () => automatic,
    );
    const owner = new AuthSession();
    await service.layoutChanged(3, owner);
    expect(read).not.toHaveBeenCalled();
    air = 'on-air';
    automatic = true;
    service.retryLayoutRestores();
    await expect
      .poll(() => write.mock.calls)
      .toEqual([[{ gainDb: -13.5, muted: true, expectedRevision: 4 }]]);
    automatic = false;
    await service.layoutChanged(3, owner);
    expect(write.mock.calls).toEqual([
      [{ gainDb: -13.5, muted: true, expectedRevision: 4 }],
      [{ gainDb: -13.5, muted: false, expectedRevision: 5 }],
    ]);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('rechecks an uncertain release without a console read and without repeating an applied PUT', async () => {
    const read = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'get')
      .mockResolvedValueOnce(snapshot(4, -6, false, false))
      .mockResolvedValueOnce(snapshot(5, 0, false, true))
      .mockResolvedValueOnce(snapshot(6, 0, false, false));
    const write = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'set')
      .mockResolvedValueOnce(snapshot(5, 0, false, true))
      .mockResolvedValueOnce({ ok: false, status: 0, reason: 'uncertain', reconcile: true });
    const owner = new AuthSession();
    let onAir = true;
    const service = track(
      new PlaylistGainService(
        (actor) =>
          actor === owner ? { ok: true, target: primary } : { ok: false, reason: 'forbidden' },
        () => 'unused',
        Date.now,
        () => (onAir ? 'on-air' : 'off-air'),
        () => false,
        { retryDelaysMs: [20] },
      ),
      (item) => item.dispose(),
    );
    const current = await service.get(owner, 3);
    if (!current.ok) throw new Error('expected an edit ticket');
    expect(
      await service.set(owner, {
        channel: 3,
        muted: true,
        gainDb: 0,
        editToken: current.state.editToken,
      }),
    ).toMatchObject({ ok: true });
    onAir = false;
    await service.layoutEnded(3, new AuthSession());
    await expect.poll(() => read.mock.calls.length).toBe(3);
    expect(write.mock.calls).toEqual([
      [{ gainDb: 0, muted: true, expectedRevision: 4 }],
      [{ gainDb: 0, muted: false, expectedRevision: 5 }],
    ]);
  });

  it('keeps the acknowledged mute through a stale revision returned immediately after Clear', async () => {
    vi.spyOn(PlayoutProgrammeGain.prototype, 'get')
      .mockResolvedValueOnce(snapshot(4, 0, false, false))
      .mockResolvedValueOnce(snapshot(4, 0, false, false))
      .mockResolvedValueOnce(snapshot(5, 0, false, true));
    const write = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'set')
      .mockResolvedValueOnce(snapshot(5, 0, false, true))
      .mockResolvedValueOnce(snapshot(6, 0, false, false));
    let onAir = true;
    const service = track(
      new PlaylistGainService(
        () => ({ ok: true, target: primary }),
        () => 'unused',
        Date.now,
        () => (onAir ? 'on-air' : 'off-air'),
        () => false,
        { retryDelaysMs: [20] },
      ),
      (item) => item.dispose(),
    );
    const owner = new AuthSession();
    const current = await service.get(owner, 3);
    if (!current.ok) throw new Error('expected an edit ticket');
    expect(
      await service.set(owner, { channel: 3, muted: true, editToken: current.state.editToken }),
    ).toMatchObject({ ok: true });
    onAir = false;
    await service.layoutEnded(3, owner);
    expect(write).toHaveBeenCalledTimes(1);
    await expect
      .poll(() => write.mock.calls)
      .toEqual([
        [{ gainDb: 0, muted: true, expectedRevision: 4 }],
        [{ gainDb: 0, muted: false, expectedRevision: 5 }],
      ]);
  });

  it('defers manual unmute while the programme policy is unsettled even without a receipt', async () => {
    vi.spyOn(PlayoutProgrammeGain.prototype, 'get').mockResolvedValue(snapshot(4, 0, false, true));
    const write = vi.spyOn(PlayoutProgrammeGain.prototype, 'set');
    const service = new PlaylistGainService(
      () => ({ ok: true, target: primary }),
      () => 'unused',
      Date.now,
      () => 'unsettled',
      () => undefined,
    );
    const owner = new AuthSession();
    const current = await service.get(owner, 3);
    if (!current.ok) throw new Error('expected an edit ticket');
    expect(
      await service.set(owner, { channel: 3, muted: false, editToken: current.state.editToken }),
    ).toMatchObject({
      ok: false,
      reason: 'busy',
      current: { muted: true },
    });
    expect(write).not.toHaveBeenCalled();
  });

  it('does not claim or release an applied mute after losing its original write response', async () => {
    vi.spyOn(PlayoutProgrammeGain.prototype, 'get')
      .mockResolvedValueOnce(snapshot(4, 0, false, false))
      .mockResolvedValueOnce(snapshot(5, 0, false, true));
    const write = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'set')
      .mockResolvedValueOnce({ ok: false, status: 0, reason: 'uncertain', reconcile: true });
    let onAir = true;
    const service = new PlaylistGainService(
      () => ({ ok: true, target: primary }),
      () => 'unused',
      Date.now,
      () => (onAir ? 'on-air' : 'off-air'),
    );
    const owner = new AuthSession();
    const current = await service.get(owner, 3);
    if (!current.ok) throw new Error('expected an edit ticket');
    expect(
      await service.set(owner, { channel: 3, muted: true, editToken: current.state.editToken }),
    ).toMatchObject({
      ok: false,
      reason: 'uncertain',
      current: { muted: true },
    });
    onAir = false;
    await service.layoutEnded(3, owner);
    expect(write.mock.calls).toEqual([[{ gainDb: 0, muted: true, expectedRevision: 4 }]]);
  });

  it('rehydrates a mute receipt without a bearer and restores only after a fresh authorized sign-in', async () => {
    const directory = track(fs.mkdtempSync(path.join(os.tmpdir(), 'cg-playlist-mute-')), (dir) => {
      fs.rmSync(dir, { recursive: true, force: true });
    });
    const receiptPath = path.join(directory, 'playlist-mutes.json');
    let onAir = true;
    const former = new AuthSession();
    const next = new AuthSession();
    const service = () =>
      new PlaylistGainService(
        (actor) => ({
          ok: true,
          target: {
            ...primary,
            bearer: actor === former ? 'expired-bearer-fixture' : 'recent-bearer-fixture',
          },
        }),
        () => 'unused',
        Date.now,
        () => (onAir ? 'on-air' : 'off-air'),
        () => false,
        { receiptPath },
      );
    const read = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'get')
      .mockResolvedValueOnce(snapshot(4, 0, false, false))
      .mockResolvedValueOnce(snapshot(5, 0, false, true));
    const write = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'set')
      .mockResolvedValueOnce(snapshot(5, 0, false, true))
      .mockResolvedValueOnce(snapshot(6, 0, false, false));
    const before = service();
    const current = await before.get(former, 3);
    if (!current.ok) throw new Error('expected an edit ticket');
    expect(
      await before.set(former, { channel: 3, muted: true, editToken: current.state.editToken }),
    ).toMatchObject({ ok: true });
    expect(fs.readFileSync(receiptPath, 'utf8')).not.toContain('expired-bearer-fixture');
    before.dispose();
    const restarted = service();
    onAir = false;
    restarted.retryLayoutRestores();
    expect(read).toHaveBeenCalledTimes(1);
    restarted.resume(next);
    await expect
      .poll(() => write.mock.calls)
      .toEqual([
        [{ gainDb: 0, muted: true, expectedRevision: 4 }],
        [{ gainDb: 0, muted: false, expectedRevision: 5 }],
      ]);
    await expect.poll(() => fs.readFileSync(receiptPath, 'utf8')).toContain('"receipts":[]');
  });

  it.each([true, false])(
    'retries an automatic revision conflict and reports applied mute only after confirmation (%s)',
    async (lands) => {
      const read = vi
        .spyOn(PlayoutProgrammeGain.prototype, 'get')
        .mockResolvedValueOnce(snapshot(4, 0, false, false))
        .mockResolvedValueOnce(snapshot(5, 0, false, false))
        .mockResolvedValueOnce(snapshot(lands ? 6 : 5, 0, false, lands));
      const conflict = { ok: false, status: 409, reason: 'conflict', reconcile: true } as const;
      const write = vi
        .spyOn(PlayoutProgrammeGain.prototype, 'set')
        .mockResolvedValueOnce(conflict)
        .mockResolvedValueOnce(lands ? snapshot(6, 0, false, true) : conflict);
      const service = new PlaylistGainService(
        () => ({ ok: true, target: primary }),
        () => 'unused',
        Date.now,
        () => 'on-air',
        () => true,
      );
      const owner = new AuthSession();
      await service.layoutChanged(3, owner);
      const reply = await service.get(owner, 3);
      expect(reply).toMatchObject({
        ok: true,
        state: {
          muted: lands,
          ...(lands ? { automaticMute: true } : { automaticMutePending: true }),
        },
      });
      expect(reply).not.toHaveProperty(
        lands ? 'state.automaticMutePending' : 'state.automaticMute',
      );
      expect(read).toHaveBeenCalledTimes(3);
      expect(write.mock.calls).toEqual([
        [{ gainDb: 0, muted: true, expectedRevision: 4 }],
        [{ gainDb: 0, muted: true, expectedRevision: 5 }],
      ]);
    },
  );

  it.each(['preexisting', 'newer-revision', 'new-owner'] as const)(
    'leaves a %s mute with its existing owner',
    async (scenario) => {
      const read = vi
        .spyOn(PlayoutProgrammeGain.prototype, 'get')
        .mockResolvedValueOnce(snapshot(4, -6, false, scenario === 'preexisting'))
        .mockResolvedValueOnce(snapshot(6, -12, false, true));
      const write = vi
        .spyOn(PlayoutProgrammeGain.prototype, 'set')
        .mockResolvedValueOnce(snapshot(5, -6, false, true));
      let onAir = true;
      let target = primary;
      const service = new PlaylistGainService(
        () => ({ ok: true, target }),
        () => 'unused',
        Date.now,
        () => (onAir ? 'on-air' : 'off-air'),
      );
      const owner = new AuthSession();
      const current = await service.get(owner, 3);
      if (!current.ok) throw new Error('the fixture read failed');
      expect(
        await service.set(owner, { channel: 3, muted: true, editToken: current.state.editToken }),
      ).toMatchObject({ ok: true, state: { muted: true } });
      if (scenario === 'new-owner') target = { ...primary, generation: 'after-failback' };
      onAir = false;
      await service.layoutEnded(3, owner);
      expect(read).toHaveBeenCalledTimes(scenario === 'newer-revision' ? 2 : 1);
      expect(write.mock.calls).toEqual([[{ gainDb: -6, muted: true, expectedRevision: 4 }]]);
    },
  );

  it('reports pending restoration when Playout accepts the write but does not confirm it', async () => {
    vi.spyOn(PlayoutProgrammeGain.prototype, 'get')
      .mockResolvedValueOnce(snapshot(4, -6, false, false))
      .mockResolvedValueOnce(snapshot(5, -6, false, true))
      .mockResolvedValueOnce(snapshot(5, -6, false, true))
      .mockResolvedValueOnce(snapshot(5, -6, false, true))
      // Read back an accepted but unconfirmed restore instead of writing it twice.
      .mockResolvedValue(snapshot(6, -6, false, false));
    const write = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'set')
      .mockResolvedValueOnce(snapshot(5, -6, false, true))
      .mockResolvedValue({ ok: false, status: 0, reason: 'uncertain', reconcile: true });
    let onAir = true;
    const service = new PlaylistGainService(
      () => ({ ok: true, target: primary }),
      () => 'unused',
      Date.now,
      () => (onAir ? 'on-air' : 'off-air'),
    );
    const owner = new AuthSession();
    const current = await service.get(owner, 3);
    if (!current.ok) throw new Error('the fixture read failed');
    const muted = await service.set(owner, {
      channel: 3,
      muted: true,
      editToken: current.state.editToken,
    });
    if (!muted.ok) throw new Error('the fixture write failed');
    onAir = false;
    await service.layoutEnded(3, owner);
    expect(await service.get(owner, 3)).toMatchObject({
      ok: true,
      state: { muted: true, layoutOnAir: false, restorePending: true },
    });
    const settled = await service.get(owner, 3);
    expect(settled).toMatchObject({ ok: true, state: { muted: false, layoutOnAir: false } });
    expect(settled).not.toHaveProperty('state.restorePending');
    expect(write).toHaveBeenCalledTimes(3);
  });

  it('leaves legacy gain available and sends no mute to an Engine without verified mute state', async () => {
    vi.spyOn(PlayoutProgrammeGain.prototype, 'get').mockResolvedValue(snapshot(4, 0, false, null));
    const write = vi
      .spyOn(PlayoutProgrammeGain.prototype, 'set')
      .mockResolvedValue(snapshot(5, -3));
    const service = new PlaylistGainService(
      () => ({ ok: true, target: primary }),
      () => 'unknown',
    );
    const owner = new AuthSession();
    const current = await service.get(owner, 3);
    if (!current.ok) throw new Error('the fixture read failed');
    expect(current.state).not.toHaveProperty('muted');
    expect(
      await service.set(owner, { channel: 3, muted: true, editToken: current.state.editToken }),
    ).toEqual({ ok: false, reason: 'unavailable' });
    expect(write).not.toHaveBeenCalled();
    const legacy = await service.get(owner, 3);
    if (!legacy.ok) throw new Error('the fixture read failed');
    expect(
      await service.set(owner, { channel: 3, gainDb: -3, editToken: legacy.state.editToken }),
    ).toMatchObject({ ok: true, state: { gainDb: -3 } });
    expect(write.mock.calls).toEqual([[{ gainDb: -3, expectedRevision: 4 }]]);
  });

  it('blocks backup service credentials, refreshed credentials and stale failover epochs', async () => {
    vi.spyOn(PlayoutProgrammeGain.prototype, 'get').mockResolvedValue(snapshot(4, 0));
    const write = vi.spyOn(PlayoutProgrammeGain.prototype, 'set');
    let backup = false;
    let target = primary;
    const service = new PlaylistGainService(
      () => (backup ? { ok: false, reason: 'backup-sign-in' } : { ok: true, target }),
      () => 'unused',
    );
    const owner = new AuthSession();
    const current = await service.get(owner, 3);
    if (!current.ok) throw new Error('the fixture read failed');
    const edit = { channel: 3, gainDb: -6, editToken: current.state.editToken };
    backup = true;
    expect(await service.get(owner, 3)).toEqual({ ok: false, reason: 'backup-sign-in' });
    expect(await service.set(owner, edit)).toEqual({ ok: false, reason: 'backup-sign-in' });
    backup = false;
    target = { ...primary, generation: 'after-failback' };
    expect(await service.set(owner, edit)).toEqual({ ok: false, reason: 'owner-changed' });
    const next = await service.get(owner, 3);
    if (!next.ok) throw new Error('the fixture read failed');
    target = { ...target, bearer: 'refreshed-operator' };
    expect(await service.set(owner, { ...edit, editToken: next.state.editToken })).toEqual({
      ok: false,
      reason: 'owner-changed',
    });
    expect(write).not.toHaveBeenCalled();
  });

  it('drops a stale response when the owner moves during the read', async () => {
    let generation = 'primary';
    vi.spyOn(PlayoutProgrammeGain.prototype, 'get').mockImplementation(async () => {
      await Promise.resolve();
      generation = 'after-failover';
      return snapshot(4, 0);
    });
    const service = new PlaylistGainService(
      () => ({ ok: true, target: { ...primary, generation } }),
      () => 'unused',
    );
    expect(await service.get(new AuthSession(), 3)).toEqual({ ok: false, reason: 'owner-changed' });
  });

  it('counts the playlist itself on any visible frame, excludes parked copies and reports unverified seats', () => {
    const catalog = {
      inputsEpoch: '11',
      sources: [
        {
          id: 'in-pl',
          name: 'Playlist',
          producer: { kind: 'route' as const, channel: 3, layer: 26 },
          playlistOf: 3,
        },
      ],
    };
    const box = { x: 0, y: 0, width: 1, height: 1 };
    const record: LiveLayerRecord = {
      slot: { channel: 2, layer: 60 },
      sourceId: 'plate-1',
      role: 'fill',
      producer: '"route://3-26"',
      fill: box,
      clip: box,
      intendedVolume: 0,
      audioLocked: true,
      origin: 'input',
      epoch: '11',
    };
    expect(playlistFrameUsage(catalog, [[record]], new Set(), 3)).toBe('used');
    expect(playlistFrameUsage(catalog, [[{ ...record, held: true }]], new Set(), 3)).toBe('unused');
    expect(playlistFrameUsage(catalog, [[record]], new Set(['2-60']), 3)).toBe('unknown');
    expect(playlistFrameUsage(catalog, [[{ ...record, epoch: '10' }]], new Set(), 3)).toBe(
      'unknown',
    );
    expect(playlistFrameUsage(catalog, [[{ ...record, revealOverlay: true }]], new Set(), 3)).toBe(
      'used',
    );
    expect(
      playlistFrameUsage(
        catalog,
        [[{ ...record, producer: '"route://4-26"', revealOverlay: true }]],
        new Set(),
        3,
      ),
    ).toBe('unused');
  });
});
