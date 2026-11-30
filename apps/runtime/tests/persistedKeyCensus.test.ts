import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * `STATION-SETUP-02` §4 — **ZERO PERSISTED KEYS CHANGE — the browser half, as a census.**
 *
 * Every row Station setup pulled in was already bridge-side, so the move is UI-only. That
 * is a claim, and this is its proof for the browser: every persisted key and store name the
 * Runtime's source spells — `cg.runtime.*` in the real renderer's `localStorage` and
 * `sessionStorage`, `cg-runtime:*` in the offline mock's, the IndexedDB database, the OPFS
 * workspace — is DERIVED from the tree and compared to the inventory recorded at
 * `576a72eb`, the head Station setup was built on, plus the explicitly documented
 * additions below. Station setup itself added no keys.
 *
 * ── WHY A CENSUS AND NOT A REVIEW ─────────────────────────────────────────────
 *
 * The risk is realised once already: `bridge-source-mappings.json` (`B-231`) was orphaned by
 * a rename and sat with zero readers for a month. An orphan is created SILENTLY and found by
 * accident, so the inventory has to be something that FAILS when a key appears, moves or
 * disappears — not something someone remembers to look at.
 *
 * ⚠ The two namespaces (`cg.runtime.*` real, `cg-runtime:*` mock) never meet and are not to
 * be "unified": the mock's keys stand in for files the bridge keeps on disk, the real ones
 * are per-console preferences. This census lists them apart on purpose.
 */

const srcDir = join(process.cwd(), 'src');

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    if (e.isDirectory()) return walk(full);
    return e.isFile() && /\.(ts|tsx)$/.test(e.name) ? [full] : [];
  });
}

/** Every persisted-name literal the source spells, by store. */
function inventory(): {
  realLocalStorage: string[];
  realSessionStorage: string[];
  mockLocalStorage: string[];
  indexedDb: string[];
  opfs: string[];
} {
  const found = {
    realLocalStorage: new Set<string>(),
    realSessionStorage: new Set<string>(),
    mockLocalStorage: new Set<string>(),
    indexedDb: new Set<string>(),
    opfs: new Set<string>(),
  };
  for (const file of walk(srcDir)) {
    const source = readFileSync(file, 'utf8');
    for (const m of source.matchAll(/'(cg-runtime:[A-Za-z0-9_.:-]+)'/g)) {
      found.mockLocalStorage.add(m[1] ?? '');
    }
    for (const m of source.matchAll(/'(cg\.runtime\.[A-Za-z0-9_.:-]+)'/g)) {
      const key = m[1] ?? '';
      // `testMode` is the one `cg.runtime.*` key kept in SESSION storage, by its own note.
      (source.includes('sessionStorage') ? found.realSessionStorage : found.realLocalStorage).add(
        key,
      );
    }
    for (const m of source.matchAll(/'(CG_RUNTIME_[A-Z_]+)'/g)) {
      found.realSessionStorage.add(m[1] ?? '');
    }
    for (const m of source.matchAll(/'(cg-runtime-[a-z-]+)'/g)) {
      found.indexedDb.add(m[1] ?? '');
    }
    for (const m of source.matchAll(/openOpfsWorkspace\('([^']+)'\)/g)) {
      found.opfs.add(m[1] ?? '');
    }
  }
  const sorted = (s: Set<string>): string[] => [...s].sort();
  return {
    realLocalStorage: sorted(found.realLocalStorage),
    realSessionStorage: sorted(found.realSessionStorage),
    mockLocalStorage: sorted(found.mockLocalStorage),
    indexedDb: sorted(found.indexedDb),
    opfs: sorted(found.opfs),
  };
}

/**
 * The Station setup baseline at `576a72eb`, plus reviewed additions documented inline.
 * A change to any line is a persisted-key change and needs its own migration story.
 */
