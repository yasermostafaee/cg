import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { WebSocket as WsWebSocket } from 'ws';
import { createBridge, type BridgeHandle } from '@cg/caspar-bridge';
import type { LayerPolicy } from '@cg/caspar-client';
import { MemoryWorkspace } from '@cg/storage';
import {
  parseWsFrame,
  serializeWsFrame,
  type ConnectionConfig,
  type RestoreSkip,
  type StackRestoreReport,
  type TemplateInfo,
} from '@cg/shared-ipc';
import {
  RetainedStackItemSchema,
  StackItemStateSchema,
  type StackItemState,
} from '@cg/shared-schema';
import type { BridgeLinkStatus } from '../src/shared/runtime-bridge.js';
import {
  BridgeDisconnectedError,
  TEMPLATE_REMOVE_NEEDS_BRIDGE,
  WebSocketRuntime,
  type WebSocketLike,
} from '../src/platform/WebSocketRuntime.js';
import { StackRetentionStore } from '../src/platform/stack/StackRetentionStore.js';
import { currentBridgeCapabilities } from './support/currentBridge.js';

/**
 * B-092 — the stack survives a restart of the BRIDGE process.
 *
 * The stack used to live ONLY in the bridge's in-memory Reconciler: kill the bridge and every
 * row vanished. B-092's answer was that the BROWSER retained the stack intent and re-delivered
 * it on every (re)connect. 🔴 `CENTRAL-BRIDGE-01` (`B-294`) moved that job to the bridge — it
 * persists its stack and restores it at start — because with several consoles on one bridge a
 * re-delivered copy is a claim on the truth, and a stale one could win. What this console keeps
 * is a DISPLAY copy: the offline view below, never sent.
 *
 * (The broadcast-safety half — that restoring never CLEARs a live layer — is asserted against
 * real AMCP bytes in the bridge's `stack-survives-bridge-restart` and `own-stack` tests.)
 */

const wsFactory = (url: string): WebSocketLike => new WsWebSocket(url) as unknown as WebSocketLike;

function ephemeralConnection(): ConnectionConfig {
  return {
    servers: { A: { host: '127.0.0.1', amcpPort: 1, oscPort: 0 } },
    strategy: 'mirror-sync',
    autoFailoverEnabled: false,
  };
}

async function waitFor(predicate: () => boolean, timeoutMs = 6000): Promise<void> {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error('waitFor timed out');
    await new Promise((r) => setTimeout(r, 25));
  }
}

function awaitStatus(
  rt: WebSocketRuntime,
  target: BridgeLinkStatus,
  timeoutMs = 6000,
): Promise<void> {
  if (rt.link.status() === target) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      unsub();
      reject(new Error(`link never reached ${target} (stuck at ${rt.link.status()})`));
    }, timeoutMs);
    const unsub = rt.link.onStatusChanged((s) => {
      if (s === target) {
        clearTimeout(timer);
        unsub();
        resolve();
      }
    });
  });
}

const TEMPLATE: TemplateInfo = {
  templateId: 'lower-third',
  templateType: 'lower-third',
  fields: [],
};

/**
 * 🔴 `LAYER-BANDS-16` — **this suite loads through the DYNAMIC verb, so it states its ranges.**
 *
 * `stack.load` places a graphic by `templateType`, and the product ships NO ranges for that
 * any more: the layer map cuts 50-99 into three role bands and leaves 1-49 to the playout
 * server, so there is nowhere a type-keyed range may legally sit. A deployment that wants the
 * verb declares its own, which is exactly what this does.
 *
 * 110+ keeps the fixture visibly outside the product's map and above the floor.
 */
const RETENTION_POLICY: LayerPolicy = { 'lower-third': [110, 119] };

let handle: BridgeHandle | null = null;
let runtime: WebSocketRuntime | null = null;
let dir: string | null = null;

afterEach(async () => {
  runtime?.dispose();
  runtime = null;
  await handle?.close();
  handle = null;
  if (dir !== null) fs.rmSync(dir, { recursive: true, force: true });
  dir = null;
});

/** A station's two persistent paths, in a scratch dir (never the dev host's real records). */
function stationPaths(): { stackPath: string; templatesDir: string } {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cg-stack-retention-'));
  return {
    stackPath: path.join(dir, 'bridge-stack.json'),
    templatesDir: path.join(dir, 'templates'),
  };
}

