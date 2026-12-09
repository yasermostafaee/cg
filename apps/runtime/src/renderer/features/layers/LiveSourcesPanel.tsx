import { feedback, useUiText } from '../../i18n/locale.js';
import { useEngineName } from '../../ui/engineWording.js';
import { useRef } from 'react';
import { useCanOperate, useHoldsOperatorRole } from '../../hooks/useCanOperate.js';
import { ChevronRight, Info } from 'lucide-react';
import { colors } from '../../theme.js';
import { AsyncButton } from '../../ui/AsyncButton.js';
import { Button } from '../../ui/Button.js';
import { Icon } from '../../ui/Icon.js';
import { useConfirm } from '../../ui/useDialog.js';
import { isContextMenuKey } from '../../ui/useContextMenu.js';
import { IsolatedName } from '../../ui/OperatorNames.js';
import { sourceDisplayName } from '../../ui/operatorNaming.js';
import { useLink } from '../../hooks/useLink.js';
import { useCasparReach } from '../../hooks/useCasparReachable.js';
import { useSourcePresence } from '../../hooks/useSourcePresence.js';
import { BRIDGE_DOWN_REASON, casparRefusalReason } from '../../ui/reachWording.js';
import { reportCommandError, reportCommandSuccess } from '../status/commandFeedback.js';
import { producerForDisplay } from '../sources/producerDisplay.js';
import { SourcePresenceBadges } from '../sources/SourcePresenceBadges.js';
import {
  liveLayerEmptyView,
  releaseScopeOf,
  rowPlatesOf,
  type LiveLayerBlindness,
  type LiveLayerRowView,
} from './liveLayerRows.js';
import { PlateAudioStrip } from './PlateAudioStrip.js';
import { PlaylistGainControl, playlistMixerRefusal } from './PlaylistGainControl.js';
import { refusedAudioSentence } from './plateAudio.js';
import { nothingToSilence, readPanicReport, type PanicReport } from './panicReport.js';

interface Props {
  /**
   * The rows, ALREADY resolved — this panel does no deriving of its own.
   *
   * The caller computes them once with `liveLayerRows` and reads the tab’s warning
   * dot off the SAME array, so the dot and the list are one evaluation rather than two
   * that could disagree about whether anything is stranded.
   */
  rows: readonly LiveLayerRowView[];
  /**
   * Whether the LEDGER snapshot itself has arrived — distinct from the rows, and
   * required, because an empty ledger produces no rows to carry a blindness state and
   * the zero-row branch would otherwise assert that nothing is on air (B-094).
   */
  ledgerReady: boolean;
  /**
   * `FIELD-FIXES-01` K — does this panel's silence have anything to act on: the ledger's own
   * channels (`ledgerChannels`) hold its channel, or — on one channel — any. Computed by the
   * panel that holds the raw ledger. `true` while the ledger has not arrived: an emergency control
   * is never withheld on a value that may be wrong (`B-122`). Absent means true.
   */
  silenceable?: boolean;
  /** Why the owner verdict cannot be trusted, if it cannot. Shapes the empty state. */
  blind: LiveLayerBlindness | null;
  /** Select the owning row, so its verbs are one click away. */
  onSelectOwner: (itemId: string) => void;
  /**
   * `add-multibox-audio` — apply a MAP of plate volumes to one row's item, in ONE bridge call.
   *
   * The fader, ON and OFF on a frame use this port. Off-air SOLO uses the same frame map.
   */
  onApplyVolumes: (
    itemId: string,
    volumes: Record<string, number>,
    fade?: boolean,
  ) => Promise<{ ok: boolean; refused: string[] }>;
  programmeMixerFor?: (itemId: string) => boolean;
  /**
   * 🔴 `B-309` — a plate in the operator's words, `Plate N` (`plateLabelOf`), for the sentence that
   * says which plates a refused audio change left alone. Only the caller holds the row's template.
   * Absent, or answering nothing, the plates are COUNTED — a plate is never named by its id there.
   */
  plateLabelOf?: (itemId: string, plateId: string) => string | undefined;
  sourceIdOf?: (itemId: string, plateId: string) => string | undefined;
  sourceChannel?: number;
  /**
   * `RUNTIME-REDESIGN-01` Phase 6 — open the OWNING ROW's audio dialog on one plate. The
   * reference's right-click (and its keyboard twins, `ContextMenu` / `Shift+F10`) on a seated
   * plate; the dialog itself is hosted by the panel that holds the stack and the registry.
   */
  onOpenAudio: (itemId: string, plateId: string) => void;
  /**
   * 🔴 **PANIC — and it takes NO SCOPE, which is the whole of the change.**
   *
   * It used to take one: the caller resolved the ON-AIR rows' seated plates from the stack and
   * handed them down. That was `B-122`'s shape one verb along — an emergency control gated on
   * believed status — and it cost two real cases: a row in the boot-adoption window (`B-145`:
   * plates seated and potentially AUDIBLE, status not on air; once misnamed the `exitRehearse`
   * window, `B-216`) was never reached, and a browser whose
   * live-layer snapshot had not yet arrived would have addressed nothing while reporting
   * success for it.
   *
   * The bridge now scopes it from its own LEDGER — every plate it seated, whatever any status
   * claims — and hands back what it did. This panel's job is to press the button and read the
   * answer out loud.
   */
  onPanic: () => Promise<PanicReport>;
  /**
   * 🔴 `MULTI-CHANNEL-01` §2 C — **THE CHANNEL THIS VIEW'S PANIC SILENCES**, or `null` on a
   * station that declares one channel.
   *
   * The owner's decision (2026-09-23, A16's follow-up): PANIC on a channel's view silences that
   * channel, and a separate control beside the channel strip silences every channel. With ONE
   * declared channel the two scopes are the same set, so the one PANIC stays the every-channel
   * verb it always was — same door, same words — and `null` says so. The number is the channel
   * on screen; it is not a narrowing of the every-channel door, which still takes nothing.
   */
  panicChannel: number | null;
  playlistChannel?: number | undefined;
}

