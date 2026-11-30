import { afterEach, expect, it } from 'vitest';
import { CasparRuntime } from '@cg/caspar-bridge';
import type { ConnectionConfig } from '@cg/shared-ipc';
import { StackItemStateSchema, type Position, type StackItemState } from '@cg/shared-schema';
import { MockRuntime } from '../src/platform/MockRuntime.js';
import { WebSocketRuntime, type WebSocketLike } from '../src/platform/WebSocketRuntime.js';
import { createMockBridge } from '../src/platform/createRuntimeBridge.js';
import type { RuntimeBridge } from '../src/shared/runtime-bridge.js';

/**
 * B-074(b) — MockRuntime ↔ real-bridge PARITY guard.
 *
 * The offline mock is what the Runtime SPA is developed and E2E'd against, so
 * every divergence from the real `CasparRuntime`/`WebSocketRuntime` path ships a
 * UX built on semantics the bridge does not have. Twice already:
 *
 * - B-070 — the mock ACCEPTED `update` on an idle/producerless item; the real
 *   bridge refuses to send one (no producer ⇒ commit only). The Inspector UX was
 *   built and tested against the mock's fiction.
 * - B-072 — the real bridge republishes `StackItemState` with the APPLIED
 *   `position` override; the mock had no read-back, so the on-air position picker
 *   "worked" offline and lied on air.
 *
 * Nothing in the suite compared the two. These assertions do — on the CONTRACT
 * SURFACE and the published STATE SHAPE, with no AMCP, no sockets: a method the
 * bridge routes but the mock lacks, a `RuntimeBridge` call the SPA can make on one
 * backend but not the other, or a dropped `position` read-back all go RED here.
 */

/** Every `CasparRuntime` method the bridge's `buildRoutes()` routes a channel to. */
const BACKING_METHODS = [
  'load',
  'take',
  'update',
  'out',
  'remove',
  'setPosition',
  'removeAll',
  'clearAll',
  'stackSnapshot',
  'config',
  'setConfig',
  // `PLAYOUT-SOURCES-01` §1.F — `sources.set-config` is the plate band's door on both backends.
  'setSourceBand',
  'health',
  'failover',
  'orphans',
  'clearLayer',
  'ownedOccupancy',
  // B-225 — the notice and its two operator acts.
  'emptiedAir',
  'restoreEmptiedAir',
  'dismissEmptiedAir',
  'engage',
  'release',
  'lockState',
  'templateGet',
  'templateList',
  'templateImport',
  'auditRecent',
  'auditHealth',
  'updateRequest',
  'updateState',
  'updateCancel',
] as const;

/** Every emitter the bridge's `wirePublishes()` subscribes to. */
const BACKING_EMITTERS = [
  'stackChanged',
  'healthChanged',
  'configChanged',
  'orphansChanged',
  'ownedOccupancyChanged',
  'emptiedAirChanged',
  'lockChanged',
  'updateChanged',
] as const;

// Optional window controls are provided by the local environment, independently of the bridge.
type BrowserBridgeSurface = Omit<RuntimeBridge, 'floatingPanels' | 'windowFullscreen'>;
type BridgeMethodName = {
  [K in keyof BrowserBridgeSurface]: BrowserBridgeSurface[K] extends (...args: never[]) => unknown
    ? K
    : never;
}[keyof BrowserBridgeSurface];
type BridgeGroupName = Exclude<keyof BrowserBridgeSurface, BridgeMethodName>;

/**
 * The `RuntimeBridge` method tree the SPA is allowed to call. The mapped type
 * pins it to the interface: a NEW group in `runtime-bridge.ts` fails typecheck
 * here, and a new method inside a group fails the set-equality below (both
 * implementations have it; this list does not) — so the guard can never drift
 * into fiction while the real surface grows.
 */