it('🔴 CENTRAL-BRIDGE-01 — the stack survives a REAL bridge restart from the BRIDGE’s own file, and the console’s rows follow it', async () => {
  const paths = stationPaths();
  handle = await createBridge({
    port: 0,
    connection: ephemeralConnection(),
    layerPolicy: RETENTION_POLICY,
    ...paths,
  });
  const port = handle.port;
  const retention = new StackRetentionStore(new MemoryWorkspace());
  await retention.hydrate();
  runtime = new WebSocketRuntime(handle.url, {
    createWebSocket: wsFactory,
    stackRetention: retention,
  });
  await runtime.whenReady();

  // The operator builds a stack: import a template, load two items.
  await runtime.templates.import({ template: TEMPLATE, html: '<html>v1</html>' });
  await runtime.stack.load({ itemId: 'item1', templateId: 'lower-third', fields: { h: 'یک' } });
  await runtime.stack.load({ itemId: 'item2', templateId: 'lower-third', fields: { h: 'دو' } });
  expect((await runtime.stack.snapshot()).map((i) => i.itemId)).toEqual(['item1', 'item2']);

  // The last stack pushed to subscribers — what the UI would be rendering.
  let lastPushed: readonly StackItemState[] = [];
  runtime.stack.onStateChanged((s) => {
    lastPushed = s;
  });

  // ── the bridge process dies with the page still open ──
  await handle.close();
  handle = null;
  await awaitStatus(runtime, 'disconnected');

  // ── a fresh bridge starts on the same port and the same files: the stack is ITS, at once ──
  handle = await createBridge({
    port,
    connection: ephemeralConnection(),
    layerPolicy: RETENTION_POLICY,
    ...paths,
  });
  const h = handle;
  expect(h.runtime.stackSnapshot().map((i) => i.itemId)).toEqual(['item1', 'item2']);
  // …with the operator's fields and layers intact, before any console has spoken.
  expect(h.runtime.stackSnapshot()[0]?.fields).toEqual({ h: 'یک' });
  expect(h.runtime.stackSnapshot().map((i) => i.slot?.layer)).toEqual([110, 111]);

  // The console reconnects and SHOWS it — the rows do not disappear.
  await awaitStatus(runtime, 'live');
  await waitFor(() => lastPushed.length === 2);
  expect(lastPushed.map((i) => i.itemId)).toEqual(['item1', 'item2']);
  expect((await runtime.stack.snapshot()).map((i) => i.itemId)).toEqual(['item1', 'item2']);
}, 20_000);

it('a removal is a removal: after a bridge restart the row is gone from the BRIDGE’s file — control: the kept row is back', async () => {
  const paths = stationPaths();
  handle = await createBridge({
    port: 0,
    connection: ephemeralConnection(),
    layerPolicy: RETENTION_POLICY,
    ...paths,
  });
  const port = handle.port;
  runtime = new WebSocketRuntime(handle.url, { createWebSocket: wsFactory });
  await runtime.whenReady();

  await runtime.templates.import({ template: TEMPLATE, html: '<html>v1</html>' });
  await runtime.stack.load({ itemId: 'keep', templateId: 'lower-third', fields: {} });
  await runtime.stack.load({ itemId: 'gone', templateId: 'lower-third', fields: {} });
  await runtime.stack.remove({ itemId: 'gone' });

  await handle.close();
  handle = null;
  handle = await createBridge({
    port,
    connection: ephemeralConnection(),
    layerPolicy: RETENTION_POLICY,
    ...paths,
  });
  expect(handle.runtime.stackSnapshot().map((i) => i.itemId)).toEqual(['keep']);
}, 20_000);

// ── deterministic ordering + failure isolation (scripted fake WebSocket) ──

interface SentFrame {
  channel: string;
  id: string;
  payload: unknown;
}

/** A scriptable `WebSocketLike`: the test plays the server. */
class FakeSocket implements WebSocketLike {
  readyState = 0; // CONNECTING
  readonly sent: SentFrame[] = [];
  readonly #listeners = new Map<string, ((ev: { data: unknown }) => void)[]>();
  respond: (channel: string, payload: unknown) => unknown = () => undefined;

  addEventListener(type: string, listener: (ev: { data: unknown }) => void): void {
    const list = this.#listeners.get(type) ?? [];
    list.push(listener);
    this.#listeners.set(type, list);
  }

  send(data: string): void {
    const frame = parseWsFrame(data);
    if (frame === null || frame.type !== 'request') return;
    this.sent.push({ channel: frame.channel, id: frame.id, payload: frame.payload });
    queueMicrotask(() => {
      let reply: string;
      try {
        const payload = this.respond(frame.channel, frame.payload);
        reply = serializeWsFrame({ type: 'response', id: frame.id, payload });
      } catch (err) {
        reply = serializeWsFrame({
          type: 'response',
          id: frame.id,
          error: { message: err instanceof Error ? err.message : 'fake error' },
        });
      }
      this.#fire('message', { data: reply });
    });
  }

