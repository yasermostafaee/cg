import {
  feedback,
  feedbackFailure,
  localeDirection,
  useLanguages,
  useUiText,
} from '../../i18n/locale.js';
import { refusalFeedback } from '../../ui/errorCodeMessage.js';
import { templateTypeLabel } from '../library/templateName.js';
import { localizeEngineWording, useEngineName } from '../../ui/engineWording.js';
import { useState } from 'react';
import { useCanOperate } from '../../hooks/useCanOperate.js';
import {
  activeLookOf,
  designerFocusSettingsBetween,
  templateFocusTarget,
  LAYER_SHORTCUT_VERBS,
  type FixedSlotState,
  type TemplateInfo,
} from '@cg/shared-ipc';
import {
  authoredLookEffect,
  controlLiveLayoutSoloTarget,
  isOnAirStatus,
  type InputSlideTransition,
  type StackItemState,
  type StackItemStatus,
} from '@cg/shared-schema';
import { colors, cssVars } from '../../theme.js';
import { AsyncButton } from '../../ui/AsyncButton.js';
import { Button } from '../../ui/Button.js';
import { Volume2, VolumeX } from 'lucide-react';
import { Icon } from '../../ui/Icon.js';
import { directionOf } from '../../ui/OperatorNames.js';
import { Tag } from '../../ui/Tag.js';
import { bookOf } from './bookOf.js';
import { ContextMenu } from '../../ui/ContextMenu.js';
import { isContextMenuKey, useContextMenu } from '../../ui/useContextMenu.js';
import {
  operatorRowName,
  plateDisplayName,
  type OperatorRowName,
} from '../../ui/operatorNaming.js';
import { buttonActions, toMenuItems, withConfirm } from '../../ui/rowAction.js';
import { useConfirm } from '../../ui/useDialog.js';
import { DraftChip } from '../../ui/DraftChip.js';
import { useLink } from '../../hooks/useLink.js';
import { resolveCasparReach } from '../../hooks/useCasparReachable.js';
import { useConnections } from '../../hooks/useConnections.js';
import { casparRefusalReason } from '../../ui/reachWording.js';
import { reportCommandError, reportCommandSuccess } from '../status/commandFeedback.js';
import { newItemId } from '../library/newItemFields.js';
import { displayLabel } from '../library/templateName.js';
import { recentRemovalElsewhere } from '../library/templateActs.js';
import { isOnAir } from '../stack/onAir.js';
import { loadTemplateOntoFixedSlot } from '../fixedLayers/fixedSlotLoad.js';
import { useTemplatePicker } from '../fixedLayers/useTemplatePicker.js';
import { layerRowActions, MISSING_TEMPLATE_REASON } from './layerRowActions.js';
import { LiveSourceSwapDialog } from './LiveSourceSwapDialog.js';
import { LookPicker, lookOptionsOf } from './LookPicker.js';
import { lookSwitchBanner, lookSwitchRefusal } from './lookSwitch.js';
import { LivePlateAudioDialog } from './LivePlateAudioDialog.js';
import { PlaylistMutePolicySection } from './PlaylistMutePolicySection.js';
import {
  announcePlateAudio,
  audioPlateIds,
  audioSummary,
  type RowPlateAudio,
} from './plateAudio.js';
import { rowState, type RowBinding } from './rowState.js';
import { BackupStatus } from './BackupStatus.js';
import { plateLabelOf, takeRefusalLine, TakeRefusalText } from './takeRefusalLine.js';
import { currentSourceCatalog } from '../sources/sourceStore.js';
import { preservePreviewLookPin, upcomingProgramsDraftOf } from '../inspector/draftStore.js';
import {
  effectiveLayoutEffects,
  frameTransitionPreference,
} from '../inspector/frameTransitionPreference.js';
import { inputTransitionRequest } from '../inspector/inputTransitionPreference.js';
import { rowEffectOverrides } from '../inspector/rowEffectOverrides.js';
import { ControlLayoutFocus } from '../liveLayouts/ControlLayoutFocus.js';
import {
  ROW_GEOMETRY,
  VERBS_GRID,
  VERB_TARGET_PX,
  densitySpec,
  gridTemplateColumns,
  type Density,
} from './layerTable.js';

interface Props {
  /** Keep the keyboard actions available when this layer is outside the visible list. */
  shortcutOnly?: boolean;
  sharedFolderAvailable?: boolean;
  templateThumbnailsAvailable?: boolean;
  slot: FixedSlotState;
  /**
   * WHAT THIS ROW CARRIES, as the three-way fact — see `RowBinding`. THE ROW'S ONE
   * SOURCE, and there is deliberately no `item` prop beside it any more.
   *
   * There was, and the note here used to argue that everything except the state
   * cell was RIGHT to treat "no template bound" and "the stack has not arrived"
   * alike, because there is nothing to act on either way. That is true of what the
   * row can DO and false of what it may OFFER: `LOAD` is a list action, so it
   * survived every gate and stayed enabled through the whole bootstrap window on
   * rows that were already bound. Offering it there invites the operator to rebind
   * a row over a binding the panel has not yet been told about.
   *
   * So `item` is now taken OUT of the union's `bound` arm rather than passed
   * alongside it. The row cannot compute a different answer from the panel's — that
   * was already true — and it can no longer ask the question that conflates the two
   * facts, because there is no nullable left to ask it of.
   */
  binding: RowBinding;
  /** The bound item's template, for the name and the `hasNext` bit. */
  template: TemplateInfo | null;
  /**
   * The `#` column: the row's AMCP LAYER (`DESKTOP-APPS-01-D` h, the owner's decision of
   * 2026-09-23). It used to be display order, so the top row read `#1` while the Inspector said
   * layer 99 — on a shared channel the number an operator reads must be the one CasparCG obeys.
   */
  displayPosition: number;
  /**
   * The row's default NAME when it has no configured alias — `Layer 99`, `Bed 59`.
   *
   * 🔴 `B-201` — THE WHOLE STRING, resolved by the PANEL through the canonical
   * `defaultLayerAlias`, not a bare position this row formats itself.
   *
   * It used to be `bankPosition: number` and this file built `Layer ${bankPosition}` from
   * it. That is right for exactly one half of the bank. `defaultLayerAlias` picks the WORD
   * from `isLowBankLayer` — beds are `Bed N`, and each half counts down from its OWN top —
   * so the restated version called bed row 9 `Layer 1`, which is ALSO what it calls operator
   * row 89: two rows, the same name, on the surface an operator drives air from. The config
   * modal and the rehearsal overlay both called `defaultLayerAlias` all along, so the same
   * row answered to two different names depending on which panel was asking.
   *
   * Like `acceptsBank` below, the row is handed the ANSWER rather than a bank to derive it
   * from: one derivation, in the panel, for every row.
   */
  defaultAlias: string;
  /**
   * `single-clock-look-switch` — which half of the bank this row belongs to, resolved by
   * the PANEL through the canonical `isLowBankLayer` (the row is handed no bank of its own,
   * exactly like `defaultAlias`). The template picker refuses the other half's packages with
   * a reason, so the operator meets `wrong-bank` on the surface rather than at the bridge.
   */
  acceptsBank: 'low' | 'high';
  selected: boolean;
  /**
   * `B-232` (owner) — is this one of the rows the emptied-air notice is about, and that
   * its PUT BACK ON AIR press would restore?
   *
   * Resolved by the PANEL from the one standing notice, for the same reason `rehearsing`
   * and `seatedPlates` are: one snapshot for the whole table keeps thirty rows agreeing
   * by construction, and a per-row subscription to the same fact is how two rows come to
   * disagree about it.
   *
   * Optional and defaulted, so every existing caller — the tests included — keeps its
   * current meaning: a row nobody says anything about is not marked.
   */
  emptiedAir?: boolean;
  dirty: boolean;
  /**
   * R-022 — is this row in REHEARSE? Resolved by the PANEL from the bridge's
   * pushed set (via the canonical `isRehearsing`), not by a per-row subscription:
   * one snapshot for the whole table keeps thirty rows agreeing by construction.
   */
  rehearsing: boolean;
  previewOnly?: boolean;
  independentPreview?: boolean;
  /**
   * `add-multibox-audio` — the LIVE PLATES this row's item actually owns, resolved by the
   * PANEL from the bridge's ledger for `rehearsing`'s reason: one snapshot for the whole
   * table, and the SAME array the LIVE PLATES tab renders.
   *
   * ⚠ SEATED, not DECLARED. A declared plate with no producer cannot be audible, so a
   * summary counting declarations would name a denominator the audio strips do not have.
   * `B-164` did NOT change this — the wrong axis was seated vs SHOWN, not seated vs
   * declared, and the fraction is narrowed inside `audioSummary` rather than here.
   *
   * 🔴 It carries each plate's `volume` and `held` rather than just its id (`B-164`). The
   * bare id list could only support an INTENT count over a SEATED denominator, which is the
   * pair of wrong numbers this prop's consumer used to print. `held` is §12.4's disposition
   * and is what separates the plates the active look SHOWS from the ones it hides.
   *
   * Defaults to empty — a row rendered on its own (a test, a story) shows no summary, which
   * is the correct reading for a row that owns no live layers.
   */
  seatedPlates?: readonly RowPlateAudio[];
  /** `PLAYOUT-FEATURES-01` C — which of this row's plates show the playlist output (audio locked at 0). */
  audioLockedOf?: ((plateId: string) => boolean) | undefined;
  audioSourceNameOf?: ((plateId: string) => string | null) | undefined;
  /**
   * `FIELD-FIXES-01-A` Decision 2 — does the bridge's ledger hold a seat for this row's item?
   * Resolved by the PANEL from the one ledger snapshot, for `rehearsing`'s reason, and handed to
   * PLAY's gate (`LayerRowActionDeps.holdsLiveSeats`). Defaults to false.
   */
  holdsLiveSeats?: boolean;
  /**
   * `RUNTIME-REDESIGN-01` Phase 6 — the row named in the OPERATOR's words (golden rule 11),
   * resolved by the PANEL through `operatorRowName` (it holds the bank and the registry) and
   * handed to the audio dialog, which names the row it is about. Optional for a row rendered
   * on its own, where the dialog falls back to the module's own last resort.
   */
  operatorName?: OperatorRowName | undefined;
  /**
   * How much text this width can carry (see `layerTable.ts`). Defaults to the
   * widest — a row rendered on its own shows everything it has.
   */
  density?: Density;
  onSelect: (itemId: string | null) => void;
  /** The Inspector's Apply, so the row's UPDATE runs the identical path. */
  onUpdate: (itemId: string) => Promise<{ accepted: boolean; errorCode?: string | undefined }>;
}