const BEFORE_AND_AFTER = {
  realLocalStorage: [
    // R-128: Audit calendar is a console preference. Missing or invalid values display Gregorian.
    'cg.runtime.audit-calendar.v1',
    /*
      `DELTA-RUN-NEXT-VERSION-01-C` — NEW: the calendar THIS viewer reads dates in (`calendarChoice.ts`):
      `solar-hijri` · `gregorian` · `lunar-hijri`. A per-viewer convenience, like the shell layout:
      every stored date is ISO whatever calendar is shown. No migration is owed: ABSENT means Jalali
      (`solar-hijri`), the default, and an unreadable value reads as absent.
    */
    'cg.runtime.calendar.v1',
    /*
      🔴 `OPERATOR-NAME-SWEEP-01` — **`cg.runtime.operatorName` IS GONE, and its absence is
      recorded here rather than silently dropped.**

      It held the SELF-DECLARED console label that every control request carried as `actor`.
      Identity is proven now, so the key answers a question the Playout token answers properly
      and the sentence that qualified it had become false on screen.

      ⚠ **There is no migration and none is owed.** Nothing READS the old value any more, so a
      browser that still has the key simply keeps a string nobody asks for; it is not data the
      operator can lose, because it was never data the system trusted. A migration that deleted
      it would be a write to every console's storage to remove a value that costs nothing —
      the kind of change that can fail and cannot succeed visibly.
    */
    /*
      🔴 `R-066` — the Playout session this console holds: the access token, the opaque
      refresh token and the expiry. ONE key, per browser profile, so that "survives a reload"
      is true and so that signing out has exactly one thing to remove.

      ⚠ It is a CREDENTIAL and it is in `localStorage`, which is the trade this item makes
      deliberately: the alternative is re-typing a password after every refresh, and that is
      what gets a password written on the desk. It is per BROWSER PROFILE and not per person —
      two operators sharing a console share it, exactly as they share the chair, and the
      `sign-in` / `sign-out` audit rows are what make that legible rather than invisible.

      ⚠ Written ONLY when auth is on. A station with auth off never touches this key, which
      is what "byte-identical to today" means for the browser's storage.
    */
    /*
      🔴 `RELEASE-0114-01` A6 (`R-092`) — NEW: whether THIS viewer opened every line of the connection
      check (`Show all`, `ConnectionCheckList.tsx`), `'1'` or absent. A per-viewer preference, like the
      shell layout. No migration is owed: ABSENT means the folded check, the default, and an unreadable
      value reads as absent.
    */
    'cg.runtime.check-show-all.v1',
    /*
      `fix-persistent-failover-notice` — this console's acknowledged failover events.
      Each record binds the configured Bridge address, auth origin, A/B endpoints and
      stable operator ID to one timestamp/from/to/reason identity; retain at most 64 scopes.
      No migration is owed: ABSENT or unreadable means no event was dismissed. This is
      an acknowledgement preference only, never failover authority or station state.
    */
    'cg.runtime.failover.dismissed.v1',
    /*
      🔴 `FIELD-FIXES-01` L — the notices this console's operator dismissed about another system's
      layers inside CG's bands (`foreignNotice.ts`): per channel and strip, the `layer:producer`
      set each strip showed. A per-console preference, like the shell layout — hearing a notice is
      a fact about the person at this console, not about the station.

      ⚠ **NEW, and no migration is owed:** nothing held it before, and ABSENT means nothing was
      dismissed — every notice shows, which is the safe side. An unreadable value reads as absent.
    */
    'cg.runtime.foreign-notice.dismissed.v1',
    // R-119: per-console effect and duration. Missing or invalid values use Cut with Fade off.
    'cg.runtime.frame-transition.v1',
    // Dissolve settings are shared by the input picker and Preview on this console.
    'cg.runtime.input-transition.v1',
    // R-123: per-console interface and feedback locale choices. Missing or invalid values use English.
    'cg.runtime.language.v1',
    /*
      🔴 `PLAYOUT-FEATURES-01` E (`R-076`) — NEW: whether THIS console plays the programme's sound
      (`usePgmAudio.ts`), `{ on, volume? }`. A missing volume is 100%. A per-console preference, like the shell layout: what one operator
      hears is a fact about that chair. No migration is owed: ABSENT means OFF, the default the letter
      asks for, and an unreadable value reads as absent.
    */
    'cg.runtime.pgm-audio.v1',
    /*
      `STANDBY-BRIDGE-PAIR-01` — per-console programme-monitor presentation:
      primary/standby split and the chosen audio side. It carries no station authority and no
      server address. ABSENT keeps the primary-only view, so no migration is required.
    */
    'cg.runtime.pgm-monitor.v1',
    'cg.runtime.playoutSession',
    // Per-console preference for operator-selectable frame resizing. Absence preserves aspect.
    'cg.runtime.preview-resize.v1',
    // R-131: per-console PVW background. Only 'playlist' opts in; no migration is needed.
    'cg.runtime.pvw-playlist-background.v1',
    // R-120: this console's authored-layout Input and Preset overrides keyed by stack item id.
    // An absent or unreadable override uses the layout defaults, with no migration.
    'cg.runtime.row-effects.v1',
    // App-local shared PVW/New-layout guide profile and master visibility; absent/invalid data
    // uses hidden Auto standards/no lines. Older v1 profiles keep their data and start hidden.
    // Profiles may save/restore this display-only extension after an accepted layer-profile load.
    'cg.runtime.safe-guides.v1',
    // A per-console relative folder within the Bridge share. Absence opens the root.
    'cg.runtime.shared-template-folder.v1',
    'cg.runtime.shell-layout.v1',
    /*
      🔴 `CENTRAL-BRIDGE-01` (D8) — NEW: where THIS console finds CG Bridge — the Playout address the
      operator typed, and an admin's bridge address when CG Bridge is on a separate server
      (`stationAddress.ts`). A per-console setting, like the shell layout: which bridge a console
      connects to is a fact about that console. No migration is owed: ABSENT means the console asks
      for the Playout address, as a fresh install does.
    */
    'cg.runtime.station.v1',
  ],
  // P-078 removed the splash's cold/warm marker. Old tabs may still carry it until closed.
  realSessionStorage: ['cg.runtime.testMode'],
  mockLocalStorage: [
    /*
      `PLAYOUT-SOURCES-01` — NEW, and mock-only (the offline console): the media items this console
      bound, as the bridge keeps `bridge-bound-media.json`. No migration is owed: nothing held it
      before, and ABSENT means nothing is bound. `source-catalog` keeps its name and now carries the
      plate band only (P-031: a hand-made entry still in it is ignored, never deleted).
    */
    'cg-runtime:bound-media',
    /*
      `DELTA-RUN-NEXT-VERSION-01-C` — NEW, and mock-only (the offline console): the station's Lunar
      Hijri day adjustment, as CG Bridge keeps `calendar.json`. No migration is owed: ABSENT means 0,
      the calculation itself.
    */
    'cg-runtime:calendar',
    'cg-runtime:channel-settings',
    'cg-runtime:delimiters',
    'cg-runtime:source-assignments',
    'cg-runtime:source-catalog',
  ],
  indexedDb: [
    'cg-runtime-from-file',
    /*
      `R-108` — NEW: the original `.vcg` file handle for an imported template, keyed by channel
      and template id. The handle is a browser-local capability used only by the explicit Reload
      action; the Bridge catalogue remains authoritative. No migration is owed: ABSENT means the
      template still works but Reload is disabled until it is imported once through the chooser.
      An unavailable or unreadable database is treated the same way and never blocks Import.
    */
    'cg-runtime-template-sources',
  ],
  opfs: ['runtime'],
};

describe('§4 — the browser’s persisted keys, before and after Station setup', () => {
  it('the tree matches the exact reviewed inventory and documented additions to 576a72eb', () => {
    expect(inventory()).toEqual(BEFORE_AND_AFTER);
  });

  it('the instrument is live: every store has at least one key, so an empty match cannot pass', () => {
    const now = inventory();
    for (const [store, keys] of Object.entries(now)) {
      expect(keys.length, `${store} matched nothing — the regex has gone blind`).toBeGreaterThan(0);
    }
  });

  it('the settings home itself spells NO persisted key — it is UI over bridge state', () => {
    const dir = join(srcDir, 'renderer', 'features', 'stationSetup');
    const source = readdirSync(dir)
      .map((name) => readFileSync(join(dir, name), 'utf8'))
      .join('\n');
    expect(source).not.toMatch(/localStorage|sessionStorage|indexedDB|openOpfsWorkspace/);
  });
});