  close(): void {
    this.drop();
  }

  open(): void {
    this.readyState = 1;
    this.#fire('open', { data: undefined });
  }

  drop(): void {
    this.readyState = 3;
    this.#fire('close', { data: undefined });
  }

  #fire(type: string, ev: { data: unknown }): void {
    for (const listener of this.#listeners.get(type) ?? []) listener(ev);
  }
}

const HEALTH = {
  primary: { label: 'A', state: 'healthy', amcpAxisOk: true },
  currentPrimary: 'A',
  strategy: 'mirror-sync',
};

const ON_AIR_ITEM: StackItemState = {
  itemId: 'item1',
  templateId: 'lower-third',
  fields: { h: 'سلام' },
  status: 'on-air',
  pending: false,
  slot: { channel: 1, layer: 10, server: 'primary' },
};

/**
 * A faithful fake bridge: it holds ITS OWN stack (it keeps and restores it itself) and its own
 * restore report, and answers the reads a resync makes. It never needs anything from a console.
 */
function respondLikeBridge(
  sock: FakeSocket,
  bridgeStack: readonly StackItemState[] = [],
  report: StackRestoreReport | null = null,
): void {
  sock.respond = (channel) => {
    switch (channel) {
      case 'templates.import':
        return { registered: true, templateId: 'lower-third' };
      case 'stack.restore-report':
        return report;
      case 'station.strays':
        return [];
      case 'bridge.capabilities':
        return currentBridgeCapabilities();
      case 'stack.snapshot':
        return bridgeStack;
      case 'connections.health':
        return HEALTH;
      case 'lock.state':
        return { engaged: false };
      default:
        return undefined;
    }
  };
}

async function reconnectWith(
  bridgeStack: readonly StackItemState[],
  report: StackRestoreReport | null = null,
): Promise<{
  retention: StackRetentionStore;
  resyncSock: FakeSocket | undefined;
  reportedSkips: RestoreSkip[][];
}> {
  const sockets: FakeSocket[] = [];
  const retention = new StackRetentionStore(new MemoryWorkspace());
  await retention.hydrate();
  await retention.mirror([ON_AIR_ITEM]);

  runtime = new WebSocketRuntime('ws://fake', {
    createWebSocket: () => {
      const s = new FakeSocket();
      respondLikeBridge(s, bridgeStack, report);
      sockets.push(s);
      return s;
    },
    stackRetention: retention,
  });

  const reportedSkips: RestoreSkip[][] = [];
  runtime.stack.onRestoreSkips((r) => reportedSkips.push([...r]));

  sockets[0]?.open();
  await runtime.whenReady();
  sockets[0]?.drop();
  await awaitStatus(runtime, 'disconnected');
  await waitFor(() => sockets.length >= 2);
  sockets[1]?.open();
  await awaitStatus(runtime, 'live');

  const resyncSock = sockets[1];
  await waitFor(
    () => (resyncSock?.sent.filter((f) => f.channel === 'stack.snapshot').length ?? 0) >= 1,
  );
  // The display copy is mirrored once the resync has finished with the re-pulled snapshot.
  await waitFor(() => runtime?.link.resyncing() === false);
  return { retention, resyncSock, reportedSkips };
}

it('🔴 CENTRAL-BRIDGE-01 — a reconnect adopts the BRIDGE’s stack, and the display copy follows it: the console sends no restore', async () => {
  const bridgeStack: StackItemState[] = [
    { ...ON_AIR_ITEM, itemId: 'from-the-bridge', status: 'loaded' },
  ];
  const { retention, resyncSock } = await reconnectWith(bridgeStack);
  const channels = resyncSock?.sent.map((f) => f.channel) ?? [];
  // It READ (control: the resync ran to its re-pull)…
  expect(channels).toContain('stack.snapshot');
  // …and delivered nothing — though this console held a retained on-air row.
  expect(channels).not.toContain('stack.restore');
  expect(channels).not.toContain('templates.import');
  // The display copy is the bridge's stack now, not the one this console held.
  await waitFor(
    () =>
      retention
        .items()
        .map((i) => i.itemId)
        .join() === 'from-the-bridge',
  );
});

// ── StackRetentionStore in isolation ──