const styles = {
  empty: {
    padding: '1rem',
    fontSize: '0.85rem',
    color: colors.textMuted,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.35rem',
    lineHeight: 1.5,
  },
  emptyHeadline: { fontWeight: 700, color: colors.text },
} as const;

/**
 * The sentence the reference keeps behind its help icon — the tab's own statement of scope.
 *
 * 🔴 IT LOST ITS FIRST CLAUSE ON 2026-09-12, AND THAT IS THE POINT OF THE RENAME.
 *
 * It used to read _"— not the installation's source catalogue, which lives in Station setup"_,
 * and that clause existed for exactly one reason: the tab was called `LIVE SOURCES` and the
 * catalogue is called `Live sources`, so the help text had to spend a sentence undoing the
 * name above it. The tab reads `Live plates` now, so the disclaimer has nothing left to
 * disown — a hint whose job is to contradict its own heading is a heading that needs fixing,
 * not a hint that needs keeping.
 *
 * What survives is everything that is still a FACT the operator cannot read off the table: who
 * owns the verbs, that the audio figure is requested gain rather than a measured signal, and
 * what ON and SOLO actually do.
 *
 * 🔴 `PLATES-AUDIO-11` §4(a) — **THE LIVE-MICROPHONE WARNING, RELOCATED RATHER THAN DELETED.**
 *
 * §4 took the audio dialog's explanatory paragraph out of its body and named TWO of its
 * sentences as SAFETY facts that had to survive somewhere. This is the first: a plate carries
 * a guest's LIVE MICROPHONE, which is why every one of them starts silent. It leads this note
 * rather than being appended to it — the ⓘ is read once, by someone who has not used the tab
 * before, and the fact that the boxes are people is the thing to learn first.
 *
 * (The second — that there is no un-solo — is on the SOLO control itself, `SOLO_TITLE` in
 * `plateAudio.ts`, because it qualifies an irreversible write.)
 */
const SCOPE_NOTE =
  'Every live plate starts silent — a plate carries its guest’s live microphone, so nothing ' +
  'the bridge puts on a layer is audible until it is raised here. ' +
  'These are the layers this console seated for a row’s live plates, and the frames those ' +
  'rows declare that nothing is seated on yet. Repoint and off-air are the owning row’s ' +
  'verbs. Audio is requested gain, not a measured signal. ON sets 100%; SOLO affects one ' +
  'row’s plates, hidden frames included, with no restore.';

/**
 * 🔴 `MULTI-CHANNEL-01` §2 C — **THE TOOLBAR PANIC'S THREE CARRIERS**: the visible text, the
 * accessible name and the `title`, for the scope the control has.
 *
 * `null` is the station that declares ONE channel, whose PANIC is the every-channel verb — the
 * strings are exactly what shipped, and the A16 test pins them. A channel is the per-channel
 * verb for the channel on screen, and all three carriers name it, in A16's form: the verb phrase,
 * a `·`, the scope.
 */
function toolbarPanicLabel(
  channel: number | null,
  t: ReturnType<typeof useUiText>,
): { text: string; name: string; title: string } {
  if (channel === null) {
    return {
      text: t('Silence all plates'),
      name: t(
        'Silence all boxes on every channel — set every live plate the bridge has seated to zero, whichever channel it is on',
      ),
      title: t(
        'Set EVERY live plate the bridge has seated to zero, on EVERY channel this bridge drives — not only the channel selected above, and including rows this console does not show as on air. The pictures stay on air. There is no un-panic — raise what you need again on its own fader.',
      ),
    };
  }
  return {
    text: t('Silence all plates · CH {channel}', { channel }),
    name: t(
      'Silence all boxes on channel {channel} — set every live plate the bridge has seated on channel {channel} to zero',
      { channel },
    ),
    title: t(
      'Set every live plate the bridge has seated on channel {channel} to zero, including rows this console does not show as on air. No other channel is touched. The pictures stay on air. There is no un-panic — raise what you need again on its own fader.',
      { channel },
    ),
  };
}