const BRIDGE_SURFACE: {
  readonly methods: readonly BridgeMethodName[];
  readonly groups: { readonly [G in BridgeGroupName]: readonly (keyof BrowserBridgeSurface[G])[] };
} = {
  methods: ['getAppInfo', 'openCompanySite'],
  groups: {
    // Both backends use the same shell keyboard controls.
    keyboard: ['language', 'reportsLanguage', 'setLayerAltF4Armed'],
    // `R-094` — the window's close, held by the shell (both hold through the same shell door).
    closeGuard: ['closeNow', 'held', 'hold'],
    // §4 — `resyncing` says whether an EMPTY stack is an answer or a not-yet.
    // `B-153` — `skew` names the channels the connected bridge PROCESS does not route.
    // `CENTRAL-BRIDGE-01` — `versionMismatch`: another release than CG Bridge (the mock: never).
    link: [
      'status',
      'onStatusChanged',
      'resyncing',
      'onResyncingChanged',
      'skew',
      'onSkewChanged',
      'versionMismatch',
      'onVersionMismatchChanged',
      // `CENTRAL-BRIDGE-01` (D8) — where CG Bridge is, for the "not reachable" line.
      'bridgeAddress',
    ],
    // `C-037`/`R-066` — the Playout sign-in. The mock reports `off` (test mode has no bridge
    // process and no Playout), so the shapes match while the ANSWERS differ, which is exactly
    // what this guard is for: it compares the surface, never the behaviour.
    auth: ['capabilities', 'onCapabilitiesChanged', 'state', 'onStateChanged', 'signIn', 'signOut'],
    // `DESKTOP-APPS-01` — first-run. The mock answers empty and has no desktop door.
    setup: [
      'standalone',
      'check',
      // `B-317` — the one CG Bridge address Set up's fields resolve to (the mock: none).
      'bridgeAddressFor',
      'routeAddress',
      'catalogue',
      // `DESKTOP-APPS-01-D` d — what is on air on a channel before it is declared.
      'channelOccupancy',
      'canSetPlayoutAddress',
      'setPlayoutAddress',
      // `CENTRAL-BRIDGE-01` (D8) — a separate server's CG Bridge address, and forgetting the station.
      'bridgeOverride',
      'forgetStation',
      // `R-091` — CG Bridge on this machine (the mock: not CG Control).
      'localBridgeState',
      'localBridgeAct',
    ],
    // `DESKTOP-APPS-01-D` j — items of ours on a channel this station does not declare.
    strays: ['list', 'onChanged', 'takeOffAir'],
    // `CENTRAL-BRIDGE-01` (D7) — CG Bridge's own Playout session (the mock: `off`).
    // `RELEASE-0112-01` (`R-085`) — and each engine's session, and the backup engine's own sign-in.
    bridgeSession: ['state', 'onChanged', 'signIn', 'engines', 'onEnginesChanged', 'signInBackup'],
    // `PLAYOUT-FEATURES-01` D — the CG license (the mock: nothing read).
    license: ['state', 'onChanged'],
    // `RELEASE-0113-01` (`R-089`) — each channel's backup line (the mock: no backup engine).
    backupChannels: ['state', 'onChanged', 'setEntries'],
    // `PLAYOUT-FEATURES-01` E — the Playout's meters (the mock: none).
    meters: ['onReading'],
    // `R-100` — a book's pictures (the mock: kept in the page's memory, checked as the bridge checks).
    // `RUN-NEXT-VERSION-03` 1.1 — and a stored picture read back.
    pages: ['put', 'get'],
    upcomingMedia: ['put', 'get', 'remove'],
    // `R-102` — live authored text comes from CG Bridge; test mode refuses honestly.
    textSources: ['read'],
    // The station-wide folder is owned by the Bridge server; test mode exposes the same door.
    sharedFiles: ['get', 'set', 'templateFolder', 'templateRead', 'templateThumbnail'],
    /*
      🔴 **SESSION BR — `delimiters` AND `sources` were BOTH missing from this expected tree,
      so the one guard that exists to prove the mock shim matches the real bridge has never
      compared either group.**

      Nothing caught it because `apps/runtime`'s typecheck did not include `tests/`: the
      literal is declared as a full `{ [G in BridgeGroupName]: … }`, so the two absent keys
      were a type error the compiler was never asked to look at. Both groups ARE implemented
      by the mock (`createRuntimeBridge`), so this is a hole in the GUARD rather than a
      missing capability — but the guard could not have told anyone that, which is the point.
    */
    delimiters: ['list', 'set', 'onChanged'],
    // `DELTA-RUN-NEXT-VERSION-01-C` — the station's Lunar Hijri adjustment, the delimiters' shape.
    calendar: ['get', 'set', 'onChanged'],
    sources: [
      'config',
      'setConfig',
      'onConfigChanged',
      'assignments',
      'setAssignments',
      'onAssignmentsChanged',
      // `PLAYOUT-SOURCES-01` — the picker's reads, on both backends.
      'mediaSearch',
      'mediaThumbnail',
      'refresh',
      // `MEDIA-PLATES-01` — a bound clip's Loop and When hidden, on the bound-media reference.
      'setMediaPlayback',
    ],
    stack: [
      'load',
      'loadProfile',
      'take',
      'prepareUpcomingPrograms',
      'update',
      // C-012 — the graceful stop, beside the destroying `out`.
      'stop',
      // R-028 (5.4) — advance the template's sequence.
      'next',
      // `R-100` — turn a row's book (Next / Previous / Go to). The mock turns the page NUMBER with
      // the bridge's own arithmetic; the wire half is integration-tested bridge-side.
      'page',
      'out',
      'remove',
      'setPosition',
      // R-048 — the per-plate live-source swap. The mock has no producers, so it
      // models the OVERRIDE half only (record + publish) and answers the same
      // contract; the wire half is integration-tested bridge-side, which is the
      // only place a REPLACE on an occupied layer can be observed at all.
      'swapLiveSource',
      // §14 (LOOKS) Stage E — the row’s look picker.
      'setActiveLook',
      // `BOOK-IN-CONTROL` — the per-row page-advance mode configuration verb.
      'setPageAdvance',
      // `TIMING-WIRE-22` (c) — the per-row pass-timing configuration verb.
      'setPassTiming',
      // `RUN-NEXT-VERSION-02` Q9 — the row's template-sound mute, the same configuration shape.
      'setSoundMuted',
      // C-015 (6.5f) — the per-plate audio intent. The mock has no producers, so it
      // models the INTENT half only (record + publish) and answers the same
      // contract; the wire assertion is integration-tested bridge-side.
      'setPlateVolume',
      'pgmPlateCrop',
      'previewPlateCrop',
      'setFramePlacements',
      'setMaskPlacements',
      // `add-multibox-audio` — the MAP door (FADER / ON-OFF / SOLO / PANIC). The mock
      // composes its own single-plate writer exactly as the bridge composes its one, so the
      // offline console cannot teach the UI a model the bridge does not have. It takes no
      // lock: the bridge's exists to keep a look switch out of the middle of a SOLO, and the
      // offline mock has neither a wire nor a reconcile to interleave with.
      'setPlateVolumes',
      // `PATCH-BX-01` B — PANIC. It takes NO arguments on either side, because the scope is the
      // LEDGER's and not the caller's; the mock scopes it from `liveLayersState()` for exactly
      // that reason, rather than from `isOnAir` (which would teach the UI a model the bridge
      // does not have — the B-070 / B-072 class).
      'silenceAllLivePlates',
      // `MULTI-CHANNEL-01` §2 C — PANIC for one channel, a new verb beside the one above.
      'silenceChannelLivePlates',
      // `MEDIA-PLATES-01` — Play/Pause and Restart on a clip of an on-air row. The mock answers
      // from its seeded clips (`CG_E2E_MEDIA_STATE`) with the bridge's refusals.
      'mediaPlateTransport',
      'removeAll',
      'clearAll',
      'stopAll',
      'snapshot',
      'onStateChanged',
      // B-108 — the rows the last restore could not bring back. The mock has no
      // bridge and so no restore; it answers the contract with the true value for
      // such a session (an empty report), which is why parity holds here.
      'onRestoreSkips',
      // `single-clock-look-switch` — and its sibling, the rows a restore brought back on a
      // DIFFERENT row. Same reasoning: no restore, so an empty report is the true one.
      'onRestoreMigrations',
      // `CENTRAL-BRIDGE-01` — the report is the bridge's, dismissed there for every console. The
      // mock has nothing to dismiss and says so (`ok: false`), as the bridge does for an empty half.
      'dismissRestoreReport',
      // `B-301` — a row's error, dismissed for every console; the mock settles its own (a take
      // refused at the wire) back to `loaded`, and refuses as the bridge refuses.
      'dismissError',
    ],
    connections: [
      'config',
      'setConfig',
      // `C-024` — WHAT IS IN FORCE, as distinct from what is STORED. Declared here because the
      // mock owes an answer too: offline it reports nothing masked and no candidates, which is
      // the TRUE answer in a browser rather than a stand-in, and a mock that invented either
      // would teach test mode a surface air does not have.
      'templateServe',
      'health',
      'failover',
      'onHealthChanged',
      'onConfigChanged',
    ],
    layers: [
      'orphans',
      'clear',
      'onOrphansChanged',
      'ownedOccupancy',
      'onOwnedOccupancyChanged',
      // `B-292` — a layer of ours cleared outside CG Control. Offline: honestly never.
      'clearedOutside',
      'onClearedOutsideChanged',
    ],
    /*
      B-225 — the playout server stopped carrying what this console put on air. Listed here
      for the reason this guard exists at all: the SPA's notice is developed and E2E'd against
      the offline mock, where a notice can never be raised, so a `restore` that existed on one
      backend and not the other would go unnoticed until the plant.
    */
    emptiedAir: ['notice', 'restore', 'dismiss', 'onNoticeChanged'],
    // C-016 — the programme return. The mock has no relay: `feedUrl` is `null`, nothing is watched.
    pgmReturn: ['feedUrl', 'audioUrl', 'status', 'onStatusChanged', 'topology'],
    livePreview: ['start', 'status', 'stop', 'url'],
    sourcePreviews: ['audioLevels', 'mediaOpen', 'mediaClose', 'ndiTargets', 'pvw', 'thumbnails'],
    playlistGain: ['get', 'set', 'setLayoutMutePolicy', 'mixerAction'],
    // R-028 part B — `fixedLayers` was MISSING from this guard (recorded as a
    // part-A seam): `tests/**` is not typechecked, so the mapped type above
    // never caught the omission and any mock↔bridge divergence in the fixed
    // surface shipped silently. Both layer groups are covered now, and
    // `playoutLayers` especially: it is a SAFETY surface, and a mock that
    // cleared where the bridge refuses would teach test mode a more dangerous
    // model than air.
    // `clearLayer` is the BANK-SCOPED clear, and it belongs in this guard for the
    // same reason `playoutLayers.clear` does: it is a SAFETY surface. It asserts
    // "I may clear this layer without knowing what is on it", so a mock that
    // cleared where the bridge refuses — or vice versa — would teach test mode a
    // different guard from the one air enforces.
    fixedLayers: [
      'config',
      'setConfig',
      // `MULTI-CHANNEL-01` — every declared bank, the plural door, and its push.
      'banks',
      'setBanks',
      'onBanksChanged',
      'load',
      'clearLayer',
      'state',
      'onConfigChanged',
      'onStateChanged',
    ],
    playoutLayers: ['state', 'clear', 'onStateChanged'],
    // B-145 (2.8) — the bridge-owned Live Source ledger. READ-ONLY by design: the
    // verbs that reach a seated layer are item-scoped and already on `stack`, and
    // `layers.clear` refuses a live-source coordinate by name. A `clear` appearing
    // here later would be that refusal being re-opened from a different surface.
    /*
      `B-247` — `onPlateReleased` carries the bridge's own sentence for a plate the look
      reconcile let go. Listed here for this guard's founding reason: the mock CANNOT fire it
      (no reconcile offline), so it is exactly the kind of method that could exist on one
      backend and not the other and go unnoticed until the plant — which is what happened to
      the emitter behind it for the whole life of `multibox-layout-switch`.
    */
    // `MEDIA-PLATES-01` — and each seated clip's transport state, pulled and pushed.
    liveLayers: ['state', 'onStateChanged', 'onPlateReleased', 'mediaState', 'onMediaStateChanged'],
    lock: ['engage', 'release', 'state', 'onStateChanged'],
    // R-028 (o1) — `onChanged`: the bridge-owned catalogue push.
    // `RELEASE-091-01` §1 — `page` is PVW's page: the live one asks the bridge first and
    // falls back to its `LibraryStore` only when the bridge cannot be reached; the mock answers
    // `unreachable` (it retains no rendered page), so the rehearsal panel shows its one-line
    // reason. It replaced R-022's `html`, a read of this browser's copy alone.
    // `CONSOLE-POLISH-01` (`B-300`) — `onActed`: who changed the catalogue.
    templates: [
      'get',
      'list',
      'thumbnail',
      'putThumbnail',
      'import',
      'remove',
      'onChanged',
      'onActed',
      'page',
      // `PAGE-REBUILD-01` (`C-034`) — keep the verified package, read it back, the plan, a rebuild.
      'putSource',
      'source',
      'rebuildPlan',
      'rebuild',
    ],
    /*
      🔴 `OPERATOR-NAME-SWEEP-01` — **`operatorName` / `setOperatorName` LEFT THIS LIST, and
      this guard is the reason the removal is safe.**

      They were here because the self-declared console label was browser-local in BOTH
      backends, so test mode recorded the same actor as a live one. Identity is proven now
      (`C-037`/`C-038`), the label is retired, and the members are gone from the contract.

      ⚠ This list is asserted with `toEqual` in BOTH directions against the mock AND the live
      bridge, so it could not be bypassed: leaving the two names here after the contract lost
      them is red, and so is dropping a member that still exists. The guard is UPDATED as a
      consumer, which is the only correct way to move a census.
    */
    // `FIELD-FIXES-01` G — and the log-folder door the native menu held until it was removed.
    // `CENTRAL-BRIDGE-01` §1 A — CG Bridge's logs are downloaded now; the folder is on another machine.
    // `CONSOLE-POLISH-01` (`R-083`) — `page` and `onAppended`: the Log a page at a time, and live.
    audit: ['recent', 'page', 'count', 'onAppended', 'health', 'canDownloadLogs', 'downloadLogs'],
    update: ['request', 'state', 'cancel', 'onStateChanged'],
    /**
     * R-022 — REHEARSE belongs in this guard for exactly the reason
     * `playoutLayers.clear` and `fixedLayers.clearLayer` do: it is a SAFETY
     * surface. It carries the PLAY-to-air interlock, and a mock that let a take
     * through where the bridge refuses would teach test mode a more dangerous
     * model than air — which is the specific mistake this guard exists to catch.
     */
    rehearse: ['state', 'enter', 'exit', 'onStateChanged'],
    /**
     * R-030 — likewise a safety surface, less obviously. A wrong raster mis-places
     * EVERY graphic on the channel, and `set` carries an on-air refusal (changing
     * the raster re-scales what is live). A mock that accepted where the bridge
     * refuses would let the UI be built against the wrong gate.
     */
    channelSettings: ['get', 'set', 'onChanged'],
    // `R-062` gap 2 — the channel-discovery call. The mock answers as an auth-OFF bridge does:
    // the bank and settings, no catalogue names and no `permitted`.
    stationChannels: ['list', 'onChanged'],
  },
};

