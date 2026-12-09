// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { toMenuItems } from '../src/renderer/ui/rowAction.js';
import { layerRowActions } from '../src/renderer/features/layers/layerRowActions.js';
import { LivePlateAudioDialog } from '../src/renderer/features/layers/LivePlateAudioDialog.js';
import type { RowPlateAudio } from '../src/renderer/features/layers/plateAudio.js';
import { createControlLiveLayout } from '../src/renderer/features/liveLayouts/controlLiveLayoutCompiler.js';
import { operatorRowName } from '../src/renderer/ui/operatorNaming.js';
import { bindingFor, itemWith, rowDeps, templateWith } from './support/layerRow.js';
import { clearPortals, openDialog } from './support/dialog.js';

/**
 * C-015 phase 6 (6.5f) — **the operator surface for the RAISE half of the audio
 * rule.**
 *
 * Until this existed, every Live Source plate was permanently silent: the rule
 * creates every producer muted and says audio may be raised only by an explicit
 * recorded intent, and nothing recorded one. These assertions are about the two
 * things that make the surface usable rather than merely present — that it is
 * reachable from the ROW the operator is already looking at, and that it never
 * shows a state the bridge has not accepted.
 */

const TEMPLATE = templateWith({
  liveSources: {
    resolution: { width: 1920, height: 1080 },
    defaultPosition: { anchor: 'center', offset: { x: 0, y: 0 } },
    sources: [
      {
        elementId: 'el-1',
        sourceId: 'guest-1',
        rect: { x: 0, y: 0, width: 400, height: 225 },
        dynamic: false,
      },
      {
        elementId: 'el-2',
        sourceId: 'guest-2',
        rect: { x: 600, y: 0, width: 400, height: 225 },
        dynamic: false,
      },
    ],
  },
});

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  host = null;
  clearPortals();
  vi.restoreAllMocks();
});

/** The row named as the panel names it — through the one composition, no bank, this template. */
const NAME = operatorRowName(
  { itemId: 'item-1', templateId: 'tpl-1', slot: { channel: 1, layer: 70 } },
  null,
  new Map([[TEMPLATE.templateId, TEMPLATE]]),
);

function renderDialog(
  onApplyVolumes: (
    volumes: Record<string, number>,
  ) => Promise<{ ok: boolean; refused: readonly string[] }>,
  over: Parameters<typeof itemWith>[1] = {},
  seatedPlates: readonly RowPlateAudio[] = [],
  details: Pick<Parameters<typeof LivePlateAudioDialog>[0], 'template' | 'sourceNameOf'> = {
    template: TEMPLATE,
  },
): void {
  host = document.createElement('div');
  document.body.append(host);
  const r = createRoot(host);
  root = r;
  act(() => {
    r.render(
      createElement(LivePlateAudioDialog, {
        item: itemWith('on-air', over),
        ...details,
        name: NAME,
        seatedPlates,
        onApplyVolumes,
        onClose: () => undefined,
      }),
    );
  });
}

/** Every dialog button carrying an exact label. */
const buttonsLabelled = (label: string): HTMLButtonElement[] =>
  [...(openDialog()?.querySelectorAll('button') ?? [])].filter(
    (b) => b.textContent === label,
  ) as HTMLButtonElement[];

/**
 * Drag the slider to `percent`, WITHOUT releasing it.
 *
 * React keeps a value TRACKER on every controlled input and skips its onChange when
 * the node value is assigned directly, because as far as the tracker is concerned
 * nothing changed. Going through the prototype setter is the standard way to defeat
 * it; a bare `el.value = …` silently dispatches nothing and the assertion below
 * would then pass for the wrong reason. A range input reports through `input`.
 */
function dragSlider(el: HTMLInputElement | undefined, percent: number): void {
  if (el === undefined) return;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, String(percent));
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Release the slider.
 *
 * jsdom implements no `PointerEvent` constructor at all, so the event is built
 * with whichever constructor exists. React delegates on the native event TYPE, so
 * a plain `Event('pointerup')` reaches the same `onPointerUp` handler a real
 * release does — the fidelity gap is in the event OBJECT, not in the path.
 */
function releaseSlider(el: HTMLInputElement | undefined): void {
  const Ctor: new (type: string, init?: EventInit) => Event = globalThis.PointerEvent ?? Event;
  el?.dispatchEvent(new Ctor('pointerup', { bubbles: true }));
}