it('the retention store round-trips through storage and reduces state to INTENT', async () => {
  const ws = new MemoryWorkspace();
  const store = new StackRetentionStore(ws);
  await store.hydrate();
  await store.mirror([ON_AIR_ITEM, { ...ON_AIR_ITEM, itemId: 'item2', status: 'loaded' }]);

  // A fresh store over the SAME storage sees it — this is what survives a reload.
  const reloaded = new StackRetentionStore(ws);
  await reloaded.hydrate();
  expect(reloaded.items().map((i) => i.itemId)).toEqual(['item1', 'item2']);
  expect(reloaded.items()[0]).toMatchObject({ state: 'on-air', fields: { h: 'سلام' } });
  expect(reloaded.items()[1]?.state).toBe('loaded');
  // Reconciled-only noise is dropped; intent is kept.
  expect(reloaded.items()[0]).not.toHaveProperty('status');
  expect(reloaded.items()[0]).not.toHaveProperty('pending');
  // B-107/B-109 — and the bit that used to carry ALL of this is gone, not merely
  // supplemented. Two shapes of one fact is how they come to disagree.
  expect(reloaded.items()[0]).not.toHaveProperty('played');
});

it('a record with no usable STATE is DROPPED, never given a comfortable default', async () => {
  // B-107/B-109 — the whole point of the change is that a row's state is never
  // guessed. A record written before the state field existed does not carry one, and
  // inventing `loaded` for it would be this bug re-created inside its own fix. Under
  // the compatibility-floor policy (P-031) it costs one stack rebuild, once.
  const ws = new MemoryWorkspace();
  await ws.writeJson('stack/retained.json', [
    { itemId: 'legacy', templateId: 'lower-third', fields: {}, played: true },
    { itemId: 'current', templateId: 'lower-third', fields: {}, state: 'cleared' },
  ]);
  const store = new StackRetentionStore(ws);
  await store.hydrate();
  expect(store.items().map((i) => i.itemId)).toEqual(['current']);
});

it('ambiguous statuses retain play evidence — the occupancy check, not the badge, decides', async () => {
  const store = new StackRetentionStore(new MemoryWorkspace());
  await store.hydrate();

  // An item that MAY still be rendering restores as "was on air": the bridge
  // demotes it to `loaded` the moment its layer proves silent, whereas the
  // opposite error would treat a LIVE layer as empty.
  const maybeOnAir = [
    'playing',
    'on-air',
    'updating',
    'exiting',
    'unconfirmed',
    'unverified',
  ] as const;
  for (const s of maybeOnAir) {
    await store.mirror([{ ...ON_AIR_ITEM, status: s }]);
    expect(store.items()[0]?.state, s).toBe('on-air');
  }
});

it('⭐ B-107/B-109: a CLEARED row and an ERRORED row are each DISTINGUISHABLE from a loaded one', async () => {
  // THE root defect, asserted directly. All three of these used to reduce to the
  // identical retained record (`played: false`), which is why a bridge death showed
  // an errored row as READY and a bridge restart re-ADDed a cleared graphic.
  const store = new StackRetentionStore(new MemoryWorkspace());
  await store.hydrate();

  await store.mirror([
    { ...ON_AIR_ITEM, itemId: 'pre-rolled', status: 'loaded' },
    { ...ON_AIR_ITEM, itemId: 'cleared', status: 'idle' },
    { ...ON_AIR_ITEM, itemId: 'failed', status: 'error', errorCode: 'no-layer' },
  ]);

  expect(store.items().map((i) => i.state)).toEqual(['loaded', 'cleared', 'error']);
  expect(new Set(store.items().map((i) => i.state)).size).toBe(3);
  // The failure keeps its CAUSE, so an offline row can still say why.
  expect(store.items()[2]?.errorCode).toBe('no-layer');
  // …and only an error state carries one: B-093's `osc-unverifiable` rides an
  // `unverified` row and must never travel as if it were a failure this row suffered.
  await store.mirror([{ ...ON_AIR_ITEM, status: 'unverified', errorCode: 'osc-unverifiable' }]);
  expect(store.items()[0]).toMatchObject({ state: 'on-air' });
  expect(store.items()[0]).not.toHaveProperty('errorCode');
});

it('a CLEARED row keeps its SLOT — an out is not a remove, and restore needs the layer', async () => {
  const store = new StackRetentionStore(new MemoryWorkspace());
  await store.hydrate();
  await store.mirror([{ ...ON_AIR_ITEM, status: 'idle' }]);
  expect(store.items()[0]).toMatchObject({ state: 'cleared' });
  expect(store.items()[0]?.slot?.layer).toBe(10);
});

