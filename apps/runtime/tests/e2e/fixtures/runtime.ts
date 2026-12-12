import { test as base, expect, type FileChooser, type Locator, type Page } from '@playwright/test';
import {
  aggregateCompositionFields,
  compositionClosure,
  migrateGlobalFieldsToCompositions,
  type AssetEntry,
  type DynamicField,
  type FontReference,
  type Manifest,
  type Scene,
} from '@cg/shared-schema';
import { requiredBankFor, type TemplateInfo } from '@cg/shared-ipc';
import { STARTER_TEMPLATES } from '@cg/starter-templates';
import type { FloatingPanelId } from '../../../src/shared/floating-panels.js';
import { pack, sha256Hex } from '@cg/vcg-format';

/**
 * Runtime E2E fixtures (R-001) — the Runtime's first Playwright harness.
 *
 * `RuntimeApp` is a page object wrapping the operator UI's common actions as
 * stable, documented methods (new specs COMPOSE these instead of rewriting
 * selectors). Selectors prefer accessible roles/labels. Every test boots through
 * the `app` fixture, which arms `window.CG_E2E` before app JS so the mock bridge
 * starts deterministically.
 */
/**
 * The first EMPTY row of the seeded bank. The bank's first four rows hold the four
 * documented display cases (html / non-html producer / empty / unknown) and must keep
 * them; everything from here up is seeded empty for the suite to load onto.
 *
 * ⚠ `LAYER-BANDS-16` — these are the SEED's rows, and the seed follows
 * `DEFAULT_FIXED_BANK_START`, which moved 70 → 80 when the template band was re-cut. They
 * are still written out rather than derived because a Playwright fixture reads best with
 * the number the operator would see in the table; what keeps them honest is that clicking
 * a row that does not exist fails loudly (the picker never opens), which is exactly how
 * this was caught — a green `pnpm gate` says nothing about a row that is not there.
 */
const FIRST_LOADABLE_LAYER = 84;

/**
 * The row `openTemplatePicker` uses when the caller does not name one.
 *
 * §6 — the picker is reached through a row's `LOAD`, and a row that already holds
 * something shows REMOVE instead. So a probe row that specs also load onto would
 * silently stop working partway through a spec. This one is seeded empty and
 * `#nextLayer` never reaches it. (The same constraint held before, when the entry
 * point was a context menu item disabled on a filled row.)
 */
const TEMPLATE_PROBE_LAYER = 95;

/**
 * 🔴 `B-201` — THE FIRST LOADABLE **BED** ROW, and why the suite needs one at all.
 *
 * `single-clock-look-switch` split the bank: a package that DECLARES live plates is a
 * graphics bed and may only be loaded onto a bed row (the BED band, 50–59 since
 * `LAYER-BANDS-16`); the picker disables `Load` on an operator row and the bridge refuses it
 * as `wrong-bank`. Eleven specs were written before that rule existed and load plate-bearing
 * packages, so they need the other half of the bank.
 *
 * The bed rows are seeded empty and all ticked by `MockRuntime.seedFixedBank`, so the whole
 * band is loadable — see that function for why the mock deviates from the two-row default.
 */
const FIRST_LOADABLE_BED_LAYER = 50;
const LAST_LOADABLE_BED_LAYER = 59;

/** Use the HTML file input for imports that Playwright drives with a FileChooser. */
export async function openVcgFileChooser(page: Page, picker: Locator): Promise<FileChooser> {
  // The template Reload specs supply their own durable handles to exercise the other path.
  await page.evaluate(() => {
    Object.defineProperty(window, 'showOpenFilePicker', { value: undefined, configurable: true });
  });
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    picker.getByRole('button', { name: 'Import a .vcg' }).first().click(),
  ]);
  return chooser;
}

export function bookPagesDialog(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Manage pages', exact: true });
}

export async function openBookPageChooser(
  page: Page,
  inspector: Locator,
  item: 'Pictures…' | 'Folder…',
  book?: string,
): Promise<FileChooser> {
  const name = book === undefined ? /^Manage pages of / : `Manage pages of ${book}`;
  await inspector.getByRole('button', { name }).click();
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    bookPagesDialog(page)
      .getByRole('button', { name: `Replace with ${item.toLowerCase()}`, exact: true })
      .click(),
  ]);
  return chooser;
}

export class RuntimeApp {
  constructor(readonly page: Page) {}

  /**
   * The next row `importVcg` / `loadTemplate` will take when no layer is named.
   *
   * R-028 part B — a load now BINDS a specific row, and the gate refuses a row
   * that is not observably empty (an unbound row can still be carrying a live
   * graphic). So a fixed default layer would work exactly once per spec: the
   * second import would find the row occupied, its LOAD relabelled REMOVE, and
   * hang waiting for a file chooser that never opens. Handing out a fresh row
   * each time models what an operator does — they load onto the next free
   * layer — and keeps multi-import specs honest.
   */
  #nextLayer = FIRST_LOADABLE_LAYER;