/**
 * `B-145` acceptance 1, display half (`tasks.md` 2.8) — **the LIVE PLATES tab: the
 * layers this bridge itself seated behind a template's holes.**
 *
 * ── WHY THIS TAB EXISTS ─────────────────────────────────────────────────────
 *
 * Before it, a seated live layer was CONTROLLABLE but INVISIBLE. The ledger
 * survived a bridge restart, every teardown and repoint door read it by `itemId`,
 * and `CasparRuntime.liveLayers()` had **no production caller at all** — so a guest's
 * face could be composited on air with nothing on any screen saying so. That is the
 * written-but-unreachable class this repo has filed four times, and it is why
 * `B-145` sat at `[~]` with half of its first acceptance unmet.
 *
 * ── 🔴 LIVE PLATES ARE SEATED LAYERS, NOT THE CATALOGUE ────────────────────
 *
 * `RUNTIME-REDESIGN-01` §6: this pane reads the bridge's LEDGER (`liveLayers.state`, through
 * `useLiveLayers` → `liveLayerRows`) — one row per layer the bridge itself seated. The SOURCE
 * CATALOGUE is installation-wide, read from `sources.config` through `sourceStore` and edited
 * in Station setup's `SourcesSection`; nothing here reads it. Different channel, different
 * lifetime, different surface.
 *
 * ── WHY A THIRD TAB AND NOT MORE ROWS IN EITHER OF THE OTHER TWO ────────────
 *
 * The bridge already enumerates THREE declared layer classes in one place
 * (`#declaredLayerClass`), and each makes a different claim: `playout` says the layer
 * is not ours to touch, `operator-row` says the operator may USE it, and
 * `live-source` says *we put that producer there ourselves*. The console had a
 * surface for the first two and none for the third. Folding these into STATION
 * LAYERS would have been the worst available option — that tab's whole premise is
 * "these are NOT our layers", and its clear is gated on a producer kind of exactly
 * `html` while a live plate is a `route`, so every row would have arrived carrying
 * the wrong statement and the wrong control.
 *
 * ── THE SHAPE (`07-live-plates.html` as rendered, `design.md` §13.3) ────────
 *
 * A 40 px toolbar — the occupied count, shown · held, the scope note behind an info icon and
 * the panic button — over a seven-column table: Layer · Plate / source · Owner · Picture ·
 * Audio · Gain · Audio controls, 30 px head, 42 px rows. Every row is focusable and opens the
 * owning row's audio dialog on RIGHT-CLICK, `ContextMenu` or `Shift+F10` — the reference's
 * gesture, with keyboard parity. The words are the app's own (`liveLayerRows`); only the
 * geometry moved. A row that needs attention — stranded, blind, adopted — keeps its full
 * sentence on a second line, because that sentence is the alarm.
 *
 * ── WHAT IT DELIBERATELY DOES NOT DO ────────────────────────────────────────
 *
 * It offers no per-layer clear for a layer whose row exists. The verbs for a seated
 * plate are the ROW's — repoint, audio, off-air — and `layers.clear` refuses a
 * live-source coordinate by name after explicitly rejecting an exemption. So a row
 * with an owner gets the owner's NAME and a way to jump to it, not a duplicate set
 * of controls that would be a second spelling of the row's own.
 *
 * The one exception is a STRANDED layer, and it is the reason the item was filed:
 * see `liveLayerRows.ts`, which holds that rule and its evidence.
 */
