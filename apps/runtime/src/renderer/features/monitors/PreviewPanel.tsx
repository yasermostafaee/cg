import { feedbackProblem, localeDirection, useLanguages, useUiText } from '../../i18n/locale.js';
import { isPositionLocked } from '../inspector/PositionPicker.js';
import { defaultPositionOf } from '../stack/defaultPositionStore.js';
import { playoutEngineWording, useEngineName } from '../../ui/engineWording.js';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  ArrowRightFromLine,
  CircleArrowOutDownRight,
  Crop,
  Frame,
  Hand,
  Image,
  Play,
  Sparkles,
  Scan,
  SquareDashed,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  lookOperatorFrames,
  lookOperatorMasks,
  activeLookOf,
  controlLiveLayoutDefaults,
  designerFocusPreset,
  templateFocusTarget,
  REFERENCE_RASTER,
  sourceAspect,
  videoModeFramePeriodMs,
} from '@cg/shared-ipc';
import { isOnAirStatus } from '@cg/shared-schema';
import { Panel } from '../../ui/Panel.js';
import { useAuthCapabilities } from '../../hooks/useAuthCapabilities.js';
import { effectiveTimingFor } from '../inspector/timingToSend.js';
import { Button } from '../../ui/Button.js';
import { rehearsalCaption } from './rehearsalFrames.js';
import { MonitorHead, MonitorHeadFact } from '../../ui/MonitorHead.js';
import { Icon } from '../../ui/Icon.js';
import { colors, cssVars } from '../../theme.js';
import { useRehearse } from '../../hooks/useRehearse.js';
import { useStack } from '../../hooks/useStack.js';
import { useChannelSettings } from '../../hooks/useChannelSettings.js';
import { useFixedSlots } from '../../hooks/useFixedLayers.js';
import { useChannelBankState } from '../channels/useSelectedChannel.js';
import { useTemplateIndex } from '../../hooks/useTemplateIndex.js';
import { boundChannelOf } from '../channels/itemChannel.js';
import { useLiveLayers } from '../../hooks/useLiveLayers.js';
import { plateAudioState } from '../layers/plateAudio.js';
import { rehearsalBookOf } from '../layers/bookOf.js';
import {
  buildApplyPayload,
  buildLookBindingsPayload,
  framePlacementsWithDraft,
  snapshotFramePlacementDraft,
  draftsVersion,
  effectivePosition,
  effectiveUpcomingPrograms,
  maskPlacementsWithDraft,
  previewLookPin,
  setPreviewLookPin,
  preservePreviewLookPin,
  subscribeDrafts,
} from '../inspector/draftStore.js';
import {
  currentSourceAssignments,
  currentSourceCatalog,
  sourcesVersion,
  subscribeSources,
} from '../sources/sourceStore.js';
import { RehearsalStage, type RehearsalTransport } from './RehearsalStage.js';
import { PreviewAudioContext, usePreviewAudioControls } from './previewAudio.js';
import { FittedSafeAreaGuides } from './SafeAreaGuides.js';
import { SafeGuideSettings } from './SafeGuideSettings.js';
import { useSafeGuidePreferences } from './useSafeGuidePreferences.js';
import { sourceDisplayName, templateName } from '../../ui/operatorNaming.js';
import type { PvwPage } from '../../../shared/pvwPage.js';
import { rowNameFor, subjectsFor, type RehearsalSubject } from './rehearsalFrames.js';
import { usePreserveFrameAspect } from './previewResizePreferences.js';
import {
  setPlaylistBackgroundPreference,
  usePlaylistBackgroundPreference,
} from './previewBackgroundPreference.js';
import { usePvwPlaylistBackground } from './usePvwPlaylistBackground.js';
import { useFrameTransitionPreference } from '../inspector/frameTransitionPreference.js';
import { ControlLayoutFocus } from '../liveLayouts/ControlLayoutFocus.js';

/**
 * PREVIEW — the PVW box.
 *
 * Empty until a row is put into REHEARSE (R-022), and then it renders EVERY
 * rehearsing row's graphic locally, composited in the channel's own stacking
 * order. The optional clean Playlist image is a local backdrop for the same
 * render. Playlist availability and template readiness are independent.
 *
 * IT SHOWS ALL OF THEM, and that replaced a rule rather than extending one.
 * This panel used to pick ONE rehearsal to show — the selected row if it was
 * rehearsing, else the first — which meant an operator with two rows in rehearse
 * saw a clean frame and no indication that a second graphic was rehearsing and
 * would collide with it. Rehearse is per-row and several rows at once is normal
 * operator behaviour, so the panel has to be able to say what is actually being
 * rehearsed. The SELECTION still matters for editing (position and field edits
 * apply to the selected row alone) — it no longer decides what is visible.
 */