  /** Take the next free OPERATOR row, refusing to encroach on the picker probe row. */
  #takeLayer(): number {
    const layer = this.#nextLayer++;
    if (layer >= TEMPLATE_PROBE_LAYER) {
      throw new Error(
        `E2E fixture ran out of loadable rows (reached ${String(layer)}). Widen the seeded bank in MockRuntime.seedFixedBank.`,
      );
    }
    return layer;
  }

  /** `B-201` — the bed half's counterpart to `#nextLayer`. */
  #nextBedLayer = FIRST_LOADABLE_BED_LAYER;

  /** Take the next free BED row. */
  #takeBedLayer(): number {
    const layer = this.#nextBedLayer++;
    if (layer > LAST_LOADABLE_BED_LAYER) {
      throw new Error(
        `E2E fixture ran out of loadable BED rows (reached ${String(layer)}). Widen the bed half in MockRuntime.seedFixedBank.`,
      );
    }
    return layer;
  }

  /**
   * 🔴 `B-201` — WHICH HALF OF THE BANK THIS PACKAGE MAY BE LOADED ONTO.
   *
   * Read through `requiredBankFor`, **the same predicate the picker disables its `Load`
   * button on and the bridge refuses `wrong-bank` on** — never a local "does the name look
   * like a plate template?" rule. A second derivation here would be a fixture that can
   * disagree with the product about where a package belongs, and it would disagree SILENTLY:
   * the failure is a 30-second click timeout on a disabled button, which reads as a hang.
   *
   * The carrier is fetched from the registry rather than assumed, because that is what the
   * picker itself reads.
   */
  async #bankFor(templateId: string): Promise<'low' | 'high'> {
    const liveSources = await this.page.evaluate(async (id) => {
      const w = window as unknown as {
        cg: {
          templates: {
            get: (req: { templateId: string }) => Promise<{ liveSources?: unknown } | null>;
          };
        };
      };
      return (await w.cg.templates.get({ templateId: id }))?.liveSources ?? null;
    }, templateId);
    return requiredBankFor({
      liveSources: (liveSources ?? undefined) as TemplateInfo['liveSources'],
    });
  }

  /**
   * Load the app at  and wait until the operator surface is shown.
   *
   * R-028 part B — the boot signal WAS the Library's Import button; the Library
   * panel is deleted, so it is now the Layers region, which is the surface every
   * spec actually drives.
   */
  async goto(): Promise<void> {
    await this.page.goto('/');
    await expect(this.layers).toBeVisible();
  }

  // ── regions ───────────────────────────────────────────────────────────────
  /**
   * R-028 part B — THE operator surface: one Layers list (it replaced the
   * Library, Stack and Fixed-Layers panels).
   */
  get layers(): Locator {
    return this.page.getByRole('region', { name: 'Layers' });
  }
  /**
   * The console's own tab strip.
   *
   * 🔴 SCOPED, and that is the point rather than tidiness. The owner sentence-cased the three
   * tabs (2026-09-12) and Station setup's rail has a tab called `Layers` too — the CASING was
   * what kept the two apart for a page-wide `getByRole('tab')`, and it is gone. Addressing the
   * strip by its own accessible name is a match that cannot go ambiguous when a dialog opens.
   */
  get layerTabs(): Locator {
    return this.page.getByRole('tablist', { name: 'Layer surfaces' });
  }
  /** The playout tab's panel (the reserved layers another system owns). */
  get playoutTab(): Locator {
    return this.layerTabs.getByRole('tab', { name: /^station layers/i });
  }
  /**
   * B-145 (2.8) — the LIVE PLATES tab: the layers the BRIDGE seated for a
   * template’s Live Source plates. A THIRD ownership class, beside our own rows
   * and the station’s.
   */
  get liveSourcesTab(): Locator {
    return this.layerTabs.getByRole('tab', { name: /^live plates/i });
  }
  /** One seated live-source row, anchored on its stable coordinate attribute. */
  liveSourceRow(coordinate: string): Locator {
    return this.layers.locator(`[data-live-layer="${coordinate}"]`);
  }
  get inspector(): Locator {
    return this.page.getByRole('complementary', { name: 'Inspector' });
  }

  /**
   * 🔴 `STATION-CHROME-02` §1 — **OPEN STATION SETUP AT A SECTION, THROUGH THE ONE DOOR.**
   *
   * Six specs used to press a `SOURCES` button on the status bar. That button is gone: the
   * owner's decision is one entry point, so every one of them now opens SETTINGS and presses
   * the rail tab — which is also what the operator does, so the specs got MORE faithful
   * rather than less by losing their shortcut.
   *
   * It is one method for the same reason `setTemplateDefault` is: six copies of "click, then
   * click the tab" is six edits the next change to the rail would cost.
   */
  async openStationSetupAt(tab: string): Promise<void> {
    await this.page.getByRole('button', { name: 'Open Station setup', exact: true }).click();
    const setup = this.page.getByRole('dialog', { name: 'Station setup' });
    await expect(setup).toBeVisible();
    await setup
      .getByRole('tablist', { name: 'Station setup sections' })
      .getByRole('tab', { name: new RegExp(`^${tab}`) })
      .click();
  }

  /**
   * Dismiss Station setup.
   *
   * ⭐ `B-240` — THERE IS NOW EXACTLY ONE WAY, which is why this no longer has to say which
   * it means. The footer used to carry a `Close` on three tabs and a `Cancel` on a fourth,
   * beside the primitive's ✕ — three answers to one job — so this helper had to disambiguate
   * with a regex. Dismissal is dialog-level now: the ✕, Escape and the backdrop, and nothing
   * in any section's footer.
   *
   * ⚠ It presses the ✕ WITHOUT answering a question, so it is for specs that have left no
   * unapplied draft behind. A tab holding one now asks before dropping it — deliberately, and
   * `setupFooterVocabulary.dom.test.ts` is where that is driven.
   */
  async closeStationSetup(): Promise<void> {
    /*
      ⚠ `SETTINGS-MATCH-02` — `exact: true`. `B-240`'s amendment put a `Close` back in the
      footer of the panes with nothing to commit (named `Close Station setup`, so the two can
      be told apart); this helper means the PRIMITIVE's ✕, which every tab has. Without the
      flag the locator matches both and fails strict mode on three of five tabs.
    */
    await this.page
      .getByRole('dialog', { name: 'Station setup' })
      .getByRole('button', { name: 'Close', exact: true })
      .click();
  }

  /**
   * 🔴 `PLAYOUT-SOURCES-01` §2.A — **CHOOSE IN A SOURCE PICKER**, the one control every binding
   * site uses. See {@link chooseSource}; this is the page-object spelling of it.
   */
  async chooseSource(field: Locator, pick: SourcePick): Promise<void> {
    await chooseSource(this.page, field, pick);
  }
  /**
   * R-028 — the fixed-layers panel WAS its own region; it is now the Layers
   * list itself. Kept as an alias so specs that reason about "the panel with
   * the declared rows" read the same.
   */
  get fixedPanel(): Locator {
    return this.layers;
  }
  /**
   * The layer row for `layer`, anchored on its stable `data-layer` attribute —
   * the layer NUMBER is the row's identity (aliases are display text and not
   * unique, and a row outlives every item loaded onto it).
   */
  fixedRow(layer: number): Locator {
    return this.layers.locator(`[data-layer="${String(layer)}"]`);
  }
  /** Alias — the R-028 name for the same thing. */
  layerRow(layer: number): Locator {
    return this.fixedRow(layer);
  }
  /**
   * A row's STATE cell — the icon + word that carries what is on the layer.
   *
   * Two things are asserted through it. Its TEXT is the glanceable label (`ON AIR`,
   * `READY`, `EMPTY`, `UNKNOWN`, `OCCUPIED`), always visible. Its `title` is the
   * long form, and always includes CasparCG's own report of the layer verbatim —
   * which is where a spec should read occupancy from, because the visible
   * "Description" COLUMN is the first thing the table drops as the panel narrows,
   * so a text assertion on it only holds at the widest density.
   */
  layerState(layer: number): Locator {
    return this.layerRow(layer).locator('[data-row-state]');
  }
  /**
   * WHERE THE REAL CasparCG LAYER NUMBER LIVES on the row, now that it has no column.
   *
   * The owner took it off the row (it is in the Inspector), and what made that safe is
   * the mitigation this reads: the ROW carries it in its own `title` and accessible
   * name, so it stays one hover or one keyboard focus away at every density. A spec
   * asserting the operator can still find the layer number should assert THIS —
   * matching visible text would be matching a column that no longer exists, and a bare
   * "70" would in any case collide with the row's `#`.
   */
  async layerNumberReachableOn(layer: number): Promise<{ title: string; ariaLabel: string }> {
    const row = this.layerRow(layer);
    return {
      title: (await row.getAttribute('title')) ?? '',
      ariaLabel: (await row.getAttribute('aria-label')) ?? '',
    };
  }
  /**
   * A command / import ERROR, surfaced as the shared command TOAST (page-level, `role="alert"`
   * named "Command error"). Import/library errors moved from an inline Library message to this
   * toast, so it is addressed on the PAGE by name — not scoped to the Library nav, and never
   * confused with the connection banner (also an alert, differently named).
   */
  get error(): Locator {
    /*
      🔴 `CONSOLE-LOOK-06` DELTA R — REPOINTED, and the repoint is load-bearing. Refusals left
      the transient toast for the persistent `RefusalBanner`, so the accessible name this used
      to match ("Command error") no longer exists. Both callers assert `toHaveCount(0)` — a
      locator that matches nothing passes those FOREVER, which is the vacuous-green shape this
      repo has filed before. It addresses the real surface now.
    */
    return this.page.locator('[data-refusal]');
  }

  /** A command / import SUCCESS toast (page-level, `role="alert"` named "Command success"). */
  get success(): Locator {
    /*
      CONSOLE-LOOK-06 DELTA R — role STATUS, not ALERT. The two feedback surfaces split:
      a confirmation is announced POLITELY (status) and a refusal ASSERTIVELY (alert, on the
      persistent banner). This accessor followed the toast.
    */
    return this.page.getByRole('status', { name: 'Command success' });
  }

  // ── actions ───────────────────────────────────────────────────────────────

  /**
   * R-028 — import a `.vcg` and load it onto a row, as the operator now performs it.
   *
   * 🔴 `RUNTIME-REPAIR-05` — THIS IS TWO STEPS, BECAUSE THE PRODUCT IS. Importing REGISTERS a
   * package and binds no row, and the new template lands selected on the list, one press from
   * the load. `UI-POLISH-01` D retired the separate Import dialog, so `Import a .vcg` opens the
   * OS chooser itself. This drives LOAD → `Import a .vcg` → the file chooser → `Load onto <row>`.
   *
   * ⚠ THE SECOND PRESS IS NOT CEREMONY, AND A HELPER THAT SKIPPED IT WOULD HIDE THE ONE
   * THING THIS SESSION CHANGED. Nine specs call this to get a bound row; if it committed the
   * load by calling the bridge directly they would all still pass with the commit control
   * broken. It presses what the operator presses.
   *
   * With no `layer`, takes the next free one (see `#nextLayer`) and returns it.
   */
  async importVcg(filename: string, bytes: Uint8Array, layer?: number): Promise<number> {
    const target = layer ?? this.#takeLayer();
    const before = await this.templateCount();
    await this.layerRow(target).getByRole('button', { name: 'LOAD' }).click();
    await expect(this.templatePicker).toBeVisible();
    const chooser = await openVcgFileChooser(this.page, this.templatePicker);
    await chooser.setFiles({
      name: filename,
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(bytes),
    });
    // Handing over the file only STARTS the chain — verify, register, then the
    // exact-slot load. Returning here would hand the spec a row that is not yet
    // bound and a library that does not yet list the template, so every caller
    // would need its own wait. Settle on either real outcome: the registry grew
    // (imported), or the command toast reported a refusal. Read from the
    // registry rather than a toast alone, because a toast left over from an
    // earlier action in the same spec would satisfy a naive wait instantly.
    /*
      🔴 `RUNTIME-REPAIR-05` — THE REFUSAL MOVED, SO THE WAIT HAD TO. It used to settle on
      "the registry grew, or the command TOAST said something"; the picker now pins its
      own refusal (the A9 rule — a toast raised under a modal backdrop is a refusal nobody
      reads), so the toast never fires for this path and the poll waited out its timeout on a
      correctly-refused package. Same two real outcomes, read where they now appear.
    */
    await expect
      .poll(
        async () =>
          (await this.templateCount()) > before ||
          (await this.page.locator('[data-modal-message]').count()) > 0 ||
          (await this.error.count()) > 0,
      )
      .toBe(true);

    /*
      The import is over and NOTHING is loaded — that is the new invariant. If the package
      registered, the Templates list has it selected, so the load is the commit control's
      press. If it was REFUSED the registry did not grow and the
      caller is asserting the refusal, so there is nothing to commit and the dialog is left as
      it is for them to read.
    */
    if ((await this.templateCount()) > before) {
      const commit = this.page.locator('[data-template-commit]');
      await expect(commit).toBeEnabled();
      await commit.click();
      await expect(this.templatePicker).toHaveCount(0);
    }
    return target;
  }

  /** The template picker dialog — the only template list left (R-005 lives here too). */
  get templatePicker(): Locator {
    return this.page.getByRole('dialog');
  }

  /**
   * Open the TEMPLATE PICKER from a row's `LOAD`.
   *
   * §6 — re-pointed, not deleted. Its subject survives; only its entry point
   * moved: the picker used to open from a context-menu item called LOAD FROM
   * LIBRARY, which named a panel R-028 had already deleted. This dialog is still
   * the only template list the product has, so every "what does this browser
   * hold?" assertion is made here.
   */
  async openTemplatePicker(layer = TEMPLATE_PROBE_LAYER): Promise<void> {
    await this.layerRow(layer).getByRole('button', { name: 'LOAD' }).click();
    await expect(this.templatePicker).toBeVisible();
  }

  /** Dismiss the picker without loading anything (resolves the pick as `null`). */
  async closeTemplatePicker(): Promise<void> {
    // `UI-POLISH-01` C retired `Manage` and its `Back to selection`: the picker has one view
    // again, and its footer's `Cancel` is always there.
    await this.templatePicker.getByRole('button', { name: 'Cancel' }).click();
    await expect(this.templatePicker).toHaveCount(0);
  }

  /**
   * How many templates the LIBRARY holds.
   *
   * Read from the REGISTRY rather than by counting rows in the picker. The
   * Library panel is gone, so the picker is the only list — and it is a modal:
   * a before/after count would have to open and close it around the very action
   * under test, which both perturbs the thing being measured and asserts
   * something weaker than intended ("the dialog listed it" rather than "it is
   * registered"). Specs still cover the picker's own listing through
   * `loadTemplate`, which finds a template there by id and loads it.
   */
  templateCount(): Promise<number> {
    return this.page.evaluate(async () => {
      const w = window as unknown as { cg: { templates: { list: () => Promise<unknown[]> } } };
      return (await w.cg.templates.list()).length;
    });
  }

  /**
   * A template's row INSIDE the open picker, anchored on its stable id (the
   * visible label is file-derived and not unique). The picker must already be
   * open.
   */
  templateRow(templateId: string): Locator {
    return this.templatePicker.locator(`[data-template-id="${templateId}"]`);
  }

  /**
   * Load an ALREADY-IMPORTED template onto a row, via the row's `LOAD` and the
   * picker it opens.
   *
   * ⚠ `B-201` — with no explicit `layer` this takes the next free row **of the half this
   * package belongs on** (`#bankFor`), not simply the next operator row. That is what an
   * operator does: a graphics bed goes on a bed row because the picker offers it nowhere
   * else. A caller that names a `layer` is trusted and gets it unchanged — a spec asserting
   * the REFUSAL needs to be able to aim at the wrong half deliberately.
   */
  async loadTemplate(templateId: string, layer?: number): Promise<number> {
    const target =
      layer ??
      ((await this.#bankFor(templateId)) === 'low' ? this.#takeBedLayer() : this.#takeLayer());
    await this.openTemplatePicker(target);
    /*
      🔴 `RUNTIME-REPAIR-05` — SELECT, THEN COMMIT. The row's press used to BE the load;
      the owner reversed that on 2026-09-09. Every spec that loads a template comes through
      here, so this is the one place the two-step flow is spelled — and it presses the real
      controls rather than short-circuiting to the bridge, so a broken commit fails them all.
    */
    await this.templateRow(templateId)
      .getByRole('button', { name: /^Select / })
      .click();
    const commit = this.page.locator('[data-template-commit]');
    await expect(commit, 'the selected template can go onto this row').toBeEnabled();
    await commit.click();
    await expect(this.templatePicker).toHaveCount(0);
    return target;
  }

  /** How many templates the OPEN picker lists (one "Select …" button each). */
  loadButtons(): Locator {
    return this.templatePicker.getByRole('button', { name: /^Select / });
  }

  /**
   * The stack row(s) for `templateId`.
   *
   * R-004 — the row no longer PRINTS its `templateId`: a UUID is not an operator-facing
   * label. The id remains the row's stable ANCHOR (labels are not unique — two templates may
   * legitimately share one), carried as a data attribute. Specs that used to find a row by
   * filtering on the id as visible TEXT compose this instead.
   *
   * Several rows can share a `templateId` (the same template loaded twice), so callers that
   * need exactly one still pick — conventionally `.last()`, the most recently loaded.
   */
  stackRow(templateId: string): Locator {
    return this.layers.locator(`[data-template-id="${templateId}"]`);
  }

  /**
   * Select the stack row for `templateId` (so the Inspector shows its fields).
   *
   * Clicks the row's LABEL BODY, never the row ROOT. Playwright clicks an element's geometric
   * CENTRE, and the row is a `[badge] [1fr body] [auto actions]` grid — so the root's centre
   * lands wherever the columns happen to fall. The actions column calls `stopPropagation()`
   * (button clicks must not also select the row), so a centre landing there selects NOTHING;
   * land a few pixels further and it presses PLAY.
   *
   * That is exactly what broke CI: on Windows/system-Chrome the centre cleared the actions
   * column by 19px and every local run passed, while on CI's Linux/bundled-Chromium the wider
   * buttons dragged the column left across the centre — so the row never selected, the
   * Inspector stayed empty, and all 8 row-selecting specs failed deterministically. The body
   * is the row's one guaranteed non-interactive region; clicking it bubbles to the row's own
   * handler exactly as an operator's click does.
   */
  async selectStackRow(templateId: string): Promise<void> {
    await this.#selectRow(this.stackRow(templateId).first());
  }

  /** R-028 — select a row by its LAYER, which is the row identity now. */
  async selectLayerRow(layer: number): Promise<void> {
    await this.#selectRow(this.layerRow(layer));
  }

  async toggleLayerRow(layer: number): Promise<void> {
    await this.layerRow(layer).locator('[data-row-body]').click();
  }

  async #selectRow(row: Locator): Promise<void> {
    if ((await row.getAttribute('aria-pressed')) === 'true') return;
    await row.locator('[data-row-body]').click();
  }

  /**
   * 🔴 `MONITORS-01` — BRING THE MONITOR STRIP UP. The console boots with it FOLDED AWAY
   * (`DEFAULT_MONITORS_SHOWN`; `design.md` §19), because neither box was confidence monitoring: PGM was then an empty placeholder for `C-016` (since built as the Playout's return, still off by default) and PVW is a local
   * browser render of the rehearsing rows (`R-022` — nothing reaches CasparCG).
   *
   * Every spec whose subject is INSIDE the strip — the rehearsal frames, the PVW stage, the
   * strip's own divider — calls this first. It lives on the fixture rather than in each
   * spec so the boot state is stated in ONE place: when this default moves again, the specs
   * that merely need the strip present do not each have to be found and edited.
   *
   * IDEMPOTENT, and it ASSERTS rather than assuming: a helper that only clicked would leave
   * every caller starting from an unknown state if the toggle's name ever changed.
   */
  async showMonitors(): Promise<void> {
    const show = this.page.getByRole('button', { name: 'Show monitors' });
    if (await show.count()) await show.first().click();
    await expect(this.page.getByRole('button', { name: 'Hide monitors' })).toBeVisible();
    await expect(this.page.locator('[data-monitor-strip]')).toHaveCount(1);
  }

  /** Open a replacement picker in the book's Manage pages dialog. */
  chooseBookPages(item: 'Pictures…' | 'Folder…', book?: string): Promise<FileChooser> {
    return openBookPageChooser(this.page, this.inspector, item, book);
  }

  /** Put the page manager's edits in the Inspector's draft. */
  async stageBookPages(): Promise<void> {
    await bookPagesDialog(this.page).getByRole('button', { name: 'Done', exact: true }).click();
  }

  /** R-003 — apply the selected item's staged edits via the Inspector's Update. */
  async applyEdits(): Promise<void> {
    await this.inspector.getByRole('button', { name: 'Apply staged edits' }).click();
  }

  /**
   * 🔴 `SOURCE-DEFAULTS-20` — **SET ONE OF THE SELECTED TEMPLATE'S SOURCE DEFAULTS.**
   *
   * The per-plate selects used to sit inline in the Inspector's LIVE PLATES section; they are
   * in a dialog a link in the section head opens, and it commits with its own button rather
   * than riding the row's Update. That is three steps where it used to be one, so it lives
   * HERE rather than being spelled out in each spec — when the door moves again, the specs
   * that merely need a default set do not each have to be found and edited.
   *
   * ⚠ The link is in `PLATE INPUTS` for a template that declares looks and in `LIVE PLATES`
   * for one that does not, which is why this does NOT scope to either section: it asks the
   * Inspector for the one door, wherever that template put it.
   */
  async setTemplateDefault(plateId: string, source: string | SourcePick): Promise<void> {
    await this.inspector.locator('[data-open-template-defaults]').click();
    const dialog = this.page.getByRole('dialog', { name: 'Source defaults' });
    await expect(dialog).toBeVisible();
    // `PLAYOUT-SOURCES-01` — the select became the source picker; a bare name is an INPUT's.
    await chooseSource(
      this.page,
      dialog.locator(`[data-defaults-select="${plateId}"]`),
      typeof source === 'string' ? { input: source } : source,
    );
    await dialog.locator('[data-defaults-save]').click();
    // The dialog closes on acceptance; a refusal keeps it open with the reason on it, so this
    // also asserts the commit was ACCEPTED rather than leaving a spec to continue past one.
    await expect(dialog).toHaveCount(0);
  }

  /** R-003 — discard the selected item's staged edits. */
  async discardEdits(): Promise<void> {
    await this.inspector.getByRole('button', { name: 'Discard staged edits' }).click();
  }

  /** Count `stack.update` dispatches from now on (proves apply actually sends). */
  async installUpdateSpy(): Promise<void> {
    await this.page.evaluate(() => {
      const w = window as unknown as {
        __updateCount: number;
        cg: { stack: { update: (req: unknown) => Promise<{ accepted: boolean }> } };
      };
      w.__updateCount = 0;
      const orig = w.cg.stack.update.bind(w.cg.stack);
      w.cg.stack.update = (req: unknown) => {
        w.__updateCount += 1;
        return orig(req);
      };
    });
  }

  /** The number of `stack.update` calls since `installUpdateSpy`. */
  updateCount(): Promise<number> {
    return this.page.evaluate(() => (window as unknown as { __updateCount: number }).__updateCount);
  }
}