const sliders = (): HTMLInputElement[] => [
  ...(openDialog()?.querySelectorAll<HTMLInputElement>('input[type="range"]') ?? []),
];
const offButtons = (): HTMLButtonElement[] => buttonsLabelled('OFF');

describe('6.5f — the AUDIO verb is on the ROW, beside SOURCE', () => {
  it('a row whose template declares plates offers AUDIO', () => {
    const actions = layerRowActions(
      rowDeps({ binding: bindingFor(itemWith('on-air')), hasLivePlates: true }),
    );
    const audio = actions.find((a) => a.key === 'plate-audio');
    expect(audio, 'the AUDIO verb must be offered').toBeDefined();
    expect(audio?.disabled).toBe(false);
    expect(audio?.surface).toBe('menu');
    expect(toMenuItems(actions).some((i) => i.label === 'AUDIO')).toBe(true);
  });

  it('🔴 it sits BESIDE the source swap — one decision, one place', () => {
    // The owner's placement: under pressure, "which source" and "how loud" are one
    // decision. Asserted as ADJACENCY rather than as mere presence, because the
    // whole point of the decision was where it sits relative to SOURCE.
    const actions = layerRowActions(
      rowDeps({ binding: bindingFor(itemWith('on-air')), hasLivePlates: true }),
    );
    const keys = actions.map((a) => a.key);
    expect(Math.abs(keys.indexOf('plate-audio') - keys.indexOf('swap-source'))).toBe(1);
  });

  it('a template with NO live plates does not offer it at all', () => {
    const actions = layerRowActions(
      rowDeps({ binding: bindingFor(itemWith('on-air')), hasLivePlates: false }),
    );
    expect(actions.some((a) => a.key === 'plate-audio')).toBe(false);
  });

  it('it is offered on a row that is NOT yet on air — arming ahead of the take', () => {
    // The intent can be set before anything is seated; the take carries it. That is
    // what stops the operator having to chase a silent guest after the graphic is up.
    const actions = layerRowActions(
      rowDeps({ binding: bindingFor(itemWith('loaded')), hasLivePlates: true }),
    );
    expect(actions.find((a) => a.key === 'plate-audio')?.disabled).toBe(false);
  });

  it('it is refused with the playout server unreachable — raising emits a MIXER', () => {
    const actions = layerRowActions(
      rowDeps({
        binding: bindingFor(itemWith('on-air')),
        hasLivePlates: true,
        casparReach: 'unreachable',
      }),
    );
    expect(actions.find((a) => a.key === 'plate-audio')?.disabled).toBe(true);
  });
});

