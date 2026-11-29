import { useCallback, useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { Scene } from '@cg/shared-schema';
import {
  designerStore,
  hasUnsavedChanges,
  shallowEqual,
  useDesignerSelector,
} from '../../state/store.js';
import { cx } from '../../cx.js';
import { comboKey } from '../../keyboard.js';
import { Button } from '../../ui/Button.js';
import { Icon } from '../../ui/Icon.js';
import { exportFailedLine } from '../compositions/export-answer.js';
import { DesignerDelimitersModal } from '../settings/DesignerDelimitersModal.js';
import { AboutModal } from './AboutModal.js';
import { NewProjectModal } from './NewProjectModal.js';
import { SaveBeforeSwitchModal } from './SaveBeforeSwitchModal.js';
import { ShortcutsModal } from './ShortcutsModal.js';
import { UserGuideModal } from './UserGuideModal.js';
import { VersionHistoryModal } from './VersionHistoryModal.js';
import { openCompanySite } from './companySite.js';
import { openProjectFromDisk } from './open-project.js';
import * as s from './TopToolbar.css.js';

interface Props {
  scene: Scene | null;
  projectPath: string | null;
  fullscreen?: { active: boolean; pending: boolean; toggle: () => void } | null;
}

/**
 * D-008 top menu bar — Home / File / Edit / View / Help. Home returns
 * to the landing/project picker; the other items are placeholders for
 * future menus. D-095/D-086 — the centered project name + adjacent SAVE sit in
 * the middle; Preview / Export moved to the per-composition bar above the canvas
 * (`CompositionActionBar`), since the export engine is now per-composition.
 */
export function TopToolbar({ scene, projectPath, fullscreen = null }: Props): JSX.Element {
  const { canUndo, canRedo, rulerVisible, snappingEnabled, dirty } = useDesignerSelector(
    (s) => ({
      canUndo: s.canUndo,
      canRedo: s.canRedo,
      rulerVisible: s.rulerVisible,
      snappingEnabled: s.snappingEnabled,
      dirty: s.dirty,
    }),
    shallowEqual,
  );
  const [openMenu, setOpenMenu] = useState<'file' | 'edit' | 'view' | 'help' | null>(null);
  const [hoverNav, setHoverNav] = useState<string | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [delimitersOpen, setDelimitersOpen] = useState(false);
  const [projectDefaultsOpen, setProjectDefaultsOpen] = useState(false);
  // `D-161` — Help → About.
  const [aboutOpen, setAboutOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [guide, setGuide] = useState<'contents' | 'tutorial' | null>(null);
  const [newModalOpen, setNewModalOpen] = useState(false);
  // Queues a switch action (Close / New / Open) when there's already a
  // scene loaded — the SaveBeforeSwitchModal runs first and only then
  // does the action proceed. `() => () => Promise<void>` is React's
  // "store a function in state" pattern.
  const [pendingSwitch, setPendingSwitch] = useState<(() => Promise<void>) | null>(null);
  const fileBtnRef = useRef<HTMLButtonElement | null>(null);
  // D-127 — inline rename of the project name. ONE piece of edit state shared by both
  // entry points (double-click on the name, File → "Rename Project…"), so they resolve
  // to the same affordance. The in-progress text lives here, NOT in the store: the
  // store is written ONCE on commit, so a rename is a single undo entry (a
  // per-keystroke write would push several through `set`'s coalescing window).
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState('');
  // Escape discards the draft; this guards the blur that may follow the input
  // unmounting so the cancelled text can't be committed on the way out.
  const cancelledRef = useRef(false);

  function startRename(): void {
    if (scene === null) return;
    cancelledRef.current = false;
    setDraft(scene.name);
    setRenaming(true);
  }

  function commitRename(): void {
    if (cancelledRef.current) return;
    // Empty / whitespace-only is rejected by the store action (previous name kept,
    // no undo entry). `renameProject` — NOT `updateScene({ name })`, which routes
    // `name` to the ACTIVE COMPOSITION and would rename that instead of the project.
    designerStore.renameProject(draft);
    setRenaming(false);
  }

  function cancelRename(): void {
    cancelledRef.current = true;
    setRenaming(false);
  }

  // Focus the input and select its text as soon as it mounts, so typing replaces the
  // current name. A stable ref callback runs exactly once per mount.
  const renameInputRef = useCallback((el: HTMLInputElement | null) => {
    if (el === null) return;
    el.focus();
    el.select();
  }, []);

  // Closing the project mid-rename (Home / Close / a guarded switch) drops the edit —
  // otherwise the flag would still be set when the next project opens.
  useEffect(() => {
    if (scene === null && renaming) setRenaming(false);
  }, [scene, renaming]);

  // D-100 — once a top menu is open (by click), hovering another top-menu button switches to it
  // (standard menubar behavior). When none is open, hover only highlights — a click still opens
  // the first menu.
  const onNavHover = (key: 'file' | 'edit' | 'view' | 'help'): void => {
    setHoverNav(key);
    setOpenMenu((m) => (m === null ? null : key));
  };

  // Close the dropdown on outside click / Escape.
  useEffect(() => {
    if (openMenu === null) return;
    function close(): void {
      setOpenMenu(null);
    }
    function onKey(e: KeyboardEvent): void {
      if (e.key === 'Escape') close();
    }
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  async function save(): Promise<void> {
    if (scene === null) return;
    let res: Awaited<ReturnType<typeof window.cg.projects.saveDisk>>;
    try {
      res = await window.cg.projects.saveDisk({ scene, askPath: false });
    } catch (err) {
      saveFailed(err);
      return;
    }
    if (res.ok) {
      designerStore.markSaved();
      return;
    }
    // BOOK-EXPORT Q4 — a first Save goes through the save dialog too; its failed write is said.
    if (res.failure !== undefined) {
      saveWriteFailed(res.filename, res.failure);
      return;
    }
    // D-088 — the write to the saved file threw (permission/disk/invalid handle):
    // notice + retry as Save As — the SAME project in a new place, not a copy (`B-352`).
    if (res.reason === 'write-failed') {
      designerStore.showNotice("Couldn't write to the file — choose where to save.");
      await saveAs(false);
    }
  }

  /**
   * `B-352` — the author's Save As writes a COPY with its own project id, and the open project becomes
   * that copy (its compositions then export as their own templates, never over the original's).
   * `asCopy: false` is a Save that needed the dialog: the same project, in a new place.
   */
  async function saveAs(asCopy = true): Promise<void> {
    if (scene === null) return;
    try {
      const res = await window.cg.projects.saveDisk({ scene, askPath: true, asCopy });
      if (!res.ok) {
        if (res.failure !== undefined) saveWriteFailed(res.filename, res.failure);
        return;
      }
      if (res.projectId !== undefined) designerStore.adoptProjectId(res.projectId);
      designerStore.markSaved();
    } catch (err) {
      saveFailed(err);
    }
  }

  /**
   * `BOOK-EXPORT-01` (`B-349`) sweep — Save and Save As had the export's defect: a throw (building
   * the package, or writing it) was an unhandled rejection, and the author saw nothing. Now said,
   * and held until dismissed. The two save dialogs already caught it.
   */
  function saveFailed(err: unknown): void {
    designerStore.showNotice(
      `Save failed: ${err instanceof Error ? err.message : String(err)}. The project was not saved.`,
      { hold: true },
    );
  }

  /** BOOK-EXPORT Q4 — the write into the dialog's file failed: why, and what became of the file. */
  function saveWriteFailed(
    filename: string | null,
    failure: NonNullable<Awaited<ReturnType<typeof window.cg.projects.saveDisk>>['failure']>,
  ): void {
    designerStore.showNotice(exportFailedLine({ ...failure, filename }, 'Save'), { hold: true });
  }

  function newProject(): void {
    // Mirrors the LandingView entry point — the New Project modal
    // collects name, resolution, and frame rate, then calls
    // projects.create and setScene itself.
    setNewModalOpen(true);
  }

  function closeProject(): void {
    designerStore.closeProject();
  }

  /**
   * Run `action` immediately when nothing is loaded, otherwise queue
   * it behind the save-before-switch modal. Matches the LandingView
   * `guardedSwitch` pattern so the operator has a single, consistent
   * "you have unsaved work" prompt no matter where the switch is
   * triggered from.
   */
  function guardedSwitch(action: () => void | Promise<void>): void {
    // Only prompt when there's unsaved work; otherwise switch straight through. `D-162`'s ONE
    // predicate, the same the leave prompt and the window-close guard ask.
    if (!hasUnsavedChanges(designerStore.get())) {
      void Promise.resolve(action());
      return;
    }
    setPendingSwitch(() => async () => {
      await Promise.resolve(action());
    });
  }

  // D-086 Phase B — Preview / Export (.vcg + HTML) moved OUT of the global bar to
  // the per-composition action bar above the canvas (`CompositionActionBar`). The
  // export engine is already per-composition (Phase A); the global bar keeps only
  // the project-wide menus + Save.

  function runFileAction(fn: () => void | Promise<void>): void {
    setOpenMenu(null);
    void Promise.resolve(fn());
  }

  function runFileSwitch(fn: () => void | Promise<void>): void {
    setOpenMenu(null);
    guardedSwitch(fn);
  }

  // File keyboard shortcuts: Ctrl/Cmd+O open, Ctrl/Cmd+S save, Ctrl/Cmd+Shift+S save-as. Matched
  // by physical code (comboKey — CLAUDE.md convention). A ref keeps the handler current without
  // re-subscribing each render. These are global file ops, so they fire even with a field focused
  // (the browser's own Ctrl+S is already neutralized in App.tsx).
  const fileShortcutsRef = useRef({
    scene,
    save,
    saveAs,
    openProject: openProjectFromDisk,
    runFileAction,
    runFileSwitch,
  });
  fileShortcutsRef.current = {
    scene,
    save,
    saveAs,
    openProject: openProjectFromDisk,
    runFileAction,
    runFileSwitch,
  };
  useEffect(() => {
    function onKey(e: KeyboardEvent): void {
      if (e.altKey) return;
      const a = fileShortcutsRef.current;
      if (comboKey(e, 'KeyO') && !e.shiftKey) {
        e.preventDefault();
        a.runFileSwitch(a.openProject);
      } else if (comboKey(e, 'KeyS')) {
        e.preventDefault();
        if (a.scene !== null) a.runFileAction(e.shiftKey ? a.saveAs : a.save);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Top-level menu button style — tinted when its dropdown is open or
  // the pointer is over it.
  function navClass(key: string): string {
    const active = openMenu === key || hoverNav === key;
    return cx(s.menuItem, active && s.menuItemActive);
  }

  // Ctrl/Cmd+Z = undo, Ctrl/Cmd+Shift+Z or Ctrl+Y = redo. Capture phase
  // so we see the event before anything else can call preventDefault.
  // Skip when the operator is typing into a regular text input so the
  // browser's per-field history still works for editing scenarios; in
  // every other context (canvas, timeline, blank focus) the shortcuts
  // route to the scene-level undo stack.
  useEffect(() => {
    function onKey(e: KeyboardEvent): void {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const target = e.target as HTMLElement | null;
      if (target !== null) {
        const tag = target.tagName;
        const isTextInput =
          tag === 'TEXTAREA' ||
          target.isContentEditable ||
          (tag === 'INPUT' &&
            ['text', 'search', 'url', 'email', 'tel', 'password'].includes(
              ((target as HTMLInputElement).type || 'text').toLowerCase(),
            ));
        if (isTextInput) return;
      }
      // Match the physical key (e.code), so the shortcuts work on non-English
      // layouts (Persian, etc.) where e.key is a different character.
      if (e.code === 'KeyZ' && !e.shiftKey) {
        e.preventDefault();
        designerStore.undo();
      } else if ((e.code === 'KeyZ' && e.shiftKey) || e.code === 'KeyY') {
        e.preventDefault();
        designerStore.redo();
      }
    }
    // `pointerup` closes the current history-coalescing window so an
    // immediately-following unrelated edit starts its own undo entry.
    function onPointerUp(): void {
      designerStore.markHistoryBoundary();
    }
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerup', onPointerUp, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerup', onPointerUp, true);
    };
  }, []);

  return (
    <nav className={s.bar} aria-label="Application menu">
      <div className={s.group}>
        <Button
          variant="bare"
          className={navClass('home')}
          onClick={() => guardedSwitch(() => designerStore.closeProject())}
          onMouseEnter={() => setHoverNav('home')}
          onMouseLeave={() => setHoverNav(null)}
          title="Home"
          aria-label="Home"
        >
          Home
        </Button>
        <div className={s.menuItemWrap} onPointerDown={(e) => e.stopPropagation()}>
          <Button
            ref={fileBtnRef}
            variant="bare"
            className={navClass('file')}
            onClick={() => setOpenMenu((m) => (m === 'file' ? null : 'file'))}
            onMouseEnter={() => onNavHover('file')}
            onMouseLeave={() => setHoverNav(null)}
            aria-haspopup="menu"
            aria-expanded={openMenu === 'file'}
          >
            File
          </Button>
          {openMenu === 'file' && (
            <div className={s.dropdown} role="menu">
              <FileMenuItem label="New" onClick={() => runFileSwitch(newProject)} />
              <FileMenuItem
                label="Open"
                shortcut={isMac() ? '⌘O' : 'Ctrl+O'}
                onClick={() => runFileSwitch(openProjectFromDisk)}
              />
              <div className={s.dropdownDivider} aria-hidden />
              <FileMenuItem
                label="Save"
                shortcut={isMac() ? '⌘S' : 'Ctrl+S'}
                disabled={scene === null}
                onClick={() => runFileAction(save)}
              />
              <FileMenuItem
                label="Save As"
                shortcut={isMac() ? '⇧⌘S' : 'Ctrl+Shift+S'}
                disabled={scene === null}
                onClick={() => runFileAction(saveAs)}
              />
              <div className={s.dropdownDivider} aria-hidden />
              {/* D-127 — second entry point to the SAME inline edit on the top-bar name. */}
              <FileMenuItem
                label="Rename Project…"
                disabled={scene === null}
                onClick={() => runFileAction(startRename)}
              />
              <div className={s.dropdownDivider} aria-hidden />
              <FileMenuItem
                label="Close project"
                disabled={scene === null}
                onClick={() => runFileSwitch(closeProject)}
              />
            </div>
          )}
        </div>
        <div className={s.menuItemWrap} onPointerDown={(e) => e.stopPropagation()}>
          <Button
            variant="bare"
            className={navClass('edit')}
            onClick={() => setOpenMenu((m) => (m === 'edit' ? null : 'edit'))}
            onMouseEnter={() => onNavHover('edit')}
            onMouseLeave={() => setHoverNav(null)}
            aria-haspopup="menu"
            aria-expanded={openMenu === 'edit'}
          >
            Edit
          </Button>
          {openMenu === 'edit' && (
            <div className={s.dropdown} role="menu">
              <FileMenuItem
                label="Undo"
                shortcut={isMac() ? '⌘Z' : 'Ctrl+Z'}
                disabled={!canUndo}
                onClick={() => runFileAction(() => designerStore.undo())}
              />
              <FileMenuItem
                label="Redo"
                shortcut={isMac() ? '⇧⌘Z' : 'Ctrl+Shift+Z'}
                disabled={!canRedo}
                onClick={() => runFileAction(() => designerStore.redo())}
              />
              <div className={s.dropdownDivider} aria-hidden />
              <FileMenuItem
                label="Project defaults…"
                onClick={() => {
                  setOpenMenu(null);
                  setProjectDefaultsOpen(true);
                }}
              />
              <FileMenuItem
                label="Manage delimiters…"
                onClick={() => {
                  setOpenMenu(null);
                  setDelimitersOpen(true);
                }}
              />
            </div>
          )}
        </div>
        <div className={s.menuItemWrap} onPointerDown={(e) => e.stopPropagation()}>
          <Button
            variant="bare"
            className={navClass('view')}
            onClick={() => setOpenMenu((m) => (m === 'view' ? null : 'view'))}
            onMouseEnter={() => onNavHover('view')}
            onMouseLeave={() => setHoverNav(null)}
            aria-haspopup="menu"
            aria-expanded={openMenu === 'view'}
          >
            View
          </Button>
          {openMenu === 'view' && (
            <div className={s.dropdown} role="menu">
              <ToggleMenuItem
                label="Ruler"
                shortcut="R"
                checked={rulerVisible}
                onClick={() => {
                  setOpenMenu(null);
                  designerStore.toggleRuler();
                }}
              />
              <ToggleMenuItem
                label="Snapping"
                checked={snappingEnabled}
                onClick={() => {
                  setOpenMenu(null);
                  designerStore.toggleSnapping();
                }}
              />
              {fullscreen !== null && (
                <>
                  <div className={s.dropdownDivider} aria-hidden />
                  <FileMenuItem
                    label={fullscreen.active ? 'Exit fullscreen' : 'Enter fullscreen'}
                    shortcut="F11"
                    disabled={fullscreen.pending}
                    onClick={() => runFileAction(fullscreen.toggle)}
                  />
                </>
              )}
            </div>
          )}
        </div>
        <div className={s.menuItemWrap} onPointerDown={(e) => e.stopPropagation()}>
          <Button
            variant="bare"
            className={navClass('help')}
            onClick={() => setOpenMenu((m) => (m === 'help' ? null : 'help'))}
            onMouseEnter={() => onNavHover('help')}
            onMouseLeave={() => setHoverNav(null)}
            aria-haspopup="menu"
            aria-expanded={openMenu === 'help'}
          >
            Help
          </Button>
          {openMenu === 'help' && (
            <div className={s.dropdown} role="menu">
              <FileMenuItem
                label="Start Tutorial"
                onClick={() => {
                  setOpenMenu(null);
                  setGuide('tutorial');
                }}
              />
              <FileMenuItem
                label="Keyboard Shortcuts"
                onClick={() => {
                  setOpenMenu(null);
                  setShortcutsOpen(true);
                }}
              />
              <FileMenuItem
                label="Documentation"
                onClick={() => {
                  setOpenMenu(null);
                  setGuide('contents');
                }}
              />
              <FileMenuItem
                label="APASAI website"
                onClick={() => {
                  setOpenMenu(null);
                  openCompanySite();
                }}
              />
              <FileMenuItem
                label="About"
                onClick={() => {
                  setOpenMenu(null);
                  setAboutOpen(true);
                }}
              />
              <FileMenuItem
                label="Version history"
                onClick={() => {
                  setOpenMenu(null);
                  setHistoryOpen(true);
                }}
              />
            </div>
          )}
        </div>
      </div>
      {/* D-095/D-086 — centered project name with Save adjacent. Preview/Export
          moved to the per-composition bar; the right side is otherwise empty. */}
      <div className={s.centerCluster}>
        {scene !== null && (
          // D-127 — double-click the name to rename the project in place. The span stays
          // mounted while renaming to size the overlaid input from the draft.
          <span className={s.nameSlot}>
            <span
              className={cx(s.projectName, renaming && s.projectNameSizing)}
              title={renaming ? undefined : `${scene.name} — double-click to rename`}
              data-testid="project-name"
              onDoubleClick={startRename}
            >
              {renaming ? draft : scene.name}
            </span>
            {renaming && (
              <input
                ref={renameInputRef}
                className={s.projectNameInput}
                aria-label="Project name"
                data-testid="project-name-input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  // `Enter` / `Escape` are layout-stable key values (CLAUDE.md), so `e.key`
                  // is correct here — no `e.code` mapping needed.
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitRename();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    // Don't let the menubar's window-level Escape handler see this.
                    e.stopPropagation();
                    cancelRename();
                  }
                }}
              />
            )}
          </span>
        )}
        <Button
          size="sm"
          className={cx(s.saveCtl, dirty && s.saveCtlDirty)}
          disabled={scene === null || !dirty}
          onClick={() => void save()}
          title={dirty ? 'Save changes' : 'No unsaved changes'}
        >
          SAVE
        </Button>
      </div>
      {shortcutsOpen && <ShortcutsModal onClose={() => setShortcutsOpen(false)} />}
      {delimitersOpen && <DesignerDelimitersModal onClose={() => setDelimitersOpen(false)} />}
      {aboutOpen && <AboutModal onClose={() => setAboutOpen(false)} />}
      {historyOpen && <VersionHistoryModal onClose={() => setHistoryOpen(false)} />}
      {guide !== null && (
        <UserGuideModal tutorial={guide === 'tutorial'} onClose={() => setGuide(null)} />
      )}
      {newModalOpen && <NewProjectModal onClose={() => setNewModalOpen(false)} />}
      {projectDefaultsOpen && (
        <NewProjectModal defaultsOnly onClose={() => setProjectDefaultsOpen(false)} />
      )}
      {pendingSwitch !== null && scene !== null && (
        <SaveBeforeSwitchModal
          scene={scene}
          projectPath={projectPath}
          onCancel={() => setPendingSwitch(null)}
          onProceed={async () => {
            const action = pendingSwitch;
            setPendingSwitch(null);
            await action();
          }}
        />
      )}
    </nav>
  );
}

function FileMenuItem({
  label,
  shortcut,
  onClick,
  disabled = false,
}: {
  label: string;
  /** Optional keyboard-shortcut hint, shown in parentheses (smaller, muted gray). */
  shortcut?: string;
  onClick: () => void;
  disabled?: boolean;
}): JSX.Element {
  const [hover, setHover] = useState(false);
  return (
    <Button
      variant="bare"
      role="menuitem"
      className={cx(
        s.dropdownItem,
        disabled && s.dropdownItemDisabled,
        hover && !disabled && s.dropdownItemActive,
      )}
      disabled={disabled}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={onClick}
    >
      {label}
      {shortcut !== undefined && <span className={s.menuShortcut}>({shortcut})</span>}
    </Button>
  );
}

/** Dropdown item with a leading checkmark for on/off View options. */
function ToggleMenuItem({
  label,
  shortcut,
  checked,
  onClick,
}: {
  label: string;
  /** Optional keyboard-shortcut hint, shown in parentheses (smaller, muted gray). */
  shortcut?: string;
  checked: boolean;
  onClick: () => void;
}): JSX.Element {
  const [hover, setHover] = useState(false);
  return (
    <Button
      variant="bare"
      role="menuitemcheckbox"
      aria-checked={checked}
      className={cx(s.dropdownItem, hover && s.dropdownItemActive)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={onClick}
    >
      <span className={s.checkSlot} aria-hidden>
        {checked ? <Icon icon={Check} size={14} /> : ''}
      </span>
      {label}
      {shortcut !== undefined && <span className={s.menuShortcut}>({shortcut})</span>}
    </Button>
  );
}

function isMac(): boolean {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
}