/**
 * A minimal schema-valid Scene with one labelled field — small enough to keep
 * the fixture readable, complete enough to verify + unpack + surface a field in
 * the Inspector. Mirrors `@cg/vcg-format`'s test fixture (a Persian lower-third).
 */
function fixtureScene(anchorDescription?: string): Scene {
  return {
    schemaVersion: 1,
    id: 'scene-e2e-1',
    name: 'e2e-lower-third',
    templateType: 'lower-third',
    resolution: { width: 1920, height: 1080 },
    frameRate: 50,
    safeAreas: { title: 10, action: 5 },
    frameRange: { in: 0, out: 50 },
    editorBackdrop: 'transparent',
    layers: [
      {
        id: 'layer-1',
        name: 'Text',
        visible: true,
        locked: false,
        blendMode: 'normal',
        children: [
          {
            id: 'el-name',
            name: 'anchor',
            type: 'text',
            transform: {
              position: { x: 100, y: 800 },
              size: { w: 800, h: 80 },
              scale: { x: 1, y: 1 },
              rotation: 0,
              anchor: { x: 0, y: 0 },
            },
            opacity: 1,
            visible: true,
            locked: false,
            zIndex: 0,
            text: '{{anchor}}',
            font: {
              family: 'Vazirmatn',
              weight: 700,
              style: 'normal',
              size: 48,
              lineHeight: 1.4,
              letterSpacing: 0,
            },
            color: '#FFFFFF',
            align: 'start',
            direction: 'rtl',
            fitMode: 'autosize',
            overflow: 'ellipsis',
          },
          // D-110 — a path element with a MORPH track. The runtime app's built
          // bundle bakes the scene schema in at build time; carrying the newest
          // animatable track in the E2E fixture means a stale/missed schema
          // rebuild fails the import E2E loudly (the owner-reported 2026-07-11
          // gap: a Designer path-morph .vcg was rejected by a runtime instance
          // built before the schema gained the `path` track).
          {
            id: 'el-morph',
            name: 'Morph',
            type: 'path',
            transform: {
              position: { x: 200, y: 200 },
              size: { w: 100, h: 80 },
              scale: { x: 1, y: 1 },
              rotation: 0,
              anchor: { x: 0, y: 0 },
            },
            opacity: 1,
            visible: true,
            locked: false,
            zIndex: 1,
            closed: true,
            points: [
              { id: 'a', x: 0, y: 0, smooth: false },
              { id: 'b', x: 100, y: 0, smooth: false },
              { id: 'c', x: 100, y: 80, smooth: false },
            ],
            fill: { kind: 'solid', color: '#22C55E' },
            stroke: { width: 2, color: '#101010' },
            animation: {
              tracks: {
                path: {
                  keyframes: [
                    {
                      id: 'k1',
                      frame: 0,
                      value: {
                        kind: 'path',
                        points: [
                          { id: 'a', x: 0, y: 0, smooth: false },
                          { id: 'b', x: 100, y: 0, smooth: false },
                          { id: 'c', x: 100, y: 80, smooth: false },
                        ],
                      },
                      easing: 'ease-in-out',
                    },
                    {
                      id: 'k2',
                      frame: 40,
                      value: {
                        kind: 'path',
                        points: [
                          { id: 'a', x: 0, y: 20, smooth: false },
                          { id: 'b', x: 160, y: 0, smooth: true, out: { x: 20, y: 10 } },
                          { id: 'c', x: 60, y: 80, smooth: false },
                        ],
                      },
                      easing: 'linear',
                    },
                  ],
                },
              },
            },
          },
        ],
      },
    ],
    fields: [
      {
        id: 'anchor',
        label: 'Anchor name',
        ...(anchorDescription !== undefined && { description: anchorDescription }),
        required: true,
        type: 'text',
        default: 'سارا نادری',
        direction: 'rtl',
      },
    ],
    bindings: [
      {
        fieldId: 'anchor',
        target: { kind: 'text', elementId: 'el-name', placeholder: '{{anchor}}' },
      },
    ],
    fonts: [
      {
        family: 'Vazirmatn',
        weights: [400, 500, 700],
        styles: ['normal'],
        source: 'bundled',
        bundledPath: 'fonts/Vazirmatn-Variable.woff2',
      },
    ],
    metadata: {
      createdAt: '2026-06-29T00:00:00.000Z',
      updatedAt: '2026-06-29T00:00:00.000Z',
    },
  };
}

