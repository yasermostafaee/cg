import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import type {
  ChannelRequest,
  PlaylistGainFailure,
  PlaylistGainMixerActionChannel,
  PlaylistGainMixerReply,
  PlaylistGainReply,
  PlaylistGainSetChannel,
  PlaylistGainState,
  SourceCatalog,
} from '@cg/shared-ipc';
import type { AuthSession } from './auth-session.js';
import { CommandBuilder } from './command-builder.js';
import type { LiveLayerRecord } from './live-layers.js';
import { readPlaylistMuteReceipts, savePlaylistMuteReceipts } from './playlist-mute-store.js';
import { isPlayoutRouteRecord } from './route-plates.js';
import { PlayoutProgrammeGain, type PlayoutProgrammeGainState } from './playout-programme-gain.js';

const EDIT_TTL_MS = 60_000;
const command = new CommandBuilder();

/** The active ledger is the source of truth for a routed picture, including reveal slices. */
export function playlistFrameUsage(
  catalog: SourceCatalog,
  records: Iterable<readonly LiveLayerRecord[]>,
  unverified: ReadonlySet<string>,
  channel: number,
): PlaylistGainState['usage'] {
  const routes = new Set(
    catalog.sources.flatMap((source) =>
      source.playlistOf === channel && source.producer.kind === 'route'
        ? [command.sourceArgument(source.producer)]
        : [],
    ),
  );
  let unknown = false;
  for (const group of records) {
    for (const record of group) {
      if (
        record.role !== 'fill' ||
        record.held === true ||
        record.audioLocked !== true ||
        !isPlayoutRouteRecord(record)
      ) {
        continue;
      }
      const key = `${String(record.slot.channel)}-${String(record.slot.layer)}`;
      const current =
        record.epoch !== undefined && record.epoch === catalog.inputsEpoch && !unverified.has(key);
      if (routes.has(record.producer)) {
        if (current) return 'used';
        unknown = true;
      } else if (!current && record.revealOverlay !== true) {
        unknown = true;
      }
    }
  }
  return unknown ? 'unknown' : 'unused';
}

export interface PlaylistGainTarget {
  origin: string;
  code: string;
  casparChannel: number;
  bearer: string;
  generation: string;
}

type TargetResult =
  | { ok: true; target: PlaylistGainTarget }
  | { ok: false; reason: PlaylistGainFailure };

interface Edit {
  id: string;
  target: PlaylistGainTarget;
  state: PlayoutProgrammeGainState;
  expiresAt: number;
}

interface LayoutMute {
  target: Omit<PlaylistGainTarget, 'bearer'>;
  state: PlayoutProgrammeGainState;
  actor: AuthSession | null;
  manual: boolean;
  ending: boolean;
}

interface PendingAutomaticMute {
  actor: AuthSession;
  authEpoch: number;
  target?: PlaylistGainTarget;
}

interface PlaylistMixerRow {
  channel: number;
  stillOwns: () => boolean;
  silenceSiblings: (authorized?: () => boolean) => Promise<boolean>;
  raisePlate: (authorized?: () => boolean) => Promise<boolean>;
}

type LayoutAirState = 'on-air' | 'unsettled' | 'off-air';

function sameProgrammeOwner(a: LayoutMute['target'], b: LayoutMute['target']): boolean {
  return (
    a.origin === b.origin &&
    a.code === b.code &&
    a.casparChannel === b.casparChannel &&
    a.generation === b.generation
  );
}

function sameTarget(a: PlaylistGainTarget, b: PlaylistGainTarget): boolean {
  return sameProgrammeOwner(a, b) && a.bearer === b.bearer;
}

function sameProgrammeTarget(a: PlayoutProgrammeGainState, b: PlayoutProgrammeGainState): boolean {
  const aGeneration = a.application.coreGeneration;
  const bGeneration = b.application.coreGeneration;
  return (
    a.target.layer === b.target.layer &&
    // A pending revision can gain a generation when Engine confirms its application.
    (aGeneration === bGeneration ||
      (aGeneration === undefined && a.application.state === 'pending') ||
      (bGeneration === undefined && b.application.state === 'pending'))
  );
}