describe('6.5f — the dialog states the rule and commits one decision at a time', () => {
  /*
    🔴 REWRITTEN BY `PLATES-AUDIO-11` §4, NOT DELETED — and the rewrite is the record of the
    decision. It used to assert the explanatory paragraph in the BODY. §4 removed that
    paragraph and ruled that one clause in it was a SAFETY fact rather than an explanation, so
    what is pinned now is that the paragraph is gone AND that the fact survived: on the SILENT
    pill's own tooltip here, and leading the LIVE PLATES tab's ⓘ note
    (`liveSourcesPanel.dom.test.ts`). Deleting this test would have left the second half
    unguarded, which is exactly how a warning disappears in a copy edit.
  */
  it('🔴 §4 — the standing paragraph is gone, and the live-microphone fact is not', () => {
    renderDialog(() => Promise.resolve({ ok: true, refused: [] }), {}, [
      { plateId: 'guest-1', volume: undefined, held: false, coordinate: '1-10' },
    ]);
    const text = openDialog()?.textContent ?? '';
    // The body no longer carries standing prose about what the setting is.
    expect(text).not.toMatch(/survives a source swap/i);
    expect(text).not.toMatch(/per-plate setting/i);
    // …and the warning is one hover away, on the state word itself.
    const state = openDialog()?.querySelector('.cg-audio-state');
    expect(state?.textContent).toBe('Silent');
    expect(state?.getAttribute('title')).toMatch(/microphone/i);
    expect(state?.getAttribute('title')).toMatch(/starts silent/i);
  });

  it('shows one control per plate, and says which are audible — from the LEDGER, in the one vocabulary', () => {
    // `guest-1` is seated and shown; `guest-2` is seated and HELD. Audio is the one property
    // of a graphic an operator cannot SEE, so the row has to say it in words — the SAME words
    // the LIVE PLATES strip uses (`plateAudioPill`), never a local "value > 0".
    renderDialog(
      () => Promise.resolve({ ok: true, refused: [] }),
      { plateVolumes: { 'guest-1': 1 } },
      [
        { plateId: 'guest-1', volume: 1, held: false, coordinate: '1-10' },
        { plateId: 'guest-2', volume: undefined, held: true, coordinate: '1-11' },
      ],
    );
    expect(sliders()).toHaveLength(2);
    const text = openDialog()?.textContent ?? '';
    expect(text).toContain('Plate 1');
    expect(text).toContain('Plate 2');
    // 🔴 `PLATES-AUDIO-11` §3 — SENTENCE CASE, superseding `design.md` §31.4's second half.
    expect(text).toContain('Audible');
    expect(text).toContain('Hidden by look');
    expect(text).toContain('100%');
    // `R-028` — the real coordinate is in the sentence, not behind a hover.
    expect(text).toContain('on 1-10');
  });

  it('🔴 A12 — a raised plate on a row that owns NO seat reads Not seated, never Audible', () => {
    // The old dialog printed "audible on air" under any plate whose value was > 0 — on a READY
    // row a claim about air that nothing on the channel backed. The word now comes from the
    // ledger, and with no seat there is no audibility to claim.
    renderDialog(() => Promise.resolve({ ok: true, refused: [] }), {
      plateVolumes: { 'guest-1': 1 },
    });
    const states = [...(openDialog()?.querySelectorAll('[data-plate-audio-state]') ?? [])].map(
      (el) => el.getAttribute('data-plate-audio-state'),
    );
    expect(states).toEqual(['Not seated', 'Not seated']);
    expect(states).not.toContain('Audible');
    expect(openDialog()?.textContent).toContain('100%');
  });

  it('🔴 OFF commits 0 in one press — the urgent direction is one gesture', () => {
    // Dragging a slider to exactly zero under pressure is a worse gesture than
    // pressing one button, and an open microphone is the failure with seconds on it.
    const onApply = vi.fn(() => Promise.resolve({ ok: true, refused: [] }));
    renderDialog(onApply, { plateVolumes: { 'guest-1': 1 } });

    act(() => {
      offButtons()[0]?.click();
    });

    // A MAP with one entry — the same door every audio gesture goes through, so a look
    // switch cannot land between the entries of a multi-plate one.
    expect(onApply).toHaveBeenCalledWith({ 'guest-1': 0 }, true);
  });

  it('OFF stays pressable on a plate that is already silent — idempotent, never a toggle to read first', () => {
    renderDialog(() => Promise.resolve({ ok: true, refused: [] }), {
      plateVolumes: { 'guest-1': 1 },
    });
    const [first, second] = offButtons();
    expect(first?.disabled).toBe(false);
    // `guest-2` has no intent at all; OFF on it is a no-op the operator may still press.
    expect(second?.disabled).toBe(false);
  });

  it('the row is NAMED in the operator’s words, with its ids on the title (golden rule 11)', () => {
    renderDialog(() => Promise.resolve({ ok: true, refused: [] }));
    const subtitle = openDialog()?.querySelector<HTMLElement>('[data-audio-subtitle]');
    expect(subtitle?.textContent).toContain(NAME.names[0] ?? '');
    expect(subtitle?.textContent).not.toContain('item-1');
    expect(subtitle?.getAttribute('title')).toContain('item-1');
    // The reference's footer facts, in words the operator reads without hovering.
    expect(openDialog()?.textContent).toMatch(/ON = 100% · OFF = 0%/);
  });

  it('🔴 the slider commits on RELEASE, not on every drag frame', () => {
    // One AMCP command per decision rather than one per pixel.
    const onApply = vi.fn(() => Promise.resolve({ ok: true, refused: [] }));
    renderDialog(onApply);
    const slider = sliders()[0];

    act(() => {
      dragSlider(slider, 60);
    });
    expect(onApply, 'dragging must not commit').not.toHaveBeenCalled();

    act(() => {
      releaseSlider(slider);
    });
    expect(onApply).toHaveBeenCalledWith({ 'guest-1': 0.6 }, undefined);
  });

  it('🔴 an explicit 0 reads as 0%, NOT as an unset plate — zero is falsy', () => {
    // A plate the operator deliberately muted and a plate nobody has spoken about
    // both show 0%; what must not happen is the explicit 0 being dropped and the
    // control falling back to some other value.
    renderDialog(() => Promise.resolve({ ok: true, refused: [] }), {
      plateVolumes: { 'guest-1': 0, 'guest-2': 1 },
    });
    expect(sliders()[0]?.value).toBe('0');
    expect(sliders()[1]?.value).toBe('100');
  });

  it('🔴 a REFUSED change does not leave the control showing a value the bridge rejected', async () => {
    const onApply = vi.fn(() => Promise.resolve({ ok: false, refused: ['guest-1'] }));
    renderDialog(onApply);
    const slider = sliders()[0];

    await act(async () => {
      dragSlider(slider, 80);
      releaseSlider(slider);
      await Promise.resolve();
    });

    // The optimistic position is dropped and the PUBLISHED value stands. Showing a
    // level the bridge refused would be the optimistic-UI lie this project rejects
    // everywhere else — and for audio it means believing a guest is muted when
    // they are not.
    expect(sliders()[0]?.value).toBe('0');
    // ⚠ It NAMES the plate. A partial application must say WHICH guest did not move —
    // "refused" alone would have the operator re-press a SOLO whose other three plates
    // already landed.
    expect(openDialog()?.textContent).toMatch(/refused for Plate 1/i);
  });
});