/** Build a valid, verifiable `.vcg` whose registered template id is `templateId`. */
export async function buildValidVcg(
  templateId = 'tpl-e2e-1',
  thumbnail?: Uint8Array,
  anchorDescription?: string,
): Promise<Uint8Array> {
  const scene = fixtureScene(anchorDescription);
  const fontDeps: readonly FontReference[] = scene.fonts;
  const assetIndex: readonly AssetEntry[] = [];
  const manifestExtras = {
    id: templateId,
    name: 'e2e-lower-third',
    authoring: {
      designerVersion: '0.0.0',
      createdAt: '2026-06-29T00:00:00.000Z',
      exportedAt: '2026-06-29T00:01:00.000Z',
    },
    compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
    fontDeps,
    assetIndex,
  } satisfies Pick<Manifest, 'id' | 'name' | 'authoring' | 'compatibility'> & {
    fontDeps: readonly FontReference[];
    assetIndex: readonly AssetEntry[];
  };
  return pack({
    scene,
    manifestExtras,
    indexHtml: '<!doctype html><html><body>placeholder</body></html>',
    cgJs: '/* placeholder template runtime */',
    cgCss: '/* placeholder template styles */',
    ...(thumbnail !== undefined && { thumbnails: new Map([['thumbnails/320.png', thumbnail]]) }),
  });
}

/** A top-level image field exposing both authored choices and a Windows upload. */
export async function buildImageFieldVcg(
  templateId = 'tpl-e2e-image-field',
  choiceCount = 1,
): Promise<Uint8Array> {
  const scene = fixtureScene();
  const layer = scene.layers[0];
  if (layer === undefined) throw new Error('fixture scene has no layer');
  const picture = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
  const picturePath = `assets/image/${sha256Hex(picture)}.png`;
  const choices = Array.from({ length: choiceCount }, (_, index) => ({
    assetId: index === 0 ? 'img-default' : `img-choice-${String(index + 1)}`,
    label: index === 0 ? 'default.png' : `choice-${String(index + 1)}.png`,
    source: 'project' as const,
  }));
  layer.children = [
    {
      id: 'el-image',
      name: 'Image',
      type: 'image',
      transform: {
        position: { x: 200, y: 200 },
        size: { w: 320, h: 320 },
        scale: { x: 1, y: 1 },
        rotation: 0,
        anchor: { x: 0.5, y: 0.5 },
      },
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 1,
      assetId: 'img-default',
      source: 'project',
      fit: 'contain',
      preserveAspect: true,
    },
  ];
  scene.fields = [
    {
      id: 'img',
      label: 'img',
      required: false,
      type: 'image',
      accept: ['png', 'svg'],
      inputMode: 'choices-and-upload',
      defaultAssetId: 'img-default',
      assetOptions: choices,
    },
  ];
  scene.bindings = [{ fieldId: 'img', target: { kind: 'image', elementId: 'el-image' } }];
  return pack({
    scene,
    manifestExtras: {
      id: templateId,
      name: 'e2e-image-field',
      authoring: {
        designerVersion: '0.0.0',
        createdAt: '2026-11-07T00:00:00.000Z',
        exportedAt: '2026-11-07T00:01:00.000Z',
      },
      compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
      fontDeps: scene.fonts,
      assetIndex: choices.map((choice) => ({
        id: choice.assetId,
        path: picturePath,
        filename: choice.label,
        kind: 'image',
        bytes: picture.byteLength,
        sha256: sha256Hex(picture),
        mime: 'image/png',
      })),
    },
    indexHtml: `<!doctype html><html><body><script>CG.createRuntime(scene, { assetUrls: ${JSON.stringify(
      Object.fromEntries(
        choices.map((choice) => [
          choice.assetId,
          `data:image/png;base64,${Buffer.from(picture).toString('base64')}`,
        ]),
      ),
    )} });</script></body></html>`,
    cgJs: '/* placeholder template runtime */',
    cgCss: '/* placeholder template styles */',
    assets: new Map([[picturePath, picture]]),
  });
}

/**
 * B-040 — a verifiable `.vcg` that also carries a ticker-style `list` Data key
 * (`_tickerTexts`) with structured Persian items, so the operator Inspector must
 * render an items editor (not "[object Object]").
 */
export async function buildListFieldVcg(templateId = 'tpl-e2e-list'): Promise<Uint8Array> {
  const scene = fixtureScene();
  const layer = scene.layers[0];
  if (layer === undefined) throw new Error('fixture scene has no layer');
  layer.children = [
    ...layer.children,
    {
      id: 'el-ticker',
      name: 'Ticker',
      type: 'ticker',
      transform: {
        position: { x: 100, y: 900 },
        size: { w: 1200, h: 72 },
        scale: { x: 1, y: 1 },
        rotation: 0,
        anchor: { x: 0, y: 0 },
      },
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 2,
      font: {
        family: 'Vazirmatn',
        weight: 500,
        style: 'normal',
        size: 36,
        lineHeight: 1.4,
        letterSpacing: 0,
      },
      color: '#FFFFFF',
      direction: 'rtl',
      verticalAlign: 'middle',
      speed: 120,
      repeat: 'infinite',
      cycleBoundary: 'seamless',
      gap: 48,
      separator: ' • ',
      items: [
        { id: 'i1', text: 'سلام دنیا' },
        { id: 'i2', text: 'اخبار فوری' },
      ],
    },
  ];
  scene.fields = [
    ...scene.fields,
    {
      id: '_tickerTexts',
      label: 'Ticker items',
      required: false,
      type: 'list',
      default: [
        { id: 'i1', text: 'سلام دنیا' },
        { id: 'i2', text: 'اخبار فوری' },
      ],
    },
  ];
  // CG Control intentionally exposes only fields that drive a render target. Keep
  // this fixture representative of a real ticker instead of relying on an orphaned
  // authoring field that the operator form now correctly omits.
  scene.bindings = [
    ...scene.bindings,
    { fieldId: '_tickerTexts', target: { kind: 'ticker-items', elementId: 'el-ticker' } },
  ];
  const fontDeps: readonly FontReference[] = scene.fonts;
  const assetIndex: readonly AssetEntry[] = [];
  const manifestExtras = {
    id: templateId,
    name: 'e2e-lower-third-list',
    authoring: {
      designerVersion: '0.0.0',
      createdAt: '2026-06-29T00:00:00.000Z',
      exportedAt: '2026-06-29T00:01:00.000Z',
    },
    compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
    fontDeps,
    assetIndex,
  } satisfies Pick<Manifest, 'id' | 'name' | 'authoring' | 'compatibility'> & {
    fontDeps: readonly FontReference[];
    assetIndex: readonly AssetEntry[];
  };
  return pack({
    scene,
    manifestExtras,
    indexHtml: '<!doctype html><html><body>placeholder</body></html>',
    cgJs: '/* placeholder template runtime */',
    cgCss: '/* placeholder template styles */',
  });
}

/**
 * R-102 — a verifiable template whose list starts from an authored, replaceable Bridge file.
 * The E2E patches the mock's text-source read at the browser seam, so the real Inspector/modal
 * path is exercised without granting a machine-local file handle to the test runner.
 */
export async function buildFileSourceVcg(
  templateId = 'tpl-e2e-file-source',
  options: { lockFile?: boolean; clearFile?: boolean } = {},
): Promise<Uint8Array> {
  const scene = fixtureScene();
  const layer = scene.layers[0];
  if (layer === undefined) throw new Error('fixture scene has no layer');
  layer.children = [
    ...layer.children,
    {
      id: 'el-headlines',
      name: 'Headlines',
      type: 'ticker',
      transform: {
        position: { x: 100, y: 900 },
        size: { w: 1200, h: 72 },
        scale: { x: 1, y: 1 },
        rotation: 0,
        anchor: { x: 0, y: 0 },
      },
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 2,
      font: {
        family: 'Vazirmatn',
        weight: 500,
        style: 'normal',
        size: 36,
        lineHeight: 1.4,
        letterSpacing: 0,
      },
      color: '#FFFFFF',
      direction: 'ltr',
      verticalAlign: 'middle',
      speed: 120,
      repeat: 'infinite',
      cycleBoundary: 'seamless',
      gap: 48,
      separator: ' • ',
      items: [{ id: 'fallback-1', text: 'Fallback headline' }],
      digits: 'persian',
    },
  ];
  scene.fields = [
    ...scene.fields,
    {
      id: 'headlines',
      label: 'Newsroom headlines',
      required: false,
      type: 'list',
      default: [{ id: 'fallback-1', text: 'Fallback headline' }],
      fileSource: {
        inputMode: 'file-only',
        delimiter: '|',
        ...(options.clearFile === true
          ? {}
          : {
              bridgePath: 'headlines.txt',
              ...(options.lockFile === true ? { lockFile: true as const } : {}),
            }),
      },
    },
  ];
  scene.bindings = [
    ...scene.bindings,
    { fieldId: 'headlines', target: { kind: 'ticker-items', elementId: 'el-headlines' } },
  ];
  const fontDeps: readonly FontReference[] = scene.fonts;
  const assetIndex: readonly AssetEntry[] = [];
  const manifestExtras = {
    id: templateId,
    name: 'e2e-file-source',
    authoring: {
      designerVersion: '0.0.0',
      createdAt: '2026-10-27T00:00:00.000Z',
      exportedAt: '2026-10-27T00:01:00.000Z',
    },
    compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
    fontDeps,
    assetIndex,
  } satisfies Pick<Manifest, 'id' | 'name' | 'authoring' | 'compatibility'> & {
    fontDeps: readonly FontReference[];
    assetIndex: readonly AssetEntry[];
  };
  return pack({
    scene,
    manifestExtras,
    indexHtml: '<!doctype html><html><body>placeholder</body></html>',
    cgJs: '/* placeholder template runtime */',
    cgCss: '/* placeholder template styles */',
  });
}