// ── the cold-boot gap: a hard refresh while the bridge is DOWN ──

/**
 * Owner-found gap: the retention is hydrated from OPFS at boot, but nothing READ
 * it for display — it was only the re-delivery set for `#resync`. So a hard
 * refresh during a bridge outage showed an EMPTY stack until the bridge came
 * back, which contradicts "the list must not disappear, in ANY case".
 *
 * The fix is DISPLAY-ONLY: `stack.snapshot()` answers from the retention while
 * the link is down. It sends nothing and decides nothing — the occupancy-aware
 * restore still happens on the bridge, on reconnect.
 */
async function coldBootOffline(): Promise<{
  rt: WebSocketRuntime;
  retention: StackRetentionStore;
  sock: FakeSocket;
}> {
  const retention = new StackRetentionStore(new MemoryWorkspace());
  await retention.hydrate();
  const { slot: _slot, ...noSlot } = ON_AIR_ITEM;
  const rows: StackItemState[] = [ON_AIR_ITEM, { ...noSlot, itemId: 'item2', status: 'loaded' }];
  await retention.mirror(rows);
  const sock = new FakeSocket();
  // The bridge, when it returns, holds the same two rows — its own stack, from its own file.
  respondLikeBridge(sock, rows);
  // NEVER opened → the runtime sits in `disconnected`, exactly like a page
  // loaded while the bridge process is dead.
  const rt = new WebSocketRuntime('ws://fake', {
    createWebSocket: () => sock,
    stackRetention: retention,
  });
  runtime = rt;
  return { rt, retention, sock };
}

it('THE GAP: a cold boot with the bridge DOWN shows the retained stack, not an empty list', async () => {
  const { rt } = await coldBootOffline();
  expect(rt.link.status()).toBe('disconnected');

  // It ANSWERS rather than refusing — the rows are on screen while offline.
  const snap = await rt.stack.snapshot();
  expect(snap.map((i) => i.itemId)).toEqual(['item1', 'item2']);
  expect(snap[0]?.fields).toEqual({ h: 'سلام' });
  expect(snap[0]?.slot?.layer).toBe(10);
});

it('offline rows are HONEST: a was-on-air row is muted "unverified", never a confident red', async () => {
  const { rt } = await coldBootOffline();
  const snap = await rt.stack.snapshot();

  // With NO bridge the SPA has no conduit to CasparCG at all, so an on-air claim
  // is unverifiable — B-086/B-087's `unverified`, never `on-air`/`playing`.
  expect(snap[0]?.status).toBe('unverified');
  expect(snap[0]?.status).not.toBe('on-air');
  expect(snap[0]?.status).not.toBe('playing');
  // A never-taken row is not an air claim at all.
  expect(snap[1]?.status).toBe('loaded');
  // Nothing is in flight, so no row spins.
  expect(snap.every((i) => !i.pending)).toBe(true);
});

it('the offline view commands NOTHING — no frame is ever sent while disconnected', async () => {
  const { rt, sock } = await coldBootOffline();
  await rt.stack.snapshot();
  await rt.stack.snapshot();
  expect(sock.sent).toHaveLength(0);

  // …and the on-air verbs stay REFUSED (R-006): a visible row is not a usable one.
  await expect(rt.stack.take({ itemId: 'item1' })).rejects.toBeInstanceOf(BridgeDisconnectedError);
  expect(sock.sent).toHaveLength(0);
});

it('the offline view is replaced by authoritative truth once the bridge returns', async () => {
  const { rt, retention, sock } = await coldBootOffline();
  expect((await rt.stack.snapshot()).map((i) => i.status)).toEqual(['unverified', 'loaded']);

  sock.open();
  await rt.whenReady();
  await waitFor(() => sock.sent.some((f) => f.channel === 'station.strays'));

  // The bridge is authoritative now, so its statuses win over the local
  // projection: the row reads the bridge's real `on-air`, not the offline
  // `unverified` placeholder.
  const live = await rt.stack.snapshot();
  expect(live.map((i) => i.itemId)).toEqual(['item1', 'item2']);
  expect(live[0]?.status).toBe('on-air');
  // And the display copy holds both items — the projection round-trips, so
  // being displayed offline corrupted nothing.
  expect(retention.items().map((i) => i.itemId)).toEqual(['item1', 'item2']);
  expect(retention.items()[0]?.state).toBe('on-air');
});

