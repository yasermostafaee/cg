/**
 * B-070 — turn a bridge `errorCode` into something an operator can act on.
 *
 * The playout channels answer `{ accepted, errorCode? }`, but the UI used to
 * throw the code away and render a bare "Not accepted." — which told the
 * operator nothing about WHY (a producerless layer? a dead link? an
 * unregistered template?). `stack.update` did not even carry a code until
 * B-070; now every refusal can explain itself.
 *
 * Unknown codes are surfaced verbatim rather than swallowed: an unrecognised
 * reason the operator can quote to an engineer beats a generic dead end.
 */
import { REMOVE_ON_AIR_CODE, TAKE_ON_AIR_CODE } from '@cg/shared-ipc';
import type { MissingPlateSources } from '@cg/shared-ipc';
import { REMOVE_ON_AIR_REASON, takeOnAirReason } from '../features/layers/layerRowActions.js';
import {
  englishFeedback,
  feedback,
  feedbackLocale,
  feedbackProblem,
  knownFeedback,
} from '../i18n/locale.js';
import { amcpRefusalWords } from './amcpRefusal.js';

const MESSAGES: Readonly<Record<string, string>> = {
  'unknown-item': 'That item is no longer on the stack.',
  'frame-placement-overlap': 'This frame is not allowed to overlap another frame.',
  'unknown-template': 'That template is not registered with the bridge — re-import it.',
  'amcp-send-failed': 'The command never reached CasparCG — check the server link.',
  /*
    B-141 — THE THIRD FACT, kept apart from the two above it.

    `amcp-send-failed` says the command never left; an AMCP error code says
    CasparCG refused it. A TIMEOUT is neither: it left, and nothing came back. The
    bridge used to flatten it into "never reached CasparCG", which sends the
    operator to check a link that is demonstrably up — the `mute-failed` mistake
    of naming the wrong mechanism.
  */
  'amcp-timeout':
    'CasparCG did not answer the command in time — it may or may not have executed. Check the layer on the output before reissuing it.',
  // B-141 — the load lost its race with a Remove. Named because a bare failure here
  // reads as an AMCP problem and sends the operator to the playout machine for
  // something that happened in the bridge.
  'item-removed': 'The row was removed while it was loading, so the load was abandoned.',
  /*
    §8 — THE ONE CODE THAT MUST SAY "UNKNOWN", AND MUST BE SEEN RARELY.

    `amcp-error` is the bridge's fallback when a send failed with no code to
    quote. It had no sentence at all, so it rendered as "Not accepted
    (amcp-error)." — which reads as a diagnosis (AMCP, therefore CasparCG,
    therefore go to the playout machine) while being the absence of one.

    Naming the wrong mechanism is worse than naming none, because a wrong name
    gets acted on. So this says plainly that the cause is not known, and points at
    the two places it could be. The bridge now threads the REAL code wherever it
    has one (`amcp-404`, `amcp-send-failed`, `template-serve-down`), so this
    should be genuinely rare — if an operator sees it often, that is the bug.
  */
  'amcp-error':
    'The command failed and the reason was not reported — it is not known whether CasparCG refused it or it never arrived. Check the layer on the output before assuming either.',
  // fix-setconfig-serve-restart — the bridge's OWN template HTTP server is down,
  // so the page could not be handed to CasparCG. Named separately because the
  // remedy is on THIS machine: it used to surface as `amcp-error` and sent the
  // operator to the playout box for a fault that was never there.
  'template-serve-down':
    'The bridge could not serve the template to CasparCG — its template server is down. This is the bridge machine, not the playout server; restart the bridge.',
  // R-006 — refused BEFORE the send, because the server is not connected. Say plainly that
  // nothing was queued: the operator must reissue it, or they will believe it is pending.
  disconnected:
    'Not connected to CasparCG — the command was refused, not queued. Reissue it once the server is back.',
  // C-014 — the two ways a load can run out of layers, told apart because the
  // remedies differ: a genuinely full range frees up by removing an item; a
  // foreign-occupied range cannot be freed from this console at all (R-015).
  'no-layer': 'No free layer left in this template’s range — Remove an item to free one.',
  'no-layer-foreign-occupied':
    'No free layer — the range is occupied by another system’s output (video), which cannot be cleared from here.',
  // R-021 stage 3 — the exact-slot load's own refusals (FIXED_LAYERS_LOAD_REASONS).
  // Both are structural, so both name the remedy rather than the rule.
  'not-fixed':
    'That layer is not part of the fixed bank — only bank layers can be loaded this way.',
  'slot-bound':
    'That layer already has a graphic on it — CLEAR it first to put the same template back, or REMOVE the row to bind a different one. (Never one compound step.)',
  // R-022 — the LOAD interlock. Names the way out, because there always is one:
  // rehearse no longer needs the layer, so taking the row off PVW costs nothing.
  'mute-failed':
    'CasparCG refused to mute the layer, so PVW was not started. PVW is only claimed once the graphic genuinely cannot reach air.',
  // C-015 phase 6 (6.5b) — the LOAD's mute, which is a different consequence from
  // the PVW one above and therefore a different sentence: the mute is not a step
  // around the load, it is the condition under which loading is safe (a bare
  // `CG ADD` puts the template's audio on air on 2.5.0 — R-029).
  'add-mute-failed':
    'CasparCG refused to mute the layer, so the graphic was NOT loaded — loading it would have put its audio on air. Try again; if it keeps failing, check the channel on the playout server.',
  'external-cg-v2-required':
    'This Playout channel requires External CG v2. Ask the station administrator to use a Bridge connection that supports this graphic through External CG v2 or restore the previous channel configuration.',
  rehearsing:
    'That row is on PVW. Take it off PVW first — loading would put an unmuted graphic on the layer.',
  /*
    🔴 `R-017` — the REMOVE refusal, and the one sentence BOTH remove verbs answer with.

    It is `REMOVE_ON_AIR_REASON` from `layerRowActions.ts` verbatim, and that is the point
    rather than a coincidence: `tasks.md` 1.10 requires the tooltip that pre-empts the press
    and the toast that answers the bridge to be ONE string, because two sentences that match
    today drift on the day one of them is edited. The row's own control cannot be pressed
    while this applies, so this wording is reached by the paths that do not go through it —
    the context menu on a stale render, the template picker's orphan remedy, a race.
  */
  [REMOVE_ON_AIR_CODE]: REMOVE_ON_AIR_REASON,
  'upcoming-programs-unapplied': 'Apply the upcoming programs before Take.',
  'upcoming-programs-on-air': 'Stop the row before preparing its upcoming programs.',
  'upcoming-programs-invalid': 'The upcoming program list is not valid for this template.',
  'upcoming-program-media-unavailable': 'The selected program media is unavailable.',
  'focus-overlay-unavailable':
    'An overlay follows its base plate and cannot be focused separately.',
  // The BANK-SCOPED clear's two structural refusals. Both are guard verdicts rather
  // than transient failures, so neither suggests retrying: the answer will not change
  // until the CONFIG does.
  'not-in-bank':
    'That layer is not part of the declared operator bank — this clear is scoped to the bank and can address nothing else.',
  reserved:
    'That layer is inside the reserved playout range — the company’s playout system owns it, and it can never be cleared from this console.',
  /*
    C-015 phase 6 — THE FOUR WAYS A LIVE PLATE REFUSES A TAKE.

    🔴 THESE ARE WHAT THE OPERATOR READS — not fallbacks. They used to be: the bridge sends
    its own sentence with each of them (`StackTakeChannel.message`) and `asyncResultMessage`
    PREFERRED that, so these sat unused behind text written for a developer.
    `CONSOLE-LOOK-06` DELTA R reversed the order. The bridge's sentence still names the plate,
    the source and the numbers that disagree, and it still travels — as the refusal banner's
    detail line and into the audit log, where an id belongs.

    Four codes rather than one, because the four remedies are in four different
    places: assign a source, correct a format, declare a band, free a layer.
  */
  /*
    §12.6 / §14.5 — THE TWO MULTI-BOX REFUSALS, which had no sentence at all and so reached
    the operator as `Not accepted (multibox-already-on-air).` — a quotable code, which is the
    B-070 floor, but not an explanation.

    🔴 AND THIS IS THE PAIR THE OWNER PHOTOGRAPHED. The bridge's own sentence names the
    incumbent by TEMPLATE UUID and ITEM UUID; `asyncResultMessage` preferred it, so a
    perfectly good operator sentence sat here unread while a developer's did the talking.
    DELTA R reversed that order. The ids are not lost — they ride the banner's detail line and
    the audit log.
  */
  'multibox-already-on-air':
    'Another multi-box graphic is already on air on this channel, and only one may be. Take that row off air first — this is a crosstalk guard, not a layer shortage.',
  'looks-none-authored':
    'This template has a multi-frame group but no looks authored in it, so every box would go to air empty. It has to be opened in the Designer and given at least one look.',
  'live-source-unassigned':
    'This template has a live plate with no source assigned, so it would go to air empty. Assign it in CG Control → Sources, then take again.',
  /*
    `PLAYOUT-SOURCES-01` §1.C — refused BEFORE any AMCP because of what became of the bound entry.
    The row's own line names the plate and the source (`takeRefusalLine`); this is the sentence for
    a surface that has only the code.
  */
  'source-unavailable':
    'The Playout no longer offers a source this row is bound to — nothing was sent. Bind another source, or take again once the Playout lists it.',
  'source-unusable':
    'A source this row is bound to cannot be played on this station — nothing was sent. Bind another source.',
  /*
    `ROUTE-PLATES-01` — contract v1.3. Rule 1: a Playout input only on a channel it may be shown
    on. Rule 5: a Playout route only from a confirmed input list. Rule 4: its start window. The
    row's own line names the plate (`takeRefusalLine`); these are for a surface with only the code.
  */
  'source-not-showable':
    'A source this row is bound to cannot be shown on this channel — nothing was sent. Bind another source.',
  // `PLAYOUT-FEATURES-01` B (`B-298`) — an input that is this channel's own output would loop.
  'source-own-output':
    'A source this row is bound to is this channel’s own output and would loop — nothing was sent. Bind another source.',
  // `PLAYOUT-FEATURES-01` D (`R-077`) — the Playout's own message is on the row; this is for a surface with only the code.
  'cg-unlicensed':
    'The Playout’s license does not allow CG Control on this channel — nothing was sent.',
  'route-epoch-waiting': 'Waiting for the Playout’s input list — nothing was sent.',
  'route-engine-unsupported':
    'This Playout input cannot be routed to backup engine B — nothing was sent.',
  'route-epoch-stale': 'The Playout’s input list changed — nothing was sent. Take again.',
  'route-window-missed': 'The Playout input did not start in time — nothing was shown. Take again.',
  // `ROUTE-PLATES-01` §1.E — the send seam's guard. Each refuses before anything is sent.
  'amcp-guard-channel':
    'That command targets a channel this station does not own — nothing was sent.',
  'amcp-guard-layer':
    'That command targets a layer outside this console’s band — nothing was sent.',
  'amcp-guard-forbidden': 'That command could disturb the Playout’s channel — nothing was sent.',
  'amcp-guard-global': 'That command addresses the whole server — nothing was sent.',
  'amcp-guard-route-layer': 'A Playout input with no layer cannot be played — nothing was sent.',
  'live-source-aspect-mismatch':
    'A live plate is designed for a different picture shape than the source assigned to it — cropping it would cut part of the picture the author never saw. Re-assign the plate, or correct the source’s format.',
  'live-source-no-layer-range':
    'No Live Source layer band is declared on this installation, so there is nowhere to put the live picture. Declare the band in CG Control’s source settings.',
  'live-source-no-layer':
    'The Live Source layer band has no room left for this template’s plates. Clear a graphic that is holding live layers, or widen the band in CG Control’s source settings.',
};