/** A real, tiny WAV: 0.1 s of 8 kHz mono 16-bit silence. */
function silentWav(): Uint8Array {
  const samples = 800;
  const data = samples * 2;
  const buf = Buffer.alloc(44 + data);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + data, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(8000, 24);
  buf.writeUInt32LE(16000, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(data, 40);
  return new Uint8Array(buf);
}

/**
 * `RUN-NEXT-VERSION-02` Q9 — a verifiable `.vcg` whose template MAKES SOUND: an audio element that
 * plays at the entrance, its WAV in the package — so CG Control's import marks it `hasSound`.
 */
export async function buildSoundVcg(templateId = 'tpl-e2e-sound'): Promise<Uint8Array> {
  const scene = fixtureScene();
  const layer = scene.layers[0];
  if (layer === undefined) throw new Error('fixture scene has no layer');
  const wav = silentWav();
  const sha256 = sha256Hex(wav);
  const assetPath = `assets/audio/${sha256}.wav`;
  layer.children = [
    ...layer.children,
    {
      id: 'el-sound',
      name: 'Chime',
      type: 'audio',
      transform: {
        position: { x: 0, y: 0 },
        size: { w: 10, h: 10 },
        scale: { x: 1, y: 1 },
        rotation: 0,
        anchor: { x: 0, y: 0 },
      },
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 3,
      assetId: 'snd-1',
      durationMs: 100,
      start: { at: 'entrance' },
      volumeDb: 0,
    },
  ];
  return pack({
    scene,
    manifestExtras: {
      id: templateId,
      name: 'e2e-sound',
      authoring: {
        designerVersion: '0.0.0',
        createdAt: '2026-10-16T00:00:00.000Z',
        exportedAt: '2026-10-16T00:01:00.000Z',
      },
      compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
      fontDeps: scene.fonts,
      assetIndex: [
        {
          id: 'snd-1',
          path: assetPath,
          kind: 'audio',
          bytes: wav.byteLength,
          sha256,
          mime: 'audio/wav',
        },
      ],
    },
    indexHtml: '<!doctype html><html><body>placeholder</body></html>',
    cgJs: '/* placeholder template runtime */',
    cgCss: '/* placeholder template styles */',
    assets: new Map([[assetPath, wav]]),
  });
}

/**
 * `RUN-NEXT-VERSION-02` Q4 — a verifiable `.vcg` with a REPEATER of at most `maxItems` rows, driven by
 * the list field `rows` (two rows by default), each row a child composition with a `name` text.
 */
export async function buildRepeaterVcg(
  templateId = 'tpl-e2e-repeater',
  maxItems = 2,
  withPictures = false,
  options: {
    authoredFile?: string;
    rowNames?: readonly [string, string];
    lockedName?: boolean;
    lockedIcon?: boolean;
  } = {},
): Promise<Uint8Array> {
  const scene = fixtureScene();
  const layer = scene.layers[0];
  if (layer === undefined) throw new Error('fixture scene has no layer');
  const box = {
    position: { x: 0, y: 0 },
    size: { w: 600, h: 300 },
    scale: { x: 1, y: 1 },
    rotation: 0,
    anchor: { x: 0, y: 0 },
  };
  layer.children = [
    ...layer.children,
    {
      id: 'rep',
      name: 'Rows',
      type: 'repeater',
      transform: box,
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 2,
      compositionId: 'row',
      direction: 'column',
      flow: 'rtl',
      gap: 8,
      items: [],
      maxItems,
    },
  ];
  scene.fields = [
    ...scene.fields,
    {
      id: 'rows',
      label: 'Rows',
      required: false,
      type: 'list',
      default: [
        {
          id: 'r1',
          name: options.rowNames?.[0] ?? 'یک',
          ...(withPictures ? { icon: { assetId: 'img-sun' } } : {}),
        },
        {
          id: 'r2',
          name: options.rowNames?.[1] ?? 'دو',
          ...(withPictures ? { icon: { assetId: 'img-rain' } } : {}),
        },
      ],
      ...(options.authoredFile === undefined
        ? {}
        : {
            allowFileSource: true,
            fileSource: {
              bridgePath: options.authoredFile,
              inputMode: 'operator-choice' as const,
              format: 'csv' as const,
            },
          }),
    },
  ];
  scene.bindings = [
    ...scene.bindings,
    { fieldId: 'rows', target: { kind: 'repeater-items', elementId: 'rep' } },
  ];
  scene.compositions = [
    {
      id: 'row',
      name: 'Row',
      resolution: { width: 600, height: 60 },
      frameRange: { in: 0, out: 50 },
      editorBackdrop: 'transparent',
      layers: [
        {
          id: 'row-l',
          name: 'row',
          visible: true,
          locked: false,
          blendMode: 'normal',
          children: [],
        },
      ],
      fields: [
        {
          id: 'name',
          label: 'Name',
          required: false,
          type: 'text',
          default: '',
          ...(options.lockedName === true ? { operatorEditable: false as const } : {}),
        },
        ...(withPictures
          ? [
              {
                id: 'icon',
                label: 'Icon',
                required: false,
                type: 'image' as const,
                accept: ['png' as const],
                defaultAssetId: 'img-sun',
                ...(options.lockedIcon === true ? { operatorEditable: false as const } : {}),
              },
            ]
          : []),
      ],
      bindings: [],
    },
  ] as Scene['compositions'];
  const sun = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
  const rain = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 4, 5, 6]);
  const sunPath = `assets/image/${sha256Hex(sun)}.png`;
  const rainPath = `assets/image/${sha256Hex(rain)}.png`;
  return pack({
    scene,
    manifestExtras: {
      id: templateId,
      name: 'e2e-repeater',
      authoring: {
        designerVersion: '0.0.0',
        createdAt: '2026-10-16T00:00:00.000Z',
        exportedAt: '2026-10-16T00:01:00.000Z',
      },
      compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
      fontDeps: scene.fonts,
      assetIndex: withPictures
        ? [
            {
              id: 'img-sun',
              path: sunPath,
              filename: 'sunny.png',
              kind: 'image',
              bytes: sun.byteLength,
              sha256: sha256Hex(sun),
              mime: 'image/png',
            },
            {
              id: 'img-rain',
              path: rainPath,
              filename: 'rain.png',
              kind: 'image',
              bytes: rain.byteLength,
              sha256: sha256Hex(rain),
              mime: 'image/png',
            },
          ]
        : [],
    },
    indexHtml: withPictures
      ? `<!doctype html><html><body><script>CG.createRuntime(scene, { assetUrls: ${JSON.stringify({
          'img-sun': `data:image/png;base64,${Buffer.from(sun).toString('base64')}`,
          'img-rain': `data:image/png;base64,${Buffer.from(rain).toString('base64')}`,
        })} });</script></body></html>`
      : '<!doctype html><html><body>placeholder</body></html>',
    cgJs: '/* placeholder template runtime */',
    cgCss: '/* placeholder template styles */',
    ...(withPictures
      ? {
          assets: new Map([
            [sunPath, sun],
            [rainPath, rain],
          ]),
        }
      : {}),
  });
}

/** D-180 — a two-page Sequence whose one structured Repeater may be authored File only. */
export async function buildPagedRepeaterVcg(
  templateId = 'tpl-e2e-paged-repeater',
  options: {
    fileOnly?: boolean;
    pageDataFile?: string;
    allowOperatorRows?: boolean;
    lockedCity?: boolean;
  } = {},
): Promise<Uint8Array> {
  const scene = fixtureScene();
  const layer = scene.layers[0];
  if (layer === undefined) throw new Error('fixture scene has no layer');
  const transform = {
    position: { x: 0, y: 0 },
    size: { w: 1200, h: 720 },
    scale: { x: 1, y: 1 },
    rotation: 0,
    anchor: { x: 0, y: 0 },
  };
  layer.children = [
    ...layer.children,
    {
      id: 'weather-pages',
      name: 'Weather pages',
      type: 'sequence',
      transform,
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 2,
      font: {
        family: 'Vazirmatn',
        weight: 500,
        style: 'normal',
        size: 36,
        lineHeight: 1.4,
        letterSpacing: 0,
      },
      color: '#FFFFFF',
      align: 'start',
      verticalAlign: 'middle',
      direction: 'ltr',
      items: [
        {
          id: 'page-1',
          kind: 'composition',
          compositionId: 'weather-list',
          fieldValues: {
            cities: [
              { id: 'tehran', city: 'Tehran', temperature: 25, weather: 0 },
              { id: 'tabriz', city: 'Tabriz', temperature: -12, weather: 1 },
            ],
          },
        },
        {
          id: 'page-2',
          kind: 'composition',
          compositionId: 'weather-list',
          fieldValues: {
            cities: [{ id: 'shiraz', city: 'Shiraz', temperature: 22, weather: 1 }],
          },
        },
      ],
      ...(options.pageDataFile === undefined ? {} : { pageDataFile: options.pageDataFile }),
      defaultDwellMs: 5000,
      advance: 'manual',
      transitionIn: 'none',
      transitionOut: 'none',
      transitionTiming: 'simultaneous',
      transitionMs: 400,
      repeat: 'infinite',
    },
  ];
  scene.compositions = [
    {
      id: 'weather-list',
      name: 'Weather list',
      resolution: { width: 1200, height: 720 },
      frameRange: { in: 0, out: 250 },
      editorBackdrop: 'transparent',
      layers: [
        {
          id: 'weather-list-layer',
          name: 'Weather list',
          visible: true,
          locked: false,
          blendMode: 'normal',
          children: [
            {
              id: 'cities-repeater',
              name: 'Cities',
              type: 'repeater',
              transform,
              opacity: 1,
              visible: true,
              locked: false,
              zIndex: 0,
              compositionId: 'weather-card',
              direction: 'column',
              flow: 'rtl',
              gap: 8,
              maxItems: 2,
              items: [],
            },
          ],
        },
      ],
      fields: [
        {
          id: 'cities',
          label: 'Cities',
          required: false,
          type: 'list',
          default: [],
          allowFileSource: true,
          ...(options.fileOnly === true
            ? { fileSource: { inputMode: 'file-only' as const, format: 'csv' as const } }
            : options.allowOperatorRows === true
              ? {
                  fileSource: { inputMode: 'operator-choice' as const, format: 'csv' as const },
                }
              : {}),
        },
      ],
      bindings: [
        {
          fieldId: 'cities',
          target: { kind: 'repeater-items', elementId: 'cities-repeater' },
        },
      ],
    },
    {
      id: 'weather-card',
      name: 'Weather card',
      resolution: { width: 600, height: 80 },
      frameRange: { in: 0, out: 250 },
      editorBackdrop: 'transparent',
      layers: [
        {
          id: 'weather-card-layer',
          name: 'Weather card',
          visible: true,
          locked: false,
          blendMode: 'normal',
          children: [],
        },
      ],
      fields: [
        {
          id: 'city',
          label: 'City',
          required: true,
          type: 'text',
          default: '',
          ...(options.lockedCity === true ? { operatorEditable: false as const } : {}),
        },
        { id: 'temperature', label: 'Temperature', required: true, type: 'number', default: 0 },
        {
          id: 'weather',
          label: 'Weather',
          required: true,
          type: 'number',
          default: 0,
          allowedValues: [0, 1],
          allowedValueLabels: { '0': 'Rain', '1': 'Sun' },
        },
      ],
      bindings: [],
    },
  ] as Scene['compositions'];
  return pack({
    scene,
    manifestExtras: {
      id: templateId,
      name: 'e2e-paged-repeater',
      authoring: {
        designerVersion: '0.0.0',
        createdAt: '2026-11-04T00:00:00.000Z',
        exportedAt: '2026-11-04T00:01:00.000Z',
      },
      compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
      fontDeps: scene.fonts,
      assetIndex: [],
    },
    indexHtml: '<!doctype html><html><body>placeholder</body></html>',
    cgJs: '/* placeholder template runtime */',
    cgCss: '/* placeholder template styles */',
  });
}