/** R-110. No AMCP dependency, and a revision can only be written against its original owner. */
export class PlaylistGainService {
  readonly #edits = new WeakMap<AuthSession, Map<number, Edit>>();
  readonly #authEpochs = new WeakMap<AuthSession, number>();
  readonly #writes = new Map<number, Promise<void>>();
  readonly #layoutMutes = new Map<number, LayoutMute>();
  readonly #reconciling = new Set<number>();
  readonly #pendingAutomaticMutes = new Map<number, PendingAutomaticMute>();
  readonly #retryTimers = new Map<number, NodeJS.Timeout>();
  readonly #retries = new Map<number, number>();
  #disposed = false;

  constructor(
    private readonly targetFor: (owner: AuthSession, channel: number) => TargetResult,
    private readonly usageOf: (channel: number) => PlaylistGainState['usage'],
    private readonly now: () => number = Date.now,
    private readonly layoutAirState: (channel: number) => LayoutAirState = () => 'off-air',
    private readonly automaticMuteOf: (channel: number) => boolean | undefined = () => false,
    private readonly options: { receiptPath?: string; retryDelaysMs?: readonly number[] } = {},
  ) {
    const { receiptPath } = options;
    if (receiptPath === undefined) return;
    for (const { channel, ...receipt } of readPlaylistMuteReceipts(receiptPath)) {
      this.#layoutMutes.set(channel, { ...receipt, actor: null, ending: false });
    }
  }