/**
 * 🔴 `CONSOLE-LOOK-06` DELTA R — **THE CODES WHOSE BRIDGE SENTENCE IS WRITTEN FOR A DEVELOPER.**
 *
 * `asyncResultMessage` normally prefers the bridge's own message, and that is usually RIGHT:
 * it names the plate (`guest-3`), the source, or the two formats that disagree, and those are
 * the operator's own words. Preferring our generic sentence everywhere would throw away the
 * only part of most refusals an operator can act on.
 *
 * These are the exceptions, and they are listed one by one rather than guessed at, because
 * the difference cannot be seen from the text without string-matching prose — which is a
 * contract nobody wrote down and breaks the first time the prose is edited (§6).
 *
 * What makes a code belong here: its bridge sentence identifies things by UUID. The one the
 * owner photographed is the whole reason this set exists —
 *
 *     exactly one multi-box template may be on air per channel:
 *     "e506e319-6e68-4603-a5f4-290b21616250" (3 boxes, item
 *     "item-0d9a8b6c-427c-4001-ad89-8e4eb2849dd2") is already on air on channel 1
 *
 * — a template UUID and an item UUID, when the row is called Bed 1 three inches away. Golden
 * rule 11. The ids are not lost: they ride the refusal banner's detail line and the audit log
 * records them with the entry (`AuditEntrySchema` carries `itemId`, `templateId`, `errorCode`
 * and the AMCP line).
 *
 * ⚠ ADDING A CODE HERE IS A CLAIM that our sentence says everything the bridge's does. Check
 * that before adding one — for most codes it is false.
 */