/**
 * `R-101` — a verifiable `.vcg` whose text field `azanTime` ("Azan time") carries the Designer's
 * `Time (HH:MM)` preset as its `pattern`, bound into the fixture's text, as an azan template's is.
 */
export async function buildPatternFieldVcg(
  templateId = 'tpl-e2e-pattern',
  constraints: Partial<
    Pick<Extract<DynamicField, { type: 'text' }>, 'required' | 'minLength' | 'maxLength'>
  > = {},
): Promise<Uint8Array> {
  const scene = fixtureScene();
  const text = scene.layers[0]?.children[0];
  if (text === undefined || text.type !== 'text') throw new Error('fixture scene has no text');
  text.text = '{{anchor}} {{azanTime}}';
  scene.fields = [
    ...scene.fields,
    {
      id: 'azanTime',
      label: 'Azan time',
      required: false,
      type: 'text',
      default: '20:32',
      pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$',
      ...constraints,
    },
  ];
  scene.bindings = [
    ...scene.bindings,
    {
      fieldId: 'azanTime',
      target: { kind: 'text', elementId: 'el-name', placeholder: '{{azanTime}}' },
    },
  ];
  return pack({
    scene,
    manifestExtras: {
      id: templateId,
      name: 'e2e-azan',
      authoring: {
        designerVersion: '0.0.0',
        createdAt: '2026-10-16T00:00:00.000Z',
        exportedAt: '2026-10-16T00:01:00.000Z',
      },
      compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
      fontDeps: scene.fonts,
      assetIndex: [],
    },
    indexHtml: '<!doctype html><html><body>placeholder</body></html>',
    cgJs: '/* placeholder template runtime */',
    cgCss: '/* placeholder template styles */',
  });
}

/**
 * `R-100` — a verifiable `.vcg` carrying a BOOK: a picture sequence (manual, one pass, Cut) bound
 * to a `list` field marked as a page list (`pages`). Its own pages are empty — the operator loads
 * them. CG Control's import records it as the template's page list (`TemplateInfo.pageLists`).
 */
export async function buildBookVcg(templateId = 'tpl-e2e-book'): Promise<Uint8Array> {
  const scene = fixtureScene();
  const layer = scene.layers[0];
  if (layer === undefined) throw new Error('fixture scene has no layer');
  layer.children = [
    ...layer.children,
    {
      id: 'el-book',
      name: 'book',
      type: 'sequence',
      transform: {
        position: { x: 0, y: 0 },
        size: { w: 1920, h: 1080 },
        scale: { x: 1, y: 1 },
        rotation: 0,
        anchor: { x: 0, y: 0 },
      },
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 0,
      font: {
        family: 'Vazirmatn',
        weight: 400,
        style: 'normal',
        size: 24,
        lineHeight: 1.2,
        letterSpacing: 0,
      },
      color: '#FFFFFF',
      align: 'start',
      verticalAlign: 'middle',
      direction: 'rtl',
      items: [],
      imageFit: 'contain',
      defaultDwellMs: 5000,
      advance: 'manual',
      transitionIn: 'none',
      transitionOut: 'none',
      transitionTiming: 'simultaneous',
      transitionMs: 400,
      repeat: 1,
    },
  ];
  scene.fields = [
    ...scene.fields,
    { id: 'pages', label: 'Pages', required: false, type: 'list', default: [], pages: true },
  ];
  scene.bindings = [
    ...scene.bindings,
    { fieldId: 'pages', target: { kind: 'sequence-items', elementId: 'el-book' } },
  ];
  const fontDeps: readonly FontReference[] = scene.fonts;
  const assetIndex: readonly AssetEntry[] = [];
  return pack({
    scene,
    manifestExtras: {
      id: templateId,
      name: 'e2e-book',
      authoring: {
        designerVersion: '0.0.0',
        createdAt: '2026-10-14T00:00:00.000Z',
        exportedAt: '2026-10-14T00:01:00.000Z',
      },
      compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
      fontDeps,
      assetIndex,
    },
    indexHtml: '<!doctype html><html><body>placeholder</body></html>',
    cgJs: '/* placeholder template runtime */',
    cgCss: '/* placeholder template styles */',
  });
}

/**
 * `DELTA-RUN-NEXT-VERSION-01-C` — a verifiable `.vcg` carrying a COUNTDOWN whose date-and-time target
 * the operator sets: a `clock` (countdown, `datetime` target, After zero `count-past`) aimed by a
 * `clock-target` binding at a text field `targetTime`, whose default — the author's target — is
 * `authorTarget`. CG Control's import marks the field `countdown` from that binding.
 */
export async function buildCountdownVcg(
  templateId = 'tpl-e2e-countdown',
  authorTarget = '2020-01-01T12:00:00+03:30',
  precision?: 'hour' | 'minute',
): Promise<Uint8Array> {
  const scene = fixtureScene();
  const layer = scene.layers[0];
  if (layer === undefined) throw new Error('fixture scene has no layer');
  layer.children = [
    ...layer.children,
    {
      id: 'el-countdown',
      name: 'countdown',
      type: 'clock',
      transform: {
        position: { x: 100, y: 100 },
        size: { w: 400, h: 80 },
        scale: { x: 1, y: 1 },
        rotation: 0,
        anchor: { x: 0, y: 0 },
      },
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 1,
      font: {
        family: 'Vazirmatn',
        weight: 700,
        style: 'normal',
        size: 48,
        lineHeight: 1.2,
        letterSpacing: 0,
      },
      color: '#FFFFFF',
      align: 'center',
      verticalAlign: 'middle',
      mode: 'countdown',
      format: 'HH:mm:ss',
      digits: 'persian',
      target: { kind: 'datetime', iso: authorTarget },
      ...(precision === undefined ? {} : { targetPrecision: precision }),
      afterZero: 'count-past',
    },
  ];
  scene.fields = [
    ...scene.fields,
    {
      id: 'targetTime',
      label: 'Target time',
      required: false,
      type: 'text',
      default: authorTarget,
    },
  ];
  scene.bindings = [
    ...scene.bindings,
    { fieldId: 'targetTime', target: { kind: 'clock-target', elementId: 'el-countdown' } },
  ];
  const fontDeps: readonly FontReference[] = scene.fonts;
  const assetIndex: readonly AssetEntry[] = [];
  return pack({
    scene,
    manifestExtras: {
      id: templateId,
      name: 'e2e-countdown',
      authoring: {
        designerVersion: '0.0.0',
        createdAt: '2026-10-15T00:00:00.000Z',
        exportedAt: '2026-10-15T00:01:00.000Z',
      },
      compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
      fontDeps,
      assetIndex,
    },
    indexHtml: '<!doctype html><html><body>placeholder</body></html>',
    cgJs: '/* placeholder template runtime */',
    cgCss: '/* placeholder template styles */',
  });
}

/**
 * R-003 — a verifiable `.vcg` that adds a `number` dynamic field (`fontSize`)
 * alongside the text `anchor`, so the number control's staged multi-digit typing
 * can be exercised (a remount-on-keystroke would drop focus and lose digits).
 */
export async function buildNumberFieldVcg(
  templateId = 'tpl-e2e-number',
  constraints: Partial<
    Pick<Extract<DynamicField, { type: 'number' }>, 'required' | 'min' | 'max'>
  > = {},
): Promise<Uint8Array> {
  const scene = fixtureScene();
  scene.fields = [
    ...scene.fields,
    {
      id: 'fontSize',
      label: 'Font size',
      required: false,
      type: 'number',
      default: 5,
      step: 1,
      ...constraints,
    },
  ];
  scene.bindings = [
    ...scene.bindings,
    { fieldId: 'fontSize', target: { kind: 'transform', elementId: 'el-name', property: 'x' } },
  ];
  const fontDeps: readonly FontReference[] = scene.fonts;
  const assetIndex: readonly AssetEntry[] = [];
  const manifestExtras = {
    id: templateId,
    name: 'e2e-lower-third-number',
    authoring: {
      designerVersion: '0.0.0',
      createdAt: '2026-06-29T00:00:00.000Z',
      exportedAt: '2026-06-29T00:01:00.000Z',
    },
    compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
    fontDeps,
    assetIndex,
  } satisfies Pick<Manifest, 'id' | 'name' | 'authoring' | 'compatibility'> & {
    fontDeps: readonly FontReference[];
    assetIndex: readonly AssetEntry[];
  };
  return pack({
    scene,
    manifestExtras,
    indexHtml: '<!doctype html><html><body>placeholder</body></html>',
    cgJs: '/* placeholder template runtime */',
    cgCss: '/* placeholder template styles */',
  });
}

/**
 * R-011 — a verifiable `.vcg` whose scene carries a manifest default on-air
 * position, so the Inspector's position picker must seed from it.
 */
export async function buildPositionedVcg(templateId = 'tpl-e2e-pos'): Promise<Uint8Array> {
  const scene = fixtureScene();
  scene.defaultPosition = { anchor: 'bottom-right', offset: { x: -10, y: -20 } };
  const fontDeps: readonly FontReference[] = scene.fonts;
  const assetIndex: readonly AssetEntry[] = [];
  const manifestExtras = {
    id: templateId,
    name: 'e2e-positioned',
    authoring: {
      designerVersion: '0.0.0',
      createdAt: '2026-06-29T00:00:00.000Z',
      exportedAt: '2026-06-29T00:01:00.000Z',
    },
    compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
    fontDeps,
    assetIndex,
  } satisfies Pick<Manifest, 'id' | 'name' | 'authoring' | 'compatibility'> & {
    fontDeps: readonly FontReference[];
    assetIndex: readonly AssetEntry[];
  };
  return pack({
    scene,
    manifestExtras,
    indexHtml: '<!doctype html><html><body>placeholder</body></html>',
    cgJs: '/* placeholder template runtime */',
    cgCss: '/* placeholder template styles */',
  });
}