it('🔴 CENTRAL-BRIDGE-01 — an offline template removal is REFUSED: R-005 is decided by the bridge, which holds the true stack', async () => {
  const { rt, sock } = await coldBootOffline();
  await rt.stack.snapshot(); // the operator is looking at the rows
  await expect(rt.templates.remove({ templateId: 'lower-third' })).rejects.toThrow(
    TEMPLATE_REMOVE_NEEDS_BRIDGE,
  );
  expect(sock.sent).toHaveLength(0);
});

// ── B-107: the offline projection may never IMPROVE a status ──────────────────

/**
 * ⭐ THE B-107 REGRESSION SET.
 *
 * `#retainedProjection` used to read `i.played ? 'unverified' : 'loaded'`, and
 * `useStack` opts into `pullWhileDisconnected` — so the instant the bridge PROCESS
 * died, every ERROR row on the operator's stack flipped to `loaded`, which
 * `airStateVisual` renders as the word READY. A load that never got a layer
 * presented as pre-rolled and playable, on a link the SPA could no longer use in
 * either direction.
 *
 * These drive the REAL runtime through a cold boot with the bridge down — the
 * owner's exact reproduction, minus the bridge process.
 */
async function offlineWith(items: readonly StackItemState[]): Promise<WebSocketRuntime> {
  const retention = new StackRetentionStore(new MemoryWorkspace());
  await retention.hydrate();
  await retention.mirror(items);
  const sock = new FakeSocket();
  respondLikeBridge(sock);
  // NEVER opened → `disconnected`, exactly like a page loaded with the bridge dead.
  const rt = new WebSocketRuntime('ws://fake', {
    createWebSocket: () => sock,
    stackRetention: retention,
  });
  runtime = rt;
  return rt;
}

it('B-107: an ERRORED row does NOT become READY when the bridge dies', async () => {
  const rt = await offlineWith([
    { ...ON_AIR_ITEM, itemId: 'failed', status: 'error', errorCode: 'no-layer' },
  ]);
  const [row] = await rt.stack.snapshot();

  // THE bug, pinned: it used to be `loaded`, which the row renders as READY.
  expect(row?.status).toBe('error');
  expect(row?.status).not.toBe('loaded');
  // …and it still says WHY, so the operator is not left guessing at a bare badge.
  expect(row?.errorCode).toBe('no-layer');
  expect(row?.pending).toBe(false);
});

it('B-107: the error code is trigger-INDEPENDENT — every failure survives, not just no-layer', async () => {
  // The generality check B-107's own notes demand: `unknown-template` involves no
  // layer at all and reaches the identical errored state through the same path.
  for (const code of ['no-layer', 'no-layer-foreign-occupied', 'unknown-template', 'amcp-error']) {
    const rt = await offlineWith([
      { ...ON_AIR_ITEM, itemId: 'failed', status: 'error', errorCode: code },
    ]);
    const [row] = await rt.stack.snapshot();
    expect(row?.status, code).toBe('error');
    expect(row?.errorCode, code).toBe(code);
    rt.dispose();
  }
});

it('B-107: a CLEARED row does NOT become READY either — the milder lie is fixed too', async () => {
  const rt = await offlineWith([{ ...ON_AIR_ITEM, itemId: 'cleared', status: 'idle' }]);
  const [row] = await rt.stack.snapshot();
  expect(row?.status).toBe('idle');
  expect(row?.status).not.toBe('loaded');
});

it('B-107: the projection keeps THREE source statuses distinct — it can never collapse them', async () => {
  const rt = await offlineWith([
    { ...ON_AIR_ITEM, itemId: 'pre-rolled', status: 'loaded' },
    { ...ON_AIR_ITEM, itemId: 'cleared', status: 'idle' },
    { ...ON_AIR_ITEM, itemId: 'failed', status: 'error', errorCode: 'no-layer' },
    { ...ON_AIR_ITEM, itemId: 'was-on-air', status: 'on-air' },
  ]);
  const statuses = (await rt.stack.snapshot()).map((i) => i.status);
  expect(statuses).toEqual(['loaded', 'idle', 'error', 'unverified']);
  expect(new Set(statuses).size).toBe(4);
});