export function LiveSourcesPanel({
  rows,
  ledgerReady,
  silenceable = true,
  blind,
  onSelectOwner,
  onApplyVolumes,
  programmeMixerFor,
  plateLabelOf,
  sourceIdOf,
  sourceChannel,
  onOpenAudio,
  onPanic,
  panicChannel,
  playlistChannel,
}: Props): JSX.Element {
  const localizeUi = useUiText();
  /*
    🔴 `C-038` — **THE ROLE, NOT THE CHANNEL**, and the distinction is load-bearing here.

    Both controls in this panel are ones the BRIDGE leaves unscoped: PANIC is
    `silenceAllLivePlates` (owner answer A16 — it stays unscoped because its scope is the
    whole ledger), and RELEASE is the remedy for a STRANDED row, whose channel may not be the
    one this console is scoped to. Asking `useCanOperate` would hide either of them from an
    operator the bridge would have obeyed — withholding an escape hatch for a reason that is
    not true. See `useHoldsOperatorRole`.

    🔴 `MULTI-CHANNEL-01` §2 C — **EXCEPT A CHANNEL'S OWN PANIC, which IS channel-scoped.** Once
    two channels are declared this view's PANIC is `silenceChannelLivePlates` for the channel on
    screen, and the bridge refuses it to a principal who does not hold that channel — so the
    control asks `useCanOperate`, the ONE console-side answer for that channel, and is ABSENT
    where the answer is no (golden rule 13). RELEASE keeps the role question for its own reason.
  */
  const holdsOperator = useHoldsOperatorRole();
  const canOperateChannel = useCanOperate();
  const offersPanic = panicChannel === null ? holdsOperator : canOperateChannel;
  const panicLabel = toolbarPanicLabel(panicChannel, localizeUi);
  const linkDown = useLink() === 'disconnected';
  const casparReach = useCasparReach();
  const { confirm, confirmDialog } = useConfirm();
  const sources = rows.map((row) => sourceIdOf?.(row.itemId, row.plate));
  const sourcePresence = useSourcePresence(
    sourceChannel,
    sources.filter((id): id is string => id !== undefined),
  );

  /**
   * The same REACHABILITY split the station tab documents at length: the layer-state
   * gate (a row whose owner exists offers nothing) means NO CONTROL AT ALL, because
   * the reason is permanent and printed beside it. Reachability is transient and
   * belongs to no layer, so a control it blocks stays PRESENT and goes DISABLED with
   * the reason — an enabled button whose command cannot leave the browser is not a
   * capability, it is the appearance of one.
   */
  const releaseRefusal = casparRefusalReason(linkDown, casparReach, useEngineName());

  /**
   * 🔴 **THE AUDIO CONTROLS ASK A NARROWER QUESTION THAN RELEASE DOES — the BRIDGE hop only,
   * not the CasparCG one — and the difference is a real affordance rather than a nicety.**
   *
   * Setting a plate's volume is a CONFIGURATION verb (golden rule 10). On a row that owns no
   * live seats the bridge records the intent and sends NOTHING, so an unreachable playout
   * machine has no bearing on whether the press can be done — and arming a plate's audio while
   * the plant is being brought back up is exactly when an operator wants to. Refusing it for
   * `CASPAR_UNREACHABLE` would take away the before-the-take affordance the mute rule exists
   * to preserve.
   *
   * With the BRIDGE down the call cannot leave the browser at all, so that one still refuses.
   * Where a send IS owed — a row that owns its seats — the bridge answers `disconnected` and
   * the operator is told by the toast, which is the honest place for a refusal only the bridge
   * can know it must make.
   */
  const audioRefusal = linkDown ? localizeUi(BRIDGE_DOWN_REASON) : undefined;
  const plateName = (row: LiveLayerRowView): string =>
    plateLabelOf?.(row.itemId, row.plate) ?? 'Plate';
  const plateSourceName = (row: LiveLayerRowView): string =>
    sourceDisplayName(row.sourceName ?? producerForDisplay(row.producer).replace(/^"(.*)"$/, '$1'));

  const soloProgrammeFrame = async (
    itemId: string,
    id: string,
  ): Promise<{ accepted: boolean; cancelled?: boolean }> => {
    try {
      const result = await window.cg.playlistGain.mixerAction({
        itemId,
        target: { kind: 'plate', id },
        action: 'solo',
      });
      if (result.ok) return { accepted: true };
      reportCommandError(feedback(playlistMixerRefusal(result)));
    } catch {
      reportCommandError(feedback('The Playlist audio change could not be confirmed.'));
    }
    return { accepted: false, cancelled: true };
  };

  /**
   * Apply a map for one row, and turn the bridge's PER-PLATE verdicts into one sentence.
   *
   * ⚠ The per-plate detail is not decoration: a SOLO across four plates can land three and be
   * refused on the fourth, and an operator told only "failed" would re-press it — re-applying
   * three changes that already landed — while one told "ok" would leave a guest audible with
   * nothing saying so. The toast names the plates that did not move.
   */
  const applyAndReport = async (
    itemId: string,
    volumes: Record<string, number>,
    fade?: boolean,
  ): Promise<{ ok: boolean; refused: string[] }> => {
    const res = await onApplyVolumes(itemId, volumes, fade);
    if (!res.ok) {
      reportCommandError(
        res.refused.length > 0
          ? refusedAudioSentence(res.refused.map((id) => plateLabelOf?.(itemId, id)))
          : feedback('The audio change was refused.'),
      );
    }
    return res;
  };

  /**
   * PANIC — silence every plate the BRIDGE holds a seat for, from one press: on the channel on
   * screen once two or more are declared (`panicChannel`), on every channel otherwise.
   *
   * ⚠ **NO CONFIRM, deliberately.** An emergency control behind a dialog is one that does not
   * happen; the dialog next door makes the same argument for its own OFF button. Silencing is
   * also the RECOVERABLE direction — the faders are still there — which a CLEAR is not, and
   * that is the line this product draws for a confirm.
   *
   * 🔴 **THE SCOPE IS NOT COMPUTED HERE ANY MORE.** It was, and the panel resolved it from the
   * on-air rows — so a seated-but-not-on-air row was never silenced, and a browser whose
   * ledger snapshot had not arrived would have silenced nothing and said it worked. Both are
   * `B-122`'s shape. The bridge answers from its ledger; this reads the answer out.
   *
   * The wording says what ACTUALLY went — `readPanicReport`, the one reader every PANIC control
   * shares, so this toolbar and the every-channel control cannot drift into two grammars.
   */
  const panic = async (): Promise<{ accepted: boolean; cancelled?: boolean }> =>
    readPanicReport(
      await onPanic(),
      panicChannel === null ? { kind: 'station' } : { kind: 'channel', channel: panicChannel },
    );

  /**
   * 🔴 **THE ROWS AS OF NOW, not as of the render that drew the button.**
   *
   * The confirm below is an UNBOUNDED await: the operator may read it, look at a
   * monitor, and press Release seconds later. In that gap the stack can arrive, a
   * reconnect can complete, or the row can stop being stranded — and the closure that
   * fired still holds the STALE verdict that armed the button. Sending a teardown on
   * a verdict that is no longer true is the shape golden rule 7 exists for: the
   * condition that gates a destructive step must be the one in force when the step
   * happens, not one captured earlier.
   *
   * A ref rather than the prop, deliberately: React hands a re-render NEW props, but
   * an in-flight async closure keeps the old ones. The ref is the only thing in scope
   * that both survives the await and tracks the latest render.
   */
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  /**
   * Release a stranded item's layers.
   *
   * 🔴 **`stack.remove`, NOT a new per-layer clear.** `remove(itemId)` calls
   * `teardownLiveLayers(itemId)` unconditionally on `slot`, and its own comment says
   * why: *"the ledger is keyed by itemId, so an item whose slot was already released
   * can still own live layers, and those are precisely the ones nothing else would
   * ever reach."* The door already existed and already worked; what was missing was a
   * surface that knew the `itemId` to hand it. Inventing a coordinate-addressed clear
   * instead would have been a fourth way to cut a guest off air, and a second spelling
   * of a teardown the bridge already owns.
   *
   * 🔴 **AND IT IS ITEM-SCOPED, WHICH THE WORDING MUST SAY.** `teardownLiveLayers`
   * loops over EVERY record the item owns, so releasing `1-10` also clears `1-11` when
   * both belong to it. The confirm, the accessible name and the toast all name the set
   * `releaseScopeOf` returns, so none of the three can describe a different scope from
   * the one the wire will actually clear.
   *
   * The refusal is reported HERE and returned as `cancelled`, for the station tab's
   * reason: a plain `accepted: false` routes to `AsyncButton`'s `onError`, whose
   * generic toast would overwrite this specific one a fraction of a second later.
   */
  const releaseStranded = async (
    row: LiveLayerRowView,
  ): Promise<{ accepted: boolean; cancelled?: boolean }> => {
    if (row.coordinate === null) return { accepted: false, cancelled: true };
    const scope = releaseScopeOf(rowsRef.current, row.itemId);
    const names = scope.map((r) => r.coordinate).join(', ');
    const many = scope.length > 1;
    const ok = await confirm({
      title: many
        ? localizeUi('Release {count} stranded layers ({layers})?', {
            count: String(scope.length),
            layers: names,
          })
        : localizeUi('Release stranded layer {layer}?', { layer: row.coordinate }),
      body: many
        ? localizeUi(
            'These {count} layers — {layers} — were all seated for the same item, and clearing is item-scoped: releasing one releases them all. They carry {sources}. No row on the stack owns them, so nothing else in the console can reach them. Releasing clears the layers — whatever they are showing leaves air immediately, with no outro — and forgets the bridge’s record. If a guest is on one of these layers, they go to black.',
            {
              count: scope.length,
              layers: names,
              sources: scope.map((r) => `"${plateName(r)}" (${plateSourceName(r)})`).join(', '),
            },
          )
        : localizeUi(
            'This layer carries "{name}" ({source}). No row on the stack owns it, so nothing else in the console can reach it. Releasing clears the layer — whatever it is showing leaves air immediately, with no outro — and forgets the bridge’s record. If a guest is on this layer, they go to black.',
            { name: plateName(row), source: plateSourceName(row) },
          ),
      confirmLabel: many
        ? localizeUi('Release {count} layers', { count: String(scope.length) })
        : localizeUi('Release {layer}', { layer: row.coordinate }),
    });
    if (!ok) return { accepted: false, cancelled: true };

    /*
      RE-READ AFTER THE AWAIT. If the stack arrived while the dialog was open, this
      item is no longer stranded — its row is back, its own verbs reach these layers,
      and a teardown here would take a guest off air on a verdict that expired while
      the operator was reading. Refuse and say why.
    */
    const stillStranded = releaseScopeOf(rowsRef.current, row.itemId).some((r) => r.releasable);
    if (!stillStranded) {
      /*
        `B-233` / golden rule 11 — THE LAYERS, NOT THE ITEM ID. This read
        `Nothing was sent — item-e602d912-… is no longer stranded.`, which put a raw UUID in
        front of an operator at the one moment he is being told his press did nothing.

        ⭐ **The id is not relocated here, it is DROPPED, and that is the right call rather
        than an exception to the rule.** A toast has no `title` and no copy button, so there
        is nowhere to put it — but there is also nothing to put: the SUBJECT of this sentence
        is the layer set the operator just pressed Release on, his button said
        `Release stranded live layer 1-10`, and `R-028` keeps that coordinate visible for
        exactly this reason. Naming it back to him is a more direct reference than any id,
        and the owning row is named on the panel row beside the toast.
      */
      reportCommandError(
        feedback(
          many
            ? "Nothing was sent — {layers} are no longer stranded. The row that owns them is back on the stack, so use that row's own verbs."
            : "Nothing was sent — {layers} is no longer stranded. The row that owns it is back on the stack, so use that row's own verbs.",
          { layers: names },
        ),
      );
      return { accepted: false, cancelled: true };
    }

    const res = await window.cg.stack.remove({ itemId: row.itemId });
    if (!res.accepted) {
      reportCommandError(
        feedback(
          many
            ? 'The release of {layers} was not accepted — they may still be on air.'
            : 'The release of {layers} was not accepted — it may still be on air.',
          { layers: names },
        ),
        { code: res.errorCode ?? null },
      );
      return { accepted: false, cancelled: true };
    }
    reportCommandSuccess(feedback('Released · {names}', { names }));
    return { accepted: true, cancelled: true };
  };

  if (rows.length === 0) {
    /*
      🔴 The one branch that speaks for the WHOLE list, and so the one that must not
      guess. An empty ledger carries no row to hold a blindness state, so this branch
      takes the facts directly: with the link down, or before the ledger has arrived,
      "nothing is seated" is not something the console knows (B-094).
    */
    const empty = liveLayerEmptyView(blind, ledgerReady);
    return (
      <div style={styles.empty} data-live-layers-known={empty.known ? 'true' : 'false'}>
        <div style={styles.emptyHeadline}>{localizeUi(empty.headline)}</div>
        {empty.detail !== null && <div>{localizeUi(empty.detail)}</div>}
      </div>
    );
  }

  /*
    The toolbar's counts, off the SAME rows the table renders.

    🔴 `PLATES-AUDIO-11` §2 — **THE COUNTS MUST AGREE WITH THE ROWS ON SCREEN**, which means
    every row belongs to exactly one of them. `shown` and `held` are CLAIMS about a seat, so a
    row whose audio the console cannot state (blind, stranded) was in neither — and with §2's
    declared frames added there is now a fourth disposition as well. Each term is rendered only
    when it is non-zero, so the ordinary case still reads exactly as the reference does
    (`3 occupied layers · 2 shown · 1 held`, measured) and an extra term appears exactly when
    there is an extra kind of row to explain.
  */
  /*
    ⚠ **AN OWNER FILTER WAS BUILT HERE AND WITHDRAWN BY THE OWNER, 2026-09-14** — the
    reference's `#plate-owner-filter`, asked for and then retracted the same day: *"only one
    multi-frame row can be live at a time"*, so the table never carries more than one owner's
    frames and there is nothing to narrow.

    Noted rather than silently absent, because the pull towards re-adding one from the drawing
    is real. If the plant ever DOES run two multi-frame rows at once, the thing that made this
    hard is worth carrying over: a filter may never hide a row that `needsAttention`. A stranded
    producer is a live face on air that nothing else in the product can reach (`B-145`), and an
    alarm conditional on a control the operator set minutes ago and has forgotten is not an
    alarm.
  */
  const scopeNote = localizeUi(SCOPE_NOTE);
  const seated = rows.filter((r) => r.coordinate !== null);
  const shownCount = seated.filter((r) => r.audio !== null && !r.audio.held).length;
  const heldCount = seated.filter((r) => r.audio?.held === true).length;
  /** Rows the console declined to state audio for — see `LiveLayerRowView.audio`. */
  const unknownCount = seated.length - shownCount - heldCount;
  /** `PLATES-AUDIO-11` §2 — frames this row's template declares that nothing is seated on. */
  const unseatedCount = rows.length - seated.length;

  /**
   * The reference's gesture: a right-click (or its keyboard twins) on a seated plate opens the
   * OWNING ROW's audio dialog on that plate. Only a row the console can honestly state audio
   * for — `audio !== null` — has an owner to open; a stranded or blind row does nothing here,
   * and the app-wide suppressor keeps the browser's own menu away (guard item 23).
   */
  const openAudioFor = (row: LiveLayerRowView): boolean => {
    if (row.audio === null) return false;
    onOpenAudio(row.itemId, row.plate);
    return true;
  };

  return (
    <>
      <div className="cg-plate-toolbar" data-plate-toolbar="">
        <strong>
          {/*
            🔴 THE NOUN IS `layer`, AND IT COUNTS SEATS — `CONSOLE-LOOK-06` DELTA 8 §0 verified
            this string against the drawing and `PLATES-AUDIO-11` §2 does not withdraw it. A
            declared frame is NOT an occupied layer; it is counted by its own term below, so
            this word stays true as the rows beneath it grow.
          */}
          {String(seated.length)} {localizeUi('occupied')}{' '}
          {seated.length === 1 ? localizeUi('layer') : localizeUi('layers')}
        </strong>
        <span className="cg-plate-count">
          {String(shownCount)} {localizeUi('shown ·')} {String(heldCount)} {localizeUi('held')}
          {unknownCount > 0 && localizeUi(' · {count} unknown', { count: String(unknownCount) })}
          {unseatedCount > 0 &&
            localizeUi(' · {count} not seated', { count: String(unseatedCount) })}
        </span>
        <span className="cg-plate-spacer" />
        {/*
          The scope note behind the reference's info glyph, through the delegated Tooltip; the
          same sentence is this tab's own doc-comment, and the toolbar's counts say the rest.
        */}
        <span className="cg-plate-help" title={scopeNote} aria-label={scopeNote} role="img">
          <Icon icon={Info} size={16} />
        </span>
        {playlistChannel !== undefined && canOperateChannel && (
          <PlaylistGainControl
            key={playlistChannel}
            channel={playlistChannel}
            linkDown={linkDown}
          />
        )}
        {/*
          PANIC AT THE HEAD, not per row: it is the only control here whose scope is EVERY
          row, and a control that acts on the whole list belongs above the list rather than
          repeated inside it. `caution-strong` and not `danger` — red is this palette's
          error-and-destructive hue, and silencing is neither: the pictures stay on air and
          the faders are still there.

          🔴 `RUNTIME-REDESIGN-01` Phase 8, owner answer A16 — THE LABEL NAMES ITS SCOPE.
          `stack.silenceAllLivePlates` takes no arguments ON PURPOSE (`R-062`): PANIC's scope
          is the bridge's whole ledger — every seated plate on every channel this bridge
          drives, not the channel selected above — and that scope is not the caller's to
          choose. Whether a multi-channel plant wants a per-channel silence beside it is a
          precondition of ever shipping real multi-channel, decided then, with the operator's
          workflow in front of us. Until then the assumption is written where the operator
          reads it, so that when multi-channel arrives THIS LABEL is the thing that has to
          change and cannot be forgotten. Golden rule 11: the scope in the operator's words.
          No behaviour change, no wire change.

          ⭐ `MULTI-CHANNEL-01` §2 C — MULTI-CHANNEL ARRIVED, AND THE LABEL CHANGED AS BUILT TO.
          The owner answered the precondition on 2026-09-23: PANIC on a channel's view silences
          THAT channel. Once two channels are declared this control is the per-channel verb and
          every carrier names its channel (`Silence all plates · CH 2`); the every-channel
          control is a separate one beside the channel strip, which is where a control whose
          scope is every channel belongs. With one channel the two scopes coincide and this
          control is exactly what it was.
        */}
        {offersPanic && (
          <AsyncButton
            variant={silenceable ? 'caution-strong' : 'neutral'}
            run={panic}
            onError={reportCommandError}
            disabled={audioRefusal !== undefined || !silenceable}
            data-silence-live={silenceable ? 'true' : 'false'}
            title={
              audioRefusal ??
              (silenceable
                ? panicLabel.title
                : nothingToSilence(
                    panicChannel === null
                      ? { kind: 'station' }
                      : { kind: 'channel', channel: panicChannel },
                    localizeUi,
                  ))
            }
            className="cg-plate-panic"
            data-plate-panic=""
            data-plate-panic-channel={panicChannel === null ? undefined : String(panicChannel)}
            aria-label={panicLabel.name}
          >
            {/*
            🔴 `CONSOLE-LOOK-06` DELTA 8 §0 — READ FROM THE REFERENCE, WHICH SAYS
            `Silence all plates`. Measured in Chromium at 1280 × 800 on `07-live-plates.html`:
            `.plate-panic` renders exactly that.

            DELTA 7 §2(c) had asked for wording of `SILENCE ALL BOXES · EVERY CHANNEL` force and
            that string shipped; §0 then withdrew it as UNVERIFIED and told me to read the
            drawing. The drawing is quieter than the guess.

            ⚠ AND THE SCOPE IS STILL UNSCOPED, which is the thing this label no longer says on
            its face. `silenceAllLivePlates` reaches EVERY channel this bridge drives, and the
            `title` and the accessible name below still say so in full — they are unchanged.
            The trade is deliberate and it is reported: the reference's word on the button, our
            sentence behind it.
          */}
            {panicLabel.text}
          </AsyncButton>
        )}
      </div>
      <div
        className="cg-plate-table"
        role="table"
        aria-label={localizeUi('Occupied live-plate layers')}
      >
        <div className="cg-plate-head" role="row">
          <span role="columnheader">{localizeUi('Layer')}</span>
          <span role="columnheader">{localizeUi('Plate / source')}</span>
          <span role="columnheader">{localizeUi('Owner')}</span>
          <span role="columnheader">{localizeUi('Picture')}</span>
          <span role="columnheader">{localizeUi('Audio')}</span>
          <span role="columnheader">
            {localizeUi('Gain')}{' '}
            <span className="cg-plate-head-note">{localizeUi('· ON = 100%')}</span>
          </span>
          <span role="columnheader">{localizeUi('Audio controls')}</span>
        </div>
        {rows.map((row, index) => {
          // Every disposition but the ordinary one keeps its sentence visible (see below).
          const attention = !row.plain;
          const name = plateName(row);
          const source = plateSourceName(row);
          const headline = localizeUi(row.headline);
          const detail = localizeUi(row.detail);
          return (
            <div
              /*
                🔴 `PLATES-AUDIO-11` §2 — KEYED BY ITEM AND PLATE, NOT BY COORDINATE. A declared
                frame has no coordinate, and two of them on one row would collide on `null`.
                Item + plate is unique on both kinds of row: the ledger's own dedup is by
                `sourceId`, which is what `rowPlatesOf` relies on one call away.
              */
              key={`${row.itemId}:${row.plate}`}
              role="row"
              className={`cg-plate-row${attention ? ' cg-plate-row--attention' : ''}`}
              {...(row.coordinate !== null && { 'data-live-layer': row.coordinate })}
              data-live-layer-plate={row.plate}
              data-live-layer-seated={row.coordinate !== null ? 'true' : 'false'}
              data-live-layer-stranded={row.releasable ? 'true' : 'false'}
              // The row is the keyboard's target for the audio dialog (`Shift+F10` /
              // `ContextMenu`), exactly as the reference's `<tr tabindex="0">` is.
              tabIndex={0}
              aria-label={
                localizeUi(
                  row.coordinate !== null
                    ? '{name} on {layer} · {status}'
                    : '{name} not seated · {status}',
                  row.coordinate !== null
                    ? { name, layer: row.coordinate, status: headline }
                    : { name, status: headline },
                ) + (row.audio !== null ? localizeUi(' · right-click for audio') : '')
              }
              title={detail}
              onContextMenu={(e) => {
                if (openAudioFor(row)) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
              onKeyDown={(e) => {
                if (!isContextMenuKey(e)) return;
                if (openAudioFor(row)) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
            >
              <span role="cell" className="cg-plate-coord">
                {/*
                  `R-028` — the real layer number stays visible. A declared frame has none.

                  🔴 A DASH, NOT THE WORD — owner, 2026-09-14. This cell printed `Not seated`,
                  which is twice the width the Layer column is sized for (`--r-plate-coord-w`,
                  sized for `1-10`) and pushed every column beside it out of line. The WORD is
                  in the Picture column, where every other row's state word already is; this
                  column carries only a coordinate or the absence of one.
                */}
                {row.coordinate ?? (
                  <span
                    className="cg-plate-unseated"
                    title={localizeUi('No layer is seated for this frame')}
                  >
                    —
                  </span>
                )}
              </span>
              <span role="cell" className="cg-plate-source">
                <IsolatedName className="cg-plate-slot" title={name} alignWithInterface>
                  {name}
                </IsolatedName>
                {/* The catalogue's name is isolated from the table's writing direction. */}
                {(row.sourceName ?? row.producer) !== '' && (
                  <bdi
                    className="cg-plate-producer"
                    data-plate-unnamed={row.sourceName === null ? 'true' : undefined}
                    title={
                      row.sourceName === null
                        ? localizeUi('{source} · no source name available', { source: source })
                        : source
                    }
                  >
                    {source}
                  </bdi>
                )}
                <SourcePresenceBadges presence={sourcePresence} sourceId={sources[index]} />
              </span>
              <span role="cell" className="cg-plate-owner">
                {row.releasable && holdsOperator ? (
                  <AsyncButton
                    variant="caution-strong"
                    run={() => releaseStranded(row)}
                    onError={reportCommandError}
                    disabled={releaseRefusal !== undefined}
                    {...(releaseRefusal !== undefined ? { title: releaseRefusal } : {})}
                    aria-label={releaseLabel(rows, row)}
                  >
                    {localizeUi('RELEASE')}
                  </AsyncButton>
                ) : row.ownerLabel !== null ? (
                  <>
                    {/*
                      🔴 `CONSOLE-LOOK-06` DELTA 8 §0 — THE LINK IS THE ROW'S NAME.

                      Measured on `07-live-plates.html`: the reference's `.plate-owner-link`
                      reads `Bed 1` — the owner's NAME is the control. Ours printed the name as
                      static text and then a separate `OPEN ROW` button beside it, which is two
                      things where the drawing has one, and it spends a column's width on a
                      label that says what every link says.

                      DELTA 7 §4(b) had asked for a link labelled `OPEN ROW`; §0 withdrew that
                      as unverified and told me to read the drawing.

                      ⚠ The NAME stays in its own `<bdi>` (golden rule 11): row names are
                      Persian, the lead-in is English, and a name joined into one text node has
                      its placement decided by the bidi algorithm rather than by us. The
                      isolate moves INSIDE the control rather than being dropped.
                      ⚠ THE ACCESSIBLE NAME AND THE TOOLTIP ARE UNTOUCHED, deliberately: §0
                      asked for the reference's VISIBLE string and nothing else. A first cut
                      also folded the owner's name into the accessible name — a gratuitous
                      change that broke a pin and that no delta had asked for. The coordinate
                      stays there, which is where `R-028`'s layer number belongs on a table.
                    */}
                    {/*
                      🔴 THE LEAD-IN IS GONE — owner, 2026-09-14, and it takes the reference's
                      shape exactly: `.plate-owner-link` is the NAME plus a chevron and nothing
                      else (measured on `07-live-plates.html`: `Bed 1 ›`).

                      ⚠ `design.md`'s audit row ARGUED the verb word should stay, on the
                      strength of five tests pinning it. Superseded: on the plant
                      `Seated for <Persian name>` was the widest thing in a column sized for a
                      name, and a cell that disturbs the table's order is the defect the owner
                      names. The verb said nothing the column header (`Owner`) does not.
                    */}
                    <Button
                      variant="ghost"
                      className="cg-plate-owner-link"
                      onClick={() => {
                        onSelectOwner(row.itemId);
                      }}
                      /*
                        🔴 `PLATES-AUDIO-11` §1 — THE COMPOSITION IS RELOCATED HERE, not deleted.
                        The cell says the ROW; the template the row is carrying rides the
                        `title`, which is exactly golden rule 11's split. `ownerDetail` is null
                        when the composition IS the visible name, so the tooltip never says the
                        same word twice.
                      */
                      title={
                        (row.ownerDetail === null
                          ? ''
                          : localizeUi('Carrying {source}. ', { source: row.ownerDetail })) +
                        localizeUi('Open {row} and its Inspector', { row: row.ownerLabel }) +
                        (row.coordinate === null
                          ? ''
                          : localizeUi(' — it owns live layer {layer}', { layer: row.coordinate }))
                      }
                      aria-label={
                        row.coordinate !== null
                          ? localizeUi('Open the row that owns live layer {layer}', {
                              layer: row.coordinate,
                            })
                          : localizeUi('Open the row that declares {name}', { name: name })
                      }
                    >
                      {/* ADDENDUM B — the box is the button's own LTR chrome; only the
                          characters are isolated. As a blockified `<bdi>` this cell resolved
                          RTL and took its overflow/ellipsis side with it. */}
                      <IsolatedName className="cg-plate-owner-name">{row.ownerLabel}</IsolatedName>
                      {/*
                        The reference's chevron, through the shared `Icon` (design system: no
                        ad-hoc glyphs). `aria-hidden` by its own default — the button's
                        accessible name already says it opens the row — and it does NOT mirror
                        in RTL: the line is LTR chrome and the arrow points at the action, not
                        along the text.
                      */}
                      <Icon icon={ChevronRight} size={13} />
                    </Button>
                  </>
                ) : (
                  // Blind: no owner resolved and no control, because neither the stranded
                  // verdict nor the release could be trusted. The row says which blindness.
                  <span aria-hidden="true">—</span>
                )}
              </span>
              <span role="cell" className="cg-plate-picture" style={{ color: row.tone }}>
                {headline}
              </span>
              {/*
                The audio strip renders itself away when the console cannot honestly state
                this plate's audio — blind, or stranded. That decision lives on the ROW
                (`LiveLayerRowView.audio`), computed in the one pass that produced everything
                else on this surface, so the strip and the headline can never disagree about
                whether anything is knowable.
              */}
              <PlateAudioStrip
                row={row}
                plateName={name}
                siblings={rowPlatesOf(rows, row.itemId)}
                refusal={audioRefusal}
                onApply={(volumes, fade) => applyAndReport(row.itemId, volumes, fade)}
                {...(programmeMixerFor?.(row.itemId) === true && {
                  onSolo: () => soloProgrammeFrame(row.itemId, row.plate),
                })}
              />
              {/*
                Every row but the ordinary ON SCREEN one keeps its whole sentence VISIBLE, on a
                second line across the table: for a stranded layer that sentence IS the alarm (a
                live face on air that no row can reach), for an adopted one it is the caveat
                that nothing has confirmed the layer, and for a held one it is why the guest is
                silent. An alarm behind a hover is not an alarm. The ordinary row's sentence —
                which the Owner cell already says — rides its `title`.
              */}
              {attention && (
                <span role="cell" className="cg-plate-detail">
                  {detail}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {confirmDialog}
    </>
  );
}

/**
 * The RELEASE control's accessible name, which must state the SAME scope the confirm
 * and the toast will. A screen-reader user pressing "Release stranded live layer 1-10"
 * and losing 1-11 as well would have been told the wrong thing by the one label they
 * had.
 */
function releaseLabel(rows: readonly LiveLayerRowView[], row: LiveLayerRowView): string {
  const scope = releaseScopeOf(rows, row.itemId);
  return scope.length > 1
    ? `Release ${String(scope.length)} stranded live layers (${scope
        .map((r) => r.coordinate)
        .join(', ')})`
    : `Release stranded live layer ${row.coordinate}`;
}