const styles = {
  row: {
    display: 'grid',
    alignItems: 'center',
    columnGap: ROW_GEOMETRY.columnGap,
    // The gap between the main line and the LOOK line. Inert until Stage E: every
    // row before it was a single grid row, so this adds nothing to any other row.
    rowGap: '0.4rem',
    // `RUNTIME-REDESIGN-01` Phase 3 — the token (`--r-row-pad`), through the shared
    // geometry, so the row and the header cannot be padded from two spellings.
    padding: ROW_GEOMETRY.padding,
    minHeight: `${String(VERB_TARGET_PX + 10)}px`,
    // `AUDIT-CLOSE-01` C2 — the rule the reference's table PAINTS (`1px solid rgb(55, 65, 81)`),
    // not `--r-border`. It was the border role, which Phase 2 moved to the reference's `--line`
    // — and the reference does not use its own `--line` here. See `--r-row-rule`.
    borderBottom: `1px solid ${cssVars['--r-row-rule']}`,
  },
  /** The bank position — LEFT-aligned, not centred (see the header comment). */
  rowNumber: {
    fontSize: '0.85rem',
    fontWeight: 700,
    fontVariantNumeric: 'tabular-nums' as const,
    color: colors.textMuted,
  },
  state: { display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 },
  stateLabel: {
    fontSize: '0.72rem',
    fontWeight: 700,
    letterSpacing: '0.05em',
    whiteSpace: 'nowrap' as const,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  /**
   * The ALIAS — the row's primary label, and deliberately the biggest text on it.
   * Sized up from the mock-up, where it clearly outranks the template name beside
   * it rather than merely being bold.
   */
  alias: {
    fontSize: '1.05rem',
    fontWeight: 600,
    color: colors.text,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    minWidth: 0,
  },
  /**
   * The alias on an EMPTY row, dimmed to the dedicated empty-row grey.
   *
   * From the mock-up, and it earns its place: a row with nothing on it should not
   * compete for attention with rows that do. The name is still there and still
   * readable — it is the row's identity — just not shouting.
   */
  aliasEmpty: { color: colors.emptyRow, fontWeight: 500 },
  /**
   * The TEMPLATE column — the widest text column, and CENTRED per the owner.
   *
   * Centring works here because the column is wide and holds one value per row of
   * comparable weight; it would be the wrong call for the alias, which is scanned
   * down the list as a list of names and needs a common left edge to do that.
   */
  secondary: {
    fontSize: '0.85rem',
    color: colors.text,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
    textAlign: 'center' as const,
  },
  empty: {
    fontSize: '0.85rem',
    color: colors.emptyRow,
    fontStyle: 'italic' as const,
    // Same column as the template name, so it takes the same alignment.
    textAlign: 'center' as const,
  },
  /**
   * EVERY text cell on an empty row takes the empty-row grey — the whole row recedes
   * together, rather than one cell being dimmed while its neighbours stay bright.
   */
  onEmptyRow: { color: colors.emptyRow },
  /** The 'template is not here' marker, quieter than the name it qualifies. */
  missingTemplate: { color: colors.textMuted, fontStyle: 'italic' as const },
  /**
   * `B-232` §R2 — the MUTED texts on a MARKED row take a legible ink. The mark's opaque
   * amber puts `textMuted` at 2.03:1; this is 5.06:1 on it (`theme.ts`). Applied LAST in
   * the spread so it wins over the empty-row grey too: on that fill, legibility is the
   * only role that matters. (There is no description column any more — see the note by
   * the template cell — so the two muted texts are the bank number and this marker.)
   */
  onMarkedRow: { color: colors.markedRowInk },
  /** `FIELD-FIXES-01` B — a refused take's line, in the error WORD's ink (`colors.errorText`). */
  refusal: { color: colors.errorText },
} as const;

/**
 * R-028 (4.1/4.2) — ONE layer row: the whole operator surface for one declared
 * layer, as a real table row under the list's sticky header.
 *
 * WHAT IDENTIFIES A ROW — ONE NUMBER, THE REAL ONE (`DESKTOP-APPS-01-D` h, the owner, 2026-09-23).
 *
 *   - `#` is the row's AMCP LAYER: `99` for the top operator row.
 *   - the default ALIAS comes from `defaultLayerAlias` — `Layer 99` for an operator row,
 *     `Bed 59` for a bed row: the word, then the same layer.
 *
 * It used to be two numbers: `#` was display order and the alias counted each half of the
 * bank down from its top, so the owner's top row read `#1 · Layer 1` while the Inspector said
 * layer 99. On a channel shared with a playout server the number an operator reads must be
 * the number CasparCG obeys, and a layer number cannot be renumbered by a tick, a filter or a
 * search — it is not a position at all.
 *
 * The row's tooltip and accessible name (`rowTitle`) still say `CasparCG layer N` in words,
 * for the reader who does not know what the `#` column is.
 *
 * WHAT THE ROW SHOWS, in the column order the header declares:
 *
 *   - `#`, the AMCP layer;
 *   - the STATE, as icon + colour + word (`rowState`). This is where colour lives
 *     now that the verbs are neutral, and it is the one thing on the row allowed
 *     to shout;
 *   - the ALIAS, primary — the name the operator actually thinks in;
 *   - the template on the row, resolved through the canonical display rule;
 *   - the description: what the WIRE observes on this layer, verbatim;
 *   - the real layer number;
 *   - the verbs.
 *
 * The verbs come from `layerRowActions` as ONE list, rendered as icon-only
 * buttons AND as the right-click menu, so the two can never diverge in gate,
 * handler or wording. Buttons are present-but-disabled before a load (the owner's
 * point 8). They are ICON-ONLY, which is safe for exactly one reason: the sticky
 * column header carries the word each glyph stands for. Each button also keeps an
 * `aria-label` and a tooltip, so the label exists in three independent channels —
 * the header is complementary to those, never a substitute.
 *
 * D8 / B-087 — with the link down every row displays UNKNOWN regardless of the
 * frozen snapshot, and every verb is disabled: a frozen occupancy claim is one
 * the wire can no longer back.
 */
export function LayerRow({
  shortcutOnly = false,
  slot,
  binding,
  template,
  displayPosition,
  defaultAlias,
  acceptsBank,
  selected,
  emptiedAir = false,
  dirty,
  rehearsing,
  previewOnly = false,
  independentPreview = false,
  sharedFolderAvailable = false,
  templateThumbnailsAvailable = false,
  seatedPlates = [],
  audioLockedOf,
  audioSourceNameOf,
  holdsLiveSeats = false,
  operatorName,
  density = 'full',
  onSelect,
  onUpdate,
}: Props): JSX.Element {
  const localizeUi = useUiText();
  const feedbackDirection = localeDirection(useLanguages().feedback);
  const link = useLink();
  const linkDown = link === 'disconnected';
  // THE SECOND HOP — a live bridge says nothing about the playout machine.
  // Three-valued: `connecting` refuses like `unreachable` but is worded as the
  // wait it is, not as a fault nothing has reported (see `reachWording`).
  const health = useConnections();
  const casparReach = resolveCasparReach(link, health);
  const managedCg = binding.kind === 'bound' && health?.managedCgChannel === slot.channel;
  const { confirm, confirmDialog } = useConfirm();
  const engine = useEngineName();
  const { pickTemplate, pickerDialog } = useTemplatePicker(
    engine,
    sharedFolderAvailable,
    templateThumbnailsAvailable,
  );
  const { menu, open, openAt, close } = useContextMenu<number>();
  const spec = densitySpec(density);

  /**
   * The row's item, taken out of the union's ONE arm that has one.
   *
   * Everything below that reads `item` is asking about a row we KNOW is bound —
   * its name, its selection target, its data attributes, its confirm wording. What
   * must NOT be asked of it is whether a verb is offered: `null` here still covers
   * both `unbound` and `awaiting`, and those two offer opposite things. That
   * question is settled from `binding.kind` inside `layerRowActions`, which is why
   * the binding and not this value is what gets passed to it.
   */
  const item: StackItemState | null = binding.kind === 'bound' ? binding.item : null;
  const legacyPreview = rehearsing && !previewOnly && (item === null || !isOnAirStatus(item));

  const layerName = `${String(slot.channel)}-${String(slot.layer)}`;
  /**
   * The row's name. An operator-configured alias wins; otherwise the default is
   * `Layer <bank position>` — the SAME number the `#` column shows, so the two can
   * never disagree about which row this is.
   *
   * It used to default to the CasparCG layer number (`Layer 70`), which read as a
   * name while actually being wire vocabulary, and now contradicts the `#` column.
   */
  const rowName = slot.alias ?? defaultAlias;

  /*
    §14.5 / `tasks.md` 7.1 — THE LOOK PICKER’S THREE FACTS.

    `looks` is `null` for BOTH “no look group” and “a group authoring zero looks” —
    `lookOptionsOf` collapses them once so no call site has to remember which emptiness
    is which. The zero-look case is a broken template and is refused at the TAKE door
    (`looks-none-authored`); it is not this control’s job to explain it.
  */
  const layout = template?.controlLiveLayout;
  const liveSources = template?.liveSources;
  const looks = lookOptionsOf(liveSources, layout);
  const [switchingLayout, setSwitchingLayout] = useState(false);
  // The SAME helper every other AMCP-emitting verb on this row uses. Not a look-specific
  // rule: with either hop down the switch cannot leave the browser, so an enabled picker
  // would be the appearance of a capability rather than one (see `lookSwitch.ts`).
  const lookRefusalSource = casparRefusalReason(linkDown, casparReach);
  const lookRefusal =
    lookRefusalSource === undefined
      ? undefined
      : localizeEngineWording(lookRefusalSource, engine, localizeUi);
  /**
   * Send the switch, and report a refusal where the operator is looking.
   *
   * 🔴 ONE SEAM. This is `stack.set-active-look` and nothing else: the bridge records the
   * look, `reconcileLivePlates` moves the FILLS, and the page is told on the `CG UPDATE`
   * payload so it moves the HOLES. There is deliberately no second path here — no local
   * optimistic state, no direct plate call — because the picker reads `item.activeLookId`
   * straight back off the published stack, so what it shows is what the bridge did.
   */
  const switchLook = async (item: StackItemState, lookId: string): Promise<void> => {
    const programmeFocus = templateFocusTarget(liveSources, layout, item.activeLookId);
    const to = templateFocusTarget(liveSources, layout, lookId);
    const layoutSettings =
      layout ?? designerFocusSettingsBetween(liveSources, item.activeLookId, lookId);
    if (layoutSettings !== undefined && switchingLayout) return;
    if (layoutSettings !== undefined) setSwitchingLayout(true);
    preservePreviewLookPin(
      item.itemId,
      template?.liveSources === undefined
        ? undefined
        : activeLookOf(template.liveSources, programmeFocus?.presetId ?? item.activeLookId)?.id,
    );
    /*
      🔴 THE REJECTION IS CAUGHT, not only the `ok: false`.

      A refused-by-the-bridge switch answers `{ ok: false }`; a switch that cannot BE MADE
      throws. `#invoke` rejects on a disconnected socket (R-006 refuses every request by
      design) and on a bridge whose build disagrees about this channel’s shape. Awaiting it
      without a catch meant an unhandled rejection and — worse — an operator who pressed a
      look, saw the segment move, and was told nothing at all.
    */
    try {
      const layoutEffects =
        layoutSettings === undefined
          ? undefined
          : effectiveLayoutEffects(item.itemId, layoutSettings);
      const authoredEffect = authoredLookEffect(
        template?.liveSources?.looks?.find(({ id }) => id === lookId)?.entered,
      );
      const override = rowEffectOverrides(item.itemId)?.preset;
      const effect =
        layoutEffects?.focus ?? override ?? authoredEffect ?? frameTransitionPreference();
      const from =
        layout === undefined
          ? programmeFocus
          : controlLiveLayoutSoloTarget(layout, item.activeLookId ?? layout.defaultPresetId);
      const direct =
        from !== undefined &&
        to !== undefined &&
        from.presetId === to.presetId &&
        from.frameId !== to.frameId
          ? layoutEffects?.switch
          : undefined;
      const focusSlide: InputSlideTransition | undefined =
        direct?.mode === 'push' || direct?.mode === 'slide-over'
          ? { mode: direct.mode, durationMs: direct.durationMs, direction: direct.direction }
          : undefined;
      const focusEffect =
        direct?.mode === 'cut' || direct?.mode === 'fade'
          ? { motion: 'cut' as const, fade: direct.mode === 'fade', durationMs: direct.durationMs }
          : direct?.mode === 'motion'
            ? { ...effect, durationMs: direct.durationMs }
            : effect;
      const focusInputTransition =
        direct === undefined ? undefined : rowEffectOverrides(item.itemId)?.input;
      const onProgramme = !legacyPreview && isOnAirStatus(item);
      const transition =
        onProgramme &&
        (layoutSettings !== undefined ||
          (item.onAirPresetTransition === true &&
            (override !== undefined ||
              authoredEffect !== undefined ||
              effect.motion !== 'cut' ||
              effect.fade)))
          ? focusEffect
          : undefined;
      const res = await window.cg.stack.setActiveLook({
        itemId: item.itemId,
        lookId,
        ...(transition !== undefined && { transition }),
        ...(onProgramme && focusSlide !== undefined && { focusSlide }),
        ...(onProgramme && focusInputTransition !== undefined && { focusInputTransition }),
      });
      // `LOOK-SWITCH-01` — a refused PLATE is said on this row (`takeRefusalLine`, below), in this
      // channel's view only, so no banner repeats it (`lookSwitchBanner`).
      const banner = lookSwitchBanner(res);
      if (banner !== null) {
        reportCommandError(banner, { code: res.reason ?? null, detail: res.message ?? null });
      }
    } catch (err) {
      reportCommandError(
        lookSwitchRefusal(undefined, err instanceof Error ? err.message : undefined),
      );
    } finally {
      if (layoutSettings !== undefined) setSwitchingLayout(false);
    }
  };

  /*
    🔴 `FIELD-FIXES-01` B — A REFUSED TAKE IS SAID ON THIS ROW, in one line naming the row and the
    refused source (`takeRefusalLine`), read off the item's `takeRefusal`: the SAME line the
    Inspector shows, in this channel's view only, and withdrawn by the bridge when the row is next
    taken or cleared. It takes the template cell (the widest text column) while it stands, and the
    state cell's title carries it at every density, so no banner has to.
  */
  const refusalLine =
    item?.takeRefusal !== undefined
      ? takeRefusalLine(operatorName?.names[0] ?? rowName, item.takeRefusal, {
          // `PLAYOUT-SOURCES-01` §1.C — `Plate N`, and the entry as it stands now.
          plateLabel: plateLabelOf(template, item.takeRefusal.plateId, feedback),
          entry: currentSourceCatalog().sources.find((s) => s.id === item.takeRefusal?.sourceId),
          channel: slot.channel,
          engineName: engine,
        })
      : null;

  const templateLabel =
    template !== null
      ? (displayLabel(template) ?? localizeUi('Unnamed template'))
      : slot.binding !== null
        ? (displayLabel({
            name: slot.binding.templateName,
            sourceFileName: slot.binding.sourceFileName,
          }) ?? localizeUi(templateTypeLabel(slot.binding.templateType)))
        : null;

  /**
   * The row is bound, but this browser does not hold the template. It cannot be
   * put back on the layer, so the toggle offers the way OUT — and the row says
   * why, in the template cell as well as on the control.
   */
  const templateMissing = item !== null && template === null;

  /**
   * R-021 stage 4 — the bridge PARKED this row's restore: a producer that is not
   * ours holds its layer, so the item is on the row but not on the layer.
   *
   * Read ONCE here and handed to both consumers — the state cell's word and the
   * verbs' gate — so the row cannot come to say BLOCKED while offering PLAY. The
   * bridge decided it (`binding.restoreBlocked`); nothing here re-derives it from
   * `observed`, which cannot tell a decided block from a blind tap's ignorance.
   */
  const restoreBlocked = slot.binding?.restoreBlocked === true;

  // R-048 (6.9e) — the per-plate source picker for THIS row. Local state, because
  // it is one row opening its own dialog and nothing outside the row needs to know.
  const [swapOpen, setSwapOpen] = useState(false);
  // C-015 (6.5f) — and this row's per-plate audio panel, beside it.
  const [audioOpen, setAudioOpen] = useState(false);

  const coord = { channel: slot.channel, layer: slot.layer };
  /*
    🔴 `CONSOLE-LOOK-06` DELTA D8a — **ONE DOOR, THREE HANDLES.**

    The audio dialog is reachable from the row's own button, from the context MENU, and from
    the menu's two keyboard twins (`ContextMenu`, `Shift+F10`). They must be one code path or
    they will come to disagree about when the dialog may open at all — so the handler is named
    once here and both the button and `layerRowActions`' `plateAudio` dep call THIS.

    It is not a convenience: the menu item is gated (`empty || blocked || needsCaspar`) and a
    button wired to its own `setAudioOpen` would be a second, ungated door to the same
    dialog. The gate lives with the CONTROL; the opening lives here.
  */
  /*
    The reference's own condition for drawing the audio control:
    `templatePlateIds(template(row)).length`. Spelled ONCE and read by both the button and the
    menu item's gate, so the two can never offer different answers to "does this row have
    sound at all".
  */
  // `C-038` — the ONE console-side permission answer; the verbs read it, nothing else does.
  const canOperate = useCanOperate();
  const hasPlates = (template?.liveSources?.sources.length ?? 0) > 0;
  const liveAudioSummary = item === null ? null : audioSummary(seatedPlates, localizeUi);
  const liveAudioOn = (liveAudioSummary?.audible ?? 0) > 0;
  const frameIds =
    liveAudioSummary === null ? [] : audioPlateIds(template?.liveSources?.sources, seatedPlates);
  // `R-100` — the row's book (null unless its template has a page list): the counter and NEXT / PREV.
  const rowBook = bookOf(template, item);

  const openPlateAudio = (): Promise<{ accepted: true }> => {
    setAudioOpen(true);
    return Promise.resolve({ accepted: true });
  };

  // `RUN-NEXT-VERSION-02` Q9 — the row's template-sound mute, as the bridge last published it.
  const soundMuted = item?.soundMuted === true;
  const toggleTemplateSound = async (itemId: string, muted: boolean): Promise<void> => {
    try {
      const res = await window.cg.stack.setSoundMuted({ itemId, muted });
      if (!res.ok) {
        reportCommandError(
          refusalFeedback({ message: res.message }, 'The template sound could not be changed.'),
          { detail: res.message ?? null },
        );
      }
    } catch (err) {
      reportCommandError(feedbackFailure(err, 'The template sound could not be changed.'));
    }
  };

  const actions = layerRowActions({
    localizeUi,
    // `C-038` — the LAST gate: may this principal press anything on this channel at all?
    canOperate,
    // THE UNION, not `item`. See the `binding` prop's note: this is the whole of
    // the fix, and passing `item` here again is exactly how it would come undone.
    binding,
    observed: slot.observed,
    hasNext:
      template?.hasNext === true ||
      template?.upcomingPrograms?.elements.some(
        ({ id, layout }) =>
          (layout === 'sequence' || layout === 'carousel') &&
          (item?.upcomingPrograms?.[id]?.length ?? 0) > 1,
      ) === true,
    // `R-100` — a book row turns its page with NEXT / PREV (the bridge's number).
    book: rowBook,
    linkDown,
    casparReach,
    managedCg,
    dirty,
    rehearsing,
    previewOnly,
    independentPreview,
    restoreBlocked,
    holdsLiveSeats,
    // R-022 — one toggle, both directions. The bridge answers
    // `{ ok, reason?, message? }`; the row's verbs speak `AsyncResult`, so the
    // guard's `reason` rides through as `errorCode` for operator wording — the
    // `clearLayer` pattern below.
    toggleRehearse: async (itemId) => {
      const res = rehearsing
        ? await window.cg.rehearse.exit({ itemId })
        : await window.cg.rehearse.enter({ itemId });
      return { accepted: res.ok, ...(res.reason !== undefined ? { errorCode: res.reason } : {}) };
    },
    /**
     * §6 — LOAD OPENS THE PICKER.
     *
     * It used to go straight to the file chooser, with "use one I already have"
     * exiled to a context-menu entry called LOAD FROM LIBRARY — a control naming a
     * panel R-028 deleted. Deleting that entry alone would have deleted the picker
     * with it, and R-005's remove-a-template inside the picker, so the picker moved
     * here instead.
     *
     * ⭐ `RUNTIME-REPAIR-05` — AND NOW THERE IS EXACTLY ONE BINDING PATH. The picker
     * used to answer with a template, a request to open the OS chooser, or a dropped
     * file, and this function ran a different chain for each; importing has since
     * become a STATION act in its own dialog, which registers a package and hands it
     * back as a SELECTION. So the picker answers with a template or with nothing, and
     * a row is bound in one place — there is no second path to keep in agreement.
     */
    load: async () => {
      /*
        `RUNTIME-REPAIR-04` — the picker's aside names the DESTINATION, so the row hands over
        what it already knows about itself. The reference draws this as `Destination · Layer 5`
        over `Graphic row · Empty`; nothing here is fetched or derived for it.
      */
      const chosen = await pickTemplate(`Load onto ${rowName}`, acceptsBank, {
        rowName,
        coord: layerName,
        channel: slot.channel,
        holding: templateLabel,
      });
      // The operator's own dismissal: not a success, not a refusal to report.
      if (chosen === null) return { accepted: false, cancelled: true };
      const itemId = newItemId();
      const res = await loadTemplateOntoFixedSlot(coord, chosen, itemId);
      /*
        🔴 DELTA 8 — THE LOAD ANNOUNCES ITSELF, AND ITS SENTENCE NAMES WHAT LANDED.

        It is said HERE and not in `layerRowActions`' catalogue because only this scope holds
        `chosen`: the actions were built while the row was still empty.

        ⚠ AND THE NAME IS WHAT MAKES IT SAFE TO REPLACE THE IMPORT'S MESSAGE. Importing and
        loading are two presses in one picker session, and the toast REPLACES rather than
        stacks — so the load's line must stand alone, saying both what arrived and where it
        landed. The earlier cut silenced the load instead, which left a load that followed no
        import saying nothing at all.
      */
      if (res.accepted) {
        onSelect(itemId);
        reportCommandSuccess(
          feedback('{row} loaded · {template}', {
            row: rowName,
            template: displayLabel(chosen) ?? chosen.templateId,
          }),
        );
        return res;
      }
      /*
        🔴 `CONSOLE-POLISH-01` (`B-300`) — a Load that was on its way when another console removed the
        template is refused `unknown-template`, and that code's sentence ("re-import it") is about a
        different situation. Within `REMEMBERED_MS` of such a removal the refusal says what happened.
      */
      const elsewhere =
        res.errorCode === 'unknown-template'
          ? recentRemovalElsewhere(chosen.templateId, slot.channel)
          : null;
      return elsewhere === null ? res : { ...res, message: elsewhere };
    },
    /**
     * The post-CLEAR re-ADD: put the row's OWN bound template back, no picking.
     *
     * It goes through `loadTemplateOntoFixedSlot` — the SAME function the library
     * picker uses once a template is chosen — so the re-ADD cannot drift from the
     * ordinary load path. The only difference is where the template comes from:
     * the row already knows it, so the operator is not asked.
     *
     * `template === null` is refused rather than guessed at. The toggle does not
     * offer LOAD in that state (it shows REMOVE and says why), so this is the
     * belt to that braces — reachable only if the two ever disagreed.
     */
    reload: async () => {
      if (template === null) return { accepted: false, errorCode: 'unknown-template' };
      return loadTemplateOntoFixedSlot(coord, template);
    },
    // A bound row can only be re-loaded if this browser still holds its
    // template. `true` on an unbound row, where the question is meaningless.
    templateAvailable: item === null || template !== null,
    play: (itemId) =>
      upcomingProgramsDraftOf(itemId) === undefined
        ? window.cg.stack.take({ itemId })
        : Promise.resolve({ accepted: false, errorCode: 'upcoming-programs-unapplied' }),
    next: (itemId) => window.cg.stack.next({ itemId }),
    page: (itemId, field, to) => window.cg.stack.page({ itemId, field, to }),
    update: (itemId) => onUpdate(itemId),
    stop: (itemId) => window.cg.stack.stop({ itemId }),
    clear: (itemId) => window.cg.stack.out({ itemId }),
    // The unbound half of CLEAR: addressed to the LAYER, not to an item. The
    // channel answers `{ ok, reason?, message? }`; the row's verbs speak
    // `AsyncResult`, so the guard's `reason` rides through as `errorCode` and
    // `errorCodeMessage` gives it operator wording.
    clearLayer: async () => {
      const res = await window.cg.fixedLayers.clearLayer({
        channel: coord.channel,
        layer: coord.layer,
      });
      return { accepted: res.ok, ...(res.reason !== undefined ? { errorCode: res.reason } : {}) };
    },
    remove: (itemId) => window.cg.stack.remove({ itemId }),
    // R-048 (6.9 / 6.9e) — the per-plate source swap, offered only where the bound
    // template actually declares plates. The verb OPENS the picker; the swap itself
    // is committed from inside it, which is what keeps the whole act to two actions.
    hasLivePlates: hasPlates,
    swapSource: () => {
      setSwapOpen(true);
      return Promise.resolve({ accepted: true });
    },
    plateAudio: openPlateAudio,
    onError: reportCommandError,
    // DELTA 8 — the operator words each verb toasts with, and the real layer for the one
    // sentence that needs it. Composed once here, never a second time inside the actions.
    rowName,
    layerName,
  }).map((entry) => {
    const action =
      entry.title === undefined
        ? entry
        : { ...entry, title: localizeEngineWording(entry.title, engine, localizeUi) };
    // Confirm gates attached at DECLARATION time, so button and menu share them.
    // CLEAR destroys a live producer; REMOVE additionally takes the item off the
    // row. Both name the row and say what reaches air.
    if (action.key === 'clear') {
      // Two different acts behind one verb, so two different gates. The BOUND case
      // knows what it is destroying and says so. The UNBOUND case must NOT pretend to:
      // it is the escape hatch for exactly the situation where the console's model is
      // wrong, so the wording promises only what is certain — the layer is cleared,
      // whatever happens to be on it — and never implies we know it is empty.
      /**
       * R-021 task 4.3 (owner decision b1) — WHAT THE DIALOG SAYS ABOUT OCCUPANCY.
       *
       * The hard Clear is PERMITTED on a declared row under OSC silence — that is
       * the whole of b1, and it is why `clearBankLayer` is gated by STRUCTURE (in
       * the bank, not reserved) rather than by observation. The price of allowing
       * it blind is that the dialog must not imply we can see: an operator who
       * believes the console checked will press through a confirmation they would
       * otherwise have read.
       *
       * So the sentence is chosen by what the WIRE actually says about the layer,
       * and every branch names the layer NUMBER — under silence that number is the
       * only thing the operator can carry to a rack.
       *
       *   unknown  → say so outright, and say what will happen anyway.
       *   producer → name the KIND. "There is an ffmpeg on 1-72" is the fact that
       *              stops a wrong click, and it is exactly the state a
       *              `restore-blocked` row is in.
       *   empty    → say that too. A confirmation that warns about destroying a
       *              graphic when the layer is observably free trains the operator
       *              to click through the ones that matter.
       */
      const occupancySentence =
        slot.observed.kind === 'unknown'
          ? localizeUi(
              '{engine} is not reporting layer {layer} right now, so the console CANNOT tell you what is on it — this clears it anyway, whatever it is.',
              { engine, layer: layerName },
            )
          : slot.observed.kind === 'producer'
            ? localizeUi(
                '{engine} reports a {producer} producer on layer {layer}; it leaves air immediately, with no outro.',
                { engine, producer: slot.observed.producer, layer: layerName },
              )
            : localizeUi(
                '{engine} reports layer {layer} as empty, so this should have nothing to destroy.',
                { engine, layer: layerName },
              );
      return withConfirm(action, () =>
        confirm(
          item !== null
            ? {
                title: localizeUi('Clear {row}?', { row: rowName }),
                body: localizeUi(
                  'Layer {layer} is cleared immediately — the graphic leaves air with no outro. The template stays on the row and can be played again. {occupancy}',
                  { layer: layerName, occupancy: occupancySentence },
                ),
                confirmLabel: 'Clear layer',
                tone: 'clear',
              }
            : {
                title: localizeUi('Clear layer {layer}?', { layer: layerName }),
                body: localizeUi(
                  'This row holds no template, so this clears the LAYER itself: whatever is on {layer} leaves air immediately, with no outro. {occupancy}',
                  { layer: layerName, occupancy: occupancySentence },
                ),
                confirmLabel: 'Clear layer',
                tone: 'clear',
              },
        ),
      );
    }
    // The LOAD/REMOVE toggle: only the REMOVE half is gated. A toggle
    // affordance implies cheap and reversible, and this half is neither — it
    // takes the item off the row and CLEARS the layer, which for an on-air
    // graphic means it leaves the output. So the gate says that in words, and
    // says ON AIR plainly when the item is (part A's rule, kept).
    /*
      KEYED ON THE ACTION'S OWN `tone`, NOT ON A SECOND READ OF THE ROW.

      This said `action.key === 'load-remove' && item !== null` — the key is the
      same for both halves of the toggle, so `item !== null` was a SECOND,
      independent answer to "is this the REMOVE half?" sitting one layer away
      from the one that picks the label. When the two disagreed, the row read
      LOAD and opened the REMOVE modal.

      `tone` is set by the same branch that sets the label, so the dialog and the
      word now come from one resolution and cannot drift. This is also why the
      previous task's test did not catch it: it asserted the resolved verb out of
      `layerRowActions`, which was right — and the modal was never chosen there.
    */
    if (action.key === 'load-remove' && action.tone === 'remove' && item !== null) {
      const onAirNow = isOnAir(item);
      return withConfirm(action, () =>
        confirm({
          title: localizeUi('Remove “{template}” from {row}?', {
            template: templateLabel ?? rowName,
            row: rowName,
          }),
          body: onAirNow
            ? localizeUi(
                'This item is ON AIR. Removing it CLEARS layer {layer} — the graphic leaves the output immediately, with no outro.',
                { layer: layerName },
              )
            : // §6 — "a pick from the library" named a panel that no longer exists.
              // LOAD opens the picker, which is where both paths now are.
              localizeUi(
                'The item leaves the row and layer {layer} is cleared. Loading again means pressing LOAD and choosing a template, or importing a new .vcg.',
                { layer: layerName },
              ),
          confirmLabel: onAirNow ? localizeUi('Remove and clear (ON AIR)') : localizeUi('Remove'),
          tone: 'remove',
        }),
      );
    }
    return action;
  });

  const buttons = buttonActions(actions);
  const shortcutTarget = `${String(slot.channel)}:${String(slot.layer)}`;
  const verbBlock = (
    <span
      style={shortcutOnly ? undefined : VERBS_GRID}
      data-verb-block={shortcutOnly ? undefined : ''}
      data-shortcut-verbs=""
    >
      {buttons
        .filter(
          (action) => !shortcutOnly || LAYER_SHORTCUT_VERBS.some((verb) => verb === action.tone),
        )
        .map((action) => (
          <AsyncButton
            key={action.key}
            variant="verb"
            run={action.run}
            disabled={action.disabled}
            onError={action.onError}
            iconOnly
            active={action.active === true}
            {...(action.tone !== undefined ? { 'data-verb-tone': action.tone } : {})}
            aria-label={localizeUi(action.label)}
            title={localizeUi(action.title ?? action.label)}
            {...(action.icon !== undefined ? { icon: action.icon } : {})}
          >
            {localizeUi(action.label)}
          </AsyncButton>
        ))}
    </span>
  );
  if (shortcutOnly) {
    return (
      <div data-shortcut-row={shortcutTarget}>
        {verbBlock}
        {confirmDialog}
      </div>
    );
  }

  // R-006 — in TEST MODE an air claim is badged SIM, never the broadcast red:
  // the mock may simulate, but it may not claim air that does not exist.
  const simulated = link === 'offline-mock';
  const onAirClaim = item?.status === 'on-air' || item?.status === 'playing';
  // B-087 — with the SPA↔bridge link down, a frozen on-air claim is masked to
  // the muted `unverified` "WAS ON AIR". B-086's reconciler demotion cannot
  // reach us (a dead bridge publishes nothing) and `useBridgeSnapshot` freezes
  // the last snapshot, so without this the row would keep rendering the sacred
  // red the wire can no longer back. Display mask only — reconnect re-pulls the
  // authoritative status and it lifts on its own.
  //
  // §4 — AND THE SECOND HOP DOES THE SAME, for the same reason one hop along. An
  // air claim we cannot confirm is an air claim we may not wear, and with the
  // playout server unreachable the bridge's own reconciler demotion cannot reach
  // us either. `unreachable` ONLY, never `connecting`: greying and past-tensing a
  // live row for the first second of every reload would train the operator to
  // ignore the very signal this exists to give him.
  // Managed rows receive their confirmed state from Playout, independently of AMCP observation.
  const casparUnreachable = !managedCg && casparReach === 'unreachable';
  const airUnbackable = linkDown || casparUnreachable;
  const badgeStatus: StackItemStatus | null =
    item === null ? null : airUnbackable && onAirClaim ? 'unverified' : item.status;
  // B-093 — WHY unverified? The bridge publishes the cause on the item itself,
  // so the row reads it directly rather than taking a second subscription.
  const oscBlind = badgeStatus === 'unverified' && item?.errorCode === 'osc-unverifiable';

  /**
   * The panel's three-way fact, with this row's own air-confidence override
   * folded into the BOUND case only.
   *
   * `badgeStatus` can rewrite a bound row's status to `unverified` when neither
   * hop can back an air claim; it has nothing to say about a row whose item has
   * not arrived, and nothing to say about an unbound one. Rebuilding the union
   * here rather than threading `badgeStatus` into it keeps that scoping explicit —
   * and `binding.kind` is still the panel's answer, never a second derivation.
   */
  const stateBinding: RowBinding =
    binding.kind === 'bound' && badgeStatus !== null
      ? { kind: 'bound', item: { ...binding.item, status: badgeStatus } }
      : binding;

  const state = rowState({
    binding: stateBinding,
    localizeFeedback: feedback,
    pending: item?.pending === true,
    observed: slot.observed,
    linkDown,
    casparUnreachable,
    simulated,
    oscBlind,
    rehearsing,
    restoreBlocked,
    engineName: engine,
    localizeUi,
    // R-058 Part A — the bridge's reason for an `error`, which was published on the item all
    // along and read by nothing. See the title note in `rowState`.
    ...(item?.errorCode !== undefined ? { errorCode: item.errorCode } : {}),
    // `FIELD-FIXES-01` B — and the refused take's own line, which says more than its code.
    ...(refusalLine !== null ? { errorLine: refusalLine.text } : {}),
  });

  // The wire's occupancy report is no longer rendered as a column — `rowState` folds
  // it into the state cell's tooltip, reading the same canonical `occupancyLabel`.
  /**
   * TOGGLE select (owner request): clicking the selected row again DESELECTS it.
   *
   * This also settles a contradiction the row already carried — it renders
   * `aria-pressed={selected}`, which announces a toggle to assistive tech, while a
   * second click used to do nothing. The behaviour now matches what the row has been
   * claiming about itself.
   *
   * Deselecting is a real operator need, not just symmetry: with nothing selected the
   * Inspector returns to "Select a row", which is how you stop an accidental
   * edit from being staged against a live graphic you did not mean to touch. On a
   * narrow screen it is also how you dismiss the Inspector overlay from the row.
   *
   * An empty row still resolves to `null` — there is nothing to select, so a click is
   * a deselect either way.
   */
  const select = (): void => onSelect(item === null || selected ? null : item.itemId);

  /**
   * The row's own tooltip and accessible name, and the reason the LAYER column
   * could be removed.
   *
   * The owner took the real CasparCG layer number off the row — it lives in the
   * Inspector. On its own that would have made it unreachable exactly when it is
   * needed: on a narrow screen the Inspector is an overlay behind a hamburger, and
   * the layer number is what an operator and a playout engineer say to each other
   * at 2 a.m. ("clear one-seventy-one", not "clear row three"). Carrying it here
   * costs no column and keeps it one hover or one keyboard focus away at every
   * density — the same trade this surface already makes for the occupancy report
   * and, now, for the READY distinction.
   */
  // `DESKTOP-APPS-01-D` h — no `Row N` any more: `#` IS the layer, and saying it twice would be
  // noise at best and, for a custom name, a second number to reconcile.
  const rowTitle = localizeUi('{row} · {engine} layer {layer}', {
    row: rowName,
    engine,
    layer: layerName,
  });

  return (
    <div
      // `has-template` lifts a row that holds something above the empty ones — a
      // semantic difference, not a striping pattern (see `controls.css`).
      className={`cg-row${item !== null ? ' has-template' : ''}${selected ? ' is-selected' : ''}${
        emptiedAir ? ' is-emptied-air' : ''
      }`}
      style={{ ...styles.row, gridTemplateColumns: gridTemplateColumns(density) }}
      /*
        `B-232` — the hook a test asserts on, rather than the amber. Same rule as
        `data-row-state` directly below: the claim is "this row is one the notice is
        about", and a test matching a hex value would fail the next palette tune while
        saying nothing about the property that matters.
      */
      {...(emptiedAir ? { 'data-emptied-air': '' } : {})}
      // The row's stable anchor is the LAYER NUMBER — the declared identity that
      // survives every load, unlike an itemId.
      data-layer={String(slot.layer)}
      data-shortcut-row={shortcutTarget}
      data-row-number={String(displayPosition)}
      {...(item !== null ? { 'data-item-id': item.itemId } : {})}
      {...(template !== null ? { 'data-template-id': template.templateId } : {})}
      onContextMenu={(e) => open(e, slot.layer)}
      /*
        THE WHOLE ROW IS THE SELECTION TARGET, edge to edge.

        The handler used to sit on the label body alone, so clicking the row
        number, the state or the empty space to their left did nothing — the
        operator aimed at a row, hit it, and the Inspector did not change. Only
        the verb block is excluded, and it excludes itself by stopping
        propagation rather than by this handler knowing where the buttons are.
      */
      onClick={(e) => {
        // A modal portal belongs to this row in React but lies outside the row in the DOM.
        if (!e.currentTarget.contains(e.target as Node)) return;
        // Anything the operator can PRESS handles its own click; the row must not
        // also select on it. Asking the event where it came from beats hanging a
        // `stopPropagation` on a wrapper: it covers the verb buttons, the
        // right-click menu's items and the hidden file input in one rule, and it
        // keeps the row's own handler the only click handler on the row.
        if ((e.target as Element).closest('button, [role="menuitem"], input') !== null) return;
        select();
      }}
      /*
        Keyboard parity. A row that is only reachable by pointer is not reachable
        in a gallery; `Enter`/`Space` select it exactly as a click does.
      */
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      // Both carry the real layer number now that its column is gone — the
      // tooltip for a pointer, the accessible name for a screen reader.
      title={rowTitle}
      aria-label={`${rowTitle} · ${localizeUi(state.label)}`}
      onKeyDown={(e) => {
        /*
          `RUNTIME-REDESIGN-01` Phase 6 — KEYBOARD PARITY for the row's menu: the `ContextMenu`
          key and `Shift+F10` open the same menu a right-click does, anchored on the row, from
          anywhere inside it (a focused verb button included — the reference resolves the
          closest row, and so does this). The menu carries AUDIO, so the audio dialog is two
          keys and one Enter away with no pointer.
        */
        if (isContextMenuKey(e)) {
          openAt(e, e.currentTarget, slot.layer);
          return;
        }
        if (e.key !== 'Enter' && e.key !== ' ') return;
        // Never swallow a key aimed at a control inside the row.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        select();
      }}
    >
      <span
        style={{
          ...styles.rowNumber,
          ...(item === null ? styles.onEmptyRow : {}),
          ...(emptiedAir ? styles.onMarkedRow : {}),
        }}
      >
        {displayPosition}
      </span>
      {/*
        THE STATE — icon + colour + word, the row's one loud signal now that the
        verbs are neutral. The icon carries a `title` so the longer explanation
        (why `unknown`, why `ON AIR?`) reaches the operator through the shared
        tooltip; the word is always beside it except at the tightest density,
        where the `aria-label` and the tooltip still carry it.
      */}
      <span
        style={{ ...styles.state, color: state.color }}
        title={state.title ?? localizeUi(state.label)}
        aria-label={localizeUi('status {state}', { state: localizeUi(state.label) })}
        /*
          The state's ROLE, as a stable hook.

          Tests assert on this rather than sniffing the rendered colour — R-006's
          "a simulation may never wear the broadcast red" and B-087's "a frozen
          air claim is demoted" are both claims about the ROLE, and a test that
          matched a hex value would fail the next time the palette was tuned
          while saying nothing about the property that matters.
        */
        data-row-state={state.tone}
        /*
          §4 — "this label is not currently backed by the wire", as a hook that is
          not a hex value.

          It sits BESIDE `data-row-state` rather than replacing a value in it,
          because the two say different things and the operator needs both: the
          ROLE is unchanged (a READY row is still ready, a bound row is still
          bound) and only the CONFIDENCE is withdrawn. Collapsing them into a
          single "unknown" role would be the rename the owner explicitly refused.
        */
        {...(state.unverifiable === true ? { 'data-unverifiable': '' } : {})}
      >
        <Icon
          icon={state.icon}
          // 25px, per the owner. This mark is the row's one loud signal now that the
          // verbs are neutral, and it has to be readable from across a gallery —
          // bigger than any glyph on the row, including the verb icons.
          size={25}
          {...(state.transient === true
            ? { style: { animation: 'cg-spin 1s linear infinite' } }
            : {})}
        />
        {/*
          PHASE 2A — the WORD may need a different red from the MARK beside it.

          The wrapper's `color` paints the 25px icon, which is a GRAPHIC and is
          judged at the 3.0 contrast floor; this label is TEXT and is judged at 4.5,
          and on these surfaces one red could not clear both. `rowState` supplies
          `labelColor` for exactly the states where the two must differ (today:
          `error`) and nothing otherwise, so every other state's word goes on
          inheriting the mark's hue — which is what keeps the two agreeing.
        */}
        {spec.showStateLabel && (
          <span
            style={
              state.labelColor !== undefined
                ? { ...styles.stateLabel, color: state.labelColor }
                : styles.stateLabel
            }
          >
            {localizeUi(state.label)}
          </span>
        )}
      </span>
      {/* THE ALIAS — primary. Dimmed on a row with nothing on it, so occupied rows
          own the attention. */}
      <span style={item === null ? { ...styles.alias, ...styles.aliasEmpty } : styles.alias}>
        {/*
          🔴 `data-row-body` WRAPS THE NAME AND NOTHING ELSE, and that is a bug fix rather
          than tidying — see the audio button below.

          It used to be the whole alias CELL. Once a control moved into that cell, the cell's
          centre could land ON the control: a click aimed at "the row's name" hit a button
          instead, so the row did not select. Linux CI caught it and Windows did not, which is
          exactly what makes it worth structuring away rather than nudging — the overlap
          depends on TEXT METRICS, so which host sees it is a lottery and the next name long
          enough to move the centre brings it back.

          The cell is still ONE grid child, so `VERB_COUNT` and `gridTemplateColumns` are
          untouched; what changed is where the name's own box ends.
        */}
        <span data-row-body="" title={rowName}>
          {/*
            `B-303` — a row's name is operator data (`Bed 59`, or a station's own Persian alias): it
            sits in its own inline isolate, in its own direction, inside the row's LTR box.
          */}
          <bdi dir={directionOf(rowName)}>{rowName}</bdi>
          {dirty && <DraftChip label={localizeUi('{row} has unapplied edits', { row: rowName })} />}
        </span>
        {item !== null && <BackupStatus item={item} template={template} compact />}
        {/*
          🔴 `add-multibox-audio` — THE ROW'S AUDIO SUMMARY, READ-ONLY, AND **OUTSIDE THE VERB
          BLOCK**.

          ── WHY IT IS HERE AND NOT A SEVENTH BUTTON ────────────────────────────────────

          `layerTable.ts` fixes `VERB_COUNT` at SIX, and the sticky header prints the word each
          glyph stands for directly ABOVE it. A seventh control — or a conditional one, which
          is what a plate-bearing row would need — moves every header word from that column
          rightward onto the WRONG glyph. That file names it as the dangerous failure for a
          specific reason: this product's STOP (graceful) and CLEAR (hard kill) are the inverse
          of the reference product's, and the header word is precisely the channel that retires
          the misread.

          So this rides the ALIAS cell beside the draft chip. It adds no column, `VERB_COUNT`
          stays 6, `gridTemplateColumns(density)` is untouched and `minWidthFor` still sums the
          same columns — the same "no new column" discipline the look picker's second line
          keeps, reached a different way.

          ── AND IT IS READ-ONLY, WHICH IS THE OTHER HALF ───────────────────────────────

          A row carries a VARIABLE number of plates; a control here would have to be one
          control for several values. The number is the whole job: an operator scanning thirty
          rows learns which ones have sound at all, and the strip in LIVE PLATES — or this
          row's own audio dialog — is where a value is changed.
        */}
        {/*
          🔴 `CONSOLE-LOOK-06` DELTA D8a — THE ROW'S AUDIO BUTTON, and it rides the ALIAS CELL
          for the reason the summary beside it already gives at length.

          The reference draws a `.row-audio-button` in the row. Ours could not put one in the
          VERB BLOCK: `layerTable.ts` fixes `VERB_COUNT` at SIX and the sticky header prints a
          word directly above each glyph, so a seventh — or worse, a CONDITIONAL seventh, which
          is what a plate-bearing row needs — slides every header word onto the wrong glyph.
          This product's STOP (graceful) and CLEAR (hard kill) are the inverse of the reference
          product's, which is exactly the misread the header word retires.

          So it goes where the audio SUMMARY already goes: the alias cell. No new column,
          `VERB_COUNT` stays 6, `gridTemplateColumns(density)` untouched.

          ⚠ THE CONDITION IS THE REFERENCE'S, and it already was: the reference renders it on
          `templatePlateIds(template(row)).length`, and ours is `hasLivePlates` —
          `(template?.liveSources?.sources.length ?? 0) > 0`, the BOUND TEMPLATE's declaration.
          Same question, same answer; nothing about the gate changed here.

          ⚠ Its `title` names BOTH doors, as the reference's does, because the right-click
          route is the one an operator will not discover on their own.
        */}
        {hasPlates && (
          <Button
            variant="icon"
            className="cg-row-audio-btn"
            data-row-audio=""
            data-row-audio-state={liveAudioOn ? 'on' : 'muted'}
            title={localizeUi('Live audio {state} · right-click this row', {
              state: liveAudioOn ? 'ON' : 'MUTED',
            })}
            aria-label={localizeUi('Audio controls for {row} · audio {state}', {
              row: rowName,
              state: liveAudioOn ? 'on' : 'muted',
            })}
            onClick={(e) => {
              // The row itself selects on click; this button is a different act.
              e.stopPropagation();
              void openPlateAudio();
            }}
          >
            <Icon icon={liveAudioOn ? Volume2 : VolumeX} size={16} />
          </Button>
        )}
        {/*
          `D-165` — THE TEMPLATE MAKES SOUND (`TemplateInfo.hasSound`, derived once at import by
          the one predicate). A fact in the alias cell beside the others — no column; the control
          that acts on it is the toggle just below (`RUN-NEXT-VERSION-02` Q9).
        */}
        {template?.hasSound === true && (
          <Tag
            data-template-sound={soundMuted ? 'muted' : 'on'}
            title={soundMuted ? localizeUi('Template sound muted') : localizeUi('Template sound')}
            aria-label={
              soundMuted
                ? localizeUi("{row}'s sound is muted", { row: rowName })
                : localizeUi('{row} plays a sound', { row: rowName })
            }
          >
            <Icon icon={soundMuted ? VolumeX : Volume2} size={12} />
          </Tag>
        )}
        {/*
          🔴 `RUN-NEXT-VERSION-02` Q9 (the owner) — THE ROW'S MUTE FOR ITS TEMPLATE'S SOUND, beside the
          mark. The button names the ACTION (the mark beside it states the fact). A configuration verb:
          off air it is recorded and the next take carries it; on air the page is told at once.
        */}
        {template?.hasSound === true && item !== null && (
          <Button
            variant="icon"
            className="cg-row-audio-btn"
            data-template-sound-toggle={soundMuted ? 'unmute' : 'mute'}
            aria-pressed={soundMuted}
            // `C-038` — the one console-side permission answer, as every row verb reads it.
            disabled={!canOperate}
            title={
              soundMuted ? localizeUi('Unmute template sound') : localizeUi('Mute template sound')
            }
            aria-label={localizeUi(
              soundMuted ? "Unmute {row}'s template sound" : "Mute {row}'s template sound",
              { row: rowName },
            )}
            onClick={(e) => {
              // The row itself selects on click; this button is a different act.
              e.stopPropagation();
              void toggleTemplateSound(item.itemId, !soundMuted);
            }}
          >
            <Icon icon={soundMuted ? Volume2 : VolumeX} size={16} />
          </Button>
        )}
        {/* `R-100` — where the row's book is: the page and how many. A fact, not a control. */}
        {rowBook !== null && rowBook.count > 0 && (
          <Tag
            data-page-counter=""
            title={localizeUi('Page {page} of {total}', {
              page: String(rowBook.page),
              total: String(rowBook.count),
            })}
            aria-label={localizeUi('Page {page} of {total}', {
              page: String(rowBook.page),
              total: String(rowBook.count),
            })}
          >
            {/* An LTR isolate: in an RTL context `1 / 3` would otherwise be drawn `3 / 1` (delta A). */}
            <bdi dir="ltr">{`${String(rowBook.page)} / ${String(rowBook.count)}`}</bdi>
          </Tag>
        )}
        {item !== null &&
          (liveAudioSummary === null ? null : (
            <Tag
              /*
                  §3 — IT NOW CARRIES THE STATE COLOUR THE PILLS ALREADY USE, and the earlier
                  argument for muted-only is retired rather than overridden by taste: it said a
                  second coloured mark would compete with the row's STATE cell. SKY is not a
                  state hue on this surface — that is the same reason `plateAudio.ts` chose it
                  for AUDIBLE over green, which is the sacred ON AIR mark — so it competes with
                  nothing and the vocabulary matches LIVE PLATES word for word.

                  🔴 STILL A PILL. Colour is the only thing that changed: no track, no fill, no
                  bar, no ramp. There is no per-input level to draw, and a shape that implied
                  one would be this product claiming a measurement it cannot take.
                */
              className={
                liveAudioSummary.audible > 0
                  ? 'cg-chip-audio cg-chip-audio--audible'
                  : 'cg-chip-audio'
              }
              data-audio-summary={liveAudioSummary.label}
              title={liveAudioSummary.detail}
              aria-label={liveAudioSummary.detail}
            >
              {liveAudioSummary.label}
            </Tag>
          ))}
      </span>
      {spec.showTemplate &&
        (refusalLine !== null ? (
          <span
            style={{ ...styles.secondary, ...styles.refusal }}
            data-take-refusal=""
            title={
              templateLabel === null ? refusalLine.text : `${refusalLine.text} — ${templateLabel}`
            }
            dir={feedbackDirection}
          >
            <TakeRefusalText line={refusalLine} />
          </span>
        ) : templateLabel !== null ? (
          <span
            style={styles.secondary}
            /*
              A BOUND ROW WHOSE TEMPLATE IS NOT IN THIS BROWSER SAYS SO, visibly.
              It is not a label edge case: the row is pointing at something that
              is not here, which means it cannot be put back on the layer, and an
              operator scanning the table has no other way to learn that. The
              same string the LOAD/REMOVE toggle uses, so the cell and the
              control cannot describe the row differently.
            */
            title={
              templateMissing
                ? `${templateLabel} — ${localizeUi(MISSING_TEMPLATE_REASON)}`
                : templateLabel
            }
            /*
              🔴 `MODAL-CHROME-10` ADDENDUM B — **NO `dir="auto"` ON THE LINE.** It was here, and
              it is the exact mistake `OperatorNames`'s header warns against: this cell is a LINE
              carrying operator data AND English chrome (`(not in this browser)` below), so a
              Persian template name flipped the whole cell to RTL and took the English clause
              with it — measured in Chromium as `direction: rtl` on a blockified cell. The line
              is chrome and stays LTR; the NAME alone is isolated.
            */
          >
            {/* `B-303` — the name's OWN direction, not its first letter's. */}
            <bdi dir={directionOf(templateLabel)}>{templateLabel}</bdi>
            {templateMissing && (
              <span
                style={
                  emptiedAir
                    ? { ...styles.missingTemplate, ...styles.onMarkedRow }
                    : styles.missingTemplate
                }
              >
                {' '}
                {localizeUi('(not in this browser)')}
              </span>
            )}
          </span>
        ) : (
          <span style={styles.empty}>{localizeUi('Empty')}</span>
        ))}
      {/* No DESCRIPTION column — what the wire reports about this layer is carried by
          the STATE cell's tooltip above, which always ends with CasparCG's own words
          for it. That is what made removing the column safe: the occupancy report is
          the B-094 honesty class, so it had to move rather than go. */}
      {/* There is no LAYER column any more — the real CasparCG layer number moved
          to the Inspector, and to this row's own tooltip / accessible name so it
          stays reachable at every density (see `rowTitle`). */}
      {/*
        The verb block. It needs no click handler of its own: the row's handler
        ignores anything that came from a control (see `onClick` above).
      */}
      {/*
        `data-verb-block` — a stable hook for the ONE invariant this block has: it contains
        exactly `VERB_COUNT` buttons, so every sticky header word sits above its own glyph.
        Asserted rather than trusted because the failure is silent and dangerous: this
        product's STOP (graceful) and CLEAR (hard kill) are the inverse of the reference
        product's, and the header word is what retires that misread.
      */}
      {verbBlock}
      {!airUnbackable &&
        template !== null &&
        liveAudioSummary !== null &&
        liveAudioSummary.enabledPlateIds.length > 0 && (
          <div className="cg-layer-audio-frames">
            {liveAudioSummary.enabledPlateIds.map((plateId) => {
              const name = plateDisplayName(
                plateId,
                template.liveSources?.sources,
                template.controlLiveLayout,
                frameIds.indexOf(plateId) + 1,
                localizeUi,
              );
              const label = localizeUi('Programme audio enabled for {frame}', { frame: name });
              return (
                <Tag
                  key={plateId}
                  className="cg-layer-audio-frame cg-chip-audio--audible"
                  role="img"
                  aria-label={label}
                  title={label}
                >
                  <Icon icon={Volume2} size={14} />
                  <bdi dir={directionOf(name)}>{name}</bdi>
                </Tag>
              );
            })}
          </div>
        )}
      {/*
        🔴 §14.5 / `tasks.md` 7.2 — THE LOOK PICKER, ON A SECOND LINE OUTSIDE THE VERB BLOCK.

        ── WHY HERE, AND WHY THE SHAPE RULE DOES NOT GOVERN IT ────────────────────────

        The SHAPE RULE is a rule about the VERB BLOCK — *“every row declares the SAME verbs
        in the SAME order, always”* — and it exists because a verb that appears and vanishes
        moves its neighbours under a hand already reaching for one. This control is not a
        verb and is not in that block, so the rule does not reach it; it is stated rather
        than implied because the picker IS conditional (only look-bearing rows have one) and
        a reader who assumed the rule applied would call that a violation.

        What it must not disturb is the COLUMN model, and it does not: `gridColumn: 1 / -1`
        adds no column, so `VERB_COUNT` stays 6, `gridTemplateColumns(density)` is untouched,
        `minWidthFor` still sums the same columns, and the header's words stay above their
        own glyphs — the invariant with a recorded on-air failure behind it (`VERB_COUNT`).

        DENSITY: the line spans whatever columns exist, so it is correct at all three; and
        it can never widen the row, because the strip scrolls inside itself instead.
      */}
      {looks !== null && item !== null && (
        <LookPicker
          looks={looks}
          activeId={item.activeLookId}
          /*
            Off air this stores the starting PGM preset; on air it switches PGM.
            Both leave the separately pinned Inspector/PVW selection alone.
          */
          /*
            🔴 DELTA 11 — the ROW's own rendered tone, not a second derivation of "on air".
            `state.tone` is what `data-row-state` carries three lines up, so the segment's green
            and the state cell's green cannot come apart — including when §4 masks an
            unconfirmable claim down to `attention`.
          */
          onAir={state.tone === 'onair'}
          refusal={
            switchingLayout
              ? localizeUi('A preset change is in progress.')
              : legacyPreview
                ? undefined
                : lookRefusal
          }
          rowName={rowName}
          // The row's own state decides what the press changes, and says so on the control.
          target={!legacyPreview && isOnAirStatus(item) ? 'air' : 'next'}
          onPick={(lookId) => {
            void switchLook(item, lookId);
          }}
        />
      )}
      {item !== null && state.tone === 'onair' && canOperate && (
        <ControlLayoutFocus
          layout={layout}
          liveSources={liveSources}
          current={item.activeLookId}
          target="Programme"
          disabled={switchingLayout || item.pending || lookRefusal !== undefined}
          onSelect={(lookId) => void switchLook(item, lookId)}
        />
      )}
      {menu !== null && (
        <ContextMenu
          items={toMenuItems(actions)}
          x={menu.x}
          y={menu.y}
          ariaLabel={localizeUi('{row} actions', { row: rowName })}
          onClose={close}
        />
      )}
      {confirmDialog}
      {pickerDialog}
      {audioOpen && item !== null && template !== null && (
        <LivePlateAudioDialog
          item={item}
          template={template}
          playlistMutePolicy={
            <PlaylistMutePolicySection key={item.itemId} item={item} template={template} />
          }
          /*
            Golden rule 11 — the panel's `operatorRowName` when it supplied one; otherwise the
            SAME module's composition against what this row holds (no bank, this one template),
            never a label composed here.
          */
          name={
            operatorName ??
            operatorRowName(
              { itemId: item.itemId, templateId: item.templateId, slot: item.slot },
              null,
              new Map([[template.templateId, template]]),
              localizeUi,
            )
          }
          seatedPlates={seatedPlates}
          audioLockedOf={audioLockedOf}
          sourceNameOf={audioSourceNameOf}
          playlistChannel={canOperate ? (item.slot?.channel ?? slot.channel) : undefined}
          /*
            `add-multibox-audio` — the MAP door, not the single-plate one. SOLO is a
            cross-plate statement and the bridge holds the row's live-seat lock for the whole
            map, so a look switch cannot land in the middle of one. `refused` carries the
            per-plate verdicts through unchanged: which guest did not move is the one thing an
            operator needs from a partial failure.
          */
          onApplyVolumes={async (volumes, fade) => {
            const before = item.plateVolumes;
            const res = await window.cg.stack.setPlateVolumes({
              itemId: item.itemId,
              volumes,
              ...(fade === true && { fade }),
            });
            const refused = res.results.filter((r) => !r.ok).map((r) => r.plateId);
            /*
              🔴 `CONSOLE-LOOK-06` DELTA 8 — the change announces itself, through the SAME
              `announcePlateAudio` `LayersPanel`'s path uses. Two call paths into one verb, one
              sentence: a toast written at each site is two spellings of one thing, which is
              how they come to disagree (golden rule 6).
            */
            const said = announcePlateAudio(
              volumes,
              before,
              refused,
              (plateId) => seatedPlates.find((pl) => pl.plateId === plateId)?.coordinate ?? null,
              rowName,
            );
            if (said !== null) reportCommandSuccess(said);
            return { ok: res.ok, refused };
          }}
          onClose={() => {
            setAudioOpen(false);
          }}
        />
      )}
      {swapOpen && item !== null && template !== null && (
        <LiveSourceSwapDialog
          item={item}
          template={template}
          channel={slot.channel}
          onSwap={(plateId, sourceId) =>
            window.cg.stack.swapLiveSource({
              itemId: item.itemId,
              plateId,
              sourceId,
              ...inputTransitionRequest(item.itemId, template.controlLiveLayout),
            })
          }
          onClose={() => {
            setSwapOpen(false);
          }}
        />
      )}
    </div>
  );
}

/** Load an already-imported template onto this row (the picker path), for reuse by tests. */
export { loadTemplateOntoFixedSlot };