/**
 * `add-multibox-audio` — the two gestures the dialog gained, and the ONE SENTENCE it must say.
 */
describe('add-multibox-audio — ON / OFF and SOLO in the dialog', () => {
  it('🔴 ON writes 1 and OFF writes 0 — two named buttons, never one toggle', () => {
    // A toggle has to be READ before it can be pressed, and under pressure that read is a
    // guess. OFF means silence whatever the plate was doing.
    const onApply = vi.fn(() => Promise.resolve({ ok: true, refused: [] }));
    renderDialog(onApply, { plateVolumes: { 'guest-1': 0.4 } });

    act(() => {
      buttonsLabelled('ON')[0]?.click();
    });
    expect(onApply).toHaveBeenCalledWith({ 'guest-1': 1 }, true);

    act(() => {
      buttonsLabelled('OFF')[0]?.click();
    });
    expect(onApply).toHaveBeenCalledWith({ 'guest-1': 0 }, true);
  });

  it('🔴 OFF-then-ON returns to 100%, and the surface SAYS so', () => {
    // The rule, stated where the operator reads it. Restoring the previous level would need
    // a SECOND store of intent beside the bridge's — the B-100 / P-012 class — and only one
    // of the two survives a bridge blip, so the plate would come back at a volume nobody
    // chose. The trade is deliberate; the sentence is the price of making it.
    const onApply = vi.fn(() => Promise.resolve({ ok: true, refused: [] }));
    renderDialog(onApply, { plateVolumes: { 'guest-1': 0.4 } });

    act(() => {
      buttonsLabelled('OFF')[0]?.click();
    });
    act(() => {
      buttonsLabelled('ON')[0]?.click();
    });

    // NOT 0.4 — full volume, which is what the copy promises.
    expect(onApply).toHaveBeenLastCalledWith({ 'guest-1': 1 }, true);
    /*
      🔴 `PLATES-AUDIO-11` §4 — THE SENTENCE MOVED FROM THE FOOTER TO THE BUTTON. §4 cut the
      footer back to the reference's two lines and put this clause on the control it qualifies,
      where it is read by the operator who is about to press it rather than by one scanning a
      block of standing text. Pinned on the ON buttons, all of them.
    */
    const onTitles = buttonsLabelled('ON').map((b) => b.getAttribute('title') ?? '');
    expect(onTitles.length).toBeGreaterThan(0);
    for (const t of onTitles) {
      expect(t).toMatch(/full volume/i);
      expect(t).toMatch(/does not return to the previous fader level/i);
    }
  });

  it('🔴 SOLO is ONE call — 1 for the plate and 0 for every sibling', () => {
    // A cross-plate statement. Sent as N single-plate calls it would be N statements that
    // happen to be adjacent, and a look switch landing between two of them leaves two
    // guests audible with nothing recording it.
    const onApply = vi.fn(() => Promise.resolve({ ok: true, refused: [] }));
    renderDialog(onApply, { plateVolumes: { 'guest-1': 0.2, 'guest-2': 0.9 } });

    act(() => {
      buttonsLabelled('SOLO')[0]?.click();
    });

    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith({ 'guest-1': 1, 'guest-2': 0 }, undefined);
  });

  it('SOLO says there is no restore, and does not offer one', () => {
    renderDialog(() => Promise.resolve({ ok: true, refused: [] }));
    /*
      🔴 `PLATES-AUDIO-11` §4(b) — ON THE CONTROL, and it is the SHARED sentence. The dialog
      used to carry its own shorter spelling ("There is no un-solo.") while the LIVE PLATES
      strip said what to do about it; both read `SOLO_TITLE` now, so the two surfaces cannot
      promise different things about an irreversible cross-plate write.
    */
    const soloTitles = buttonsLabelled('SOLO').map((b) => b.getAttribute('title') ?? '');
    expect(soloTitles.length).toBeGreaterThan(0);
    for (const t of soloTitles) {
      expect(t).toMatch(/no un-solo/i);
      expect(t).toMatch(/raise the others again on their own faders/i);
    }
    // The footer keeps only what the reference keeps.
    expect(openDialog()?.textContent).toMatch(
      /SOLO silences all other frames of this row, including hidden frames\./,
    );
    expect(openDialog()?.textContent).not.toMatch(/no un-solo/i);
    // Nothing anywhere offers to put the previous levels back.
    const labels = [...(openDialog()?.querySelectorAll('button') ?? [])].map((b) => b.textContent);
    expect(labels.some((l) => /un-?solo|restore|undo/i.test(l ?? ''))).toBe(false);
  });

  it('SOLO is disabled on a single-plate template — there is nothing to solo against', () => {
    host = document.createElement('div');
    document.body.append(host);
    const r = createRoot(host);
    root = r;
    const onePlate = templateWith({
      liveSources: {
        resolution: { width: 1920, height: 1080 },
        defaultPosition: { anchor: 'center', offset: { x: 0, y: 0 } },
        sources: [
          {
            elementId: 'el-1',
            sourceId: 'guest-1',
            rect: { x: 0, y: 0, width: 400, height: 225 },
            dynamic: false,
          },
        ],
      },
    });
    act(() => {
      r.render(
        createElement(LivePlateAudioDialog, {
          item: itemWith('on-air'),
          template: onePlate,
          name: NAME,
          onApplyVolumes: () => Promise.resolve({ ok: true, refused: [] }),
          onClose: () => undefined,
        }),
      );
    });
    expect(buttonsLabelled('SOLO')[0]?.disabled).toBe(true);
  });

  it('🔴 an explicit 0 sibling is written EXPLICITLY, never left out of the map', () => {
    // An absent key means "leave this plate alone". Relying on omission to mean silence
    // would make SOLO a no-op on every plate but the chosen one.
    const seen: Record<string, number>[] = [];
    renderDialog(
      (volumes) => {
        seen.push(volumes);
        return Promise.resolve({ ok: true, refused: [] });
      },
      { plateVolumes: { 'guest-2': 1 } },
    );

    act(() => {
      buttonsLabelled('SOLO')[0]?.click();
    });

    const sent = seen[0];
    expect(Object.keys(sent ?? {}).sort()).toEqual(['guest-1', 'guest-2']);
    expect(sent?.['guest-2']).toBe(0);
  });
});