const GROUP_NAMES = Object.keys(BRIDGE_SURFACE.groups) as readonly BridgeGroupName[];

function hasMethod(target: object, name: string): boolean {
  return typeof (Reflect.get(target, name) as unknown) === 'function';
}

/** An emitter is anything the bridge can `.subscribe()` to (its only publish contract). */
function hasEmitter(target: object, name: string): boolean {
  const value = Reflect.get(target, name) as unknown;
  return typeof value === 'object' && value !== null && hasMethod(value, 'subscribe');
}

/** Function-valued keys of an object, own + inherited (sorted, for set comparison). */
function methodKeys(target: object): string[] {
  const keys = new Set<string>();
  for (
    let cursor: object | null = target;
    cursor !== null && cursor !== Object.prototype;
    cursor = Reflect.getPrototypeOf(cursor)
  ) {
    for (const key of Object.getOwnPropertyNames(cursor)) {
      if (key === 'constructor') continue;
      const descriptor = Object.getOwnPropertyDescriptor(cursor, key);
      if (typeof descriptor?.value === 'function') keys.add(key);
    }
  }
  return [...keys].sort();
}

/** Loopback config for a NEVER-STARTED `CasparRuntime` — the ctor is pure (no I/O). */
function offlineConnection(): ConnectionConfig {
  return {
    servers: { A: { host: '127.0.0.1', amcpPort: 5250, oscPort: 6251 } },
    strategy: 'mirror-sync',
    autoFailoverEnabled: false,
  };
}

