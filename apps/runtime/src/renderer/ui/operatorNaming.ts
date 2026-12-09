import {
  bankInSet,
  isFixedBankLayer,
  isLowBankLayer,
  layerAlias,
  placeName,
  plateNumber,
  type BankSet,
  type FixedLayerBank,
  type NameableSlot,
  type TemplateInfo,
} from '@cg/shared-ipc';
import type { useUiText } from '../i18n/locale.js';
import type { ControlLiveLayout } from '@cg/shared-schema';
import { templateDisplayName } from '../features/library/templateName.js';

/**
 * 🔴 **AN OPERATOR-FACING SURFACE NAMES THINGS IN THE OPERATOR'S WORDS.**
 *
 * Internal ids — item ids, template UUIDs — live behind a tooltip or on a technical
 * surface. They never appear in the sentence the operator reads under pressure.
 *
 * ── WHY THIS IS A MODULE AND NOT A CONVENTION ───────────────────────────────
 *
 * The same defect has now been reported four times, from four different angles, and
 * each previous fix was made where it was found:
 *
 *   - **`B-210` / `B-211`** — the AUDIT LOG printed `item-e602d912-… · f00a5363-…`
 *     per row. The row's name was `Bed 1` and the template's was `3ghab`.
 *   - **`B-223`** — the program-output alarm put persistent ids, slot indexes and
 *     driver names in front of the operator; the engineering moved to
 *     `Station setup ▸ Outputs` (then `Server connection ▸ Outputs`) and the alarm kept one line.
 *   - **`useTemplateIndex`'s own header** — "the stack row and the Inspector kept
 *     printing the raw `templateId`", fixed by joining against the registry.
 *   - **`B-232`** — the emptied-air notice listed
 *     `1-9 · e506e319-6e68-4603-a5f4-290b21616250`, measured on the plant on
 *     2026-09-06. The operator knows those rows as «لوگوی اصلی» and «زیرنویس اصلی».
 *
 * Four surfaces, one rule, and until now no place that stated it. A rule nobody can
 * point at is re-learned per surface, which is exactly what happened — so the naming
 * lives HERE and every operator-facing surface calls it rather than composing its own
 * label. `features/audit/auditFormat.ts` re-exports the three primitives below so the
 * audit log keeps its import path; it is the same implementation, not a copy.
 *
 * ── WHAT IS DELIBERATELY *NOT* CHANGED ──────────────────────────────────────
 *
 * The RECORD keeps its ids. `B-211` settled that and it still holds: a name can be
 * renamed or repeated and an id cannot, so shortening a UUID for DISPLAY is fine while
 * deleting it would turn a forensic record into a story. The rule is about which of the
 * two is in the SENTENCE, never about discarding the id.
 *
 * React-free, so every clause above is unit-testable without a DOM.
 */

/**
 * A UUID-shaped id, shortened for display: an `item-` prefix is kept (it says what KIND
 * of id this is), then the first eight hex characters, then an ellipsis. Anything short
 * enough to read is left alone. The full id always travels beside it — see the header.
 */
export function shortId(id: string): string {
  const match = /^(item-)?([0-9a-f]{8})-[0-9a-f-]{20,}$/i.exec(id);
  if (match === null) return id.length > 20 ? `${id.slice(0, 19)}…` : id;
  return `${match[1] ?? ''}${match[2] ?? ''}…`;
}

/*
  🔴 `CONSOLE-POLISH-01` (`R-083`) — `placeName` (and its `NameableSlot`) MOVED to `@cg/shared-ipc`
  (`operator-naming.ts`): CG Bridge searches the audit by what a row shows, so it names a layer exactly
  as this console does. Re-exported here unchanged — one implementation, every reader's path kept.
*/
export { placeName, type NameableSlot } from '@cg/shared-ipc';

/**
 * 🔴 `CHANNEL-TEMPLATES-01` — **WHERE A TEMPLATE'S NAME IS READ**: as a channel lists it (each
 * channel has its own list, and two may list one template at two versions), or — `channel`
 * undefined — station-wide. `useTemplateIndex` is one; an id-keyed `ReadonlyMap` of a station-wide
 * list (the audit panel's) is another, and answers the same for every channel.
 */
export interface TemplateLookup {
  get(templateId: string, channel: number | undefined): TemplateInfo | undefined;
}

/**
 * The template's display name — the one rule every surface uses — or null when unknown.
 * `channel` is the channel of the row that holds it: a name is read from that channel's list.
 */
export function templateName(
  templateId: string | undefined,
  templates: TemplateLookup,
  channel?: number,
): string | null {
  if (templateId === undefined) return null;
  const info = templates.get(templateId, channel);
  return info === undefined ? null : templateDisplayName(info);
}

/** Render only a generated alias; persisted operator aliases belong to the author. */
export function defaultLayerDisplayName(
  bank: FixedLayerBank,
  layer: number,
  localizeUi: ReturnType<typeof useUiText>,
): string {
  const key = isLowBankLayer(bank, layer) ? 'Live layer {layer}' : 'Layer {layer}';
  // The number is already surrounded by the row's bidi isolate when embedded in a sentence.
  return localizeUi(key, { layer }).replace(/[\u2068\u2069]/gu, '');
}

