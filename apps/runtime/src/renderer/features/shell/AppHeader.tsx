import { useUiText } from '../../i18n/locale.js';
import { useEngineName } from '../../ui/engineWording.js';
import { BookOpen, LayoutTemplate, Monitor, MonitorOff, ScrollText, Settings } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../ui/Button.js';
import { Icon } from '../../ui/Icon.js';
import { ApasaiMark } from '../../ui/ApasaiMark.js';
import { ChannelStrip } from '../channels/ChannelStrip.js';
import type { ChannelSignal } from '../channels/channelSignals.js';
import { EveryChannelPanic } from '../layers/EveryChannelPanic.js';
import { useRehearse } from '../../hooks/useRehearse.js';
import type { ShellLayout } from '../../hooks/useShellLayout.js';
import { useFloatingWorkspace } from '../workspace/floatingWorkspace.js';
import { UserGuideModal } from './UserGuideModal.js';

const singleMonitorLabels = {
  pgm: { show: 'Show PGM monitor', hide: 'Hide PGM monitor' },
  pvw: { show: 'Show PVW monitor', hide: 'Hide PVW monitor' },
} as const;
const monitorControls = ['pvw', 'pgm'] as const;

/**
 * 🔴 `AUDIT-CLOSE-01` B1 — THE APP HEADER, WHICH THE REFERENCE DRAWS AND THIS APP DID NOT.
 *
 * ── WHY IT DID NOT EXIST, WHICH IS THE PART WORTH RECORDING ──────────────────────────
 *
 * `design.md` §1.1's very first map row reads _"App header, brand block — no equivalent — the
 * app has no top header"_, and **no property table in ten phases ever revisited it**. It was
 * recorded as an absence and then, in §12.3, USED AS A REASON: the monitors toggle went into
 * the Layers bar "ARGUED: placement — the app has no app-head". An unmeasured absence became
 * its own justification. That is the shape the `AUDIT-CLOSE-01` rule now forbids, and this
 * component is the half of the correction that is code rather than prose.
 *
 * ── WHAT IT CARRIES, AND WHAT IT DELIBERATELY DOES NOT ───────────────────────────────
 *
 * The reference's bar carries: a brand block, a channel select, `Settings`, the monitors
 * toggle, a `PVW · N` badge, and `Templates` / `Import` / `Audit log` at the right. Taken:
 * the channel strip, the monitors toggle, `PVW · N`, Settings and the audit log.
 *
 * `Import` is not a separate header button: it remains inside the catalogue. `Templates` was
 * originally declined because the only contract was row-scoped Load and a header had no honest
 * destination. R-108 changes that premise: Reload/management must remain reachable when no layer
 * is empty. The new header door opens the catalogue with no Load action, so it invents no row and
 * the row-scoped binding contract stays intact.
 *
 * NOT taken:
 *
 *   - `PROTOTYPE` — the drawing labelling itself. There is nothing here to adopt.
 *   - The brand block now links to APASAI's website by owner request. It names APASAI once and
 *     leaves the product name to the title bar, avoiding a repeated "CG Control" label.
 *   - The lock and the manual failover stay on the status bar. The reference draws NEITHER,
 *     so there is no reference decision to follow; the failover control is guard item 17 and
 *     belongs beside the fault states it answers.
 *
 * ── THE HEIGHT IS THE POINT ──────────────────────────────────────────────────────────
 *
 * This bar ABSORBS the channel strip rather than sitting above it, so the shell gains a
 * header without gaining a line. See `layerFilter.ts` and `LayersPanel` for the other two
 * halves of the same measurement.
 */

interface Props {
  layout: ShellLayout;
  onOpenSettings: () => void;
  onOpenAudit: () => void;
  /** R-108 — catalogue management is reachable without finding an empty layer first. */
  onOpenTemplates: () => void;
  /** `MULTI-CHANNEL-01` §2 L — the strip's marks (`channelSignals`); none by default. */
  channelSignals?: ReadonlyMap<number, ChannelSignal>;
}

