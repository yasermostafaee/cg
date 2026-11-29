import {
  feedback,
  feedbackFailure,
  feedbackProblem,
  useFeedbackText,
  useUiText,
} from '../../i18n/locale.js';
import { templateTypeLabel } from '../library/templateName.js';
import { playoutEngineWording } from '../../ui/engineWording.js';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileUp,
  FolderOpen,
  Layers,
  LayoutTemplate,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  controlLiveLayoutDefaults,
  describeReferencePlace,
  liveSourceCarrierState,
  referenceRowName,
  requiredBankFor,
  unassignedPlateIds,
  type FixedLayerBank,
  type TemplateInfo,
  type TemplateReference,
} from '@cg/shared-ipc';
import type { AggregatedFields } from '@cg/shared-schema';
import { Button } from '../../ui/Button.js';
import { Icon } from '../../ui/Icon.js';
import { TextInput } from '../../ui/TextInput.js';
import { Modal, ModalAction, type ModalMessage } from '../../ui/Modal.js';
import { errorCodeMessage } from '../../ui/errorCodeMessage.js';
import { useConfirm } from '../../ui/useDialog.js';
import { SharedTemplateFolder } from '../library/SharedTemplateFolder.js';
import { TemplatePickerThumbnail } from '../library/TemplatePickerThumbnail.js';
import { createLayoutPosterPreviewLoader } from '../library/layoutPosterPreviewLoader.js';
import {
  createCatalogueThumbnailLoader,
  type ThumbnailLoader,
} from '../library/templateThumbnailLoader.js';
import { pickFile } from '../../ui/pickFile.js';
import { saveFile } from '../../ui/saveFile.js';
import { IsolatedName } from '../../ui/OperatorNames.js';
import { importVcgToStation } from './fixedSlotLoad.js';
import { fieldPathKey } from '../inspector/listFieldTargets.js';
import { indexSharedFrameTitles } from '../inspector/sharedFrameTitles.js';
import type { ChooseOnClash, ImportClashChoice } from '../library/importVcgFile.js';
import { requestRowFocus } from '../layers/rowFocus.js';
import { reportCommandError, reportCommandSuccess } from '../status/commandFeedback.js';
import {
  currentSourceAssignments,
  sourcesVersion,
  subscribeSources,
} from '../sources/sourceStore.js';
import { templateDisplayName } from '../library/templateName.js';
import {
  noteOwnRemoval,
  removedElsewhereLine,
  subscribeTemplateActs,
} from '../library/templateActs.js';
import { Tag } from '../../ui/Tag.js';
import { Notice } from '../../ui/Notice.js';
import { APP_VERSION } from '../../appVersion.js';
import { pageBuildOf } from '../library/templateDelivery.js';
import { REIMPORT_TITLE, reimportLine } from '../library/templateRebuild.js';
import {
  deleteTemplateSource,
  loadTemplateSources,
  pickTemplatePackage,
  templateSourceName,
  templateSourcePickerSupported,
  type PickedTemplatePackage,
  type TemplateSourceRecord,
} from '../library/templateSourceStore.js';
import { reloadTemplateSource, type ReloadDataPolicy } from '../library/reloadTemplateSource.js';
import { useControlLiveLayoutEditor } from '../liveLayouts/useControlLiveLayoutEditor.js';
import { readSavedControlLiveLayoutPackage } from '../liveLayouts/savedControlLiveLayoutPackage.js';
// `PAGE-REBUILD-01` — the faces every page is built with: part of the runtime a plan is asked for.
import appFontsCss from '../../fonts.css?inline';

/**
 * R-021 stage 3 — the template picker, shaped like `useConfirm`: a
 * promise-returning `pickTemplate()` plus the dialog element to render. That
 * shape is what lets the whole choose-then-load flow be ONE `RowAction` whose
 * `run` resolves when the operator has chosen — so the button and its
 * context-menu twin share the affordance by construction, instead of the menu
 * needing its own copy of "open a picker, then load".
 *
 * ── §6 — IT IS WHAT A ROW'S `LOAD` OPENS NOW ────────────────────────────────
 *
 * It used to be reachable only through a context-menu entry called LOAD FROM
 * LIBRARY, while `LOAD` went straight to a file chooser. The Library no longer
 * exists as a surface — R-028 folded it into the stack — so a control naming it
 * pointed at nothing the operator could see, and the menu entry went.
 *
 * DELETING THE ENTRY WITHOUT MOVING THE PICKER WOULD HAVE DELETED THREE
 * CAPABILITIES, which is why the picker moved rather than followed: re-using an
 * already-imported template, R-005's remove-a-template (this is the only list it
 * has), and simply SEEING what this browser holds. The entry was one entry point,
 * not the picker's reason to exist.
 *
 * So `LOAD` opens this, and IMPORT IS AN OPTION INSIDE IT rather than the whole of
 * it. That is the part that cannot be dropped: on a fresh install the list is
 * empty, and a picker whose only advice is "import a .vcg first" while being the
 * one thing standing between the operator and importing would be a dead end.
 * `pickTemplate` therefore has FOUR outcomes, not two — a template, `'import'`
 * (open the OS chooser), a DROPPED file, or a dismissal — and the caller owns the
 * import chain exactly as before.
 *
 * ~~The list is pulled at OPEN time rather than subscribed: the dialog is short-lived,
 * so a snapshot taken when it opens is exactly what the operator is choosing from.~~
 * 🔴 `CONSOLE-POLISH-01` (`B-300`) — **WRONG ONCE THERE ARE TWO CONSOLES.** The owner removed a
 * template on A while B's picker was open; B kept listing it and B's Load of it met a raw refusal.
 * The list is still pulled at open, and then RE-READ on every `templates.changed` for as long as
 * the dialog is open (only then: this hook is mounted by every row). A removal another console made
 * of the template chosen here says so in one line, naming who (`templateActs.ts`).
 *
 * 🔴 `CHANNEL-TEMPLATES-01` (the owner, 2026-09-28) — **IT IS THE ROW'S CHANNEL'S LIST.** Each
 * channel has its own template list: the picker shows the destination row's channel's list only,
 * `Import a .vcg` (or a dropped `.vcg`) adds to that channel only, and the row's delete icon
 * removes from that channel only (`Remove <name> from CH n`). Nothing here reaches another
 * channel, so a channel's operator needs no other channel in the grant.
 *
 * A dismissal (Cancel / Escape / backdrop, all of which route through the
 * Modal's safe path) resolves `null`, which the caller reports as the
 * operator's own "no": no success flash, no error toast.
 *
 * R-028 part B — this dialog is the ONLY template list in the product, so
 * R-005's library deletion lives here too. The bridge stays authoritative for the
 * refusal (refuse-while-referenced) and the wording is surfaced verbatim.
 *
 * ── `RUNTIME-REDESIGN-01` PHASE 8 — THE LOOK IS `01`'s, THE CONTRACT IS UNCHANGED ──
 *
 * `01-template-picker.html` as rendered: a search box over three kind chips, then a list
 * of rows — a thumbnail, the name over a meta line with its badges — and a footer sentence
 * beside the actions (`LIBRARY_PX`, `design.md` §15.3). What is NOT adopted, and why:
 *
 *   - ⭐ ~~its SELECT-THEN-`Load into` flow~~ — **REVERSED BY THE OWNER, 2026-09-09,
 *     `RUNTIME-REPAIR-05`.** This note argued that the row's one press IS the load and that
 *     the aside therefore had nothing to describe. The owner saw the built picker and decided
 *     otherwise: the picker is TWO dialogs, a row is SELECTED, and the footer commits it
 *     (🔴 `UI-POLISH-01` D, 2026-09-26: the second dialog, Import, is retired — `Import a .vcg`
 *     opens the OS chooser directly; the select-then-commit contract stands). The
 *     count that argument leaned on was wrong too — nine spec files reach `app.loadTemplate`,
 *     not twenty, and all nine go through ONE fixture method (§22.1).
 *   - its `Into` destination select: this dialog's door is the row, so the destination is
 *     fixed. It is now NAMED in the aside as well as the title (below), which is what that
 *     select exists to tell the operator.
 *
 * ── `RUNTIME-REPAIR-04` — THE FRAME, THE ASIDE AND `Manage`, WHICH THIS NOTE USED TO REFUSE ──
 *
 * Measured by opening `#template-dialog` at 1280 x 800: the picker wears the OUTER `.modal`
 * family's BASE width (1120, `--r-modal-w-library`) with a `776px 342px` split, and its
 * `Manage` control opens a management list that REPLACES the selection layout entirely.
 *
 * Two of the three refusals above are withdrawn, and the third is sharpened rather than
 * repeated. The aside is NOT a column of categories or filters — it is a read-out of the
 * SELECTED template (a preview, `Type / Plates / Text fields / Availability`, a compatibility
 * notice), so adopting it whole means adopting select-then-load, which is the contract
 * question `design.md` §15.1 filed to the owner and did not answer. What this column carries
 * instead is what the product genuinely knows while the list is open: the DESTINATION the
 * picker was opened from, and the drop zone — which the audit found sitting below the fold at
 * the foot of the list.
 *
 * ~~`Manage` is where the owner's decided-but-unbuilt item lands (`design.md` §18.4): the red
 * `Delete from station` is OFF THE ROW.~~ 🔴 **`UI-POLISH-01` C — `Manage` IS RETIRED (the owner,
 * 2026-09-26): it was an extra view.** Delete is back on each ROW, as a small NEUTRAL icon (red's
 * home is `design.md` §29.2 — the confirm's commit, not the row), through the SAME
 * `deleteTemplate`: the same confirm, the same bridge gate (`in-use`), the same refusal and
 * `B-212` remedies in the pinned message region. Its `Used by N rows` line moved to the selected
 * template's details in the aside. What a deletion decides did not change; where it is pressed did.
 *
 * `02-template-import.html`'s import dialog is theatre by its own disclaimer ("Simulated
 * checks"); the product's import is `importVcgFile` → `verify → unpack → runtimeShortfall →
 * render`, and it is untouched. The one honest interaction `02` has — DROP A PACKAGE — is
 * adopted: a `.vcg` dropped anywhere on this dialog IMPORTS through THE SAME chain the OS chooser
 * feeds (`UI-POLISH-01` D — no dialog in between, nothing loaded). Nothing is checked here first,
 * not even the extension: the chain's own `verify` is the one gate, and a second one in front of
 * it would be a place for the two to disagree.
 *
 * ── 🔴 A9 — TWO THINGS THIS SURFACE GOT WRONG, BOTH MEASURED ────────────────
 *
 * **1. The refusal was invisible.** A template still referenced by a row is
 * refused `in-use` by the bridge (`caspar-runtime.ts` `templateRemove`, and the
 * mock's twin), and this dialog reported that through `reportCommandError` — the
 * COMMAND TOAST, which is `zIndex: 50` while `Modal`'s backdrop is `zIndex: 1000`
 * (`ui/Modal.tsx:58`, `features/status/CommandToast.tsx:15`). The refusal was
 * rendered UNDERNEATH the dialog that produced it, so pressing the button did
 * nothing and said nothing.
 *
 * ⚠ **THAT IS GENERIC, NOT THIS BUTTON'S.** Any `reportCommandError` raised while
 * a modal is open is behind it. Every refusal THIS dialog can produce now goes to
 * the dialog's OWN pinned message region instead; the toast is kept only for the
 * SUCCESS line, which is a statement about a dialog the operator is about to
 * leave rather than a reason they must read.
 *
 * **2. Why it looked live-source-specific.** It is not, and the mechanism says
 * why it looked it: a template with live plates is on a row BY CONSTRUCTION —
 * binding its plates requires selecting it, which requires loading it — so it is
 * the one that meets `in-use`, while templates that were only imported delete
 * freely. Clearing a row does not remove its item (that is CLEAR, and the item
 * stays on the row by design); the row's own REMOVE is what frees it.
 *
 * ── A9 — AND THE TWO VERBS NO LONGER SHARE ONE WORD ────────────────────────
 *
 * The ROW's `REMOVE` takes a template off THAT ROW; this one deleted it from the
 * STATION'S library, for every row, undoable only by re-importing the file. This
 * one was renamed, because it was the one whose meaning surprised — the row's verb
 * is accurate for what it does and its own confirm already names the row it acts
 * on (`LayerRow.tsx`, "Remove “X” from Layer 95?").
 *
 * 🔴 `CHANNEL-TEMPLATES-01` — the owner named this one `Remove <name> from CH n`: it now takes the
 * template off ONE channel's list, and the channel in its name is what tells it from the row's
 * REMOVE, the way the row's layer in "Remove “X” from Layer 95?" does.
 */