/** A socket that never opens: `WebSocketRuntime` only needs to be SHAPED, not live. */
function inertSocket(): WebSocketLike {
  return {
    readyState: 0,
    send: () => undefined,
    close: () => undefined,
    addEventListener: () => undefined,
  };
}

let live: WebSocketRuntime | null = null;

afterEach(() => {
  live?.dispose();
  live = null;
});

it('the mock implements every backing method + emitter the bridge routes (B-070)', () => {
  const real = new CasparRuntime(offlineConnection());
  const mock = new MockRuntime();

  // Anchor the list to reality first: a name the real runtime does NOT have means
  // this guard has drifted into fiction and proves nothing about the mock.
  expect(BACKING_METHODS.filter((name) => !hasMethod(CasparRuntime.prototype, name))).toEqual([]);
  expect(BACKING_EMITTERS.filter((name) => !hasEmitter(real, name))).toEqual([]);

  // The real assertion: the mock backs the SAME surface the bridge routes to.
  expect(BACKING_METHODS.filter((name) => !hasMethod(mock, name))).toEqual([]);
  expect(BACKING_EMITTERS.filter((name) => !hasEmitter(mock, name))).toEqual([]);
});

it('keeps window controls unavailable without a browser document or a shell', () => {
  live = new WebSocketRuntime('ws://127.0.0.1:1/parity-never-connects', {
    createWebSocket: () => inertSocket(),
  });
  const mock = createMockBridge();
  expect(mock.floatingPanels).toBeNull();
  expect(live.floatingPanels).toBeNull();
  expect(mock.windowFullscreen).toBeNull();
  expect(live.windowFullscreen).toBeNull();
});