export function AppHeader({
  layout,
  onOpenSettings,
  onOpenAudit,
  onOpenTemplates,
  channelSignals,
}: Props): JSX.Element {
  const localizeUi = useUiText();
  const [guideOpen, setGuideOpen] = useState(false);
  const engine = useEngineName();
  const rehearsals = useRehearse();
  const floatingMonitors = useFloatingWorkspace()?.placements;
  const pgmFloating = floatingMonitors?.pgm !== undefined;
  const pvwFloating = floatingMonitors?.pvw !== undefined;
  const dockedMonitor = pgmFloating ? 'pvw' : pvwFloating ? 'pgm' : null;
  const { pgm, pvw } = layout.monitorVisibility;
  const allDockedShown =
    dockedMonitor === null ? pgm && pvw : layout.monitorVisibility[dockedMonitor];
  const anyDockedShown = (pgm && !pgmFloating) || (pvw && !pvwFloating);
  const singleMonitorLabel =
    dockedMonitor === null
      ? null
      : localizeUi(singleMonitorLabels[dockedMonitor][allDockedShown ? 'hide' : 'show']);

  return (
    <header className="cg-app-header" data-app-header="">
      <a
        className="cg-app-brand"
        href="https://apasai.com/"
        onClick={(event) => {
          if (window.cg?.openCompanySite?.()) event.preventDefault();
        }}
        target="_blank"
        rel="noreferrer"
        aria-label={localizeUi('APASAI website')}
        data-apasai-brand=""
      >
        <ApasaiMark />
        <span>APASAI</span>
      </a>
      {/*
        THE CHANNEL AXIS, moved here from `ChannelScope`'s own strip — the same tablist, the
        same store, the same ids. Only its PLACE changed, which is why `ChannelScope` still
        renders the tab PANEL: the two halves address each other by `idPrefix` + `activeId`.
      */}
      <ChannelStrip {...(channelSignals !== undefined ? { signals: channelSignals } : {})} />
      {/*
        🔴 `MULTI-CHANNEL-01` §2 C — THE EVERY-CHANNEL SILENCE sits WITH the channels, because its
        scope is all of them; each channel's own PANIC is in that channel's plates toolbar. Absent
        on a one-channel station, where that one PANIC already is this verb.
      */}
      <EveryChannelPanic />
      <span className="cg-app-header__spacer" />
      {/*
        `PVW · N` — the reference's own badge, and it is NOT a second claim about air (A12):
        it counts rows in REHEARSE, which is the browser's local preview and reaches no
        channel. It reads the same `useRehearse` set the monitors do, so the badge and the
        stage can never disagree about how many rows are in preview.
      */}
      {rehearsals.length > 0 && (
        <span
          className="cg-app-header__pvw"
          data-app-header-pvw=""
          title={localizeUi(
            '{count} row(s) are rehearsing in this browser — nothing is sent to {engine}',
            { count: String(rehearsals.length), engine: engine },
          )}
        >
          PVW · {rehearsals.length}
        </span>
      )}
      {/*
        Show or hide the docked monitors together, with separate controls when both are docked.
        The controls stay available while their panels are hidden.
      */}
      {!(pgmFloating && pvwFloating) && (
        <div
          className="cg-app-header__monitors"
          role="group"
          aria-label={localizeUi('Monitor visibility')}
        >
          <Button
            variant="ghost"
            aria-label={
              singleMonitorLabel ?? localizeUi(allDockedShown ? 'Hide monitors' : 'Show monitors')
            }
            aria-expanded={anyDockedShown}
            aria-controls="monitor-strip"
            title={
              singleMonitorLabel ??
              (allDockedShown
                ? localizeUi('Fold PREVIEW and PROGRAM away — the layer list takes the height')
                : localizeUi('Bring PREVIEW and PROGRAM back above the layer list'))
            }
            onClick={() => layout.setMonitorsShown(!allDockedShown, dockedMonitor ?? undefined)}
          >
            <Icon icon={allDockedShown ? MonitorOff : Monitor} />
            {singleMonitorLabel?.toUpperCase() ??
              localizeUi(allDockedShown ? 'HIDE MONITORS' : 'SHOW MONITORS')}
          </Button>
          {dockedMonitor === null &&
            monitorControls.map((monitor) => {
              const shown = layout.monitorVisibility[monitor];
              const label = localizeUi(singleMonitorLabels[monitor][shown ? 'hide' : 'show']);
              return (
                <Button
                  key={monitor}
                  variant="ghost"
                  active={shown}
                  aria-label={label}
                  title={label}
                  onClick={() => layout.setMonitorsShown(!shown, monitor)}
                >
                  {monitor.toUpperCase()}
                </Button>
              );
            })}
        </div>
      )}
      {/*
        R-108 — TEMPLATES IS NOW A REAL HEADER DOOR. The earlier design rejected it because a
        header could not name which row a Load should land on. Reload changed the requirement:
        an operator must be able to inspect/import/reload/remove the catalogue even when no row is
        empty. This door therefore opens management mode and offers NO Load action; row LOAD stays
        the one path that binds a template to a destination.
      */}
      <Button onClick={onOpenTemplates} aria-label={localizeUi('Open templates')}>
        <Icon icon={LayoutTemplate} />
        {localizeUi('TEMPLATES')}
      </Button>
      {/*
        SETTINGS and AUDIT LOG — the other two doors the reference puts up here. Both keep their
        accessible names exactly (`Open Station setup`, `Open audit log`), which is how every
        spec and the e2e fixture address them: this is a relocation, and a relocation that
        renamed its controls would be a rewrite wearing a relocation's clothes.

        ⭐ There is still exactly ONE of each door in the app — `station-setup.spec.ts` §1
        counts them page-wide, and it counts one here instead of one on the status bar.
      */}
      <Button
        onClick={onOpenSettings}
        aria-label={localizeUi('Open Station setup')}
        title={localizeUi("Station setup — the station's settings, in one place")}
      >
        {/*
          🔴 `MODAL-CHROME-10` §1(b) — A GEAR, WHICH THIS WAS NOT. It was `SlidersHorizontal`,
          lucide's MIXER: three horizontal tracks with knobs. That is a picture of levels, and
          on a playout console levels are a real thing one door along — the plate audio dialog
          is literally a bank of faders. So the glyph named the wrong room. `Settings` is
          lucide's gear (a lobed outline around a centre circle) and is the same set
          `CONSOLE-MATCH-03` §5 took the bar's other five icons from; `Cog` was the other
          candidate and was declined — fourteen nodes turn to mush at 14 px.

          The same swap is made on this dialog's own header emblem, so the door and the room
          wear one mark.
        */}
        <Icon icon={Settings} />
        {localizeUi('SETTINGS')}
      </Button>
      {/*
        ~~🔴 `CONSOLE-MATCH-03` §5 — the reference's own word, which is `Audit log` and not
        `LOG`. It matters because the dialog this opens is TITLED "Audit log": a door labelled
        with a shortening of the room behind it is one more thing the operator has to learn,
        and the bar had the width.~~

        🔴 **REVERSED 2026-09-13 BY THE OWNER (`MODAL-CHROME-10` §1(a)) — the button reads
        `LOG`.** The struck argument's premise survives and its conclusion does not: the room
        still says what it is, because the MODAL's title is still `Audit log` and is untouched.
        A door does not have to repeat the room's full name when the room announces itself the
        moment it opens.

        ⚠ **THE ACCESSIBLE NAME IS UNCHANGED, and that is not laziness.** `Open audit log` is
        what every spec and the e2e fixture address this button by, so nothing that addresses
        it had to move; a screen reader still hears the full name; and WCAG 2.5.3 (label in
        name) holds, because the visible `LOG` is contained in it.

        The CASING is the bar's own, which is CAPS on every label it carries —
        `CG CONTROL`, `PVW · N`, `SHOW MONITORS` / `HIDE MONITORS`, `SETTINGS`.
      */}
      <Button onClick={onOpenAudit} aria-label={localizeUi('Open audit log')}>
        <Icon icon={ScrollText} />
        {localizeUi('LOG')}
      </Button>
      <Button
        onClick={() => setGuideOpen(true)}
        aria-label={localizeUi('User guide')}
        title={localizeUi('User guide')}
      >
        <Icon icon={BookOpen} />
      </Button>
      {guideOpen && <UserGuideModal onClose={() => setGuideOpen(false)} />}
    </header>
  );
}