it('names a declared unseated plate with authored and source names, leaving its UUID out of the dialog', () => {
  const source = TEMPLATE.liveSources?.sources[0];
  if (source === undefined || TEMPLATE.liveSources === undefined)
    throw new Error('Fixture needs a plate');
  const layout = createControlLiveLayout();
  const plate = layout.frames[0];
  if (plate === undefined) throw new Error('Fixture needs an authored plate');
  const { id } = plate;
  renderDialog(async () => ({ ok: true, refused: [] }), {}, [], {
    template: {
      ...TEMPLATE,
      liveSources: { ...TEMPLATE.liveSources, sources: [{ ...source, sourceId: id }] },
      controlLiveLayout: {
        ...layout,
        frames: [{ ...plate, title: 'مهمان استودیو' }, ...layout.frames.slice(1)],
      },
    },
    sourceNameOf: (plateId) => (plateId === id ? 'Studio feed' : null),
  });
  const dialog = openDialog();
  expect(dialog?.textContent).toContain('مهمان استودیو');
  expect(dialog?.textContent).toContain('Studio feed');
  expect(dialog?.textContent).toContain('Not seated');
  expect(dialog?.textContent).not.toContain(id);
  expect(dialog?.querySelector('input[type="range"]')?.getAttribute('aria-label')).toBe(
    'Volume for مهمان استودیو',
  );
});