/*
  🔴 `MODAL-CHROME-10` ADDENDUM C §C4 — **THE LOCAL `styles` OBJECT IS GONE, and its
  premise was the defect.**

  It held two boxes for `B-212`'s remedies, with this note: _"Rendered in the BODY, under the
  list, because the pinned message region is strings by contract and a remedy is a CONTROL."_
  The reasoning was sound and the conclusion was wrong — the right answer was to give the
  region a slot for controls, not to render the remedy somewhere else. Leaving it in the body
  is what produced the two-surface refusal the owner photographed: the sentence pinned above,
  the remedies scrolled away below, and neither saying it belonged to the other.

  `Notice`'s `remedies` is that slot, and the contract it protects is intact: the SENTENCE
  is still a string, and a control's treatment still comes from `Button`.
*/

/**
 * D-137 / C-015 — what the operator is told when a template's Live Source carrier
 * is ABSENT (`liveSourceCarrierState` → `'unknown'`).
 *
 * ABSENT IS NOT "NONE", AND THIS ROW IS WHERE THAT DISTINCTION BECOMES VISIBLE.
 * A template imported before the carrier existed carries no statement about its
 * holes at all — the scene is discarded after import and the bridge parses no
 * HTML, so nothing left in the product can answer the question. Reading that
 * silence as "this template has no Live Sources" would take a template with real
 * holes on air with nothing composited behind them: a black rectangle where a
 * guest should be, with no error anywhere, because the hole is transparent by
 * design.
 *
 * So the row says what is true — the answer is unknown and a re-import is what
 * produces it — rather than filling the gap with the comfortable assumption.
 */
const STALE_CARRIER_LABEL = 'Re-import required';
const STALE_CARRIER_TITLE =
  'This template was imported before Live Sources were recorded, so the runtime cannot tell ' +
  'whether it has any. Re-import the .vcg to record them — until then a Live Source in it ' +
  'would be left with nothing behind it on air.';

/**
 * D-137 / C-015 — what the operator is told when a template has live plates that
 * no source is assigned to.
 *
 * A FRESHLY IMPORTED TEMPLATE HAS ALL OF THEM, and that is the ordinary state
 * rather than a fault: the author names plates for the layout, the installation
 * names its sources (Station setup ▸ Live sources), and the two are joined by a
 * deliberate action in the Inspector's Live plates. This row is where the operator
 * finds out that action is still owed — before the take refuses, which is the other
 * place they would find out.
 *
 * It also covers the DELETION case with no extra state: retiring a source drops
 * the assignments it orphaned, so those plates simply read as needing one again.
 */
const UNASSIGNED_TITLE =
  'These live plates have no source yet. Define the sources in Station setup ▸ Live sources, then ' +
  'assign one to each plate in the Inspector — until then this template refuses its take, naming ' +
  'the plate.';

/**
 * Phase 8 — the reference's footer sentence, and it is TRUE of this product: a fixed-row
 * LOAD is list-only on the bridge (`fixedSlotLoad.ts` — no adopt-`CLEAR`, no `CG ADD`), and
 * PLAY is the row's first wire contact. Golden rule 10 in one line, where the operator
 * reads it.
 */
const FOOT_INFO = 'Loading prepares the row. Use Play when you’re ready to go on air.';

/**
 * 🔴 `RUNTIME-REPAIR-05` §3 — THE ROW'S ONE REFUSAL, IN ONE PLACE, SAID THREE WAYS.
 *
 * There is exactly ONE condition under which a template cannot go onto a row:
 * `requiredBankFor(template) !== accepts` — the same predicate the bridge refuses on, so the
 * surface and the wire cannot disagree about what is offerable. (`Re-import required` and
 * `Needs a source: …` are CAUTIONS: they warn, they have never blocked a load, and they still
 * do not.)
 *
 * It used to be said once, as a two-line paragraph under the row — which is the Designer's own
 * root cause in miniature: prose explaining what could be expressed as state. Now the SAME
 * strings are read by three surfaces at three depths:
 *
 *   the CHIP    on the row      — four words, the state
 *   the TOOLTIP on the row      — the whole sentence, one hover away (golden rule 11)
 *   the ASIDE   when selected   — the whole sentence, unmissable, beside a disabled primary
 *
 * One source, so a later edit cannot make the hover and the aside say different things about
 * the same refusal.
 */
const REFUSAL = {
  /** The row is a BED row and the template is not a bed. */
  low: {
    chip: 'Requires an operator row',
    title: 'Live layers sit below the live plates',
    text: 'This row is for layouts with live plates. Load this one onto an operator row.',
  },
  /** The row is an OPERATOR row and the template declares plates. */
  high: {
    chip: 'Requires a live layer',
    title: 'This template belongs on a live layer',
    text:
      'This template uses live plates and must sit below them. ' +
      'Load it onto a row in Live layers at the bottom of the list.',
  },
} as const;

/** What the aside says when the selection CAN go onto this row — the reference's own pair. */
const COMPATIBLE = {
  title: 'Ready for this row',
  text: 'Loading prepares the row. It stays off air until you press Play.',
} as const;

/** The reference's three kind chips, keyed by the bank a template belongs on. */
type KindFilter = 'all' | 'graphic' | 'bed';
const KIND_CHIPS: readonly { key: KindFilter; label: string }[] = [
  { key: 'all', label: 'All templates' },
  { key: 'graphic', label: 'Graphics' },
  { key: 'bed', label: 'Live layouts' },
];

/** `requiredBankFor` in the operator's words: a low-bank template is a graphics bed. */
function kindOf(template: TemplateInfo): 'graphic' | 'bed' {
  return requiredBankFor(template) === 'low' ? 'bed' : 'graphic';
}

/** Keep an authored name isolated inside a translated sentence. */
function insertName(message: string, token: '{name}' | '{row}', name: ReactNode): ReactNode {
  const [before, after] = message.split(token, 2);
  return (
    <>
      {before}
      {name}
      {after}
    </>
  );
}

/**
 * `CHANNEL-TEMPLATES-01` — WHOSE list the picker holds, in the operator's words: `CH n`, the
 * row's channel. A pick that names no row has no channel and reads the station-wide list.
 */
function listScope(channel: number | undefined): string {
  return channel === undefined ? 'this station' : `CH ${String(channel)}`;
}

/** The `templates.list` request for a channel's list — or the station-wide one. */
function listRequest(channel: number | undefined): { channel: number } | undefined {
  return channel === undefined ? undefined : { channel };
}

/**
 * `RUNTIME-REPAIR-04` — WHERE this pick is going, for the aside's destination card.
 *
 * The reference draws `Destination · Layer 5` over `Graphic row · Empty` at the top of its
 * detail column, and it is the one block there that does not depend on a selection. Every
 * field is something `LayerRow` already has in hand at the moment it opens the picker, so
 * nothing here is derived, fetched or guessed.
 */
export interface PickDestination {
  /** The row's name as the Layers table gives it — golden rule 11, the operator's word. */
  rowName: string;
  /** `channel-layer`, kept in the sentence: `R-028` — the number is how a layer is cleared by hand. */
  coord: string;
  /**
   * 🔴 `CHANNEL-SOURCES-01` decision 2 — the row's CHANNEL: Source defaults belong to a channel, so
   * the `Needs a source` caution reads the defaults of the channel the template would land on. It
   * travels with the request rather than being subscribed here, because this hook is mounted by
   * every `LayerRow` (see `bank` below).
   *
   * 🔴 `CHANNEL-TEMPLATES-01` — and the channel whose TEMPLATE LIST the picker shows, imports into
   * and removes from.
   */
  channel: number;
  /** The template the row holds today, if any. Its NAME, never its id. */
  holding: string | null;
}

interface PickRequest {
  title: string;
  templates: readonly TemplateInfo[];
  destination: PickDestination | null;
  /** A row picker loads; the header door manages without inventing a destination. */
  mode: 'load' | 'manage';
  /** The channel whose catalogue, imports, removes and Reload actions this dialog owns. */
  channel: number | undefined;
  /**
   * `single-clock-look-switch` — which half of the bank the row asking belongs to, so a
   * template the bridge would refuse (`wrong-bank`) is shown REFUSED here instead of being
   * offered and then bounced.
   *
   * The surface and the bridge read the SAME `requiredBankFor`, so they cannot disagree
   * about what is offerable. The template is still LISTED — a template that vanished from
   * the picker would leave the operator with no way to see why — it just cannot be chosen.
   */
  accepts: 'low' | 'high';
}

/**
 * What the operator chose: a template, or nothing.
 *
 * ⭐ `RUNTIME-REPAIR-05` — IT USED TO HAVE FOUR ANSWERS AND NOW HAS TWO. `'import'`
 * and `{ importFile }` were the picker asking its CALLER to run an import chain,
 * because the chain needed the row's hidden file input and its slot. Importing is
 * now a station act in its own dialog, with no row in it: it registers a package
 * and hands it back here to be SELECTED, and the load is the operator's next,
 * separate press. So the caller has one thing to do with the answer — load it —
 * and there is no second path through which a row can be bound.
 */
export type TemplateChoice = TemplateInfo | null;