it('both bridges expose the required RuntimeBridge methods and the live one can query source presence', () => {
  live = new WebSocketRuntime('ws://127.0.0.1:1/parity-never-connects', {
    createWebSocket: () => inertSocket(),
  });
  const mock: RuntimeBridge = createMockBridge();
  const real: RuntimeBridge = live;

  for (const name of BRIDGE_SURFACE.methods) {
    expect(hasMethod(real, name)).toBe(true);
    expect(hasMethod(mock, name)).toBe(true);
  }

  // Source presence is a negotiated network read. The offline bridge has no
  // independent engine catalogues and does not advertise this capability.
  for (const group of GROUP_NAMES) {
    const declared = [...(BRIDGE_SURFACE.groups[group] as readonly string[])].sort();
    const liveDeclared = group === 'sources' ? [...declared, 'presence'].sort() : declared;
    expect({ group, methods: methodKeys(mock[group]) }).toEqual({ group, methods: declared });
    expect({ group, methods: methodKeys(real[group]) }).toEqual({ group, methods: liveDeclared });
  }
});

it('refuses to stage preview framing in Test mode', async () => {
  const mock = createMockBridge();
  await expect(
    mock.stack.previewPlateCrop({
      itemId: 'item-ticker',
      edit: { token: 'a'.repeat(64), focus: { x: 0.25, y: 0.5 } },
    }),
  ).resolves.toEqual({
    ok: false,
    targets: [],
    message: 'Preview framing is practice-only in Test mode.',
  });
});

