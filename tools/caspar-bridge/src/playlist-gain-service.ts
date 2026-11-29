import { randomUUID } from 'node:crypto';
import type {
  ChannelRequest,
  PlaylistGainFailure,
  PlaylistGainReply,
  PlaylistGainSetChannel,
  PlaylistGainState,
  SourceCatalog,
} from '@cg/shared-ipc';
import type { AuthSession } from './auth-session.js';
import { CommandBuilder } from './command-builder.js';
import type { LiveLayerRecord } from './live-layers.js';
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
  readonly #restoreRetries = new Set<number>();

  constructor(
    private readonly targetFor: (owner: AuthSession, channel: number) => TargetResult,
    private readonly usageOf: (channel: number) => PlaylistGainState['usage'],
    private readonly now: () => number = Date.now,
    private readonly layoutAirState: (channel: number) => LayoutAirState = () => 'off-air',
    private readonly automaticMuteOf: (channel: number) => boolean | undefined = () => false,
  ) {}

  drop(owner: AuthSession): void {
    this.#edits.delete(owner);
    this.#authEpochs.set(owner, this.#authEpoch(owner) + 1);
    for (const mute of this.#layoutMutes.values()) {
      if (mute.actor === owner) mute.actor = null;
    }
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
    if (automatic === undefined && muted === false && this.#layoutMutes.has(channel))
      return { ok: false, reason: 'busy' };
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
      }
      if (!muted && this.automaticMuteOf(channel) === false && held !== undefined) {
        held.ending = true;
        await this.#restoreLayoutMute(channel, owner, authEpoch);
        return this.#read(owner, channel, authEpoch);
      }
      return { ok: true, state: this.#project(owner, channel, target, current.state) };
    }
    const written = await this.#client(target).set({
      ...(gainDb !== undefined && { gainDb }),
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
    for (const [channel, mute] of this.#layoutMutes) {
      if (!mute.ending || !this.#canRestore(channel, mute) || this.#restoreRetries.has(channel))
        continue;
      this.#restoreRetries.add(channel);
      const done = () => {
        this.#restoreRetries.delete(channel);
      };
      void this.layoutEnded(channel, null).then(done, done);
    }
  }

  /** Re-read the confirmed output when a preset or focused plate changes. */
  layoutChanged(channel: number, actor: AuthSession | null): Promise<void> {
    if (
      this.automaticMuteOf(channel) !== true &&
      !this.#layoutMutes.has(channel) &&
      !this.#writes.has(channel)
    )
      return Promise.resolve();
    const authEpoch = actor === null ? undefined : this.#authEpoch(actor);
    return this.#enqueue(channel, async () => {
      const automatic = this.automaticMuteOf(channel);
      const held = this.#layoutMutes.get(channel);
      if (automatic !== true) {
        if (automatic === false && held !== undefined && !held.manual) {
          held.ending = true;
          await this.#restoreLayoutMute(channel, actor, authEpoch);
        }
        return;
      }
      if (held !== undefined) held.ending = false;
      if (actor === null || authEpoch === undefined || this.#authEpoch(actor) !== authEpoch) return;
      const resolved = this.targetFor(actor, channel);
      if (!resolved.ok) return;
      const { target } = resolved;
      const client = this.#client(target);
      const mayApply = () =>
        this.automaticMuteOf(channel) === true &&
        this.#stillOwns(actor, channel, target, authEpoch);
      for (let attempt = 0; attempt < 2 && mayApply(); attempt += 1) {
        const before = await client.get();
        if (!before.ok) {
          if (before.status === 0 || before.status >= 500) continue;
          return;
        }
        if (before.state.muted !== false || !mayApply()) return;
        const updated = await client.set({ muted: true, expectedRevision: before.state.revision });
        if (updated.ok) {
          const validActor = this.#stillOwns(actor, channel, target, authEpoch) ? actor : null;
          this.#recordLayoutMute(channel, target, before.state, updated.state, true, validActor);
          return;
        }
        // Only a definite revision refusal can safely start another read and write.
        if (updated.reason !== 'conflict' && updated.reason !== 'busy') return;
      }
    });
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
      return;
    }
    this.#layoutMutes.delete(channel);
    if (requestedMute === true && before.muted === false && sameProgrammeTarget(before, after)) {
      // A successful explicit false → true is the only way to own the channel mute.
      const { origin, code, casparChannel, generation } = target;
      this.#layoutMutes.set(channel, {
        target: { origin, code, casparChannel, generation },
        state: ownedState,
        actor,
        manual: manual === true,
        ending: false,
      });
    }
  }

  async #restoreLayoutMute(
    channel: number,
    actor: AuthSession | null,
    authEpoch: number | undefined,
  ): Promise<void> {
    const mute = this.#layoutMutes.get(channel);
    if (mute?.ending !== true || !this.#canRestore(channel, mute)) return;
    const acting = actor !== null && this.#authEpoch(actor) === authEpoch ? actor : mute.actor;
    if (acting === null) return;
    const actingEpoch = this.#authEpoch(acting);
    const resolved = this.targetFor(acting, channel);
    if (!resolved.ok) return;
    const { target } = resolved;
    if (!sameProgrammeOwner(mute.target, target)) {
      this.#layoutMutes.delete(channel);
      return;
    }

    const client = this.#client(target);
    const current = await client.get();
    if (!current.ok || !this.#stillOwns(acting, channel, target, actingEpoch)) return;
    if (
      mute.state.revision !== current.state.revision ||
      !sameProgrammeTarget(mute.state, current.state) ||
      current.state.muted === false
    ) {
      this.#layoutMutes.delete(channel);
      return;
    }
    if (current.state.muted !== true || !this.#canRestore(channel, mute)) return;
    const restored = await client.set({ muted: false, expectedRevision: current.state.revision });
    if (restored.ok) this.#layoutMutes.delete(channel);
    // A failed or uncertain write stays pending. The next attempt must prove the same
    // revision still owns the mute from a fresh read before it can write anything.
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
    return this.#authEpoch(owner) === authEpoch && current.ok && sameTarget(current.target, target);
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
    edits.set(channel, {
      id,
      target,
      state,
      expiresAt: this.now() + EDIT_TTL_MS,
    });
    return {
      gainDb: state.gainDb,
      ...(muted !== undefined && { muted, layoutOnAir }),
      ...(automaticRequested && { manualMute: held?.manual ?? false }),
      ...(automaticMute && { automaticMute: true }),
      ...(automaticRequested && !automaticMute && { automaticMutePending: true }),
      ...(held?.ending === true && { restorePending: true }),
      application: state.application.state,
      usage: this.usageOf(channel),
      editToken: id,
    };
  }
}