export function useTemplatePicker(
  engine = 'CasparCG',
  sharedFolderAvailable = false,
  templateThumbnailsAvailable = false,
  controlLiveLayouts = false,
): {
  pickTemplate: (
    title: string,
    accepts: 'low' | 'high',
    destination?: PickDestination,
  ) => Promise<TemplateChoice>;
  /** Open the same catalogue as a management surface, with no row or Load action. */
  openTemplateLibrary: (channel: number) => Promise<void>;
  pickerDialog: JSX.Element | null;
} {
  const t = useUiText();
  const localizeFeedback = useFeedbackText();
  const [request, setRequest] = useState<PickRequest | null>(null);
  const resolver = useRef<((choice: TemplateChoice) => void) | null>(null);
  const { confirm, confirmDialog } = useConfirm();
  const [sharedFolderOpen, setSharedFolderOpen] = useState(false);
  /**
   * A9 — the dialog's OWN message region. A refusal reported to the command
   * toast is rendered under this modal's backdrop and never read; this is where
   * a reason the operator must act on has to land.
   */
  const [message, setMessage] = useState<ModalMessage | null>(null);
  const layoutEditor = useControlLiveLayoutEditor(
    (templateId, target) => {
      if (request?.channel !== target) {
        reportCommandSuccess('Multi-plate layout saved');
        return;
      }
      void window.cg.templates
        .list({ channel: target })
        .then((templates) => {
          setRequest((current) =>
            current?.channel === target ? { ...current, templates } : current,
          );
          setSelected(templates.find((template) => template.templateId === templateId) ?? null);
        })
        .catch(() => reportCommandSuccess('Multi-plate layout saved'));
    },
    (text) => {
      if (request !== null) setMessage({ role: 'refusal', text });
      else reportCommandError(text);
    },
  );
  /*
    `B-212` — WHERE the items that refused a deletion are, so the dialog can offer the
    way there. _"2 stack item(s) still use this template — remove them (or Remove All)"_ was
    the sentence he read; ADDENDUM C §C4(c) then took the developer vocabulary and the plural
    hack out of the replacement too. _"2 stack item(s) still use this template — remove them (or Remove All)
    first."_ was read on 2026-09-04 by an operator whose rows all said EMPTY (the two
    items sat on layers 60 and 61, which no row shows); the sentence's only concrete
    remedy was the sweeping one, and it was taken. A refusal that withholds the precise
    remedy while naming the destructive one is steering toward it.

    Now each place gets its own line under the list: a ROW gets "Show <row>" (close
    this, scroll there, select it); a layer no row shows gets a confirm-gated removal
    of THAT item alone. Neither mentions Remove All.
  */
  const [references, setReferences] = useState<readonly TemplateReference[]>([]);
  /*
    The bank, so a reference is named as the Layers table names its row — the same
    `referenceRowName` / `describeReferencePlace` the bridge's sentence was built with.

    PULLED AT THE MOMENT OF THE REFUSAL, not subscribed. This hook is mounted by every
    `LayerRow`, and a bank subscription here would be thirty subscriptions for a dialog
    that needs the value only while it is naming places — the first cut did exactly that,
    and seven unrelated row suites went red on a bridge stub with no `fixedLayers`. The
    template list beside it is pulled at open time for the same reason. Offline the pull
    is refused (R-006) and resolves to `null`: the places are then named as CasparCG
    names them, which is still somewhere the operator can find.
  */
  // `MULTI-CHANNEL-01` — every declared bank: a reference is named from its own channel's bank.
  const [bank, setBank] = useState<readonly FixedLayerBank[] | null>(null);
  /*
    Phase 8 — the reference's search and kind filter. Session state of the dialog: both
    reset when it opens, because a filter left over from the last row's pick would hide
    templates from this one without saying so.
  */
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<KindFilter>('all');
  /** Phase 8 — a package is being dragged over the dialog; lights the body, the drop target. */
  const [dragging, setDragging] = useState(false);
  /*
    HOW MANY ROWS hold each template — read out in the aside for the SELECTED template.

    🔴 `UI-POLISH-01` C — this was the `Manage` view's usage line (`RUNTIME-REPAIR-04`). The
    owner retired `Manage` on 2026-09-26 and the line moved to the selected template's details,
    which is where "every function except the list itself survives" put it.

    The count is pulled when the picker opens, not subscribed: this hook is mounted by every
    `LayerRow`, and a stack subscription here would be thirty of them for a number that is
    read while one short-lived list is on screen. It is the same reason the template list and
    the bank are pulled rather than subscribed (see `bank`).

    ⚠ IT IS INFORMATION, NEVER A GATE. The reference DISABLES its Delete for a template in
    use; this console does not, and must not. `window.cg.stack.snapshot()` can legitimately
    answer `[]` inside the `B-092` bootstrap window, and a control disabled on that would
    refuse a lawful deletion with nothing the operator could do about it. The BRIDGE decides
    — it refuses `in-use` and names the places, and `B-212` turns each into a remedy.
  */
  const [usage, setUsage] = useState<ReadonlyMap<string, number>>(new Map());
  /*
    🔴 `PAGE-REBUILD-01` (`C-034`) — the templates on this list that this console's runtime cannot
    rebuild (imported before CG Bridge kept their packages, or their rebuild failed). PULLED at open
    and on every catalogue change while open, for the reason the list and the usage are: this hook is
    mounted by every row. A bridge that cannot answer lists nothing — the line is a courtesy, never a
    gate, and it must not claim templates it cannot name.
  */
  const [reimport, setReimport] = useState<readonly TemplateInfo[]>([]);
  const readReimport = useCallback(async (onChannel: number | undefined): Promise<void> => {
    try {
      const plan = await window.cg.templates.rebuildPlan({
        build: pageBuildOf(APP_VERSION, appFontsCss),
        ...(onChannel !== undefined && { channel: onChannel }),
      });
      setReimport(plan.reimport.map((entry) => entry.template));
    } catch {
      setReimport([]);
    }
  }, []);
  /*
    🔴 `RUNTIME-REPAIR-05` — THE SELECTION. The owner reversed the one-press contract
    after seeing the built picker: a row is now SELECTED, the aside reads the selection out,
    and the footer's primary commits it.

    ⚠ The refusal did not move with the press, only its PLACE did. `requiredBankFor` is
    still the one predicate, still the same one the bridge refuses on; a template the row
    cannot take is still listed, still chipped, and is now also SELECTABLE — so the operator
    can read the full reason in the aside instead of meeting a control that does nothing. What
    stops the load is `loadable`, guarding the ONE commit path every gesture goes through.
  */
  const [selected, setSelected] = useState<TemplateInfo | null>(null);
  /*
    IMPORTING — a station act that registers a package and loads nothing; on success the operator
    is on this list with the new template selected, one press from the row.

    🔴 `UI-POLISH-01` D (the owner, 2026-09-26): there is no Import DIALOG any more. It was kept
    for a checking-and-validating step (`design.md` §21.9, "the import wizard") that was never
    built, so it was one extra click. `Import a .vcg` opens the OS chooser directly, and a `.vcg`
    dropped on the list imports the same way. `importBusy` holds the door while one runs.
  */
  const [importBusy, setImportBusy] = useState(false);
  const [importingFileName, setImportingFileName] = useState<string | null>(null);
  const [busyLabel, setBusyLabel] = useState<'Importing' | 'Reloading' | 'Exporting'>('Importing');
  /** R-108 — original sources available to this console for the open channel. */
  const [templateSources, setTemplateSources] = useState<ReadonlyMap<string, TemplateSourceRecord>>(
    new Map(),
  );
  const refreshTemplateSources = useCallback(
    async (onChannel: number | undefined): Promise<void> => {
      const records = await loadTemplateSources();
      setTemplateSources(
        new Map(
          records
            .filter(
              (record) =>
                record.channel === (onChannel ?? null) &&
                (record.shared === undefined ||
                  (sharedFolderAvailable &&
                    record.shared.bridgeAddress === window.cg.link.bridgeAddress())),
            )
            .map((record) => [record.templateId, record] as const),
        ),
      );
    },
    [sharedFolderAvailable],
  );
  /** This dialog's OWN hidden `.vcg` input — the row's is no longer in the import path. */
  const fileRef = useRef<HTMLInputElement | null>(null);
  /** The latest `runImport`, for the drop handler declared before it. */
  const runImportRef = useRef<(pick: () => Promise<PickedTemplatePackage | null>) => Promise<void>>(
    () => Promise.resolve(),
  );
  // D-137 / C-015 — SUBSCRIBED, unlike the template list beside it, because the
  // assignments are bridge-owned and a second console can bind a plate while
  // this dialog is open. The list is browser-local, so a snapshot is right for
  // it and wrong for this.
  useSyncExternalStore(subscribeSources, sourcesVersion);
  /*
    `CHANNEL-SOURCES-01` — the defaults a template would take are those of the row's own channel. A
    pick with no destination names no row, so it has no channel whose defaults could be missing, and
    it claims none; every console door (`LayerRow`) passes one.
  */
  const channel = request?.channel;
  const displayScope = channel === undefined ? t('this station') : listScope(channel);
  const catalogue = request?.templates;
  const loadThumbnail = useMemo(() => {
    if (!templateThumbnailsAvailable || channel === undefined || catalogue === undefined)
      return undefined;
    return createCatalogueThumbnailLoader(channel);
  }, [templateThumbnailsAvailable, channel, catalogue]);
  const loadLayoutPosters = useMemo(createLayoutPosterPreviewLoader, [loadThumbnail]);
  const unassigned = useCallback(
    (template: TemplateInfo): string[] =>
      channel === undefined
        ? []
        : unassignedPlateIds(
            currentSourceAssignments(),
            channel,
            template.templateId,
            (template.liveSources?.sources ?? []).map((s) => s.sourceId),
            controlLiveLayoutDefaults(template.controlLiveLayout),
          ),
    [channel],
  );

  /*
    🔴 `CONSOLE-POLISH-01` (`B-300`) — **WHILE OPEN, THE LIST FOLLOWS CG BRIDGE.** Every
    `templates.changed` re-reads this channel's list: a template another console imported appears, one
    it re-imported is the new version (and stays chosen), one it removed goes — and stops being the
    selection, so `Load` cannot send it. When the removed one WAS the selection, the region says who
    removed it. Subscribed only while the dialog is open: this hook is mounted by every row.
  */
  const open = request !== null;
  const selectedRef = useRef<TemplateInfo | null>(null);
  selectedRef.current = selected;
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    const relist = (): void => {
      window.cg.templates.list(listRequest(channel)).then(
        (templates) => {
          if (!alive) return;
          setRequest((current) => (current === null ? null : { ...current, templates }));
          setSelected((current) =>
            current === null
              ? null
              : (templates.find((t) => t.templateId === current.templateId) ?? null),
          );
        },
        // An unanswered re-read leaves the list as it was; the next change re-reads again.
        () => undefined,
      );
      // `PAGE-REBUILD-01` — a rebuild, a re-import or a failure changes who must be re-imported.
      void readReimport(channel);
    };
    const offChanged = window.cg.templates.onChanged(relist);
    const offActed = subscribeTemplateActs((act, fromHere) => {
      if (act.act !== 'remove' || fromHere) return;
      if (act.channel !== null && act.channel !== channel) return;
      if (selectedRef.current?.templateId !== act.templateId) return;
      setSelected(null);
      setReferences([]);
      setMessage({ role: 'notice', text: removedElsewhereLine(act) });
    });
    return () => {
      alive = false;
      offChanged();
      offActed();
    };
  }, [open, channel, readReimport]);

  /**
   * Read how many rows hold each template — the aside's usage line.
   *
   * A failure to read the stack is NOT a failure: the count is a courtesy line in the details,
   * and an unknown count simply does not claim a number.
   *
   * `CHANNEL-TEMPLATES-01` — the rows ON `channel`: a removal from this channel's list is refused
   * by this channel's rows alone, so they are the ones worth counting.
   */
  const readUsage = useCallback(async (onChannel: number | undefined): Promise<void> => {
    /*
      ⚠ `try`, not `.catch` — a bridge whose `stack` has no `snapshot` at all throws
      SYNCHRONOUSLY, and a rejection handler never sees it. That is not hypothetical here: this
      hook is mounted by every `LayerRow`, so it meets every stub any row suite installs, and an
      earlier cut of this file took seven unrelated suites red by assuming a channel was there.
    */
    let items: readonly { templateId: string; slot?: { channel: number } | undefined }[] = [];
    try {
      items = await window.cg.stack.snapshot();
    } catch {
      items = [];
    }
    const counts = new Map<string, number>();
    for (const item of items) {
      if (onChannel !== undefined && item.slot?.channel !== onChannel) continue;
      counts.set(item.templateId, (counts.get(item.templateId) ?? 0) + 1);
    }
    setUsage(counts);
  }, []);

  const pickTemplate = useCallback(
    async (
      title: string,
      accepts: 'low' | 'high',
      destination?: PickDestination,
    ): Promise<TemplateChoice> => {
      // `CHANNEL-TEMPLATES-01` — the destination row's channel's list, and no other.
      const templates = await window.cg.templates.list(listRequest(destination?.channel));
      return new Promise<TemplateChoice>((resolve) => {
        resolver.current = resolve;
        setQuery('');
        setKind('all');
        setDragging(false);
        setImportBusy(false);
        setImportingFileName(null);
        setBusyLabel('Importing');
        setUsage(new Map());
        setTemplateSources(new Map());
        // A selection is per-opening: the row that asked last time is not this row.
        setSelected(null);
        setReimport([]);
        setRequest({
          title,
          templates,
          accepts,
          destination: destination ?? null,
          mode: 'load',
          channel: destination?.channel,
        });
        void readUsage(destination?.channel);
        void readReimport(destination?.channel);
        void refreshTemplateSources(destination?.channel);
      });
    },
    [readUsage, readReimport, refreshTemplateSources],
  );

  /**
   * R-108 — the direct header door. It opens the current channel's catalogue even when every row
   * is occupied, and deliberately has no destination or Load commit: this surface is for import,
   * Reload, inspection and removal. Row LOAD remains the one binding path.
   */
  const openTemplateLibrary = useCallback(
    async (onChannel: number): Promise<void> => {
      try {
        const templates = await window.cg.templates.list(listRequest(onChannel));
        resolver.current = null;
        setQuery('');
        setKind('all');
        setDragging(false);
        setImportBusy(false);
        setImportingFileName(null);
        setBusyLabel('Importing');
        setUsage(new Map());
        setTemplateSources(new Map());
        setSelected(null);
        setReimport([]);
        setRequest({
          title: `Templates · ${listScope(onChannel)}`,
          templates,
          accepts: 'high',
          destination: null,
          mode: 'manage',
          channel: onChannel,
        });
        void readUsage(onChannel);
        void readReimport(onChannel);
        void refreshTemplateSources(onChannel);
      } catch (err) {
        reportCommandError(feedbackFailure(err, 'The template list could not be opened.'));
      }
    },
    [readUsage, readReimport, refreshTemplateSources],
  );

  /**
   * R-005, re-homed. The BRIDGE decides whether a removal is allowed (it
   * refuses while any row still references the template) and supplies the
   * operator-facing reason; this only asks, then re-lists.
   *
   * 🔴 `CHANNEL-TEMPLATES-01` — FROM THE ROW'S CHANNEL ONLY: the template leaves this channel's
   * list, refused while a row on this channel holds it; every other channel keeps it, and its
   * stored file stays while any channel lists it. Its Source defaults on this channel are kept —
   * nothing reads them while the channel does not list it, and a later import finds them again.
   */
  const deleteTemplate = useCallback(
    async (template: TemplateInfo, onChannel: number | undefined): Promise<void> => {
      const label = templateDisplayName(template);
      const scope = onChannel === undefined ? t('this station') : listScope(onChannel);
      const ok = await confirm({
        title: t('Remove “{name}” from {scope}?', { name: label, scope }),
        /*
          🔴 `MODAL-CHROME-10` ADDENDUM D §D3(a) — THE DESTRUCTIVE MARK. It is the default now
          (see `ConfirmRequest.destructive`); this line is not needed and is not written. What
          IS written is why the shape below changed.
        */
        // §6 — the word "library" named a panel that no longer exists. What is
        // true, and what the operator needs to know, is the SCOPE: this is not a
        // local tidy-up — and since `CHANNEL-TEMPLATES-01` the scope is the CHANNEL,
        // named in the title, the question and the commit alike.
        //
        // ~~A9 — …and the FALLOUT: the plate bindings go with it.~~ They no longer do:
        // a channel's Source defaults are never deleted by a template action (the
        // owner, 2026-09-28), so the clause that said so is gone rather than reworded.
        /*
          🔴 ADDENDUM D §D3(b) — **THE TWO-PART SHAPE, WHICH THE SUB-FAMILY ALREADY HAD.** Station
          setup's destructive confirms state the ACT as a short question naming the thing, and
          only then give the consequence. This went straight to the consequence paragraph — one
          block of prose under a title, with no line the eye lands on first.

          🔴 **RESTRUCTURED, NOT REWRITTEN.** Every clause of the consequence survives verbatim:
          the `.vcg` re-import, the plate bindings, and the rule that a row still holding it must
          be cleared with the row's own REMOVE first. It was better than the shape it sat in.

          ⚠ The name is in a `<bdi>` inside the `<strong>` (ADDENDUM B, golden rule 11): a
          Persian template name between an English verb and an English preposition is exactly
          the case where the neutrals around it get placed by the bidi algorithm rather than by
          us.
        */
        body: (
          <>
            <p className="cg-confirm-copy">
              {insertName(
                t('Remove {name} from {scope}?', { scope }),
                '{name}',
                <strong>
                  <bdi>{label}</bdi>
                </strong>,
              )}
            </p>
            <p className="cg-confirm-copy">
              {t(
                "“{name}” is removed from {scope} for every browser. This cannot be undone — the .vcg must be re-imported. A row still holding it must be cleared with the row's own REMOVE first.",
                { name: label, scope },
              )}
            </p>
          </>
        ),
        confirmLabel: t('Remove from {scope}', { scope }),
        tone: 'remove',
      });
      if (!ok) return;
      setMessage(null);
      setReferences([]);
      // `B-300` — this console's own removal: its publish must never read as another console's.
      const withdraw = noteOwnRemoval(template.templateId, onChannel);
      try {
        const res = await window.cg.templates.remove({
          templateId: template.templateId,
          ...(onChannel !== undefined && { channel: onChannel }),
        });
        if (!res.ok) {
          withdraw();
          // IN THE DIALOG, not the toast. The entry is still listed, because it
          // is still there — the two together are the honest report.
          setMessage({
            role: 'refusal',
            text: feedbackProblem(res.message, 'The template could not be removed.'),
          });
          // `B-212` — and the places, each with its remedy, under the list. The bank is
          // read now, for these names; see the note at `bank`.
          setBank(await window.cg.fixedLayers.banks().catch(() => null));
          setReferences(res.references ?? []);
          return;
        }
        reportCommandSuccess(feedback('Removed · {name}', { name: label }));
        await deleteTemplateSource(template.templateId, onChannel);
        await refreshTemplateSources(onChannel);
        const templates = await window.cg.templates.list(listRequest(onChannel));
        setRequest((current) => (current === null ? null : { ...current, templates }));
      } catch (err) {
        withdraw();
        setMessage({
          role: 'refusal',
          text: feedbackFailure(err, 'The template could not be removed.'),
        });
      }
    },
    [confirm, refreshTemplateSources, t],
  );

  const cancelPackageQuestion = useRef<(() => void) | null>(null);
  const settle = useCallback((choice: TemplateChoice): void => {
    setSharedFolderOpen(false);
    setRequest(null);
    setMessage(null);
    setReferences([]);
    setDragging(false);
    setSelected(null);
    // Closing Templates cancels an unanswered package question.
    const cancel = cancelPackageQuestion.current;
    cancelPackageQuestion.current = null;
    cancel?.();
    const resolve = resolver.current;
    resolver.current = null;
    resolve?.(choice);
  }, []);

  /*
    🔴 `B-352` — **A PACKAGE WHOSE ID THIS CHANNEL ALREADY LISTS IS A QUESTION, NOT A REPLACEMENT.** It
    is asked in the dialog's own message region (a toast would sit under the backdrop): Update that
    template — the default, first and primary: its rows and Source defaults stay — or Add as a new
    template beside it. The import waits for the answer; closing the dialog answers no.
  */
  const askOnClash = useCallback<ChooseOnClash>(
    (existing) =>
      new Promise((resolve) => {
        const name = templateDisplayName(existing);
        const answer = (choice: ImportClashChoice): void => {
          cancelPackageQuestion.current = null;
          setMessage(null);
          resolve(choice);
        };
        cancelPackageQuestion.current = () => resolve(null);
        setMessage({
          role: 'notice',
          text: feedback('“{name}” is already on this channel.', { name }),
          remedies: (
            <>
              <Button variant="primary" onClick={() => answer('update')}>
                {insertName(
                  t('Update “{name}”'),
                  '{name}',
                  <IsolatedName alignWithInterface>{name}</IsolatedName>,
                )}
              </Button>
              <Button variant="secondary" onClick={() => answer('add')}>
                {t('Add as a new template')}
              </Button>
            </>
          ),
        });
      }),
    [t],
  );

  const askReplaceSource = useCallback(
    (target: TemplateInfo, filename: string, incoming: TemplateInfo): Promise<boolean> =>
      new Promise((resolve) => {
        const answer = (approved: boolean): void => {
          cancelPackageQuestion.current = null;
          setMessage(null);
          resolve(approved);
        };
        cancelPackageQuestion.current = () => resolve(false);
        setMessage({
          role: 'notice',
          text: feedback('“{file}” contains a different package.', { file: filename }),
          detail: feedback('Replace “{target}” on this channel with “{incoming}” from this file?', {
            target: templateDisplayName(target),
            incoming: incoming.name ?? filename,
          }),
          remedies: (
            <>
              <Button variant="primary" onClick={() => answer(true)}>
                {t('Replace from this file')}
              </Button>
              <Button variant="secondary" onClick={() => answer(false)}>
                {t('Cancel replacement')}
              </Button>
            </>
          ),
        });
      }),
    [t],
  );

  /**
   * `B-212` — the precise remedy for an item NO ROW SHOWS: remove that one item, after
   * a confirm that names its layer and says what removing it does. This is the
   * alternative to Remove All, which is what the old sentence left the operator with.
   */
  const removeReference = useCallback(
    async (reference: TemplateReference): Promise<void> => {
      const place = playoutEngineWording(describeReferencePlace(reference, bank), engine);
      const ok = await confirm({
        title: t('Remove that item?'),
        body: t(
          'The item {place} is not on any row this station shows. Removing it clears its layer — if it is on air, it comes off — and frees the template. No row is touched.',
          { place },
        ),
        confirmLabel: t('Remove item'),
        tone: 'remove',
      });
      if (!ok) return;
      try {
        const res = await window.cg.stack.remove({ itemId: reference.itemId });
        if (!res.accepted) {
          /*
            ⚠ This read `stack.remove answers a bare accepted; there is no code to quote` —
            and that stopped being true when `R-017` added `errorCode` to the response
            (`stack.ts` records the history). So the refusal said only that something could
            not be removed, on the one path where the reason is the whole point: an item on
            air is refused, and the operator needs to be told to take it off air first.

            `errorCodeMessage` maps the code to the ONE canonical sentence
            (`REMOVE_ON_AIR_REASON`), with our own placing as the detail.
          */
          setMessage({
            role: 'refusal',
            text:
              errorCodeMessage(res.errorCode, feedback) ??
              feedback('The item {place} could not be removed.', { place }),
            detail: feedback('The item {place}.', { place }),
          });
          return;
        }
        setReferences((current) => current.filter((r) => r.itemId !== reference.itemId));
        // The count in the aside changed with it.
        void readUsage(channel);
        setMessage({
          role: 'notice',
          // A message that names a control has to name the control that is actually there:
          // the row's icon is `Remove <name> from CH n` (`CHANNEL-TEMPLATES-01`).
          text: feedback('Removed the item {place}. Press Remove again to remove the template.', {
            place,
          }),
        });
      } catch (err) {
        setMessage({
          role: 'refusal',
          text: feedbackFailure(err, 'The item could not be removed.'),
        });
      }
    },
    [bank, channel, confirm, engine, readUsage, t],
  );

  /*
    Phase 8 — `02`'s drop target, on the WHOLE dialog body. `dragover` must be cancelled or the
    browser refuses the drop; the file, whatever it is, goes to the import chain untouched
    (see the module note — the chain's `verify` is the one gate).
  */
  const onDragOver = useCallback((e: DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    setDragging(true);
  }, []);
  const onDragLeave = useCallback((e: DragEvent<HTMLDivElement>): void => {
    // Leaving a CHILD fires this too; only a leave of the body itself dims the zone.
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragging(false);
  }, []);
  /*
    ⭐ `RUNTIME-REPAIR-05` — A DROP NO LONGER RESOLVES THE PICK. It used to hand the file back
    to `LayerRow`, which imported it and bound it to the row in one gesture. Importing is a
    STATION act, and 🔴 `UI-POLISH-01` D made it a DIRECT one: a dropped package IMPORTS, exactly
    as a file from `Import a .vcg`'s chooser does, and the operator lands on the list with the new
    template selected; the load is still a separate press. The bytes take the identical path
    either way — `importVcgToStation` → `importVcgFile` → `verify → unpack → B-196 → render` — so
    nothing about what is refused changed with the gesture that starts it. It depends on the
    installed app letting an OS drag reach the page (`dragDropEnabled: false`, `FIELD-FIXES-01` F).
  */
  const onDrop = useCallback(
    (e: DragEvent<HTMLDivElement>): void => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (importBusy || file === undefined) return;
      void runImportRef.current(() => Promise.resolve({ file }));
    },
    [importBusy],
  );

  /**
   * Can THIS template go onto THIS row? The one predicate, asked once.
   *
   * ⚠ Every gesture that could commit a load asks this same function — the footer's primary,
   * `Enter`, and a double-click. `B-161`'s lesson one layer up: a decision gated at two places
   * is a decision that will eventually be made twice, differently.
   */
  const loadable = useCallback(
    (template: TemplateInfo | null): boolean =>
      template !== null &&
      request !== null &&
      request.mode === 'load' &&
      requiredBankFor(template) === request.accepts,
    [request],
  );

  /** Commit the selection. The ONE path out of this dialog with a template in it. */
  const commit = useCallback(
    (template: TemplateInfo | null): void => {
      if (!loadable(template)) return;
      settle(template);
    },
    [loadable, settle],
  );

  /**
   * `Enter` commits the selection, exactly as the footer's primary does.
   *
   * On the LIST rather than on a row, so it works whether focus sits on the row the operator
   * just clicked or on the search box they filtered with — and it routes through `commit`,
   * so a refused template is refused here for the same reason and by the same call.
   */
  const onListKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>): void => {
      if (e.key !== 'Enter' || e.defaultPrevented) return;
      if (selected === null || !loadable(selected)) return;
      e.preventDefault();
      commit(selected);
    },
    [commit, loadable, selected],
  );

  /**
   * Import a package into the STATION. Registers; loads nothing.
   *
   * On success the new template is SELECTED on the list, so the next press is the load: the
   * import is over, and what happens to a row is still the operator's separate decision.
   */
  const runImport = useCallback(
    async (pick: () => Promise<PickedTemplatePackage | null>): Promise<void> => {
      setMessage(null);
      setReferences([]);
      let picked: PickedTemplatePackage | null;
      try {
        picked = await pick();
      } catch (err) {
        setMessage({
          role: 'refusal',
          text: feedbackFailure(err, 'The package could not be selected.'),
        });
        return;
      }
      // Closing the operating-system chooser is not an import and must not flash a busy surface.
      if (picked === null) return;
      const { file } = picked;
      const source = picked.handle ?? picked.shared;
      setBusyLabel('Importing');
      setImportBusy(true);
      setImportingFileName(file.name);
      try {
        // `CHANNEL-TEMPLATES-01` — onto the row's channel's list, and no other.
        // `B-352` — a package whose id the channel lists asks Update / Add as a new template.
        const template = await importVcgToStation(
          () => Promise.resolve(file),
          channel,
          askOnClash,
          source,
        );
        if (template === null) return; // The injected file means this is defensive only.
        if (source !== undefined) {
          await refreshTemplateSources(channel);
        }
        const templates = await window.cg.templates.list(listRequest(channel));
        setRequest((current) => (current === null ? null : { ...current, templates }));
        setSelected(template);
      } catch (err) {
        /*
          IN THE PICKER'S OWN MESSAGE REGION — one line. `importVcgFile` throws the operator-facing
          sentence naming the file (`“x.vcg” failed verification…`); reporting it to the command
          toast would render it UNDER this dialog's backdrop, which is the A9 defect one surface
          over. The package registered nothing, so the list is still true.
        */
        setMessage({
          role: 'refusal',
          text: feedbackFailure(err, 'The package could not be imported.'),
        });
      } finally {
        setImportBusy(false);
        setImportingFileName(null);
      }
    },
    [askOnClash, channel, refreshTemplateSources],
  );

  /** `Import a .vcg`'s own press: the OS file chooser, directly — no dialog of ours between. */
  const openImport = useCallback((): void => {
    if (templateSourcePickerSupported()) {
      void runImport(() => pickTemplatePackage());
      return;
    }
    const input = fileRef.current;
    if (input !== null) {
      void runImport(async () => {
        const file = await pickFile(input);
        return file === null ? null : { file };
      });
    }
  }, [runImport]);

  const exportLayout = async (template: TemplateInfo): Promise<void> => {
    if (importBusy) return;
    const stem = templateDisplayName(template)
      .replace(/\.vcg$/i, '')
      .replace(/[\p{Control}\\/:*?"<>|]/gu, '-')
      .replace(/^[. ]+|[. ]+$/g, '');
    const reserved = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(stem);
    const name = `${reserved ? '_' : ''}${stem || t('Live layout')}.vcg`;
    setMessage(null);
    setReferences([]);
    setBusyLabel('Exporting');
    setImportBusy(true);
    setImportingFileName(name);
    try {
      const { bytes } = await readSavedControlLiveLayoutPackage(template.controlLiveLayoutSource);
      const result = await saveFile(
        new Blob([bytes], { type: 'application/octet-stream' }),
        name,
        t('Apasai CG template package'),
        '.vcg',
      );
      if (result.kind === 'saved')
        setMessage({
          role: 'notice',
          text: feedback('Saved “{name}”.', { name: result.handle.name }),
        });
      if (result.kind === 'download')
        setMessage({ role: 'notice', text: feedback('Download started for “{name}”.', { name }) });
    } catch (error) {
      setMessage({
        role: 'refusal',
        text: feedbackFailure(error, 'The layout could not be exported.'),
      });
    } finally {
      setImportBusy(false);
      setImportingFileName(null);
      setBusyLabel('Importing');
    }
  };

  /** R-108 — one implementation behind the per-template and Reload-all doors. */
  const runReload = useCallback(
    async (
      templates: readonly TemplateInfo[],
      policy: ReloadDataPolicy,
      reviewSourceChange: boolean,
    ): Promise<void> => {
      setMessage(null);
      setReferences([]);
      setBusyLabel('Reloading');
      setImportBusy(true);
      let reloaded = 0;
      let resetRows = 0;
      const failures: string[] = [];
      try {
        for (const template of templates) {
          const source = templateSources.get(template.templateId);
          if (source === undefined) continue;
          const filename = templateSourceName(source);
          setImportingFileName(filename);
          try {
            const result = await reloadTemplateSource(
              template,
              channel,
              source,
              policy,
              reviewSourceChange
                ? (incoming) => askReplaceSource(template, filename, incoming)
                : undefined,
            );
            if (result === null) continue;
            reloaded += 1;
            resetRows += result.resetRows;
          } catch (err) {
            failures.push(feedbackFailure(err, 'The template could not be reloaded.'));
          }
        }
        await refreshTemplateSources(channel);
        const listed = await window.cg.templates.list(listRequest(channel));
        setRequest((current) => (current === null ? null : { ...current, templates: listed }));
        setSelected((current) =>
          current === null
            ? null
            : (listed.find((template) => template.templateId === current.templateId) ?? null),
        );
        if (failures.length > 0) {
          setMessage({
            role: 'refusal',
            text:
              reloaded === 0
                ? (failures[0] ?? 'No template was reloaded.')
                : feedback('{complete} template(s) reloaded; {failed} failed.', {
                    complete: reloaded,
                    failed: failures.length,
                  }),
            ...(reloaded > 0 || failures.length > 1 ? { detail: failures.join(' ') } : {}),
          });
        } else if (reloaded > 0) {
          const reload = feedback(
            reloaded === 1 ? 'Reloaded · {count} template' : 'Reloaded · {count} templates',
            { count: reloaded },
          );
          const rows =
            policy === 'file-defaults'
              ? feedback(resetRows === 1 ? '{count} row reset' : '{count} rows reset', {
                  count: resetRows,
                })
              : feedback('current row data kept');
          reportCommandSuccess(`${reload} · ${rows}`);
        }
      } catch (error) {
        setMessage({
          role: 'refusal',
          text: feedbackFailure(error, 'The template list could not be refreshed.'),
        });
      } finally {
        setImportBusy(false);
        setImportingFileName(null);
        setBusyLabel('Importing');
      }
    },
    [askReplaceSource, channel, refreshTemplateSources, templateSources],
  );

  /** Ask which data authority wins before any package is read. */
  const askReload = useCallback(
    (templates: readonly TemplateInfo[], reviewSourceChange = false): void => {
      if (templates.length === 0 || importBusy) return;
      const label = templateDisplayName(templates[0] as TemplateInfo);
      const answer = (policy: ReloadDataPolicy): void => {
        setMessage(null);
        void runReload(templates, policy, reviewSourceChange);
      };
      setMessage({
        role: 'notice',
        text:
          templates.length === 1
            ? feedback('Reload “{name}” from the original file?', { name: label })
            : feedback('Reload {count} templates from the original files?', {
                count: templates.length,
              }),
        detail: feedback(
          'Choose whether rows already in CG Control keep their current data or return to the defaults in the reloaded package.',
        ),
        remedies: (
          <>
            <Button variant="primary" onClick={() => answer('keep')}>
              {t('Reload and keep current data')}
            </Button>
            <Button variant="secondary" onClick={() => answer('file-defaults')}>
              {t('Reload and use file defaults')}
            </Button>
          </>
        ),
      });
    },
    [importBusy, runReload, t],
  );
  // The drop handler is declared above `runImport`; it reads the latest one through this ref.
  runImportRef.current = runImport;

  /*
    🔴 `MODAL-CHROME-10` ADDENDUM C §C4 — **ONE REFUSAL, ONE SURFACE.**

    The in-use refusal used to render TWICE, and the owner photographed both halves without
    either being recognisable as the other: the pinned amber banner carried the sentence, and a
    SECOND block under the list repeated every place as a bare fragment beside a floating blue
    `Show <name>` button. Two elements, one refusal, and the fragment read as debris because
    nothing around it said what it belonged to.

    🔴 **THE BANNER SURVIVES; the loose block is gone.** The banner is the one that is PINNED —
    `Modal`'s message region sits outside the scrolling body, which is the whole reason it
    exists (a refusal the operator has to scroll to find is a silent one, and the A9 defect).
    The block under the list could be scrolled away from the sentence that explained it.

    ⚠ **WHAT THE BLOCK WAS RIGHT ABOUT IS KEPT** — `B-212`'s remedies. A refusal that names
    only the sweeping way out steers toward the sweeping way out, on a live station. Each place
    still gets its own control; the controls now sit INSIDE the message that names them
    (`Notice`'s `remedies`), so there is nothing floating beside anything.

    ⚠ **EVERY NAME IS ISOLATED (ADDENDUM B, golden rule 11).** A row name is Persian, the label
    around it is English, and the parentheses and the layer number are NEUTRALS: joined into one
    text node their placement is the bidi algorithm's decision rather than ours. The button's
    LINE stays LTR chrome and only the name goes in a `<bdi>`.
  */
  const remedies =
    references.length === 0
      ? null
      : references.map((reference) => {
          const rowName = referenceRowName(reference, bank);
          const slot = reference.slot;
          const place = playoutEngineWording(describeReferencePlace(reference, bank), engine);
          if (rowName === null || slot === undefined) {
            return (
              <Button
                key={reference.itemId}
                variant="danger"
                aria-label={t('Remove the item {place}', { place })}
                onClick={() => void removeReference(reference)}
              >
                {t('Remove that item')}
              </Button>
            );
          }
          return (
            <Button
              key={reference.itemId}
              variant="secondary"
              /*
                🔴 §C4(e) — `Show` ALONE DOES NOT SAY WHAT HAPPENS. On a playout console the
                operator cannot afford to wonder whether a press moves something on SCREEN or
                on AIR, and this one only scrolls the layer table to the row and opens it. So
                the label says the act, and the `title` says it in full.
              */
              title={t('Close this dialog and go to the row holding it — {place}', { place })}
              onClick={() => {
                // Close first, then ask the table to go there: the picker sits over the list,
                // and a scroll under a backdrop is not a remedy.
                settle(null);
                requestRowFocus(slot.layer);
              }}
            >
              {insertName(
                t('Go to {row} (layer {layer})', { layer: slot.layer }),
                '{row}',
                <IsolatedName alignWithInterface>{rowName}</IsolatedName>,
              )}
            </Button>
          );
        });

  const pickerDialog =
    request === null ? null : (
      <Modal
        title={
          request.mode === 'manage'
            ? t('Templates · {scope}', { scope: displayScope })
            : request.destination === null
              ? t(request.title)
              : t('Load onto {row}', { row: request.destination.rowName })
        }
        /*
          `RUNTIME-REPAIR-05` §3 — eleven words to five. It read "Choose a template already on
          this station, or import a .vcg package." — half of which advertised a control that
          has since moved to its own dialog. A sub-line is not the place to enumerate the
          doors on the surface below it.
        */
        subtitle={
          request.mode === 'manage'
            ? t('Import, reload or remove templates on {scope}.', { scope: displayScope })
            : t('Choose a template for this row.')
        }
        /* `REPAIR-03` B, audit row 98 — the reference draws a 42 px emblem in this head. */
        emblem={LayoutTemplate}
        size="library"
        busy={importBusy}
        onClose={() => settle(null)}
        {...(message !== null
          ? {
              message: {
                ...message,
                text: playoutEngineWording(localizeFeedback(message.text), engine),
                ...(message.detail === undefined
                  ? {}
                  : { detail: playoutEngineWording(localizeFeedback(message.detail), engine) }),
                ...(remedies === null ? {} : { remedies }),
              },
            }
          : {})}
        footer={
          <>
            {/*
              THE REFERENCE'S FOOTER SENTENCE — true of this product (see `FOOT_INFO`), on
              the surface where the operator is about to press the control it qualifies.
            */}
            {request.mode === 'load' ? (
              <span className="cg-tpl-foot-info" data-template-foot-info="">
                {t(FOOT_INFO)}
              </span>
            ) : (
              <span className="cg-tpl-foot-info" data-template-foot-info="manage">
                {t("Manage this channel's catalogue without loading a row.")}
              </span>
            )}
            {/*
              CANCEL FIRST IN DOM ORDER, like every other dialog. The row is
              right-aligned, so first-in-DOM is LEFTMOST and the primary action
              lands in the same corner it does everywhere else.

              It was last, and it was a `ghost` — no fill, no border, muted text,
              which reads as a line of static text rather than a control. `cancel`
              resolves to `neutral`: neutral must not mean invisible.
            */}
            <ModalAction actionRole="cancel" disabled={importBusy} onClick={() => settle(null)}>
              {t(request.mode === 'manage' ? 'Close' : 'Cancel')}
            </ModalAction>
            {/*
              §6 — IMPORT LIVES IN HERE, and it is not a convenience.

              `LOAD` opens this dialog, so if importing were not offered inside it
              the operator on a fresh install would meet an empty list telling him
              to import a `.vcg` with no way to do so. On a station with nothing
              loaded yet it is the only control that can do anything, which is
              exactly what makes it this dialog's PRIMARY — it now carries that
              weight through its role rather than through being placed first. The
              reference paints it quiet beside a `Load into` primary; with the row's
              press being the load, this is the one primary left.

              ⭐ SUPERSEDED, `RUNTIME-REPAIR-05`: import has its own dialog and its own door on
              the tools row, so the footer's one primary is the LOAD — below.
            */}
            {
              /*
                🔴 `RUNTIME-REPAIR-05` — THE PRIMARY IS THE LOAD, and it is the reference's own
                footer (`Load into Layer 5`). It names the row in the OPERATOR'S word rather than
                the drawing's layer number (golden rule 11): the row the picker was opened from
                is `Bed 1` or an alias, and that is what the destination card beside it says too.

                Disabled until a template is selected AND that template can go onto this row —
                the same `loadable` the keyboard and the double-click ask. `Import a .vcg` has
                left this bar for the search row, where the reference puts its own `Manage`.
              */
              request.mode === 'load' && (
                <ModalAction
                  actionRole="primary"
                  disabled={importBusy || !loadable(selected)}
                  data-template-commit=""
                  onClick={() => commit(selected)}
                >
                  {request.destination === null
                    ? t('Load onto this row')
                    : t('Load onto {row}', { row: request.destination.rowName })}
                </ModalAction>
              )
            }
          </>
        }
      >
        <div
          className="cg-tpl-body"
          data-template-body=""
          /*
            A package dropped ANYWHERE on this dialog is IMPORTED (`UI-POLISH-01` D), which is
            why the handlers are on the body and not on a zone. `data-template-dragging` is
            what says so while the file is in the air — without it the whole dialog is a drop
            target that gives no sign of being one.
          */
          data-template-dragging={dragging ? 'true' : 'false'}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          {importBusy ? (
            <div className="cg-tpl-import-progress" data-template-import-progress="" role="status">
              <span className="cg-tpl-import-progress__spinner" aria-hidden="true" />
              <strong>
                {t(
                  busyLabel === 'Exporting'
                    ? 'Exporting template…'
                    : busyLabel === 'Reloading'
                      ? 'Reloading template…'
                      : 'Importing template…',
                )}
              </strong>
              <bdi title={importingFileName ?? undefined}>{importingFileName}</bdi>
              <span>
                {busyLabel === 'Exporting'
                  ? t('Reading the saved package from CG Bridge.')
                  : t('Verifying and preparing the package.')}
              </span>
            </div>
          ) : (
            <>
              {/*
            🔴 `MODAL-CHROME-10` ADDENDUM D §D1 — **ONE TOOLS ROW, IN THE DIALOG'S CHROME.**
            (`CHANNEL-TEMPLATES-01` — every door on it acts on the row's channel's list.)

            Import was reachable from both views and sat in a different PLACE in each: measured
            in Chromium, x 710.8 in selection and x 1160.5 in Manage — a 450 px jump on a view
            switch. Trailing alignment could not fix it either, because the two rows are not the
            same width: the selection view's tools row lives INSIDE `.cg-tpl-main`, which stops
            367 px short of the frame to leave room for the 342 px aside, while Manage has no
            aside and runs the full body.

            So the row is not a property of either view any more. It is rendered ONCE, here,
            above the switch — which is what "one slot" has to mean when the views underneath it
            are shaped differently. Import is the trailing control, so its right edge is the
            row's right edge in both.

            ⚠ The KIND CHIPS stay inside `PickerList`: they filter that list. Only the STATION-level
            door and the thing that scopes the view belong to the chrome.

            `UI-POLISH-01` C — there is one view again (`Manage` is retired), and the row stays
            where it is: the tools row still reaches the divider, and the one door still ends it.
          */}
              <div className="cg-tpl-tools" data-template-tools="">
                <label className="cg-tpl-search" htmlFor="template-search">
                  <Icon icon={Search} size={16} />
                  <TextInput
                    id="template-search"
                    type="search"
                    placeholder={t('Search templates…')}
                    aria-label={t('Search templates')}
                    autoComplete="off"
                    dir="auto"
                    value={query}
                    onChange={setQuery}
                  />
                </label>
                {/*
              `RUNTIME-REPAIR-05` — IMPORT LIVES OUT HERE, not in the footer, because the
              footer's one primary is the LOAD. It sits at the end of the row, where the reference
              puts its own `Manage`: a station-level door, not about the row this dialog was
              opened from — which is why it belongs to the chrome rather than to a view.
              (`UI-POLISH-01` C — `Manage` itself is retired; delete is on each row.)
            */}
                <ImportDoor onImport={openImport} busy={importBusy} />
                {controlLiveLayouts && channel !== undefined && (
                  <Button
                    variant="neutral"
                    disabled={layoutEditor.busy}
                    onClick={() => void layoutEditor.open(channel)}
                  >
                    <Icon icon={Plus} size={14} /> {t('New multi-plate layout')}
                  </Button>
                )}
                {sharedFolderAvailable && (
                  <Button
                    variant="neutral"
                    disabled={importBusy}
                    onClick={() => setSharedFolderOpen(true)}
                  >
                    <Icon icon={FolderOpen} size={14} /> {t('Shared folder…')}
                  </Button>
                )}
                <Button
                  variant="neutral"
                  data-template-reload-all=""
                  disabled={
                    importBusy ||
                    request.templates.every((template) => !templateSources.has(template.templateId))
                  }
                  title={t(
                    'Reload every template whose original file is remembered on this CG Control',
                  )}
                  onClick={() =>
                    askReload(
                      request.templates.filter((template) =>
                        templateSources.has(template.templateId),
                      ),
                    )
                  }
                >
                  <Icon icon={RefreshCw} size={14} />
                  {t('Reload all')}
                </Button>
              </div>
              {/*
            🔴 `PAGE-REBUILD-01` (`C-034`) — THE TEMPLATES THIS CONSOLE CANNOT REBUILD, NAMED ONCE.
            Imported before CG Bridge kept the packages pages are built from (or their rebuild
            failed), so an earlier runtime's page is what they play. One line, each name isolated,
            the long form on hover; nothing else changes for them — no chip, no refusal.
          */}
              {reimport.length > 0 && (
                <div
                  className="cg-tpl-reimport"
                  data-template-reimport={String(reimport.length)}
                  title={t(REIMPORT_TITLE)}
                >
                  <Notice
                    noticeRole="notice"
                    aria="note"
                    text={reimportLine(reimport.length, t)}
                    remedies={reimport.map((t) => (
                      <IsolatedName alignWithInterface key={t.templateId} title={t.templateId}>
                        {templateDisplayName(t)}
                      </IsolatedName>
                    ))}
                  />
                </div>
              )}
              {
                /*
              `RUNTIME-REPAIR-04` — the reference's `.template-layout`: a main column that reads
              the list DOWN, and a 342 px aside beside it. The aside is fixed and the main
              column takes the rest, which is the drawing's own arrangement.
            */
                <div className="cg-tpl-layout" data-template-layout="">
                  <div className="cg-tpl-main">
                    {request.templates.length === 0 ? (
                      /*
                    The reference's `.empty` shape (a title over a sentence) carrying the app's
                    own sentence — it names the control that ends the emptiness rather than a
                    panel that no longer exists (§6).
                  */
                      <div className="cg-tpl-empty" data-template-empty="">
                        <h3>{t('Nothing on {scope} yet', { scope: displayScope })}</h3>
                        <p>{t('Import a .vcg package to begin.')}</p>
                        <Button variant="primary" disabled={importBusy} onClick={openImport}>
                          <Icon icon={FileUp} size={14} />
                          {t('Import a .vcg')}
                        </Button>
                      </div>
                    ) : (
                      <PickerList
                        request={request}
                        query={query}
                        kind={kind}
                        onKind={setKind}
                        unassigned={unassigned}
                        selected={selected}
                        onSelect={setSelected}
                        onCommit={commit}
                        reloadable={templateSources}
                        onReload={(template) => askReload([template], true)}
                        onDelete={(t) => void deleteTemplate(t, channel)}
                        onKeyDown={onListKeyDown}
                        loadThumbnail={loadThumbnail}
                      />
                    )}
                  </div>
                  <aside
                    className="cg-tpl-aside"
                    data-template-aside=""
                    aria-label={t(request.mode === 'manage' ? 'Template details' : 'Destination')}
                  >
                    {request.destination !== null && (
                      <div className="cg-tpl-dest" data-template-destination="">
                        <span className="cg-tpl-dest__icon" aria-hidden="true">
                          <Icon icon={Layers} size={18} />
                        </span>
                        <span className="cg-tpl-dest__text">
                          <span className="cg-tpl-dest__name">
                            {insertName(
                              t('Destination · {row}'),
                              '{row}',
                              <bdi>{request.destination.rowName}</bdi>,
                            )}
                          </span>
                          {/*
                        `R-028` — the real coordinate stays in the sentence, because this is
                        where an operator finds the layer they may have to clear by hand.
                      */}
                          <span className="cg-tpl-dest__meta">
                            {t(
                              request.accepts === 'low'
                                ? 'Live layer · on {coord}'
                                : 'Operator row · on {coord}',
                              { coord: request.destination.coord },
                            )}
                          </span>
                          <span className="cg-tpl-dest__meta">
                            {request.destination.holding === null
                              ? t('Empty — nothing loaded on it.')
                              : insertName(
                                  t('Holding {name}. Loading replaces it.'),
                                  '{name}',
                                  <bdi>{request.destination.holding}</bdi>,
                                )}
                          </span>
                        </span>
                      </div>
                    )}
                    {/*
                  🔴 `RUNTIME-REPAIR-05` — THE SELECTION, READ OUT. This is the half of the
                  reference's aside `REPAIR-04` argued away for want of a selection to describe;
                  the owner has since made the selection real, so it is built.

                  The order is the reference's: what it IS, then whether it can go here. The
                  VERDICT is last because it is the thing the operator acts on — and when it is
                  a refusal it carries the whole sentence, not the chip, because this is the one
                  place there is room for it.
                */}
                    {selected === null ? (
                      <p className="cg-tpl-aside__hint" data-template-aside-hint="">
                        {t('Choose a template to see its details.')}
                      </p>
                    ) : (
                      <div className="cg-tpl-pick" data-template-selected={selected.templateId}>
                        <p className="cg-tpl-pick__eyebrow">{t('Selected template')}</p>
                        {/* Golden rule 11 — the operator's word in the sentence, the id on the title. */}
                        <IsolatedName
                          alignWithInterface
                          className="cg-tpl-pick__name"
                          title={selected.templateId}
                        >
                          {templateDisplayName(selected)}
                        </IsolatedName>
                        {loadThumbnail !== undefined && (
                          <TemplatePickerThumbnail
                            templateId={selected.templateId}
                            kind={kindOf(selected)}
                            slot="detail"
                            load={loadThumbnail}
                            layoutSourceSha={
                              selected.controlLiveLayout === undefined
                                ? undefined
                                : selected.controlLiveLayoutSource
                            }
                            loadLayoutPosters={loadLayoutPosters}
                          />
                        )}
                        <dl className="cg-tpl-kv">
                          <dt>{t('Type')}</dt>
                          <dd>
                            {t(
                              kindOf(selected) === 'bed'
                                ? 'Live layout'
                                : templateTypeLabel(selected.templateType),
                            )}
                          </dd>
                          <dt>{t('Text fields')}</dt>
                          <dd>{String(operatorFieldCount(selected))}</dd>
                          <dt>{t('Plates')}</dt>
                          <dd>{String(selected.liveSources?.sources.length ?? 0)}</dd>
                          {/* `UI-POLISH-01` C — `Manage`'s usage line, here now that `Manage` is gone. */}
                          <dt>{t('Rows')}</dt>
                          <dd data-template-usage={String(usage.get(selected.templateId) ?? 0)}>
                            {(usage.get(selected.templateId) ?? 0) === 0
                              ? t('Not on any row')
                              : t(
                                  usage.get(selected.templateId) === 1
                                    ? 'Used by {count} row'
                                    : 'Used by {count} rows',
                                  { count: usage.get(selected.templateId) ?? 0 },
                                )}
                          </dd>
                        </dl>
                        {controlLiveLayouts &&
                          channel !== undefined &&
                          selected.controlLiveLayout !== undefined && (
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <Button
                                variant="neutral"
                                disabled={layoutEditor.busy}
                                onClick={() => void layoutEditor.open(channel, selected)}
                              >
                                <Icon icon={Pencil} size={14} /> {t('Edit multi-plate layout')}
                              </Button>
                              <Button
                                variant="neutral"
                                disabled={layoutEditor.busy}
                                onClick={() => void layoutEditor.open(channel, selected, true)}
                              >
                                <Icon icon={Copy} size={14} /> {t('Duplicate multi-plate layout')}
                              </Button>
                              <Button
                                variant="neutral"
                                disabled={layoutEditor.busy}
                                onClick={() => void exportLayout(selected)}
                              >
                                <Icon icon={Download} size={14} /> {t('Export .vcg')}
                              </Button>
                            </div>
                          )}
                        {request.mode === 'load' &&
                          (() => {
                            const ok = loadable(selected);
                            const refusal = REFUSAL[request.accepts];
                            return (
                              <div
                                className={
                                  ok ? 'cg-tpl-verdict' : 'cg-tpl-verdict cg-tpl-verdict--warn'
                                }
                                data-template-verdict={ok ? 'ok' : 'refused'}
                              >
                                <span className="cg-tpl-verdict__icon" aria-hidden="true">
                                  <Icon icon={ok ? CheckCircle2 : AlertTriangle} size={16} />
                                </span>
                                <span>
                                  <strong>{t(ok ? COMPATIBLE.title : refusal.title)}</strong>
                                  <span>{t(ok ? COMPATIBLE.text : refusal.text)}</span>
                                </span>
                              </div>
                            );
                          })()}
                      </div>
                    )}
                  </aside>
                </div>
              }
            </>
          )}
        </div>
        {/*
          The dialog's OWN `.vcg` input. It used to be the ROW's, because the row owned the
          import chain; import is a station act now, so the control and its input live together.
        */}
        <input
          ref={fileRef}
          type="file"
          accept=".vcg"
          hidden
          data-template-file-input=""
          aria-hidden="true"
        />
        {confirmDialog}
        {sharedFolderAvailable && sharedFolderOpen && (
          <SharedTemplateFolder
            onClose={() => setSharedFolderOpen(false)}
            onImport={(file, shared) => {
              setSharedFolderOpen(false);
              void runImport(() =>
                Promise.resolve({ file, ...(shared !== undefined && { shared }) }),
              );
            }}
          />
        )}
      </Modal>
    );

  return {
    pickTemplate,
    openTemplateLibrary,
    pickerDialog:
      layoutEditor.dialog === null ? (
        pickerDialog
      ) : (
        <>
          {pickerDialog}
          {layoutEditor.dialog}
        </>
      ),
  };
}

/**
 * THE IMPORT DOOR — `Import a .vcg`, at the end of the tools row. It opens the OS file chooser
 * DIRECTLY (`UI-POLISH-01` D): the separate Import dialog is retired. Held while an import runs.
 *
 * ⚠ The label is the owner's own words for it (`UI-POLISH-01` D names it `Import a .vcg`).
 * `MODAL-CHROME-10` A §A2's ellipsis rule gives a control that opens a BROWSE WINDOW its dots,
 * and this one now does — that is an open point for the owner, recorded in the report, not a
 * change made overnight.
 */
function ImportDoor({ onImport, busy }: { onImport: () => void; busy: boolean }): JSX.Element {
  const localizeUi = useUiText();
  return (
    <Button
      variant="neutral"
      className="cg-tpl-manage-btn"
      data-template-import-open=""
      disabled={busy}
      onClick={onImport}
    >
      {localizeUi('Import a .vcg')}
    </Button>
  );
}

/** Does a template answer the search? Its display name and its type, case-folded. */
function matchesQuery(template: TemplateInfo, query: string): boolean {
  const q = query.trim().toLocaleLowerCase();
  if (q === '') return true;
  return `${templateDisplayName(template)} ${templateTypeLabel(template.templateType)} ${template.templateType}`
    .toLocaleLowerCase()
    .includes(q);
}

/** Count each operator value across the template, including nested preset fields. */
function operatorFieldCount(template: TemplateInfo): number {
  const groups = template.groups ?? [];
  const sharedTitles = indexSharedFrameTitles(template.sharedFrameTitles ?? [], groups);
  const values = new Set<string>();
  function visit(aggregate: AggregatedFields, prefix: readonly string[]): void {
    for (const field of aggregate.fields) {
      const path = fieldPathKey([...prefix, field.id]);
      const sharedPath = sharedTitles.get(path)?.[0];
      values.add(sharedPath === undefined ? path : fieldPathKey(sharedPath));
    }
    for (const group of aggregate.groups) visit(group.aggregate, [...prefix, group.name]);
  }
  visit({ fields: template.fields, groups }, []);
  return values.size;
}

/**
 * ⚠ `MODAL-CHROME-10` ADDENDUM D §D1 — this no longer owns the SEARCH box or the two
 * station-level doors. They are the dialog's chrome now, rendered once above the view switch so
 * Import cannot move when the view changes. What is left here is the list and the kind chips,
 * which filter it.
 */
function PickerList({
  request,
  query,
  kind,
  onKind,
  unassigned,
  selected,
  onSelect,
  onCommit,
  reloadable,
  onReload,
  onDelete,
  onKeyDown,
  loadThumbnail,
}: {
  request: PickRequest;
  query: string;
  kind: KindFilter;
  onKind: (k: KindFilter) => void;
  unassigned: (t: TemplateInfo) => string[];
  selected: TemplateInfo | null;
  onSelect: (t: TemplateInfo) => void;
  onCommit: (t: TemplateInfo) => void;
  reloadable: ReadonlyMap<string, TemplateSourceRecord>;
  onReload: (t: TemplateInfo) => void;
  onDelete: (t: TemplateInfo) => void;
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
  loadThumbnail: ThumbnailLoader<string> | undefined;
}): JSX.Element {
  const localizeUi = useUiText();
  // Newest first: the template the operator most recently imported is the one they
  // are looking for. Then the search, then the kind chip.
  const shown = [...request.templates]
    .reverse()
    .filter((t) => matchesQuery(t, query))
    .filter((t) => kind === 'all' || kindOf(t) === kind);
  return (
    <>
      <div className="cg-tpl-filter" role="group" aria-label={localizeUi('Template kind')}>
        {KIND_CHIPS.map((chip) => (
          <Button
            key={chip.key}
            variant="neutral"
            /*
              🔴 `MODAL-CHROME-10` §2(a) — NO `active` HERE. It painted `.is-on`, whose
              neutral fill is `--r-rehearsing-strong` — `R-022`'s PVW violet — so a selected
              filter made a claim about rehearsal on a surface where it cannot be true.
              `aria-pressed` is the state, and `.cg-tpl-filter .cg-btn[aria-pressed="true"]`
              is the paint: the console's own selected-not-on-air blue. Dropped rather than
              overridden, so the violet is not merely outranked in the cascade — it is not in
              it.
            */
            aria-pressed={kind === chip.key}
            data-template-filter={chip.key}
            onClick={() => onKind(chip.key)}
          >
            {localizeUi(chip.label)}
          </Button>
        ))}
      </div>
      {/*
        `Enter` commits from anywhere in this column — see `onListKeyDown`. It is on the LIST
        rather than on a row so it still works when focus is in the search box the operator
        just filtered with, which is where it usually is.
      */}
      <div className="cg-tpl-list" data-template-list="" onKeyDown={onKeyDown}>
        {shown.length === 0 ? (
          /* The reference's own words for a search that found nothing. */
          <div className="cg-tpl-empty" data-template-empty="search">
            <h3>{localizeUi('No templates found')}</h3>
            <p>{localizeUi('Try another search.')}</p>
          </div>
        ) : (
          shown.map((t) => {
            const source = reloadable.get(t.templateId);
            return (
              <PickerRow
                key={t.templateId}
                template={t}
                accepts={request.mode === 'load' ? request.accepts : null}
                scope={
                  request.channel === undefined
                    ? localizeUi('this station')
                    : listScope(request.channel)
                }
                unassigned={unassigned(t)}
                isSelected={selected?.templateId === t.templateId}
                onSelect={() => onSelect(t)}
                onCommit={() => onCommit(t)}
                {...(source !== undefined && { sourceName: templateSourceName(source) })}
                onReload={() => onReload(t)}
                onDelete={() => onDelete(t)}
                loadThumbnail={loadThumbnail}
              />
            );
          })
        )}
      </div>
    </>
  );
}

function PickerRow({
  template: t,
  accepts,
  scope,
  unassigned: needsSource,
  isSelected,
  onSelect,
  onCommit,
  sourceName,
  onReload,
  onDelete,
  loadThumbnail,
}: {
  template: TemplateInfo;
  accepts: 'low' | 'high' | null;
  /** `CHANNEL-TEMPLATES-01` — whose list the delete icon removes from (`CH n`). */
  scope: string;
  unassigned: string[];
  isSelected: boolean;
  onSelect: () => void;
  onCommit: () => void;
  sourceName?: string | undefined;
  onReload: () => void;
  onDelete: () => void;
  loadThumbnail: ThumbnailLoader<string> | undefined;
}): JSX.Element {
  const localizeUi = useUiText();
  const label = templateDisplayName(t);
  const carrier = liveSourceCarrierState(t);
  const templateKind = kindOf(t);
  // `single-clock-look-switch` — the SAME predicate the bridge refuses on.
  const wrongBank = accepts !== null && requiredBankFor(t) !== accepts;
  const plates = t.liveSources?.sources.length ?? 0;
  const fields = operatorFieldCount(t);
  return (
    <div
      className="cg-tpl-row"
      data-template-id={t.templateId}
      data-template-kind={templateKind}
      data-template-incompatible={wrongBank ? 'true' : 'false'}
      data-template-selected={isSelected ? 'true' : 'false'}
      {...(wrongBank ? { 'data-wrong-bank': '' } : {})}
    >
      {/*
        🔴 `RUNTIME-REPAIR-05` — THE ROW SELECTS; THE FOOTER LOADS. A double-click commits,
        for the operator who already knows which template they want; both routes go through the
        SAME `commit`, so a template this row cannot take is refused identically by either.

        ⚠ The row is NOT disabled when the bank is wrong, and that is deliberate rather than a
        relaxation. It used to be, and a disabled control is a control that cannot tell you why:
        the reason sat in a two-line paragraph beneath it. Selecting it now puts the whole
        sentence in the aside, with the footer's primary disabled — which is the reference's own
        arrangement, and it refuses on exactly the predicate it refused on before.
      */}
      <Button
        variant="ghost"
        className="cg-tpl-row__load"
        aria-label={localizeUi('Select {name}', { name: label })}
        aria-pressed={isSelected}
        title={wrongBank && accepts !== null ? localizeUi(REFUSAL[accepts].text) : t.templateId}
        onClick={onSelect}
        {...(accepts !== null ? { onDoubleClick: onCommit } : {})}
      >
        <TemplatePickerThumbnail
          templateId={t.templateId}
          kind={templateKind}
          slot="row"
          load={loadThumbnail}
        />
        <span className="cg-tpl-text">
          {/* ADDENDUM B — the BOX is LTR chrome, the NAME is isolated INLINE inside it. A
                  `<bdi>` carrying the class was blockified here and flushed Persian titles right. */}
          <IsolatedName alignWithInterface className="cg-tpl-name">
            {label}
          </IsolatedName>
          <span className="cg-tpl-meta">
            <span>
              {localizeUi(
                templateKind === 'bed' ? 'Live layout' : templateTypeLabel(t.templateType),
              )}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {localizeUi(fields === 1 ? '{count} field' : '{count} fields', { count: fields })}
            </span>
            {plates > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {localizeUi(plates === 1 ? '{count} plate' : '{count} plates', { count: plates })}
                </span>
              </>
            )}
            {/*
              THE REASON, on the row, beside the control it disabled — the reference's
              warn badge with its own short words; the app's sentence, which carries the
              remedy, stays beneath (`cg-tpl-reason`).
            */}
            {wrongBank && accepts !== null && (
              <Tag className="cg-tag cg-tag--warn">{localizeUi(REFUSAL[accepts].chip)}</Tag>
            )}
            {/*
              D-137 / C-015 — said on the row, not hidden behind a hover.
              `data-live-sources` carries the state machine-readably so the
              E2E asserts the STATE rather than the wording.
            */}
            {carrier === 'unknown' ? (
              <Tag
                className="cg-tag cg-tag--warn"
                data-live-sources="unknown"
                title={localizeUi(STALE_CARRIER_TITLE)}
              >
                {localizeUi(STALE_CARRIER_LABEL)}
              </Tag>
            ) : (
              <span hidden data-live-sources={carrier} />
            )}
            {/*
              D-137 / C-015 — the plates still owed a source, NAMED. The
              count alone would be a number the operator then has to go and
              resolve; the ids are what the assignment surface lists.
            */}
            {needsSource.length > 0 && (
              <Tag
                className="cg-tag cg-tag--warn"
                data-plates-unassigned={needsSource.join(',')}
                title={localizeUi(UNASSIGNED_TITLE)}
              >
                {localizeUi('Needs a source:')} <bdi>{needsSource.join(', ')}</bdi>
              </Tag>
            )}
          </span>
        </span>
      </Button>
      {/*
        🔴 `UI-POLISH-01` C — DELETE, ON THE ROW, AND NEVER BY SELECTING IT. The owner retired
        `Manage` (2026-09-26); this is its one act, moved here. It is a SIBLING of the select
        button, not inside it, so a click or a double-click on the row can never reach it — and it
        runs the same `deleteTemplate` `Manage` did: the same confirm, the same bridge gate, the
        same refusal. NEUTRAL at rest: red's home is the confirm's commit (`design.md` §29.2),
        not a control repeated down a list. The accessible name is the long form every finder
        already addresses it by.

        🔴 `CHANNEL-TEMPLATES-01` — the owner's words: `Remove <name> from CH n`. It takes the
        template off the row's CHANNEL's list, and the name says which.
      */}
      <span className="cg-tpl-row__actions">
        <Button
          variant="icon"
          className="cg-tpl-row__reload"
          aria-label={localizeUi('Reload {name}', { name: label })}
          title={
            sourceName === undefined
              ? localizeUi(
                  'Original file is not remembered on this CG Control; import it again to enable Reload.',
                )
              : localizeUi('Reload {name} from {file}', { name: label, file: sourceName })
          }
          data-template-reload={t.templateId}
          disabled={sourceName === undefined}
          onClick={onReload}
        >
          <Icon icon={RefreshCw} size={14} />
        </Button>
        <Button
          variant="icon"
          className="cg-tpl-row__delete"
          aria-label={localizeUi('Remove {name} from {scope}', { name: label, scope })}
          title={localizeUi('Remove {name} from {scope}', { name: label, scope })}
          data-template-delete={t.templateId}
          onClick={onDelete}
        >
          <Icon icon={Trash2} size={14} />
        </Button>
      </span>
      {/*
        🔴 THE TWO-LINE PARAGRAPH IS GONE. It said, under every refused row, what the chip
        already says in four words — the Designer's own root cause: explaining in prose what
        can be expressed as state. The sentence itself was not deleted; it moved to the two
        places that have room for it, and `REFUSAL` is the one source all three read.

        Rows were ~160 px tall when it applied, so two and a half fitted where the reference
        fits five. `data-wrong-bank` stays on the row that carries the state, because that is
        what the tests assert and what a later reader will grep for.
      */}
    </div>
  );
}