const styles = {
  screen: {
    flex: 1,
    minHeight: 0,
    background: cssVars['--r-video-ground'],
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.4rem',
    boxShadow: `inset 0 0 0 1px ${colors.border}`,
    color: colors.offline,
    textAlign: 'center' as const,
    padding: '0.5rem',
    overflow: 'hidden',
  },
  label: {
    fontSize: '0.7rem',
    fontWeight: 700,
    letterSpacing: '0.08em',
    textTransform: 'uppercase' as const,
  },
  detail: { fontSize: '0.68rem', color: colors.textMuted, maxWidth: '18rem', lineHeight: 1.35 },
} as const;

/**
 * 🔴 The reference's own `title` on each transport button, and each one says what the press
 * REACHES — which is the whole safety point of this row: every one of them is local to this
 * browser (`R-022`), and STOP in particular must not read as a stop on air. The reference's
 * wording already draws that line ("Stop every preview graphic; keep all layers on PVW"), so
 * it is taken verbatim rather than paraphrased.
 */
/*
  🔴 `CONSOLE-LOOK-06` DELTA D1 — THE TRANSPORT'S GLYPHS, AND THEY ARE THE ROW'S OWN.

  The reference draws a 12 px SVG inside each of these three buttons
  (`.pvw-transport .btn svg{width:12px;height:12px}`, measured — and its `svg{display:none}`
  restatement is inside `@media(max-width:720px)`, so at 1280 the icons are drawn).

  ⚠ NOT the reference's own three shapes: the same three THIS console already puts on the row
  verbs. Two of the three are the same drawing anyway (its `#i-stop` is an arc with an arrow
  leaving it — lucide's `CircleArrowOutDownRight`, which is what `layerRowActions` uses), and
  where they differ the row wins, because PLAY here and PLAY on a row are the same verb at two
  scopes and an operator should not have to learn two pictures for it. Golden rule 6's spirit
  one level out: one meaning, one drawing.
*/
const PVW_TRANSPORT_ICON = {
  play: Play,
  next: ArrowRightFromLine,
  stop: CircleArrowOutDownRight,
} as const;

const PVW_TRANSPORT_TITLE = {
  play: 'Play all preview layers locally — nothing is sent to CasparCG',
  next: 'Send Next to all preview layers with a next step',
  stop: 'Stop every preview graphic; keep all layers on PVW',
} as const;

type PreviewEditTool = 'pan' | 'move' | 'frames' | 'masks';