  dispose(): void {
    this.#disposed = true;
    for (const timer of this.#retryTimers.values()) clearTimeout(timer);
    this.#retryTimers.clear();
    this.#pendingAutomaticMutes.clear();
  }

  drop(owner: AuthSession): void {
    this.#edits.delete(owner);
    this.#authEpochs.set(owner, this.#authEpoch(owner) + 1);
    for (const mute of this.#layoutMutes.values()) {
      if (mute.actor === owner) mute.actor = null;
    }
    for (const [channel, pending] of this.#pendingAutomaticMutes) {
      if (pending.actor === owner) this.#pendingAutomaticMutes.delete(channel);
    }
  }

  /** A fresh operator session can recover acknowledged ownership without resurrecting credentials. */
  resume(owner: AuthSession): void {
    for (const [channel, mute] of this.#layoutMutes) {
      const resolved = this.targetFor(owner, channel);
      if (!resolved.ok || !sameProgrammeOwner(mute.target, resolved.target)) continue;
      if (mute.actor === null) mute.actor = owner;
      this.#resetRetries(channel);
    }
    this.retryLayoutRestores();
  }

  async get(owner: AuthSession | null, channel: number): Promise<PlaylistGainReply> {
    if (owner === null) return { ok: false, reason: 'unavailable' };
    const authEpoch = this.#authEpoch(owner);
    if (this.#writes.has(channel) || this.#layoutMutes.get(channel)?.ending) {
      return this.#enqueue(channel, async () => {
        await this.#restoreLayoutMute(channel, owner, authEpoch);
        return this.#read(owner, channel, authEpoch);
      });
    }
    return this.#read(owner, channel, authEpoch);
  }

  async #read(owner: AuthSession, channel: number, authEpoch: number): Promise<PlaylistGainReply> {
    if (this.#authEpoch(owner) !== authEpoch) return { ok: false, reason: 'owner-changed' };
    const resolved = this.targetFor(owner, channel);
    if (!resolved.ok) return resolved;
    const target = resolved.target;
    const read = await this.#client(target).get();
    if (!this.#stillOwns(owner, channel, target, authEpoch)) {
      return { ok: false, reason: 'owner-changed' };
    }
    if (!read.ok) return { ok: false, reason: read.reason };
    return { ok: true, state: this.#project(owner, channel, target, read.state) };
  }

  async set(
    owner: AuthSession | null,
    request: ChannelRequest<typeof PlaylistGainSetChannel>,
  ): Promise<PlaylistGainReply> {
    if (owner === null) return { ok: false, reason: 'unavailable' };
    const authEpoch = this.#authEpoch(owner);
    return this.#enqueue(request.channel, () => this.#set(owner, request, authEpoch));
  }

  mixerAction(
    owner: AuthSession | null,
    request: ChannelRequest<typeof PlaylistGainMixerActionChannel>,
    row: PlaylistMixerRow,
  ): Promise<PlaylistGainMixerReply> {
    if (owner === null) return Promise.resolve({ ok: false, reason: 'unavailable' });
    const authEpoch = this.#authEpoch(owner);
    return this.#enqueue(row.channel, () => this.#mix(owner, request, row, authEpoch));
  }

  async #mix(
    owner: AuthSession,
    request: ChannelRequest<typeof PlaylistGainMixerActionChannel>,
    row: PlaylistMixerRow,
    authEpoch: number,
  ): Promise<PlaylistGainMixerReply> {
    const { channel } = row;
    if (!row.stillOwns()) return { ok: false, reason: 'layout-not-on-air' };
    if (this.#authEpoch(owner) !== authEpoch) return { ok: false, reason: 'owner-changed' };
    const resolved = this.targetFor(owner, channel);
    if (!resolved.ok) return resolved;
    const { target } = resolved;
    const plateSolo = request.target.kind === 'plate';
    const muted = plateSolo || request.action === 'off';
    const gainDb = muted ? undefined : 0;
    const policyRefusal = () => {
      if (muted) return undefined;
      const automatic = this.automaticMuteOf(channel);
      return automatic === true
        ? 'automatic-mute-active'
        : automatic === undefined
          ? 'busy'
          : undefined;
    };
    const policy = policyRefusal();
    if (policy !== undefined) return { ok: false, reason: policy };
    const ownsMixer = () => row.stillOwns() && this.#stillOwns(owner, channel, target, authEpoch);
    const client = this.#client(target);
    const read = await client.get();
    if (!ownsMixer()) return { ok: false, reason: 'owner-changed' };
    if (!read.ok) return { ok: false, reason: read.reason };
    if (typeof read.state.muted !== 'boolean') return { ok: false, reason: 'unavailable' };
    let playlist = read.state;
    const project = () => this.#project(owner, channel, target, playlist);
    const recheck = policyRefusal();
    if (recheck !== undefined) return { ok: false, reason: recheck, current: project() };

    let siblingsSilenced = false;
    if (!plateSolo && request.action === 'solo') {
      if (!(await row.silenceSiblings(ownsMixer)))
        return { ok: false, reason: 'sibling-audio-unconfirmed', current: project() };
      siblingsSilenced = true;
    }
    const partial = siblingsSilenced ? { siblingsSilenced: true as const } : {};
    if (!ownsMixer()) return { ok: false, reason: 'owner-changed', ...partial };
    if (siblingsSilenced) {
      const current = await client.get();
      if (!ownsMixer()) return { ok: false, reason: 'owner-changed', ...partial };
      if (!current.ok) return { ok: false, reason: current.reason, ...partial };
      if (typeof current.state.muted !== 'boolean')
        return { ok: false, reason: 'unavailable', ...partial };
      const unchanged =
        current.state.revision === playlist.revision &&
        sameProgrammeTarget(playlist, current.state);
      playlist = current.state;
      if (!unchanged) return { ok: false, reason: 'conflict', current: project(), ...partial };
    }
    const finalPolicy = policyRefusal();
    if (finalPolicy !== undefined)
      return { ok: false, reason: finalPolicy, current: project(), ...partial };

    if (playlist.muted !== muted || (gainDb !== undefined && gainDb !== playlist.gainDb)) {
      const written = await client.set({
        gainDb: gainDb ?? playlist.gainDb,
        muted,
        expectedRevision: playlist.revision,
      });
      if (!written.ok) {
        const current =
          written.reconcile && ownsMixer()
            ? await this.#read(owner, channel, authEpoch)
            : undefined;
        return {
          ok: false,
          reason: written.reason,
          ...(current?.ok && { current: current.state }),
          ...partial,
        };
      }
      this.#recordLayoutMute(
        channel,
        target,
        playlist,
        written.state,
        muted,
        this.#stillOwns(owner, channel, target, authEpoch) ? owner : null,
        muted,
      );
      playlist = written.state;
    } else if (muted) {
      const held = this.#layoutMutes.get(channel);
      if (
        held !== undefined &&
        sameProgrammeOwner(held.target, target) &&
        held.state.revision === playlist.revision &&
        sameProgrammeTarget(held.state, playlist)
      ) {
        held.manual = true;
        held.actor = owner;
        this.#saveReceipts();
      }
    }

    const expected = playlist;
    for (
      let attempt = 0;
      attempt < 4 && playlist.application.state !== 'applied' && ownsMixer();
      attempt += 1
    ) {
      await sleep(75);
      if (!ownsMixer()) break;
      const latest = await client.get();
      if (!latest.ok || latest.state.revision < expected.revision) continue;
      playlist = latest.state;
      if (playlist.revision !== expected.revision || !sameProgrammeTarget(expected, playlist))
        break;
    }
    if (!ownsMixer()) return { ok: false, reason: 'owner-changed', ...partial };
    if (
      playlist.revision !== expected.revision ||
      playlist.application.state !== 'applied' ||
      !sameProgrammeTarget(expected, playlist) ||
      playlist.muted !== muted ||
      (gainDb !== undefined && playlist.gainDb !== gainDb)
    ) {
      return { ok: false, reason: 'playlist-unconfirmed', current: project(), ...partial };
    }
    if (plateSolo) {
      if (!(await row.silenceSiblings(ownsMixer)))
        return { ok: false, reason: 'sibling-audio-unconfirmed', current: project() };
      if (!ownsMixer()) return { ok: false, reason: 'owner-changed', siblingsSilenced: true };
      const confirmed = await client.get();
      if (!ownsMixer()) return { ok: false, reason: 'owner-changed', siblingsSilenced: true };
      if (confirmed.ok) playlist = confirmed.state;
      if (
        !confirmed.ok ||
        playlist.muted !== true ||
        playlist.application.state !== 'applied' ||
        !sameProgrammeTarget(expected, playlist) ||
        playlist.revision < expected.revision
      ) {
        return {
          ok: false,
          reason: 'playlist-unconfirmed',
          current: project(),
          siblingsSilenced: true,
        };
      }
      if (!(await row.raisePlate(ownsMixer)) || !ownsMixer())
        return {
          ok: false,
          reason: 'plate-raise-unconfirmed',
          current: project(),
          siblingsSilenced: true,
        };
    }
    return { ok: true, state: project() };
  }

  async #set(
    owner: AuthSession,
    request: ChannelRequest<typeof PlaylistGainSetChannel>,
    authEpoch: number,
  ): Promise<PlaylistGainReply> {
    if (this.#authEpoch(owner) !== authEpoch) return { ok: false, reason: 'owner-changed' };
    const { channel, gainDb, muted } = request;
    const resolved = this.targetFor(owner, channel);
    if (!resolved.ok) return resolved;
    const edits = this.#edits.get(owner);
    const edit = edits?.get(channel);
    if (edit?.id !== request.editToken) return { ok: false, reason: 'conflict' };
    edits?.delete(channel);
    if (!sameTarget(edit.target, resolved.target)) return { ok: false, reason: 'owner-changed' };
    if (edit.expiresAt <= this.now()) return { ok: false, reason: 'conflict' };
    if (muted !== undefined && typeof edit.state.muted !== 'boolean') {
      return { ok: false, reason: 'unavailable' };
    }
    if (muted === true && this.layoutAirState(channel) !== 'on-air') {
      return { ok: false, reason: 'layout-not-on-air' };
    }

    const target = resolved.target;
    const automatic = this.automaticMuteOf(channel);
    if (automatic === undefined && muted === false) {
      return {
        ok: false,
        reason: 'busy',
        current: this.#project(owner, channel, target, edit.state),
      };
    }
    const effectiveMute = muted !== undefined && automatic ? true : muted;
    if (
      automatic &&
      muted !== undefined &&
      effectiveMute === edit.state.muted &&
      gainDb === undefined
    ) {
      const current = await this.#client(target).get();
      if (!this.#stillOwns(owner, channel, target, authEpoch))
        return { ok: false, reason: 'owner-changed' };
      if (!current.ok) return { ok: false, reason: current.reason };
      if (
        current.state.revision !== edit.state.revision ||
        !sameProgrammeTarget(edit.state, current.state)
      ) {
        return {
          ok: false,
          reason: 'conflict',
          current: this.#project(owner, channel, target, current.state),
        };
      }
      const held = this.#layoutMutes.get(channel);
      if (held !== undefined) {
        if (
          !sameProgrammeOwner(held.target, target) ||
          held.state.revision !== edit.state.revision ||
          !sameProgrammeTarget(held.state, edit.state)
        )
          return { ok: false, reason: 'conflict' };
        held.manual = muted;
        held.actor = owner;
        this.#saveReceipts();
      }
      if (!muted && this.automaticMuteOf(channel) === false && held !== undefined) {
        held.ending = true;
        await this.#restoreLayoutMute(channel, owner, authEpoch);
        return this.#read(owner, channel, authEpoch);
      }
      return { ok: true, state: this.#project(owner, channel, target, current.state) };
    }
    const written = await this.#client(target).set({
      gainDb: gainDb ?? edit.state.gainDb,
      ...(effectiveMute !== undefined && { muted: effectiveMute }),
      expectedRevision: edit.state.revision,
      ...(request.rampMs !== undefined && { rampMs: request.rampMs }),
    });
    const actor = this.#stillOwns(owner, channel, target, authEpoch) ? owner : null;
    if (written.ok) {
      this.#recordLayoutMute(
        channel,
        target,
        edit.state,
        written.state,
        effectiveMute,
        actor,
        muted,
      );
      if (actor === null) return { ok: false, reason: 'owner-changed' };
      return { ok: true, state: this.#project(owner, channel, target, written.state) };
    }
    if (actor === null) return { ok: false, reason: 'owner-changed' };
    if (!written.reconcile || written.reason === 'peer-owner') {
      return { ok: false, reason: written.reason };
    }
    const current = await this.#read(owner, channel, authEpoch);
    return { ok: false, reason: written.reason, ...(current.ok && { current: current.state }) };
  }

  /** Only the Runtime's confirmed Stop/Clear path ends this scope, including bulk operations. */
  layoutEnded(channel: number, actor: AuthSession | null): Promise<void> {
    this.#resetRetries(channel);
    if (!this.#writes.has(channel) && !this.#layoutMutes.has(channel)) return Promise.resolve();
    const authEpoch = actor === null ? undefined : this.#authEpoch(actor);
    return this.#enqueue(channel, async () => {
      const mute = this.#layoutMutes.get(channel);
      if (
        mute === undefined ||
        (this.layoutAirState(channel) === 'on-air' &&
          (mute.manual || this.automaticMuteOf(channel) !== false))
      )
        return;
      mute.ending = true;
      await this.#restoreLayoutMute(channel, actor, authEpoch);
    });
  }

  retryLayoutRestores(): void {
    const channels = new Set([...this.#pendingAutomaticMutes.keys(), ...this.#layoutMutes.keys()]);
    for (const channel of channels) {
      if (this.#retryTimers.has(channel)) continue;
      const mute = this.#layoutMutes.get(channel);
      const automaticReady =
        this.#pendingAutomaticMutes.has(channel) && this.automaticMuteOf(channel) !== undefined;
      if (automaticReady || (mute?.actor != null && this.#canRestore(channel, mute))) {
        this.#reconcileChannel(channel);
      }
    }
  }

  /** Re-read the confirmed output when a preset or focused plate changes. */
  layoutChanged(channel: number, actor: AuthSession | null): Promise<void> {
    const automatic = this.automaticMuteOf(channel);
    const authEpoch = actor === null ? undefined : this.#authEpoch(actor);
    if (actor !== null && authEpoch !== undefined && automatic !== false) {
      this.#pendingAutomaticMutes.set(channel, { actor, authEpoch });
    }
    if (automatic === false) this.#pendingAutomaticMutes.delete(channel);
    if (
      !this.#pendingAutomaticMutes.has(channel) &&
      !this.#layoutMutes.has(channel) &&
      !this.#writes.has(channel)
    )
      return Promise.resolve();
    this.#resetRetries(channel);
    return this.#enqueue(channel, async () => {
      const current = this.automaticMuteOf(channel);
      const held = this.#layoutMutes.get(channel);
      if (current !== true) {
        if (current === false && held !== undefined && !held.manual) {
          held.ending = true;
          await this.#restoreLayoutMute(channel, actor, authEpoch);
        }
        return;
      }
      if (held !== undefined) held.ending = false;
      await this.#applyAutomaticMute(channel);
    });
  }

  async #applyAutomaticMute(channel: number): Promise<void> {
    const pending = this.#pendingAutomaticMutes.get(channel);
    if (pending === undefined) return;
    const { actor, authEpoch } = pending;
    const finished = () => {
      if (this.#pendingAutomaticMutes.get(channel) === pending)
        this.#pendingAutomaticMutes.delete(channel);
    };
    const automatic = this.automaticMuteOf(channel);
    if (automatic === false || this.#authEpoch(actor) !== authEpoch) {
      finished();
      return;
    }
    if (automatic === undefined) return;
    const resolved = this.targetFor(actor, channel);
    if (!resolved.ok) {
      if (resolved.reason !== 'unavailable' || !this.#scheduleRetry(channel)) finished();
      return;
    }
    const { target } = resolved;
    if (pending.target !== undefined && !sameTarget(pending.target, target)) {
      finished();
      return;
    }
    pending.target = target;
    const client = this.#client(target);
    const mayApply = () =>
      this.#pendingAutomaticMutes.get(channel) === pending &&
      this.automaticMuteOf(channel) === true &&
      this.#stillOwns(actor, channel, target, authEpoch);
    for (let attempt = 0; attempt < 2 && mayApply(); attempt += 1) {
      const before = await client.get();
      if (!before.ok) {
        if (before.status === 0 || before.status >= 500) continue;
        finished();
        return;
      }
      if (!mayApply()) return;
      if (before.state.muted !== false) {
        finished();
        return;
      }
      const updated = await client.set({
        gainDb: before.state.gainDb,
        muted: true,
        expectedRevision: before.state.revision,
      });
      if (updated.ok) {
        const validActor = this.#stillOwns(actor, channel, target, authEpoch) ? actor : null;
        this.#recordLayoutMute(channel, target, before.state, updated.state, true, validActor);
        finished();
        return;
      }
      // A lost response cannot prove CG owns a mute even if another read finds it muted.
      if (updated.reason !== 'conflict' && updated.reason !== 'busy') {
        finished();
        return;
      }
    }
    if (mayApply() && !this.#scheduleRetry(channel)) finished();
  }

  #recordLayoutMute(
    channel: number,
    target: PlaylistGainTarget,
    before: PlayoutProgrammeGainState,
    after: PlayoutProgrammeGainState,
    requestedMute: boolean | undefined,
    actor: AuthSession | null,
    manual?: boolean,
  ): void {
    const held = this.#layoutMutes.get(channel);
    const coreGeneration =
      after.application.coreGeneration ??
      before.application.coreGeneration ??
      (held !== undefined &&
      held.state.revision === before.revision &&
      sameProgrammeOwner(held.target, target)
        ? held.state.application.coreGeneration
        : undefined);
    const ownedState =
      coreGeneration === undefined || after.application.coreGeneration === coreGeneration
        ? after
        : { ...after, application: { ...after.application, coreGeneration } };
    if (
      held !== undefined &&
      sameProgrammeOwner(held.target, target) &&
      held.state.revision === before.revision &&
      sameProgrammeTarget(held.state, before) &&
      before.muted === true &&
      after.muted === true &&
      sameProgrammeTarget(before, after)
    ) {
      held.state = ownedState;
      if (actor !== null) held.actor = actor;
      if (manual !== undefined) held.manual = manual;
      this.#saveReceipts();
      return;
    }
    const released = this.#layoutMutes.delete(channel);
    if (
      requestedMute === true &&
      before.muted === false &&
      after.muted === true &&
      sameProgrammeTarget(before, after)
    ) {
      // A successful explicit false → true is the only way to own the channel mute.
      const { origin, code, casparChannel, generation } = target;
      this.#layoutMutes.set(channel, {
        target: { origin, code, casparChannel, generation },
        state: ownedState,
        actor,
        manual: manual === true,
        ending: false,
      });
      this.#saveReceipts();
    } else if (released) {
      this.#saveReceipts();
    }
  }

  async #restoreLayoutMute(
    channel: number,
    actor: AuthSession | null,
    authEpoch: number | undefined,
  ): Promise<void> {
    const mute = this.#layoutMutes.get(channel);
    if (mute?.ending !== true || !this.#canRestore(channel, mute)) return;
    const candidates = new Set([
      actor !== null && this.#authEpoch(actor) === authEpoch ? actor : null,
      mute.actor,
    ]);
    let verifiedOwner: { actor: AuthSession; target: PlaylistGainTarget } | undefined;
    let changed = false;
    for (const candidate of candidates) {
      if (candidate === null) continue;
      const resolved = this.targetFor(candidate, channel);
      if (!resolved.ok) continue;
      if (sameProgrammeOwner(mute.target, resolved.target)) {
        verifiedOwner = { actor: candidate, target: resolved.target };
        break;
      }
      changed = true;
    }
    if (verifiedOwner === undefined) {
      if (changed) this.#forgetMute(channel);
      else if (mute.actor !== null) this.#scheduleRetry(channel);
      return;
    }
    const { actor: acting, target } = verifiedOwner;
    const actingEpoch = this.#authEpoch(acting);
    mute.actor = acting;

    const client = this.#client(target);
    const current = await client.get();
    if (!this.#stillOwns(acting, channel, target, actingEpoch)) return;
    if (!current.ok) {
      if (current.status === 0 || current.status >= 500) this.#scheduleRetry(channel);
      return;
    }
    if (current.state.revision < mute.state.revision) {
      // An older read cannot supersede the mute that Playout already acknowledged.
      this.#scheduleRetry(channel);
      return;
    }
    if (
      !sameProgrammeTarget(mute.state, current.state) ||
      current.state.revision > mute.state.revision ||
      current.state.muted === false
    ) {
      this.#forgetMute(channel);
      return;
    }
    if (current.state.muted !== true || !this.#canRestore(channel, mute)) return;
    const restored = await client.set({
      gainDb: current.state.gainDb,
      muted: false,
      expectedRevision: current.state.revision,
    });
    if (restored.ok) this.#forgetMute(channel);
    else if (restored.reconcile && restored.reason !== 'peer-owner') this.#scheduleRetry(channel);
    // A failed or uncertain write stays pending. The next attempt must prove the same
    // revision still owns the mute from a fresh read before it can write anything.
  }

  #forgetMute(channel: number): void {
    if (this.#layoutMutes.delete(channel)) this.#saveReceipts();
  }

  #saveReceipts(): void {
    if (this.options.receiptPath === undefined) return;
    savePlaylistMuteReceipts(
      this.options.receiptPath,
      [...this.#layoutMutes].map(([channel, { target, state, manual }]) => ({
        channel,
        target,
        state,
        manual,
      })),
    );
  }

  #resetRetries(channel: number): void {
    const timer = this.#retryTimers.get(channel);
    if (timer !== undefined) clearTimeout(timer);
    this.#retryTimers.delete(channel);
    this.#retries.delete(channel);
  }

  #scheduleRetry(channel: number): boolean {
    if (this.#disposed) return false;
    if (this.#retryTimers.has(channel)) return true;
    const attempt = this.#retries.get(channel) ?? 0;
    const delay = this.options.retryDelaysMs?.[attempt];
    if (delay === undefined) return false;
    this.#retries.set(channel, attempt + 1);
    const timer = setTimeout(() => {
      this.#retryTimers.delete(channel);
      this.#reconcileChannel(channel);
    }, delay);
    timer.unref();
    this.#retryTimers.set(channel, timer);
    return true;
  }

  #reconcileChannel(channel: number): void {
    if (this.#disposed || this.#reconciling.has(channel)) return;
    this.#reconciling.add(channel);
    const done = () => this.#reconciling.delete(channel);
    void this.#enqueue(channel, async () => {
      await this.#applyAutomaticMute(channel);
      const mute = this.#layoutMutes.get(channel);
      if (mute === undefined || !this.#canRestore(channel, mute)) return;
      mute.ending = true;
      await this.#restoreLayoutMute(channel, null, undefined);
    }).then(done, done);
  }

  #canRestore(channel: number, mute: LayoutMute): boolean {
    const air = this.layoutAirState(channel);
    return (
      air === 'off-air' ||
      (air === 'on-air' && !mute.manual && this.automaticMuteOf(channel) === false)
    );
  }

  #enqueue<T>(channel: number, operation: () => Promise<T>): Promise<T> {
    const run = (this.#writes.get(channel) ?? Promise.resolve()).then(operation);
    const settled = run.then(
      () => undefined,
      () => undefined,
    );
    this.#writes.set(channel, settled);
    void settled.then(() => {
      if (this.#writes.get(channel) === settled) this.#writes.delete(channel);
    });
    return run;
  }

  #authEpoch(owner: AuthSession): number {
    return this.#authEpochs.get(owner) ?? 0;
  }

  #client(target: PlaylistGainTarget): PlayoutProgrammeGain {
    return new PlayoutProgrammeGain(
      target.origin,
      target.code,
      target.bearer,
      target.casparChannel,
    );
  }

  #stillOwns(
    owner: AuthSession,
    channel: number,
    target: PlaylistGainTarget,
    authEpoch: number,
  ): boolean {
    const current = this.targetFor(owner, channel);
    return (
      !this.#disposed &&
      this.#authEpoch(owner) === authEpoch &&
      current.ok &&
      sameTarget(current.target, target)
    );
  }

  #project(
    owner: AuthSession,
    channel: number,
    target: PlaylistGainTarget,
    state: PlayoutProgrammeGainState,
  ): PlaylistGainState {
    let edits = this.#edits.get(owner);
    if (edits === undefined) {
      edits = new Map();
      this.#edits.set(owner, edits);
    }
    const id = randomUUID();
    const muted = state.muted ?? undefined;
    const layoutOnAir = muted !== undefined && this.layoutAirState(channel) === 'on-air';
    const automaticRequested = layoutOnAir && this.automaticMuteOf(channel) === true;
    const automaticMute =
      automaticRequested && muted === true && state.application.state !== 'pending';
    const held = this.#layoutMutes.get(channel);
    const sameMuteTarget =
      held !== undefined &&
      sameProgrammeOwner(held.target, target) &&
      sameProgrammeTarget(held.state, state);
    const confirmedMute =
      sameMuteTarget && held.state.revision === state.revision && muted === true;
    const restorePending =
      sameMuteTarget && held.ending && (confirmedMute || state.revision < held.state.revision);
    edits.set(channel, {
      id,
      target,
      state,
      expiresAt: this.now() + EDIT_TTL_MS,
    });
    return {
      gainDb: state.gainDb,
      ...(muted !== undefined && { muted, layoutOnAir }),
      ...(automaticRequested && { manualMute: confirmedMute && held.manual }),
      ...(automaticMute && { automaticMute: true }),
      ...(automaticRequested && !automaticMute && { automaticMutePending: true }),
      ...(restorePending && { restorePending: true }),
      application: state.application.state,
      usage: this.usageOf(channel),
      editToken: id,
    };
  }
}