/**
 * 🔴 `TIMING-WIRE-22 · DELTA B4` — a `.vcg` whose scene LOOPS, so the Inspector's Timing section
 * renders its controls rather than only its two facts.
 *
 * `loop-cycle` on the ROOT is what `templateTimingOf` reads since `DELTA B1` (an exported
 * template's root IS the composition the designer chose), and `repeat`/`delayMs` give the
 * section something to state as INHERITED — which is the case the owner's note is about, since a
 * placeholder is what carries the inherited value.
 */
export async function buildLoopingVcg(templateId = 'tpl-e2e-loop'): Promise<Uint8Array> {
  const scene = fixtureScene();
  scene.playout = {
    mode: 'loop-cycle',
    holdSource: 'timed',
    holdMs: 3000,
    repeat: 3,
    delayMs: 2500,
  };
  scene.lifecycle = { outPoint: 40 };
  const fontDeps: readonly FontReference[] = scene.fonts;
  const assetIndex: readonly AssetEntry[] = [];
  const manifestExtras = {
    id: templateId,
    name: 'e2e-looping',
    authoring: {
      designerVersion: '0.0.0',
      createdAt: '2026-06-29T00:00:00.000Z',
      exportedAt: '2026-06-29T00:01:00.000Z',
    },
    compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
    fontDeps,
    assetIndex,
  } satisfies Pick<Manifest, 'id' | 'name' | 'authoring' | 'compatibility'> & {
    fontDeps: readonly FontReference[];
    assetIndex: readonly AssetEntry[];
  };
  return pack({
    scene,
    manifestExtras,
    indexHtml: '<!doctype html><html><body>placeholder</body></html>',
    cgJs: '/* placeholder template runtime */',
    cgCss: '/* placeholder template styles */',
  });
}

/** Bytes that are NOT a valid `.vcg` — `verify()` fails to even unpack them. */
export function buildInvalidVcg(): Uint8Array {
  return new TextEncoder().encode('this is not a .vcg archive');
}

/**
 * R-035 — TURN THE STARTUP SPLASH OFF, for every spec but its own.
 *
 * Without this each spec would pay the splash's cold-start floor (5 s) before its first
 * assertion could run, which is the most likely way a boot screen gets reverted. The
 * global is read once by the inline script in `index.html`, before any app JS: set ⇒ the
 * splash element is removed immediately and no clock is started.
 *
 * Three deliberate choices, each the alternative rejected:
 *  - an INIT-SCRIPT GLOBAL, not a URL query parameter — a query parameter is a door an
 *    operator can reach by bookmark or typo, and unguarded doors have cost this project
 *    before;
 *  - its OWN global, not an overload of `CG_E2E` — one global, one meaning;
 *  - defaulted HERE, in the harness, not in product code — so the product's default is
 *    "show the splash" and the splash's own specs opt back in simply by not using this.
 */
/**
 * 🔴 `PLAYOUT-SOURCES-01` §1.G — **THE OFFLINE CONSOLE'S PLAYOUT, AS A SPEC ARMS IT.**
 *
 * The station's sources are the Playout's now (D10 inputs, D11 media); nothing in the console
 * defines one. With auth off there is no Playout, so a spec that needs sources seeds the offline
 * mock's through `window.CG_E2E_PLAYOUT_SOURCES` — read ONCE, when the mock is built, through the
 * bridge's own parsers and its one catalogue builder. Opt in per file with
 * `test.use({ playoutSources: E2E_PLAYOUT })`; the default is no Playout at all, which is also
 * the real state of a station whose Playout has shared nothing.
 *
 * Catalogue ids are the builder's: an input `studio-1` binds as `in-studio-1`, a media item
 * `m-studio1` as `md-m-studio1`.
 */
export interface PlayoutSeed {
  readonly inputs: { readonly inputs: readonly unknown[]; readonly epoch?: string | number };
  /** Inputs a later read no longer listed — kept, `unavailable` (ADR 0010 rule 14). */
  readonly departed?: readonly unknown[];
  /** The D11 library. */
  readonly media?: readonly unknown[];
  /** Media ids already bound on this station. */
  readonly bound?: readonly string[];
  /** Bound media ids the Playout no longer offers. */
  readonly unavailable?: readonly string[];
  /** A Playout that does not answer a media search. */
  readonly down?: boolean;
}

/** One generated library clip — `Clip 001`…, in two folders, a minute or two long. */
const libraryClip = (i: number): Record<string, unknown> => {
  const n = String(i).padStart(3, '0');
  return {
    id: `m-clip-${n}`,
    name: `Clip ${n}`,
    clip: `D:/Media Library/clips/clip ${n}.mp4`,
    type: 'video',
    width: 1920,
    height: 1080,
    durationMs: 60_000 + i * 1_000,
    folder: i % 2 === 0 ? 'SPORT' : 'NEWS',
    updatedAt: `2026-09-${String(1 + (i % 26)).padStart(2, '0')}T08:00:00Z`,
  };
};

/**
 * The standard seed: the fake Playout's list (`tools/caspar-bridge/tests/support/fake-playout.ts`
 * §3) cut to what the console needs — three NDI cameras, a stream CARRYING CREDENTIALS (§1.E: its
 * URL must reach no DOM), a multicast stream, the two v1.3 routes (bindable since `ROUTE-PLATES-01`;
 * `ورودی ۴` is channel 1 only, and down), and a library of 124 video items — more than two
 * pages of 50 — with a media item named exactly `Studio 1`, a name to find through Arabic `ي`/`ك`,
 * one with Persian digits, and audio that is never offered.
 */
export const E2E_PLAYOUT: PlayoutSeed = {
  inputs: {
    epoch: 'e2e-1',
    inputs: [
      { id: 'studio-1', name: 'Studio 1', producer: { kind: 'ndi', source: 'STUDIO-PC (Cam 1)' } },
      { id: 'studio-2', name: 'Studio 2', producer: { kind: 'ndi', source: 'STUDIO-PC (Cam 2)' } },
      { id: 'studio-3', name: 'Studio 3', producer: { kind: 'ndi', source: 'STUDIO-PC (Cam 3)' } },
      {
        id: 'newscam',
        name: 'دوربین خبر',
        producer: { kind: 'stream', url: 'rtsp://cam:secret@10.0.0.21/live' },
      },
      {
        id: 'multicast',
        name: 'Multicast',
        producer: { kind: 'stream', url: 'udp://239.255.0.1:5000?reuse=1' },
      },
      {
        id: 'input-3',
        name: 'ورودی ۳',
        producer: { kind: 'route', channel: 9, layer: 12, videoMode: '1080i5000' },
        compatibleChannels: [
          { casparHost: '127.0.0.1', casparChannel: 1 },
          { casparHost: '127.0.0.1', casparChannel: 2 },
        ],
        available: true,
      },
      {
        id: 'input-4',
        name: 'ورودی ۴',
        producer: { kind: 'route', channel: 9, layer: 13 },
        compatibleChannels: [{ casparHost: '127.0.0.1', casparChannel: 1 }],
        available: false,
        reason: 'no signal',
      },
    ],
  },
  media: [
    {
      id: 'm-studio1',
      name: 'Studio 1',
      clip: 'D:/Media Library/studio one.mov',
      type: 'video',
      width: 1920,
      height: 1080,
      durationMs: 42_000,
      folder: 'STUDIO',
    },
    {
      id: 'm-kelip',
      name: 'کلیپ معرفی',
      clip: 'D:/Media Library/کلیپ معرفی.mp4',
      type: 'video',
      width: 1920,
      height: 1080,
      durationMs: 30_000,
      folder: 'PROMO',
    },
    {
      id: 'm-khabar',
      name: 'خبر ۱۴۰۵',
      clip: 'D:/Media Library/خبر ۱۴۰۵.mp4',
      type: 'video',
      width: 1920,
      height: 1080,
      durationMs: 1_059_000,
      folder: 'NEWS',
    },
    {
      id: 'm-bed',
      name: 'Bed music',
      clip: 'D:/Media Library/bed.wav',
      type: 'audio',
      durationMs: 60_000,
    },
    ...Array.from({ length: 121 }, (_, i) => libraryClip(i + 1)),
  ],
};

/**
 * Arm a Playout for every page load from now on. The `app` fixture calls it before it navigates;
 * a spec that needs the Playout to CHANGE (an input leaves) arms a second seed and reloads — init
 * scripts run in the order they were added, so the latest seed is the one the mock reads.
 */
export async function armPlayoutSources(page: Page, seed: PlayoutSeed): Promise<void> {
  await page.addInitScript((value) => {
    (window as unknown as { CG_E2E_PLAYOUT_SOURCES: unknown }).CG_E2E_PLAYOUT_SOURCES = value;
  }, seed);
}

/**
 * 🔴 `MEDIA-PLATES-01` — **THE OFFLINE CONSOLE'S CLIPS ON AIR, AS A SPEC ARMS THEM.** The mock seats
 * nothing on its own, so which plate carries a clip — the bridge's `liveLayers.media-state` — is
 * seeded (`window.CG_E2E_MEDIA_STATE`), one entry per `(templateId, plateId)`, shown for every ON-AIR
 * row of that template. `lengthMs` is what Restart rewinds to; no `remainingMs` is a server that
 * reported no time. Opt in per file with `test.use({ mediaState: [...] })`.
 */
export interface MediaStateSeed {
  readonly templateId: string;
  readonly plateId: string;
  readonly lengthMs: number;
  readonly remainingMs?: number;
  readonly paused?: boolean;
  readonly ended?: boolean;
  readonly loop?: boolean;
  /** The clip's catalogue id (`md-…`): its name for the audit, and which clip a Loop change reaches. */
  readonly sourceId?: string;
}

export async function armMediaState(page: Page, seed: readonly MediaStateSeed[]): Promise<void> {
  await page.addInitScript((value) => {
    (window as unknown as { CG_E2E_MEDIA_STATE: unknown }).CG_E2E_MEDIA_STATE = value;
  }, seed);
}

/** What to choose in a source picker: one of the call site's own choices, an input, or media. */
export type SourcePick =
  | { readonly choice: string }
  | { readonly input: string }
  | { readonly media: string; readonly search?: string };

const exactly = (text: string): RegExp =>
  new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);

/**
 * 🔴 `PLAYOUT-SOURCES-01` §2.A — **CHOOSE IN A SOURCE PICKER.** Every binding site — the template
 * defaults, a look's input, the live swap or a layout frame — opens one source dialog: the call
 * site's own choices on a row above two tabs, `Inputs` and `Media`. One helper, because the next
 * change to the panel should cost one edit, not one per spec.
 *
 * An input and a call-site choice are named EXACTLY; a media row's accessible name also carries its
 * folder and facts, so it is matched on its name element. `search` types into the Media search first
 * (a library longer than a page does not show every item at once). Waits for the dialog to close,
 * after confirming with Select.
 */