/*
 * 🔴 DO NOT GENERALISE THIS LIST — ADDENDUM B §B6, and the reason is a measured one.
 *
 * The first cut of DELTA R inverted the preference for EVERY code, and `asyncButton.test.ts`
 * caught what that costs: for `live-source-unassigned` the bridge's own sentence names the
 * PLATE — `Plate 3 has no live source assigned` (`B-308`: its position, never its id) — the one
 * thing on that message they can act on. Our generic sentence cannot say
 * it, and no lookup in the renderer can recover it from the code alone.
 *
 * **The wire's sentence sometimes carries the only operator-actionable word.** So this stays a
 * per-code LIST of the messages that identify things by UUID, and every other code keeps the
 * bridge's text.
 */
const PREFER_OURS: ReadonlySet<string> = new Set([
  'multibox-already-on-air',
  'looks-none-authored',
]);

/** Does the console's own sentence win over the bridge's for this code? */
export function prefersOwnMessage(errorCode: string | undefined): boolean {
  return errorCode !== undefined && PREFER_OURS.has(errorCode);
}

/** Translate a missing-source refusal using the affected plates from the Bridge. */
export function missingPlateSourcesFeedback(
  code: string | undefined,
  message: string | undefined,
  issues: MissingPlateSources | undefined,
): string | undefined {
  if (code !== 'live-source-unassigned') return undefined;
  const locale = feedbackLocale();
  if (locale === 'en' && message?.trim()) return message;
  if (issues === undefined || (issues.unassigned.length === 0 && issues.stale.length === 0)) {
    // Older Bridges give the details in English only.
    return locale === 'en'
      ? undefined
      : feedback(
          'One or more plates have no usable source assigned. Choose their sources in CG Control, then try again.',
        );
  }
  const format = new Intl.ListFormat(locale);
  const labels = (numbers: readonly number[]) =>
    format.format(numbers.map((number) => feedback('Plate {number}', { number })));
  const sentences = [];
  if (issues.unassigned.length > 0) {
    sentences.push(
      feedback('For {plates}, no source is assigned.', { plates: labels(issues.unassigned) }),
    );
  }
  if (issues.stale.length > 0) {
    sentences.push(
      feedback('The sources assigned to {plates} are no longer available on this station.', {
        plates: labels(issues.stale),
      }),
    );
  }
  sentences.push(feedback('Choose sources for these plates in CG Control, then try again.'));
  return sentences.join(' ');
}