/** Whatever a surface knows about the thing it is about to name. Every field optional. */
export interface NameableRef {
  itemId?: string | undefined;
  templateId?: string | undefined;
  slot?: NameableSlot | undefined;
}

/** One row, ready to render: names for the sentence, a layer chip, ids for the title. */
export interface OperatorRowName {
  /**
   * In reading order: WHICH ROW, then WHAT IT WAS SHOWING. Render joined by ` · ` —
   * the same composition the audit log uses, so one surface's habits transfer to the
   * next. Never empty; see the last-resort clause in {@link operatorRowName}.
   */
  names: readonly string[];
  /**
   * `1-9` — the real CasparCG coordinate, kept as a QUIET SECONDARY and never dropped.
   *
   * `R-028`: _"an operator may need it to clear that layer by hand"_ — which is done
   * when the console is not helping, so on a surface that names a row in a SENTENCE it
   * must be VISIBLE and not a tooltip. A hover needs a working pointer and a dwell.
   *
   * ⚠ **CITATION CORRECTED 2026-09-07 (`STALE-CLAIMS-02` §4).** This said
   * `operator-surface` §2 _"upheld exactly this reasoning when it declined to hide the
   * number behind one"_. It did not: the owner answered §2 with **(A) — the supersession
   * STANDS**, so the layer TABLE keeps the number in its `title`/`aria-label` and the
   * LAYER column does not return. The rule above is unchanged and still right, because
   * it governs a DIFFERENT surface class — a notice or a log entry, read once, where
   * there is no density ladder to pay and no hover to rely on. Only the borrowed
   * authority was false, and it was false in the direction that invites a later reader
   * to re-open a settled decision.
   *
   * `null` when there is no slot, and — the case worth naming — when `names` ALREADY
   * carries the coordinate, because an out-of-bank layer is named `layer 60 (not a
   * row)`. Printing `layer 60 (not a row)  1-60` would say the number twice.
   */
  layer: string | null;
  /** Every id this row has, for a `title`. Never for the visible line. */
  title: string;
}

/**
 * The one composition, for every operator-facing surface that names a row.
 *
 * ⚠ **The last resort is an id, and that is deliberate.** A row with no slot and an
 * unknown template can be named by nothing else, and a blank bullet is worse than an
 * ugly one — the operator at least has a handle to search the log with. It is
 * {@link shortId}, not the raw UUID, and it is reached only when both names are absent.
 */
export function operatorRowName(
  ref: NameableRef,
  /** `MULTI-CHANNEL-01` — one bank, the station's list, or none (see {@link placeName}). */
  bank: BankSet,
  templates: TemplateLookup,
  localizeUi?: ReturnType<typeof useUiText>,
): OperatorRowName {
  /*
    The coordinate is a SECOND statement of the place, so it is suppressed exactly when
    `placeName` already made it — asked through `isFixedBankLayer`, the predicate
    `placeName` itself branches on, rather than by sniffing its output for the word
    "layer". A second derivation of that answer is how the two would drift apart.
  */
  const slot = ref.slot;
  const own = slot === undefined ? null : bankInSet(bank, slot.channel);
  const inBank =
    slot !== undefined && own !== null && isFixedBankLayer(own, slot.channel, slot.layer);
  const layer = inBank ? `${String(slot.channel)}-${String(slot.layer)}` : null;
  const place =
    inBank && localizeUi !== undefined
      ? (layerAlias(own, slot.layer) ?? defaultLayerDisplayName(own, slot.layer, localizeUi))
      : placeName(slot, bank);
  const template = templateName(ref.templateId, templates, slot?.channel);
  const names = [place, template].filter((name): name is string => name !== null);

  const ids = [
    ref.templateId !== undefined ? `template ${ref.templateId}` : null,
    ref.itemId !== undefined ? `item ${ref.itemId}` : null,
  ].filter((s): s is string => s !== null);

  return {
    names: names.length > 0 ? names : [shortId(ref.templateId ?? ref.itemId ?? 'unknown')],
    layer,
    title: ids.join(' · '),
  };
}

/** Names a live plate consistently across source assignment and preview. */
export function plateDisplayName(
  plateId: string,
  plates: readonly { readonly sourceId: string }[] | undefined,
  layout?: Pick<ControlLiveLayout, 'frames'> | undefined,
  fallbackIndex?: number,
  localizeUi?: ReturnType<typeof useUiText>,
): string {
  const index = layout?.frames.findIndex(({ id }) => id === plateId) ?? -1;
  const frame = layout?.frames[index];
  const name = displayName(frame?.focusAlias) ?? displayName(frame?.title);
  if (name !== undefined) return name;
  const number = plateNumber(plates, plateId) ?? (index >= 0 ? index + 1 : fallbackIndex);
  return number === undefined
    ? (localizeUi?.('Plate') ?? 'Plate')
    : (localizeUi?.('Plate {number}', { number }) ?? `Plate ${String(number)}`);
}

const UUID_LABEL = /^(?:[a-z][a-z\d]*[-:])*[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function displayName(name: string | null | undefined): string | undefined {
  const text = name?.trim();
  return text && !UUID_LABEL.test(text) ? text : undefined;
}

/** Some catalogue entries have only an opaque ID in place of a name. */
export function sourceDisplayName(
  name: string | null | undefined,
  origin?: 'input' | 'media',
): string {
  return displayName(name) ?? (origin === 'media' ? 'Media' : 'Input');
}