export async function chooseSource(page: Page, field: Locator, pick: SourcePick): Promise<void> {
  const panel = page.getByRole('dialog', { name: 'Choose a source' });
  const expected = 'choice' in pick ? pick.choice : 'input' in pick ? pick.input : pick.media;
  // Source discovery can publish a fresh catalog while the picker is open in test mode.
  // Retry the selection instead of letting a stale locator consume the whole timeout.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await field.click({ timeout: 2_000 });
      await expect(panel).toBeVisible({ timeout: 2_000 });
      if ('choice' in pick) {
        await panel
          .locator('[data-picker-choices]')
          .getByRole('button', { name: pick.choice, exact: true })
          .click({ timeout: 2_000 });
      } else if ('input' in pick) {
        await panel.getByRole('tab', { name: /^Inputs/ }).click({ timeout: 2_000 });
        await panel
          .getByRole('option', { name: pick.input, exact: true })
          .or(panel.getByRole('gridcell', { name: pick.input, exact: true }))
          .click({ timeout: 2_000 });
      } else {
        await panel.getByRole('tab', { name: /^Media/ }).click({ timeout: 2_000 });
        if (pick.search !== undefined) {
          await panel.locator('[data-picker-search]').fill(pick.search, { timeout: 2_000 });
        }
        await panel
          .locator('[data-picker-media]')
          .filter({ has: page.locator('.cg-picker-row__name', { hasText: exactly(pick.media) }) })
          .first()
          .click({ timeout: 2_000 });
      }
      await panel.getByRole('button', { name: 'Select', exact: true }).click({ timeout: 2_000 });
      await expect(panel).toHaveCount(0);
      await expect(field).toContainText(expected);
      return;
    } catch (cause) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(100);
      if (attempt === 2) throw cause;
    }
  }
}

/**
 * Resolve a declared CSS colour — a token reference, a hex, an `rgb()`, a `color-mix(…)` —
 * to the exact string `getComputedStyle` reports, by letting the browser do the normalising.
 * Comparing that way keeps an assertion on IDENTITY with the token rather than on a parser
 * here agreeing with Chromium's, which is what "severity and identity BY TOKEN, never by
 * hex" asks for on the test side.
 *
 * A page uses its body palette. Pass the component's locator when a modal or panel
 * overrides the token, so the probe inherits the same palette as the control.
 *
 * Lives here, and not beside its first caller, because a second local copy is how one helper
 * becomes two that disagree. `layer-table-geometry.spec.ts` had the original.
 */
export async function cssColour(scope: Page | Locator, declared: string): Promise<string> {
  const host = 'mainFrame' in scope ? scope.locator('body') : scope;
  return host.evaluate((element, value) => {
    const probe = element.ownerDocument.createElement('span');
    probe.style.backgroundColor = value;
    element.appendChild(probe);
    const out = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return out;
  }, declared);
}

/**
 * The x of a sub-range of one element's text, so character ORDER can be measured in a real engine
 * (`MODAL-CHROME-10` ADDENDUM B §2, and `B-303`). It walks the element's TEXT NODES with a `Range`, so
 * it measures where the glyphs of `needle` actually land, whatever isolate holds them.
 *
 * ⚠ It takes a LOCATOR and not a selector string: an element found by its text uses Playwright's
 * `:has-text()`, which is not a CSS selector — handing it to `querySelector` throws.
 */
export async function textRunX(
  target: Locator,
  needle: string,
): Promise<{ left: number; right: number }> {
  return target.evaluate((host, want) => {
    const walk = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const node = walk.currentNode;
      const at = (node.textContent ?? '').indexOf(want);
      if (at === -1) continue;
      const r = document.createRange();
      r.setStart(node, at);
      r.setEnd(node, at + want.length);
      const box = r.getBoundingClientRect();
      return { left: +box.left.toFixed(1), right: +box.right.toFixed(1) };
    }
    throw new Error(`the element does not contain ${want}`);
  }, needle);
}

/** Native CG Control mounts each panel in its own document, even when docked. */
export async function waitForPanelPage(main: Page, panel: FloatingPanelId): Promise<Page> {
  const url = new URL('floating-panel.html', main.url());
  url.searchParams.set('panel', panel);
  const candidates = () => main.context().pages();
  await expect.poll(() => candidates().map((page) => page.url())).toContain(url.href);
  return candidates().find((page) => page.url() === url.href)!;
}

export async function disableSplash(page: Page): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { __CG_SPLASH_DISABLED__: boolean }).__CG_SPLASH_DISABLED__ = true;
  });
}

export async function armMockRuntime(page: Page): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { CG_E2E: boolean }).CG_E2E = true;
    // R-028 — the declared bank is armed for EVERY spec now, because the
    // Layers list IS the operator surface: with no bank there are no rows,
    // so there is nowhere to load, nothing to select and nothing to drive.
    // It used to be opt-in because the fixed panel was an extra surface
    // beside the Library and the Stack; both of those are gone.
    (window as unknown as { CG_E2E_FIXED_BANK: boolean }).CG_E2E_FIXED_BANK = true;
    // B-038 Phase 3 — pin the bridge probe at a guaranteed-dead port so a real
    // caspar-bridge listening on the default 127.0.0.1:5280 can't make these
    // specs go LIVE (failover banner + real CG ADD) and flake. The library /
    // import flow exercises the offline MockRuntime deterministically.
    (window as unknown as { __CG_BRIDGE_URL__: string }).__CG_BRIDGE_URL__ = 'ws://127.0.0.1:1';
  });
}

/** The extended `test` every Runtime spec imports: provides a booted `app`. */
export const test = base.extend<{
  app: RuntimeApp;
  splashDisabled: void;
  /** `PLAYOUT-SOURCES-01` — the offline console's Playout ({@link E2E_PLAYOUT}); none by default. */
  playoutSources: PlayoutSeed | null;
  /** `MEDIA-PLATES-01` — the offline console's clips on air ({@link MediaStateSeed}); none by default. */
  mediaState: readonly MediaStateSeed[] | null;
}>({
  playoutSources: [null, { option: true }],
  mediaState: [null, { option: true }],
  /**
   * Auto, so a spec that drives the raw `page` (arming its own bridge URL and navigating
   * itself, e.g. `bridge-indicator.spec.ts`) is covered too — those never touch `app`, so
   * arming inside `app` alone would leave them paying the hold. `app` arms it as well,
   * because it navigates during its OWN setup and must not depend on fixture ordering.
   */
  splashDisabled: [
    async ({ page }, use) => {
      await disableSplash(page);
      await use();
    },
    { auto: true },
  ],
  app: async ({ page, playoutSources, mediaState }, use) => {
    await disableSplash(page);
    if (playoutSources !== null) await armPlayoutSources(page, playoutSources);
    if (mediaState !== null) await armMediaState(page, mediaState);
    await armMockRuntime(page);
    // The app no longer opens native dialogs — every confirm/prompt is an in-app modal, so
    // specs click a real button. This stays as a backstop: if a `window.confirm` ever
    // creeps back in, it is dismissed rather than hanging the run on an unanswered dialog.
    page.on('dialog', (d) => void d.dismiss());
    const app = new RuntimeApp(page);
    await app.goto();
    await use(app);
  },
});

export { expect };

/**
 * B-067 — a REAL D-119 starter packaged the way the Designer actually exports it: the
 * graphic composition nested inside a full-frame positioning composition, with the
 * authored fields living on the NESTED comp (so the entry comp's own `fields` is empty).
 *
 * This is the exact shape that used to render "No fields." in the operator Inspector.
 * Built from `@cg/starter-templates` rather than hand-rolled, so the fixture cannot drift
 * from the starters the operator actually loads.
 */
export async function buildNestedCompVcg(
  templateId = 'tpl-e2e-nested',
): Promise<{ bytes: Uint8Array; groupLabel: string; fieldId: string; fieldLabel: string }> {
  const starter = STARTER_TEMPLATES.map((s) => {
    const migrated = migrateGlobalFieldsToCompositions({ ...s.scene, layers: [] });
    const comps = migrated.compositions ?? [];
    const entryId = migrated.entryCompositionId ?? comps[0]?.id;
    const entry = comps.find((c) => c.id === entryId);
    if (entry === undefined) return null;
    const closure = compositionClosure(migrated, entry.id);
    const scoped: Scene = {
      ...migrated,
      name: entry.name,
      resolution: entry.resolution,
      frameRange: entry.frameRange,
      ...(entry.activeRange !== undefined ? { activeRange: entry.activeRange } : {}),
      ...(entry.lifecycle !== undefined ? { lifecycle: entry.lifecycle } : {}),
      ...(entry.playout !== undefined ? { playout: entry.playout } : {}),
      // P-031 — the composition's own backdrop is an EDITOR preference and never
      // travels in an exported package; the scoped scene keeps the root's
      // `editorBackdrop` from the `...migrated` spread above. (This line used to copy a
      // legacy `background` key that the schema's now-retired parse shim understood.)
      layers: entry.layers,
      fields: entry.fields ?? [],
      bindings: entry.bindings ?? [],
      compositions: comps.filter((c) => closure.has(c.id)),
    };
    const aggregate = aggregateCompositionFields(scoped, scoped);
    const group = aggregate.groups[0];
    const field = group?.aggregate.fields[0];
    if (aggregate.fields.length > 0 || group === undefined || field === undefined) return null;
    return { scoped, group, field };
  }).find((s) => s !== null);

  if (starter === null || starter === undefined) {
    throw new Error('no D-119 starter with fields exclusively in a nested composition');
  }

  const { scoped, group, field } = starter;
  const fontDeps: readonly FontReference[] = scoped.fonts;
  const assetIndex: readonly AssetEntry[] = [];
  const manifestExtras = {
    id: templateId,
    name: scoped.name,
    authoring: {
      designerVersion: '0.0.0',
      createdAt: '2026-07-13T00:00:00.000Z',
      exportedAt: '2026-07-13T00:01:00.000Z',
    },
    compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
    fontDeps,
    assetIndex,
  } satisfies Pick<Manifest, 'id' | 'name' | 'authoring' | 'compatibility'> & {
    fontDeps: readonly FontReference[];
    assetIndex: readonly AssetEntry[];
  };
  const bytes = await pack({
    scene: scoped,
    manifestExtras,
    indexHtml: '<!doctype html><html><body>placeholder</body></html>',
    cgJs: '/* placeholder template runtime */',
    cgCss: '/* placeholder template styles */',
  });
  return {
    bytes,
    groupLabel: group.label ?? group.name,
    fieldId: field.id,
    fieldLabel: field.label,
  };
}