it('keeps native media preview explicitly unsupported in Test mode', async () => {
  const mock = createMockBridge();
  await expect(
    mock.sourcePreviews.mediaOpen?.({ channel: 1, sourceId: 'media-preview-parity' }),
  ).resolves.toEqual({ state: 'unsupported' });
  await expect(
    mock.sourcePreviews.mediaClose?.({ previewId: 'aa1a5755-c7b7-44a3-9ad0-260259ad4ead' }),
  ).resolves.toEqual({ closed: false });
});

it('the mock publishes the applied position override in StackItemState (B-072)', () => {
  const mock = new MockRuntime();
  const published: (readonly StackItemState[])[] = [];
  mock.stackChanged.subscribe((snapshot) => published.push(snapshot));

  const itemId = 'item-parity';
  const position: Position = { anchor: 'bottom-left', offset: { x: 120, y: -40 } };
  mock.load(itemId, 'irib-news', {});
  expect(mock.setPosition(itemId, position)).toEqual({ ok: true });

  // The read-back the real bridge does in `#published()`: the override the operator
  // applied comes back on the ITEM STATE — both channels (snapshot and the
  // state-changed publish), because the picker reads what is actually on air.
  const snapshot = mock.stackSnapshot();
  const latest = published.at(-1) ?? [];
  expect(snapshot.find((i) => i.itemId === itemId)?.position).toEqual(position);
  expect(latest.find((i) => i.itemId === itemId)?.position).toEqual(position);

  // ABSENT (not null/empty) for an item with no override — the consumer falls back
  // to the template's manifest default, exactly as the bridge's contract says.
  expect(snapshot.find((i) => i.itemId === 'item-ticker')?.position).toBeUndefined();

  // And the whole published state still satisfies the shared contract.
  for (const item of snapshot) expect(() => StackItemStateSchema.parse(item)).not.toThrow();
});