export function PreviewPanel({
  companionActions,
  canEditPosition = false,
  onSelectItem,
  selectedItemId,
  hidden = false,
}: {
  companionActions?: ReactNode;
  canEditPosition?: boolean;
  onSelectItem?: ((itemId: string) => void) | undefined;
  selectedItemId?: string | null | undefined;
  hidden?: boolean;
}): JSX.Element {
  const localizeUi = useUiText();
  const feedbackDirection = localeDirection(useLanguages().feedback);
  const engine = useEngineName();
  const rehearsals = useRehearse();
  const items = useStack();
  const channelSettings = useChannelSettings();
  // `MULTI-CHANNEL-01` — the SELECTED channel's bank: PREVIEW is the channel on screen.
  const { bank, viewChannel } = useChannelBankState();
  const playlistBackgroundEnabled = usePlaylistBackgroundPreference();
  const playlistBackground = usePvwPlaylistBackground(
    viewChannel ?? undefined,
    playlistBackgroundEnabled && !hidden,
  );
  const backgroundAction = localizeUi(
    playlistBackgroundEnabled ? 'Show transparency checkerboard' : 'Show Playlist behind preview',
  );
  const [editTool, setEditTool] = useState<{ tool: PreviewEditTool; channel: number | null }>();
  const capabilities = useAuthCapabilities();
  const supportsFramePlacement = capabilities?.liveFramePlacement === true;
  const supportsMaskPlacement = capabilities?.previewMaskPlacement === true;
  const resizeModes = capabilities?.previewResizeMode === true;
  const preserveFrameAspect = usePreserveFrameAspect();
  const frameEffect = useFrameTransitionPreference();
  const [panSession, setPanSession] = useState(0);
  const safeGuides = useSafeGuidePreferences();
  const safeAreasVisible = safeGuides.visible;
  const stageRef = useRef<HTMLDivElement>(null);
  const slots = useFixedSlots();
  // `RELEASE-091-01` §1 — each rehearsing row's page: the bridge's first, this browser's copy only
  // when the bridge cannot be reached, or why there is none (`templates.page`).
  const [pageByItem, setPageByItem] = useState<ReadonlyMap<string, PvwPage | null>>(
    () => new Map<string, PvwPage | null>(),
  );

  // Re-read on every staged edit, so a value the operator has typed but not
  // applied is what the rehearsal shows. Rehearsing the APPLIED values would
  // defeat the point — the operator is here to see the edit before it reaches
  // air.
  const draftVersion = useSyncExternalStore(subscribeDrafts, draftsVersion, draftsVersion);

  /**
   * R-049 — the template registry and the sources store, joined for the live-plate
   * placeholders.
   *
   * `useTemplateIndex` is what carries each template's `liveSources` block (the
   * plate rects, in scene pixels, plus the resolution and resolved default
   * position the geometry chain needs); `sourceVersion` is the subscription that
   * makes ANOTHER console's rebinding repaint this one's PVW, since the bridge
   * owns the assignments and pushes them.
   */
  // `CHANNEL-TEMPLATES-01` — each row's template as ITS channel lists it.
  const templates = useTemplateIndex(
    items.map((i) => ({ templateId: i.templateId, channel: boundChannelOf(i, slots) })),
  );
  useEffect(() => {
    for (const rehearsal of rehearsals) {
      const item = items.find(({ itemId }) => itemId === rehearsal.itemId);
      if (item === undefined) continue;
      const info = templates.get(item.templateId, rehearsal.channel);
      const live = info?.liveSources;
      const focus = templateFocusTarget(live, info?.controlLiveLayout, item.activeLookId);
      preservePreviewLookPin(
        item.itemId,
        live === undefined
          ? undefined
          : activeLookOf(live, focus?.presetId ?? item.activeLookId)?.id,
      );
    }
  }, [rehearsals, items, templates]);
  const sourceVersion = useSyncExternalStore(subscribeSources, sourcesVersion, sourcesVersion);
  const catalog = currentSourceCatalog();
  const panSourceAspects = useMemo(
    () => new Map(catalog.sources.map((source) => [source.id, sourceAspect(source)])),
    [catalog],
  );
  /*
    `add-multibox-audio` — the bridge's live-layer ledger, for the HELD half of each box's
    audio glyph. The intent half rides the stack item this panel already holds; the two are
    separate snapshots and this is where they are joined, because the geometry module below
    must stay free of both.
  */
  const { value: liveLayers } = useLiveLayers();

  const subjects = useMemo(
    () =>
      subjectsFor(
        // `MULTI-CHANNEL-01` — only the rows rehearsing on THIS channel; another channel's
        // rehearsal belongs to that channel's PREVIEW, as its rows belong to its table.
        rehearsals.filter((r) => viewChannel === null || r.channel === viewChannel),
        (r): RehearsalSubject | null => {
          const item = items.find((i) => i.itemId === r.itemId);
          if (item === undefined) return null;
          const alias = slots.find((s) => s.layer === r.layer && s.channel === r.channel)?.alias;
          const info = templates.get(item.templateId, r.channel) ?? null;
          const live = info?.liveSources;
          const controlLiveLayout = info?.controlLiveLayout;
          const pinned = previewLookPin(item.itemId);
          const cue = live?.looks?.some(({ id }) => id === pinned) ? pinned : undefined;
          const programmeFocus = templateFocusTarget(live, controlLiveLayout, item.activeLookId);
          const lookSelection = cue ?? programmeFocus?.presetId ?? item.activeLookId;
          const activeLookId =
            live === undefined ? undefined : activeLookOf(live, lookSelection)?.id;
          const focus = templateFocusTarget(live, controlLiveLayout, activeLookId);
          const hasEditableFrame =
            live !== undefined && Object.keys(lookOperatorFrames(live, activeLookId)).length > 0;
          const frameDraft = snapshotFramePlacementDraft(item.itemId);
          const appliedFrames =
            item.framePlacementsPendingReset === true ? [] : item.framePlacements;
          const hasEditableMasks =
            live !== undefined && lookOperatorMasks(live, activeLookId).size > 0;
          const fields = buildApplyPayload(item.itemId, item.fields);
          return {
            itemId: r.itemId,
            layer: r.layer,
            channel: r.channel,
            rowName: rowNameFor(bank, r.layer, alias),
            /*
            🔴 THE STAGED PLACEMENT, LIVE — owner, 2026-09-14: «فقط در حالت pvw نیازه که
            با تغییر پوزیشن بدون اپدیت هم موقعیت در pvw تغییر کنه بصورت لحظه‌ای و realtime، در
            حقیقت با onchange اینپوتها.»

            This is the FIELD rule above applied to the placement, and it became necessary in
            the same breath: `Apply position` used to let an operator commit a move on its
            own and watch it land, and it is gone — UPDATE carries the position now. Without
            this line the preview would show the OLD placement until the whole row was
            committed, so the one surface that exists to check a graphic before air would be
            the one surface that could not show the change being made.

            It costs no extra wiring: this panel already re-renders on `draftsVersion` (for
            the fields), so "realtime, on the inputs' onChange" falls out of the subscription
            that is already here.

            ⚠ PVW ONLY. Nothing here reaches CasparCG (`R-022` — the rehearsal is a local
            browser render), and the row's state and the air path go on reading the APPLIED
            `item.position`, which is the only value that is true of the channel.

            🔴 AND `item.position` IS PASSED RAW, `undefined` INCLUDED. The first spelling
            filled that gap with `defaultPositionOf(item.templateId)` — reasonable-looking, and
            wrong: a row with no override must reach the frame with NO position, because the
            frame ABSTAINS on absence and an empty search resolves to CENTRED. That would have
            moved every correctly-placed graphic's preview to the middle. `rehearse-composite`
            caught it on the full suite; `effectivePosition`'s signature now carries the rule.
          */
            position: effectivePosition(item.itemId, item.position),
            positionAnchor:
              item.position?.anchor ??
              live?.defaultPosition.anchor ??
              defaultPositionOf(item.templateId).anchor,
            canEditPosition:
              canEditPosition &&
              !isPositionLocked(item) &&
              !item.pending &&
              item.status !== 'exiting',
            // The operator's EFFECTIVE values: applied fields with any staged
            // edits layered on, through the same `buildApplyPayload` the
            // Inspector's Apply uses — so what is rehearsed is exactly what Apply
            // would send.
            fields,
            framePlacements: framePlacementsWithDraft(
              appliedFrames ?? (hasEditableFrame ? [] : undefined),
              frameDraft,
            ),
            appliedFramePlacements: frameDraft?.reset === undefined ? appliedFrames : [],
            previewFrameReplay:
              frameDraft !== undefined &&
              ((frameDraft.reset !== undefined &&
                appliedFrames?.some(({ lookId }) => lookId === activeLookId) === true) ||
                [...frameDraft.edits.values()].some(({ lookId }) => lookId === activeLookId)),
            canEditFrames:
              supportsFramePlacement &&
              canEditPosition &&
              hasEditableFrame &&
              !item.pending &&
              item.status !== 'exiting' &&
              (!isOnAirStatus(item) || item.onAirFramePlacement === true),
            maskPlacements: maskPlacementsWithDraft(
              item.itemId,
              item.maskPlacements ?? (supportsMaskPlacement && hasEditableMasks ? [] : undefined),
            ),
            appliedMaskPlacements: item.maskPlacements,
            canEditMasks:
              supportsMaskPlacement &&
              canEditPosition &&
              hasEditableMasks &&
              !item.pending &&
              item.status !== 'exiting' &&
              (!isOnAirStatus(item) || item.onAirMaskPlacement === true),
            previewPlateCrops: item.previewPlateCrops,
            previewCropOnAir: isOnAirStatus(item),
            previewCropScopeMatchesAir:
              !isOnAirStatus(item) ||
              live === undefined ||
              activeLookId === activeLookOf(live, item.activeLookId)?.id,
            previewReplayBaseline: appliedFrames,
            previewCropPending: item.pending || item.status === 'exiting',
            book: rehearsalBookOf(info, item, fields) ?? undefined,
            liveSources: live,
            outputReference: live?.outputReference,
            controlLiveLayout,
            activeLookId,
            // An applied on-air switch has already run its effect. Do not replay it after PGM.
            animatePresetChanges: cue !== undefined || !isOnAirStatus(item),
            /*
            🔴 `PASSES-CYCLE-ONLY-26` Part B (`R-065`) — **THE OPERATOR'S PASS TIMING, through
            the SAME builder a press uses.**

            PVW ran the AUTHORED defaults: this subject carried fields and a look and nothing
            else, so the page never saw `__cg.timing` and a row set to `Count 1` rehearsed at
            whatever the author wrote. `B-151`'s shape one member later.

            `effectiveTimingFor` is `timingPatchToSend`'s sibling behind the same gate, so a row
            whose controls Part A hides gets no timing here either — one decision, not two. It
            layers the staged draft over the stored value, which is the rule `buildApplyPayload`
            already gives the fields: what is rehearsed is exactly what Apply would send.
          */
            timing: effectiveTimingFor(info?.playout, item),
            upcomingPrograms: effectiveUpcomingPrograms(item.itemId, item.upcomingPrograms),
            /**
             * 🔴 **SESSION BQ — THE RESOLUTION INPUTS, all four levels, not a pre-joined
             * name map.**
             *
             * This built `plateSourceNames` from `appliedPlateSources` alone — LEVEL 2 ONLY,
             * keyed by plate, with no look in it. So a per-look binding (level 3) and an
             * `R-048` patch (level 4) were both invisible to the preview: the overlay named
             * the template's default while air showed the bound source. The owner met it on a
             * rehearsing row after pressing UPDATE.
             *
             * The panel now hands over the INPUTS and `platePlacements` resolves them with
             * the look it already holds, through `resolvePlateSourcesForLook` — the same
             * function the bridge delegates to. **The rule it makes true: the overlay names
             * exactly what a TAKE of this row, in this look, would put on air.**
             *
             * ⚠ The id→name join stays here (`nameOf`), because only this panel can see the
             * sources store; the stage below stays presentational.
             *
             * The rehearsed preset shows the same row binding draft as Apply. Template-wide
             * defaults and emergency overrides retain their normal order of precedence.
             *
             * A binding whose catalog entry has gone reads as UNASSIGNED (`nameOf` answers
             * `null`), matching `pruneAssignmentsForCatalog`'s own reading of a dangling
             * reference — and it is the safe direction anyway, since that plate will refuse.
             */
            plateSources: {
              templateId: item.templateId,
              assignments: currentSourceAssignments(),
              authoredDefaults: controlLiveLayoutDefaults(controlLiveLayout),
              bindingLookId: focus?.presetId,
              // `CHANNEL-SOURCES-01` — the rehearsing row's channel's own defaults.
              channel: r.channel,
              ...(item.frozenAssignment !== undefined && {
                frozenAssignment: item.frozenAssignment,
              }),
              lookBindings: buildLookBindingsPayload(item.itemId, item.lookSourceOverride),
              ...(item.sourceOverride !== undefined && { overrides: item.sourceOverride }),
              nameOf: (catalogId) => {
                const source = catalog.sources.find((s) => s.id === catalogId);
                return source === undefined ? null : sourceDisplayName(source.name, source.origin);
              },
              /*
              `add-multibox-audio` — what each box's audio is doing, joined HERE for `nameOf`'s
              reason: it needs the stack (the recorded intent) AND the bridge's ledger (the
              hold), and the geometry module owns neither.

              🔴 `plateAudioState` is IMPORTED, never re-derived. The LIVE PLATES strip, the
              row summary and this glyph must not be able to disagree about whether a guest can
              be heard — audio is the one property of a graphic nobody can check by looking, so
              a divergence between two surfaces would survive until air.

              ⚠ The HELD flag comes from the ledger record for THIS item and plate. Absent
              (the ledger has not arrived, or the row is not seated) reads as NOT held, which
              is what an un-seated rehearsing plate actually is: it will be muted-on-create when
              it is seated, and its intent is what this same map already says.
            */
              audioOf: (plateId) =>
                plateAudioState(
                  item.plateVolumes?.[plateId],
                  liveLayers.some(
                    (l) => l.itemId === item.itemId && l.sourceId === plateId && l.held,
                  ),
                ),
            },
          };
        },
      ),
    // `draftVersion` is a real dependency even though nothing in the body names
    // it: `buildApplyPayload` reads the draft store, which is external mutable
    // state React cannot see. Without it a staged edit would not reach the
    // rehearsal until something else happened to invalidate this memo.
    //
    // `sourceVersion` is the same shape of dependency for `appliedPlateSources`
    // and `catalog`, which read the sources store. Without it a plate bound on
    // another console — or on this one, through the Inspector's Update — would
    // keep reading "no source assigned" here until something unrelated
    // invalidated this memo.
    // `liveLayers` is a real dependency for the same class of reason: the HELD half of each
    // box's audio glyph reads it, and a look switch changes it without touching anything else
    // in this list — so without it the glyph would keep saying NOT IN THIS LOOK after the look
    // that hides the box has been left.
    [
      rehearsals,
      items,
      slots,
      bank,
      viewChannel,
      draftVersion,
      templates,
      sourceVersion,
      catalog,
      liveLayers,
      canEditPosition,
      supportsFramePlacement,
      supportsMaskPlacement,
    ],
  );

  // Which page each rehearsing row needs. Kept as a SERIALISED key rather than
  // as the array itself so the fetch effect below re-runs when the rehearsing
  // set or a row's template genuinely changes and NOT on every keystroke: the
  // `subjects` array is rebuilt on each staged edit (it carries the draft
  // values), and a fresh array identity would otherwise mean a full page fetch
  // and re-boot per character typed.
  const pageKeys = useMemo(
    () =>
      subjects.map((s) => ({
        itemId: s.itemId,
        templateId: items.find((i) => i.itemId === s.itemId)?.templateId ?? null,
        // `CHANNEL-TEMPLATES-01` — the page of the version the row's channel lists (`RELEASE-091-01` §1).
        channel: s.channel,
      })),
    [subjects, items],
  );
  const pageKeysJson = JSON.stringify(pageKeys);

  useEffect(() => {
    let cancelled = false;
    const wanted = JSON.parse(pageKeysJson) as {
      itemId: string;
      templateId: string | null;
      channel: number;
    }[];
    void Promise.all(
      wanted.map(async ({ itemId, templateId, channel }) => {
        const page =
          templateId === null ? null : await window.cg.templates.page(templateId, channel);
        return [itemId, page] as const;
      }),
    ).then((entries) => {
      if (!cancelled) setPageByItem(new Map(entries));
    });
    return () => {
      cancelled = true;
    };
    // R-108 — the index refreshes on catalogue pushes, including when the id is unchanged.
  }, [pageKeysJson, templates]);

  // R-030 — the CHANNEL's real raster, so the rehearsals place themselves in the
  // frame that will actually air. Falls back to the reference raster before the
  // settings snapshot arrives, which is the same fallback the on-air page uses.
  // Read from the FIRST rehearsing row's channel: every subject is the channel on screen's
  // (`MULTI-CHANNEL-01`), and one raster is what makes a single shared fit box and one checker
  // correct.
  const channel = subjects[0]?.channel ?? viewChannel ?? 1;
  const raster =
    channelSettings.settings.find((s) => s.channel === channel)?.raster ?? REFERENCE_RASTER;
  const mode = channelSettings.observed.find((reading) => reading.channel === channel)?.mode;
  const presetFramePeriodMs =
    videoModeFramePeriodMs(mode ?? '') ?? videoModeFramePeriodMs('1080i5000') ?? 40;

  /*
    🔴 THE CONTROLS ROW'S STATE, held here because the row outlives the stage.

    `transport` is `null` whenever no stage is mounted — nothing rehearsing, or no local page
    for what is — and the three buttons read that as "disabled" rather than as an error.
  */
  const [transport, setTransport] = useState<RehearsalTransport | null>(null);
  const previewAudio = usePreviewAudioControls(viewChannel, !hidden, transport?.previewAudioInputs);
  const hasSubjects = subjects.length > 0;
  const panVisible = hasSubjects && transport?.panVisible === true;
  const panAvailable = hasSubjects && transport?.panAvailable === true;
  const activeTool = editTool?.channel === viewChannel ? editTool.tool : undefined;
  const panOpen = panAvailable && activeTool === 'pan';
  const moveAvailable = subjects.some(
    (subject) => subject.canEditPosition && subject.itemId === transport?.moveItemId,
  );
  const moveOpen = moveAvailable && activeTool === 'move';
  const frameEditAvailable = subjects.some((subject) => subject.canEditFrames === true);
  const frameEditOpen = frameEditAvailable && activeTool === 'frames';
  const maskEditAvailable = subjects.some(
    (subject) => subject.canEditMasks === true && pageByItem.get(subject.itemId)?.kind === 'page',
  );
  const maskEditOpen = maskEditAvailable && activeTool === 'masks';
  useEffect(() => {
    setEditTool((current) =>
      current !== undefined &&
      (!hasSubjects || current.channel !== viewChannel || (current.tool === 'pan' && !panAvailable))
        ? undefined
        : current,
    );
  }, [hasSubjects, panAvailable, viewChannel]);

  function toggleEditTool(tool: PreviewEditTool): void {
    const next = activeTool === tool ? undefined : { tool, channel: viewChannel };
    setEditTool(next);
    if (next?.tool === 'pan') setPanSession((session) => session + 1);
  }

  /*
    How many rehearsing rows this browser can actually DRAW. The same arithmetic the stage
    does, from the same two inputs this component already owns — never a second number handed
    up from the stage, which would be a fact about the caption that only exists while the
    caption's own component is mounted.
  */
  const renderableCount = subjects.filter((s) => pageByItem.get(s.itemId)?.kind === 'page').length;
  const focusSubjects = subjects.filter(
    (subject) =>
      subject.controlLiveLayout !== undefined ||
      designerFocusPreset(subject.liveSources, subject.activeLookId) !== undefined,
  );
  const selectedLayout =
    focusSubjects.find((subject) => subject.itemId === selectedItemId) ?? focusSubjects[0];
  // Each row's template in the operator's words — the one naming rule (`templateName`, rule 11).
  const templateNames = new Map(
    subjects.map((s) => {
      const templateId = items.find((i) => i.itemId === s.itemId)?.templateId;
      return [s.itemId, templateName(templateId, templates, s.channel)] as const;
    }),
  );

  return (
    <Panel
      id="pvw"
      title={localizeUi('PREVIEW (PVW)')}
      compactHead
      heading={<MonitorHead word="PREVIEW" channel={viewChannel} tone="pvw" />}
      /*
        🔴 `CONSOLE-MATCH-03` §1 — HOW MANY LAYERS ARE ON PVW, in the head.

        The reference puts the count here and the ROW NAMES in its `title`, which is golden
        rule 11's relocation exactly: the sentence read under pressure is the number, and the
        names are the second question. It counts `subjects` — the rows the operator has put
        into REHEARSE — and NOT `renderable`, deliberately: a row whose page this browser
        does not hold is still ON PVW, and the shortfall is the stage's own caption to state
        (`rehearsalCaption`'s "showing N of M"). Two surfaces, two questions, neither
        borrowing the other's number.
      */
      actions={
        <>
          <MonitorHeadFact
            tone="pvw"
            testId="data-pvw-count"
            {...(subjects.length > 0 ? { title: subjects.map((s) => s.rowName).join(' · ') } : {})}
          >
            {subjects.length}
            <span className="cg-pvw-count-label">
              {' '}
              {localizeUi(subjects.length === 1 ? 'layer on PVW' : 'layers on PVW')}
            </span>
          </MonitorHeadFact>
          <Button
            variant="icon"
            active={moveOpen}
            aria-label={localizeUi('Move template in Preview')}
            aria-pressed={moveOpen}
            data-monitor-move=""
            disabled={!moveAvailable}
            title={
              moveAvailable
                ? localizeUi('Move the whole template in Preview')
                : localizeUi('Show a template with editable Position in Preview to move it')
            }
            onClick={() => toggleEditTool('move')}
          >
            <Icon icon={Hand} size={13} />
          </Button>
          <div role="group" aria-label={localizeUi('Safe areas')} data-monitor-safe-guide-tools="">
            <Button
              variant="icon"
              active={safeAreasVisible}
              aria-label={localizeUi('Safe areas in Preview')}
              aria-pressed={safeAreasVisible}
              data-monitor-safe-areas=""
              title={localizeUi('Safe areas · Action 93% · Graphics 90% · Preview only')}
              onClick={() => safeGuides.setVisible(!safeAreasVisible)}
            >
              <Icon icon={SquareDashed} size={13} />
            </Button>
            <SafeGuideSettings
              profile={safeGuides.profile}
              onChange={safeGuides.setProfile}
              onReset={safeGuides.resetProfile}
            />
          </div>
          {panVisible && (
            <Button
              variant="icon"
              active={panOpen}
              aria-label={localizeUi('Crop input in Preview')}
              aria-pressed={panOpen}
              data-monitor-pan=""
              disabled={!panAvailable}
              title={
                panAvailable
                  ? localizeUi('Adjust which part of the input appears inside the frame')
                  : localizeUi('Play a Crop edges plate in Preview to crop its input')
              }
              onClick={() => toggleEditTool('pan')}
            >
              <Icon icon={Crop} size={13} />
            </Button>
          )}
          {frameEditAvailable && (
            <Button
              variant="icon"
              active={frameEditOpen}
              aria-label={localizeUi('Edit frames in Preview')}
              aria-pressed={frameEditOpen}
              data-monitor-frames=""
              title={localizeUi('Move or resize an editable frame in Preview')}
              onClick={() => toggleEditTool('frames')}
            >
              <Icon icon={Frame} size={13} />
            </Button>
          )}
          {maskEditAvailable && (
            <Button
              variant="icon"
              active={maskEditOpen}
              aria-label={localizeUi('Edit masks in Preview')}
              aria-pressed={maskEditOpen}
              data-monitor-masks=""
              title={localizeUi('Move or resize an authored mask in Preview')}
              onClick={() => toggleEditTool('masks')}
            >
              <Icon icon={Scan} size={13} />
            </Button>
          )}
          <Button
            variant="icon"
            active={playlistBackgroundEnabled}
            aria-label={backgroundAction}
            aria-pressed={playlistBackgroundEnabled}
            data-monitor-playlist-background=""
            title={backgroundAction}
            onClick={() => setPlaylistBackgroundPreference(!playlistBackgroundEnabled)}
          >
            <Icon icon={Image} size={13} />
          </Button>
          {companionActions}
        </>
      }
      /* `REPAIR-03` A1, audit row 38 — the monitor box's own ground; see `--r-monitor-bg`. */
      style={{
        flex: 1,
        minWidth: 0,
        ...(hidden && { display: 'none' }),
        containerType: 'inline-size',
        containerName: 'pvw',
        background: cssVars['--r-monitor-bg'],
        borderRadius: cssVars['--r-monitor-card-radius'],
      }}
    >
      {/*
        🔴 `CONSOLE-LOOK-06` §2 — THE CONTROLS ROW, and it is here rather than inside the stage.

        The reference draws `.monitor-controls` as a 31 px strip between the head and the
        picture, holding the transport and the scope it acts on — each
        control PRESENT in every state and disabled by its own condition.
        `CONSOLE-MATCH-03` argued this one away because our transport lived inside
        `RehearsalStage`, which only exists once there is something to render; that argument
        conceded at the time that our own rule points the other way, and it does:
        `LayersPanel` — _"controls that come and go move the target under the operator's hand
        mid-reach"_. So the bar moved up and the stage publishes its transport to it.

        ⚠ IT REPLACED THE LIFECYCLE BAR rather than joining it. The caption came up with the
        transport, so PVW has the same number of strips it had before and 21 px more picture
        from the head (§2).
      */}
      <div className="cg-monitor-strip" data-pvw-controls="">
        <span className="cg-pvw-transport">
          {(['play', 'next', 'stop'] as const).map((verb) => (
            <Button
              key={verb}
              variant="secondary"
              disabled={transport === null || !transport.ready}
              aria-label={
                transport === null || transport.count === 1
                  ? localizeUi(verb.toUpperCase())
                  : localizeUi('{verb} {scope} {count} rehearsing', {
                      verb: localizeUi(verb.toUpperCase()),
                      scope: localizeUi(verb === 'next' ? 'on all' : 'all'),
                      count: transport.count,
                    })
              }
              title={playoutEngineWording(localizeUi(PVW_TRANSPORT_TITLE[verb]), engine)}
              onClick={() => {
                transport?.drive(verb);
              }}
            >
              <Icon icon={PVW_TRANSPORT_ICON[verb]} size={12} />
              {localizeUi(verb.toUpperCase())}
            </Button>
          ))}
        </span>
        {(frameEffect.motion !== 'cut' || frameEffect.fade) && transport?.canReplayEffect && (
          <Button
            variant="secondary"
            aria-label={localizeUi('Preview frame effect')}
            title={localizeUi('Preview frame effect')}
            onClick={transport.replayEffect}
          >
            <Icon icon={Sparkles} size={12} />
          </Button>
        )}
        {/*
          THE SCOPE, in the reference's own words. It is not decoration: the three buttons
          above drive EVERY rehearsing frame, never the selected one, and an operator who
          assumes otherwise presses PLAY expecting one graphic to move.
        */}
        <span className="cg-pvw-scope">{localizeUi('ALL LAYERS')}</span>
        <span className="cg-monitor-fact" data-rehearsal-caption="">
          {rehearsalCaption(renderableCount, subjects.length, localizeUi)}
        </span>
        {playlistBackground.unavailable && (
          <span className="cg-monitor-fact" role="status" data-pvw-playlist-background-status="">
            {localizeUi('Playlist picture unavailable')}
          </span>
        )}
        {previewAudio.inputs.length > 0 && <PreviewInputAudio audio={previewAudio} />}
        {previewAudio.failure !== undefined && (
          <span className="cg-monitor-fact" role="status" dir={feedbackDirection}>
            {feedbackProblem(previewAudio.failure, 'Live input preview is unavailable.')}
          </span>
        )}
      </div>
      {selectedLayout !== undefined && (
        <ControlLayoutFocus
          layout={selectedLayout.controlLiveLayout}
          liveSources={selectedLayout.liveSources}
          current={selectedLayout.activeLookId}
          target="Preview"
          rowName={subjects.length > 1 ? selectedLayout.rowName : undefined}
          onSelect={(lookId) => setPreviewLookPin(selectedLayout.itemId, lookId)}
        />
      )}
      <div className="cg-pvw-stage" ref={stageRef} style={{ position: 'relative' }}>
        {subjects.length === 0 && !playlistBackgroundEnabled ? (
          <div
            style={styles.screen}
            role="img"
            aria-label={localizeUi(
              'PREVIEW — No layers on preview. Use ON PVW on one or more loaded rows to render them here.',
            )}
          >
            <Icon icon={SquareDashed} size={22} />
            {/*
            🔴 `CONSOLE-MATCH-03` §1 — the reference's heading and its instruction, over our
            own honesty sentence rather than instead of it. `No layers on preview` names the
            MECHANISM (layers, PVW) where "Nothing to preview" named only the absence, and
            "Use ON PVW on one or more loaded rows" says which control produces one. What is
            kept is the last sentence: `R-022` is explicit that nothing here is sent to
            CasparCG, and that is the fact an operator must not have to infer from a blank box.
          */}
            <span style={styles.label}>{localizeUi('No layers on preview')}</span>
            <span style={styles.detail}>
              {localizeUi(
                'Use ON PVW on loaded rows to preview their graphics with the values entered in this console. Nothing is sent to {engine}.',
                { engine },
              )}
            </span>
          </div>
        ) : (
          <PreviewAudioContext.Provider value={previewAudio}>
            <RehearsalStage
              subjects={subjects}
              pageByItem={pageByItem}
              templateNames={templateNames}
              raster={raster}
              presetFramePeriodMs={presetFramePeriodMs}
              visible={!hidden}
              showBackground={playlistBackgroundEnabled}
              background={
                playlistBackground.picture != null ? (
                  <div
                    data-pvw-playlist-background=""
                    style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
                  >
                    {playlistBackground.picture}
                  </div>
                ) : null
              }
              onTransport={setTransport}
              onSelectItem={onSelectItem}
              panOpen={panOpen}
              moveOpen={moveOpen}
              frameEditOpen={frameEditOpen}
              maskEditOpen={maskEditOpen}
              preserveFrameAspect={resizeModes && preserveFrameAspect}
              panSession={panSession}
              panSourceAspects={panSourceAspects}
            />
          </PreviewAudioContext.Provider>
        )}
        {safeAreasVisible && (
          <FittedSafeAreaGuides
            width={raster.width}
            height={raster.height}
            stage={stageRef}
            profile={safeGuides.profile}
          />
        )}
      </div>
    </Panel>
  );
}