/** A human message for a refusal, or `null` when there is no code to explain. */
export function errorCodeMessage(
  errorCode: string | undefined,
  localize = englishFeedback,
): string | null {
  if (errorCode === undefined || errorCode === '') return null;
  if (errorCode === TAKE_ON_AIR_CODE) return takeOnAirReason(localize('That row'), localize);
  const known = Object.hasOwn(MESSAGES, errorCode) ? MESSAGES[errorCode] : undefined;
  if (known !== undefined) return localize(known);
  /*
    🔴 `FIELD-FIXES-01` A — a server reply (`amcp-403` et al) in the operator's words, from the ONE
    mapping (`amcpRefusal.ts`). The code and the command go to the log; "AMCP 403" never reaches
    this sentence. With no command to tailor it by, each code says its generic line.
  */
  const amcp = amcpRefusalWords(errorCode, undefined, localize);
  if (amcp !== null) return amcp.sentence;
  return localize('Not accepted ({code}).', { code: errorCode });
}

/** Select operator wording for a structured refusal. Technical details remain with its reply. */
export function refusalFeedback(
  {
    code,
    message,
    missingPlateSources,
  }: {
    code?: string | undefined;
    message?: string | undefined;
    missingPlateSources?: MissingPlateSources | undefined;
  },
  fallback = 'Not accepted.',
): string {
  const assignment = missingPlateSourcesFeedback(code, message, missingPlateSources);
  if (assignment !== undefined) return assignment;
  const mapped = errorCodeMessage(code, feedback);
  if (mapped !== null && prefersOwnMessage(code)) return mapped;
  if (message !== undefined && message.trim() !== '') {
    if (feedbackLocale() === 'en') return feedback(message);
    const localized = knownFeedback(message.trim());
    if (localized !== undefined) return localized;
  }
  return mapped ?? feedbackProblem(undefined, fallback);
}