it('B-107: the projection ROUND-TRIPS, so displaying offline can never corrupt the retention', async () => {
  // Load-bearing: `stack.snapshot()` sets `#lastStack` from the projection, and a
  // later mirror of a projected snapshot must not rewrite a row's state. Asserted
  // rather than reasoned about, because a new status added to the projection would
  // break it silently.
  const retention = new StackRetentionStore(new MemoryWorkspace());
  await retention.hydrate();
  const previewPlateCrops = [{ token: 'a'.repeat(64), focus: { x: 0.25, y: 0.5 } }];
  const source: StackItemState[] = [
    { ...ON_AIR_ITEM, itemId: 'a', status: 'on-air' },
    { ...ON_AIR_ITEM, itemId: 'b', status: 'loaded', previewPlateCrops },
    { ...ON_AIR_ITEM, itemId: 'c', status: 'idle' },
    { ...ON_AIR_ITEM, itemId: 'd', status: 'error', errorCode: 'no-layer' },
  ];
  await retention.mirror(source);
  const before = retention.items().map((i) => i.state);

  const sock = new FakeSocket();
  respondLikeBridge(sock);
  const rt = new WebSocketRuntime('ws://fake', {
    createWebSocket: () => sock,
    stackRetention: retention,
  });
  runtime = rt;
  // Project it out, then mirror the projection straight back in.
  await retention.mirror(await rt.stack.snapshot());
  expect(retention.items().map((i) => i.state)).toEqual(before);
  expect(retention.items()[1]?.previewPlateCrops).toEqual(previewPlateCrops);
  expect(retention.items()[3]?.errorCode).toBe('no-layer');
});

// ── B-108: what a restore could not bring back is REPORTED ────────────────────

it('B-108: rows the BRIDGE’s restore could not re-seat are reported on this console, with their reason', async () => {
  const skipped: RestoreSkip[] = [
    { itemId: 'gone-template', reason: 'unknown-template' },
    { itemId: 'no-room', reason: 'no-layer' },
  ];
  const { reportedSkips } = await reconnectWith([], {
    at: new Date().toISOString(),
    skipped,
    migrated: [],
  });
  // The report is the bridge's standing state, read on connect — a console that connects after
  // the restart still hears which rows did not come back, and why.
  expect(reportedSkips.at(-1)).toEqual(skipped);
});

it('B-108: a bridge with nothing to report CLEARS the notice — an empty report is an answer', async () => {
  const { reportedSkips } = await reconnectWith([], null);
  // (The BENIGN skip — an item the live bridge already holds — is filtered on the bridge, in
  // `CasparRuntime.#setRestoreReport`; a console cannot raise that false alarm at all.)
  expect(reportedSkips.at(-1)).toEqual([]);
});

/**
 * 🔴 **THE COPY LIST IS HAND-MAINTAINED, AND NOTHING ASSERTED IT WAS COMPLETE (session BM).**
 *
 * `retainedFromStackItem` (`@cg/shared-schema`, one copy for the bridge's stack file and this
 * display copy — `CENTRAL-BRIDGE-01`) reduces a published row to intent by naming each carried field
 * explicitly.
 * That is the right shape — most of `StackItemState` is RECONCILED state which must not
 * travel — but it means every new OPEN-AXIS field has to be added by hand, and forgetting is
 * silent: the row restores, looks normal, and is missing one thing.
 *
 * That is the `B-107` / `B-109` class at its source, and it had FIVE fields riding on it with
 * no test at all — `position`, `sourceOverride`, `plateVolumes`, `activeLookId`, and session
 * BM's `lookSourceOverride`, which was in fact dropped here when it was added and caught only
 * by reading the list.
 *
 * So this asserts the RULE rather than five values: **every field the retained schema accepts
 * and the published schema also has must survive the round trip.** A sixth field added later
 * fails here on the day it is added, which is the only moment the omission is cheap.
 */