function PreviewInputAudio({
  audio,
}: {
  audio: ReturnType<typeof usePreviewAudioControls>;
}): JSX.Element | null {
  const localizeUi = useUiText();
  const { inputs, activeId } = audio;
  const [selected, select] = useState<string>();
  const input =
    inputs.find(({ id }) => id === activeId) ??
    inputs.find(({ id }) => id === selected) ??
    inputs[0];
  if (input === undefined) return null;
  const state = audio.stateOf(input.id);
  return (
    <>
      {inputs.length > 1 && (
        <select
          className="cg-pgm-audio-select"
          aria-label={localizeUi('Preview live-input sound source')}
          value={input.id}
          onChange={(event) => {
            const id = event.currentTarget.value;
            select(id);
            if (activeId !== undefined && activeId !== id) audio.toggle(id);
          }}
        >
          {inputs.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      )}
      <Button
        variant="ghost"
        aria-label={localizeUi('Preview live-input sound')}
        aria-pressed={state === 'audible'}
        title={
          (state === 'connecting'
            ? 'Cancel preview sound · '
            : state === 'audible'
              ? 'Mute preview · '
              : 'Listen to preview · ') + input.name
        }
        onClick={() => {
          select(input.id);
          audio.toggle(input.id);
        }}
      >
        <Icon icon={state === 'audible' ? Volume2 : VolumeX} size={13} />
      </Button>
    </>
  );
}