it('🔴 every OPEN-AXIS field a published row carries survives retainedFromStackItem — derived, not listed', async () => {
  const store = new StackRetentionStore(new MemoryWorkspace());

  /*
    The keys are derived from the two SCHEMAS rather than typed out, so this test cannot
    itself go stale. `RetainedStackItemSchema` is the target shape; `StackItemStateSchema` is
    the source. Their intersection is exactly "things a published row has that retention is
    allowed to keep".
  */
  const retainedKeys = new Set(Object.keys(RetainedStackItemSchema.shape));
  const publishedKeys = new Set(Object.keys(StackItemStateSchema.shape));
  const carried = [...retainedKeys].filter((k) => publishedKeys.has(k));
  expect(carried.length, 'the two schemas must actually overlap').toBeGreaterThan(4);

  // A row with EVERY carriable field populated, so a dropped one is visible as an absence.
  const populated: StackItemState = {
    itemId: 'item-1',
    templateId: 'debate',
    fields: { title: 'x' },
    status: 'on-air',
    pending: null,
    slot: { channel: 1, layer: 10, server: 'primary' },
    position: { anchor: 'center', offset: { x: 3, y: 4 } },
    sourceOverride: { 'l-1': 'studio-9' },
    playlistMutePolicy: { presetIds: ['panel'], focusFrameIds: ['l-1'] },
    plateVolumes: { 'l-1': 1 },
    activeLookId: 'solo',
    lookSourceOverride: { solo: { 'l-1': 'studio-3' } },
    frozenAssignment: { 'l-1': 'studio-1' },
    foregroundLayer: 79,
    previewPlateCrops: [{ token: 'a'.repeat(64), focus: { x: 0.25, y: 0.5 } }],
    framePlacements: [
      {
        frameKey: 'solo-frame/guest',
        lookId: 'solo',
        rect: { x: 30, y: 60, width: 640, height: 360 },
      },
    ],
    framePlacementsPendingReset: true,
    maskPlacements: [
      {
        lookId: 'solo',
        plateId: 'l-1',
        kind: 'mask',
        index: 0,
        authored: { x: 0.125, y: 0.25, width: 0.25, height: 0.25 },
        rect: { x: 0.5, y: 0.25, width: 0.25, height: 0.25 },
      },
    ],
    onAirMaskPlacement: true,
    // `TIMING-BUILD-21` §2(a) — the row's passes/delay override. Added here the day the field
    // was added, because this guard refuses to run against a fixture that does not populate
    // every carriable key: an unpopulated field would make the assertion below pass vacuously.
    timingOverride: { repeat: 2, delayMs: 1500 },
    upcomingPrograms: {
      'upcoming-element': [
        {
          id: 'program-1',
          title: 'After the news',
          airtime: '21:00',
          mediaAssetId: `upcoming-media:${'a'.repeat(64)}`,
          mediaKind: 'image',
        },
      ],
    },
    // `R-100` — the page a row's book is on, added the day the field was, for the reason above.
    pages: { book: 11 },
    // `BOOK-IN-CONTROL` — the row-local Manual/Auto choice must survive retention too.
    pageAdvance: { book: 'auto' },
    // `RUN-NEXT-VERSION-02` Q9 — the row's template-sound mute, for the same reason.
    soundMuted: true,
  } as unknown as StackItemState;

  /*
    🔴 **SESSION BP — THE HOLE IN THIS GUARD, CLOSED. The KEYS were derived; the FIXTURE was
    not, and that is where a new field slipped past.**

    `dropped` below only ever looks at fields `populated` actually sets. So a seventh field
    added to both schemas and forgotten in `retainedFromStackItem` produced NO failure here — it was
    `undefined` on the row, therefore never a candidate for having been dropped. The guard
    read as complete and would have passed on the exact omission it exists to catch, which
    is the `mock-bridge-parity` shape again: a check that answers a narrower question than
    its name.

    So the fixture's own completeness is now asserted from the same derived list. A field
    added to both schemas reddens THIS line first, which forces the fixture up to date, which
    is what makes `dropped` meaningful.

    Two fields are named exceptions rather than filtered by a predicate, because a predicate
    would silently absorb the next one:
      - `status`  — retention carries `state`, DERIVED from it by `retainedStateFor`.
      - `errorCode` — carried CONDITIONALLY (only an `error` row's own code travels, so
        B-093's `osc-unverifiable` on an `unverified` row does not masquerade as a failure).
        Populating it on this `on-air` row would assert the opposite of that rule; the
        condition has its own test.
  */
  const fixtureExempt = new Set(['status', 'errorCode']);
  const uncovered = carried.filter(
    (k) =>
      !fixtureExempt.has(k) && (populated as unknown as Record<string, unknown>)[k] === undefined,
  );
  expect(
    uncovered,
    'the fixture must populate every carriable field, or the assertion below passes vacuously',
  ).toEqual([]);

  await store.mirror([populated]);
  const retained = store.items()[0];
  expect(retained).toBeDefined();

  const dropped = carried.filter(
    (k) =>
      (populated as unknown as Record<string, unknown>)[k] !== undefined &&
      (retained as unknown as Record<string, unknown>)[k] === undefined,
  );
  /*
    🔴 `status` is the one legitimate exception and it is named rather than filtered by a
    predicate: retention carries `state`, which `retainedStateFor` DERIVES from `status`
    (golden rule 6 — the map has one owner). Everything else present on the row must be here.
  */
  expect(dropped, 'these fields were published and did not survive retention').toEqual([]);
  expect(retained?.framePlacements).toEqual(populated.framePlacements);
  expect(retained?.framePlacementsPendingReset).toBe(true);
  expect(retained?.maskPlacements).toEqual(populated.maskPlacements);
  expect(retained).not.toHaveProperty('onAirMaskPlacement');
});
