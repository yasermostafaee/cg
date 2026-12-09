import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { GripVertical, Plus } from 'lucide-react';
import {
  AFTER_ZERO_LABELS,
  AFTER_ZERO_MODES,
  afterZeroOf,
  changePropertiesOf,
  colorPropertiesOf,
  DEFAULT_STEP_BLINK_PERIOD_MS,
  isTimedBlink,
  MAX_STEP_BLINK_PERIOD_MS,
  MIN_STEP_BLINK_PERIOD_MS,
  type AfterZero,
  type CountdownSteps,
  type Element,
  type ElementChange,
  type ElementChangeProperty,
} from '@cg/shared-schema';
import { designerStore, useDesignerSelector } from '../../state/store.js';
import { ActionMenu } from '../../ui/ActionMenu.js';
import { Button } from '../../ui/Button.js';
import { Control } from '../../ui/Control.js';
import { Icon } from '../../ui/Icon.js';
import { Tag } from '../../ui/Tag.js';
import { useAssets } from '../assets/useAssets.js';
import { ImageChoicePicker, type ImageChoice } from '../fields/ImageChoicePicker.js';
import { useImageAssetUrls } from '../fields/useImageAssetUrls.js';
import { useSharedImages } from '../sharedLibrary/useSharedImages.js';
import { Modal, ModalButton } from '../shell/Modal.js';
import { ColorField, NumberField, SelectField, TextField } from './controls.js';
import * as dds from './DynamicDataSection.css.js';
import * as s from './StepsDialog.css.js';
import {
  addAtZero,
  addStep,
  atMsOf,
  changeCountLabel,
  changesAt,
  clockAnywhere,
  closeCanEnd,
  defaultChange,
  deleteStep,
  duplicateStep,
  governedElements,
  moveStep,
  presetSteps,
  PROPERTY_LABELS,
  retargetChange,
  retimeStep,
  stepGroup,
  stepIssues,
  stepName,
  STEPS_PRESET_LABEL,
  dialogTokens,
  DEFAULT_STEP_NAME,
  thresholdLabel,
  thresholdParts,
  withChanges,
  type GovernedElement,
  type StepToken,
} from './countdown-steps.js';

/**
 * 🔴 `DELTA-RUN-NEXT-VERSION-01-H` — **A COUNTDOWN'S STEPS, EDITED IN ONE TIDY PLACE.** The Inspector
 * keeps a summary; this dialog holds every editor:
 *
 * - the header: the countdown's name, After zero, the preset, and a REHEARSE strip that shows a step
 *   on the canvas while the dialog is open (the page's own rehearsal — the Preview's path);
 * - the steps as a list — Before pinned at the top, At zero pinned between the steps before zero and
 *   after it — selected to edit, reordered by a drag handle or ↑ / ↓ on it, each with a `⋯` menu of
 *   WORDS (`Duplicate step`, `Delete step`): no bare trash icon whose object has to be guessed;
 * - the selected step in short lines (name; when; transition) and its changes as a TABLE
 *   (`Element | Property | Value | ⋯`), filtered to one element when opened from that element.
 *
 * Every edit is applied at once and is ONE undo step (`Ctrl+Z` works with the dialog open); a
 * destructive one says so in a notice with its own Undo. Same records as before — the behaviour on
 * air does not change. A draft the schema refuses (such as a duplicate threshold) is kept and its row
 * marked; nothing invalid is stored.
 */

const EMPTY: CountdownSteps = { steps: [] };

/** Write steps to the countdown — ONE undo step — when the schema accepts them. */
export function commitSteps(clockId: string, steps: CountdownSteps): boolean {
  if (stepIssues(steps).size > 0) return false;
  designerStore.runAsSingleHistoryEntry(() => {
    // The countdown may live in a composition enclosing the one open (the element's door).
    designerStore.updateElementAnywhere(clockId, { steps } as Partial<Element>);
  });
  return true;
}

const tokenKey = (token: StepToken): string => (token === 'before' ? 'b' : String(token));

const elementLabel = (g: GovernedElement): string => [...g.path, g.element.name].join(' › ');

/** The picture choices, project and shared, encoded `source:assetId`. */
function useImageChoices(): ImageChoice[] {
  const project = useAssets().filter((a) => a.kind === 'image');
  const shared = useSharedImages();
  const imageUrls = useImageAssetUrls();
  const strip = (f: string): string =>
    f.lastIndexOf('.') === -1 ? f : f.slice(0, f.lastIndexOf('.'));
  return [
    ...project.map((asset) => ({
      value: `project:${asset.assetId}`,
      label: `${strip(asset.filename)} (project)`,
      ...(imageUrls[asset.assetId] === undefined ? {} : { thumbnailUrl: imageUrls[asset.assetId] }),
    })),
    ...shared.map((asset) => ({
      value: `shared:${asset.assetId}`,
      label: `${strip(asset.filename)} (shared)`,
      ...(imageUrls[asset.assetId] === undefined ? {} : { thumbnailUrl: imageUrls[asset.assetId] }),
    })),
  ];
}

export function StepsDialog({
  clockId,
  initialFilter,
  onClose,
}: {
  clockId: string;
  /** Opened from an element: the changes table shows that element's changes. */
  initialFilter?: string;
  onClose: () => void;
}): JSX.Element | null {
  const scene = useDesignerSelector((st) => st.scene);
  const rehearsal = useDesignerSelector((st) => st.stepRehearsal);
  const found = scene === null ? undefined : clockAnywhere(scene, clockId);
  const storedJson = JSON.stringify(found?.clock.steps ?? EMPTY);
  const [draft, setDraft] = useState<CountdownSteps>(
    () => JSON.parse(storedJson) as CountdownSteps,
  );
  // An undo (or any change from outside) reloads the working copy.
  useEffect(() => setDraft(JSON.parse(storedJson) as CountdownSteps), [storedJson]);
  // Closing hands the canvas back to live.
  useEffect(() => () => designerStore.setStepRehearsal(null), []);
  const gone = scene !== null && found === undefined;
  useEffect(() => {
    if (gone) onClose();
  }, [gone, onClose]);

  const [filter, setFilter] = useState(initialFilter ?? '');
  const [selected, setSelected] = useState<StepToken | null>(() => {
    const tokens = dialogTokens(draft);
    const mine =
      initialFilter === undefined
        ? undefined
        : tokens.find((t) => changesAt(draft, t).some((c) => c.elementId === initialFilter));
    return mine ?? (draft.steps.length > 0 ? 0 : 'before');
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [focusHandle, setFocusHandle] = useState<number | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (focusHandle === null) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-step="${String(focusHandle)}"] [data-step-handle]`)
      ?.focus();
    setFocusHandle(null);
  }, [focusHandle]);

  if (scene === null || found === undefined) return null;
  const { clock, doc } = found;
  const targets = governedElements(scene, doc);
  const tokens = dialogTokens(draft);
  const current: StepToken =
    selected !== null && tokens.includes(selected)
      ? selected
      : draft.steps.length > 0
        ? 0
        : 'before';
  const issues = stepIssues(draft);
  const afterZero = afterZeroOf(clock.afterZero);

  const edit = (next: CountdownSteps, message?: string): boolean => {
    setDraft(next);
    const saved = commitSteps(clock.id, next);
    setNotice(saved ? (message ?? null) : null);
    return saved;
  };

  const close = (): void => {
    designerStore.setStepRehearsal(null);
    onClose();
  };

  const move = (from: number, to: number): void => {
    const next = moveStep(draft, from, to);
    if (next === draft) return;
    edit(next);
    if (current === from) setSelected(to);
    setFocusHandle(to);
  };

  const retime = (index: number, atMs: number): void => {
    const next = retimeStep(draft, index, atMs);
    if (next.steps === draft) return;
    setSelected(next.index);
    const saved = edit(next.steps);
    if (!saved || rehearsal?.clockId !== clock.id || rehearsal.step === 'before') return;
    if (issues.size > 0) {
      designerStore.setStepRehearsal(null);
      return;
    }
    const rehearsedStep = draft.steps[rehearsal.step];
    if (rehearsedStep === undefined) return;
    const rehearsedIndex =
      rehearsal.step === index ? next.index : next.steps.steps.indexOf(rehearsedStep);
    if (rehearsedIndex !== rehearsal.step) {
      designerStore.setStepRehearsal({ clockId: clock.id, step: rehearsedIndex });
    }
  };

  return (
    <Modal
      title="Steps"
      ariaLabel={`Steps of ${clock.name}`}
      onClose={close}
      width="min(960px, 96vw)"
      footer={
        <ModalButton variant="primary" onClick={close} title="Close — every change is already made">
          Done
        </ModalButton>
      }
    >
      <div data-testid="steps-dialog" className={s.head}>
        <span className={s.clockName} data-testid="steps-dialog-clock">
          <bdi>{clock.name}</bdi>
        </span>
        <div className={s.grow}>
          <SelectField
            label="after zero"
            value={afterZero}
            options={AFTER_ZERO_MODES}
            labels={AFTER_ZERO_MODES.map((m) => AFTER_ZERO_LABELS[m])}
            onCommit={(v: AfterZero) =>
              designerStore.updateElementAnywhere(clock.id, {
                afterZero: v === 'hold' ? undefined : v,
              } as Partial<Element>)
            }
          />
        </div>
        <Button
          variant="secondary"
          data-testid="steps-preset"
          title="Three steps; each turns the countdown's own digits yellow, orange, red"
          onClick={() => {
            setSelected(0);
            edit(presetSteps(clock.id));
          }}
        >
          {STEPS_PRESET_LABEL}
        </Button>
      </div>
      {afterZero === 'close' && !closeCanEnd(scene, doc, clock) && (
        <Tag
          data-testid="after-zero-close-fact"
          title="Only a content-driven hold that this countdown drives can be ended by it"
        >
          Hold is not content-driven — the graphic stays
        </Tag>
      )}

      <div className={s.strip} role="group" aria-label="Rehearse" data-testid="steps-rehearse">
        <span className={s.stripLabel}>rehearse</span>
        <Button
          size="sm"
          variant="ghost"
          selected={rehearsal === null}
          aria-pressed={rehearsal === null}
          data-rehearse="live"
          onClick={() => designerStore.setStepRehearsal(null)}
        >
          Live
        </Button>
        {tokens.map((token) => {
          const on = rehearsal?.clockId === clock.id && rehearsal.step === token;
          return (
            <Button
              key={tokenKey(token)}
              size="sm"
              variant="ghost"
              selected={on}
              aria-pressed={on}
              data-rehearse={tokenKey(token)}
              onClick={() => designerStore.setStepRehearsal({ clockId: clock.id, step: token })}
            >
              <bdi>{stepName(draft, token)}</bdi>
            </Button>
          );
        })}
      </div>

      <div className={s.columns}>
        <div className={s.listColumn}>
          <ul ref={listRef} className={s.list} aria-label="Steps" data-testid="steps-list">
            {tokens.map((token) => (
              <StepRow
                key={tokenKey(token)}
                steps={draft}
                token={token}
                selected={token === current}
                invalid={issues.has(token === 'before' ? 'before' : `steps.${String(token)}`)}
                onSelect={() => setSelected(token)}
                onMove={move}
                onDuplicate={() => {
                  if (token === 'before') return;
                  const next = duplicateStep(draft, token);
                  if (next === null) {
                    setNotice(
                      `No whole second is free after “${stepName(draft, token)}” for a copy.`,
                    );
                    return;
                  }
                  edit(next);
                  setSelected(token + 1);
                }}
                onDelete={() => {
                  const name = stepName(draft, token);
                  edit(
                    deleteStep(draft, token),
                    token === 'before' ? 'Cleared the default.' : `Deleted step “${name}”.`,
                  );
                }}
              />
            ))}
          </ul>
          <div className={s.addRow}>
            <Button
              variant="secondary"
              size="sm"
              data-testid="steps-add"
              onClick={() => {
                const added = addStep(draft);
                edit(added.steps);
                setSelected(added.index);
              }}
            >
              <Icon icon={Plus} size={14} /> Add step
            </Button>
            {!draft.steps.some((st) => st.atMs === 0) && (
              <Button
                variant="ghost"
                size="sm"
                data-testid="steps-add-zero"
                onClick={() => {
                  const added = addAtZero(draft);
                  edit(added.steps);
                  setSelected(added.index);
                }}
              >
                <Icon icon={Plus} size={14} /> At zero
              </Button>
            )}
          </div>
        </div>

        <div className={s.editor} data-testid="step-editor">
          {current === null ? (
            <Tag>no steps</Tag>
          ) : (
            <StepEditor
              steps={draft}
              token={current}
              clockId={clock.id}
              targets={targets}
              filter={filter}
              issue={issues.get(current === 'before' ? 'before' : `steps.${String(current)}`)}
              onFilter={setFilter}
              onEdit={edit}
              onRetime={retime}
            />
          )}
        </div>
      </div>

      {notice !== null && (
        <div role="status" className={s.notice} data-testid="steps-notice">
          <span>{notice}</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              designerStore.undo();
              setNotice(null);
            }}
          >
            Undo
          </Button>
        </div>
      )}
    </Modal>
  );
}

/** One row of the step list: handle (or the pinned gap), the step, its `⋯` menu. */
function StepRow({
  steps,
  token,
  selected,
  invalid,
  onSelect,
  onMove,
  onDuplicate,
  onDelete,
}: {
  steps: CountdownSteps;
  token: StepToken;
  selected: boolean;
  invalid: boolean;
  onSelect: () => void;
  onMove: (from: number, to: number) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}): JSX.Element {
  const [drop, setDrop] = useState(false);
  const name = stepName(steps, token);
  const group = stepGroup(steps, token);
  const index = token === 'before' ? -1 : token;
  const atMs = token === 'before' ? null : (steps.steps[token]?.atMs ?? null);
  const threshold = atMs === null ? 'before the first step' : thresholdLabel(atMs);
  const meta = [
    ...(threshold !== null && threshold !== name ? [threshold] : []),
    changeCountLabel(changesAt(steps, token).length),
  ].join(' · ');
  const sameGroup = (to: number): boolean => group !== null && stepGroup(steps, to) === group;

  const onHandleKey = (e: KeyboardEvent): void => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const to = index + (e.key === 'ArrowUp' ? -1 : 1);
    if (sameGroup(to)) onMove(index, to);
  };

  return (
    <li
      data-step={tokenKey(token)}
      data-step-invalid={invalid ? 'true' : 'false'}
      data-selected={selected ? 'true' : 'false'}
      data-drop={drop ? 'true' : 'false'}
      aria-current={selected ? 'true' : undefined}
      className={s.row}
      onDragOver={(e: DragEvent) => {
        if (group === null) return;
        e.preventDefault();
        setDrop(true);
      }}
      onDragLeave={() => setDrop(false)}
      onDrop={(e: DragEvent) => {
        setDrop(false);
        const from = Number(e.dataTransfer.getData('text/plain'));
        if (Number.isInteger(from) && sameGroup(from)) {
          e.preventDefault();
          onMove(from, index);
        }
      }}
    >
      {group === null ? (
        <span className={s.pin} aria-hidden />
      ) : (
        <Control
          variant="ghost"
          size="sm"
          draggable
          data-step-handle
          aria-label={`Move step “${name}”`}
          title={`Move step “${name}” — drag, or ↑ / ↓`}
          onDragStart={(e: DragEvent) => {
            e.dataTransfer.setData('text/plain', String(index));
            e.dataTransfer.effectAllowed = 'move';
          }}
          onKeyDown={onHandleKey}
        >
          <Icon icon={GripVertical} size={14} />
        </Control>
      )}
      <Button
        variant="bare"
        className={s.rowMain}
        data-testid={`steps-row-${tokenKey(token)}`}
        onClick={onSelect}
      >
        <bdi>{name}</bdi>
        <span className={s.meta}>{meta}</span>
      </Button>
      {token === 'before' && steps.before === undefined ? (
        // The default changes nothing yet: there is nothing to clear.
        <span className={s.pin} aria-hidden />
      ) : (
        <ActionMenu
          label={`Actions for step “${name}”`}
          testId={`steps-row-menu-${tokenKey(token)}`}
          items={
            token === 'before'
              ? [
                  {
                    label: 'Clear default',
                    ariaLabel: `Clear default “${name}”`,
                    onSelect: onDelete,
                  },
                ]
              : [
                  ...(group !== null
                    ? [
                        {
                          label: 'Duplicate step',
                          ariaLabel: `Duplicate step “${name}”`,
                          onSelect: onDuplicate,
                        },
                      ]
                    : []),
                  { label: 'Delete step', ariaLabel: `Delete step “${name}”`, onSelect: onDelete },
                ]
          }
        />
      )}
    </li>
  );
}

/** The selected step: name, when, transition — one line each — and its changes as a table. */
function StepEditor({
  steps,
  token,
  clockId,
  targets,
  filter,
  issue,
  onFilter,
  onEdit,
  onRetime,
}: {
  steps: CountdownSteps;
  token: StepToken;
  clockId: string;
  targets: readonly GovernedElement[];
  filter: string;
  issue: string | undefined;
  onFilter: (elementId: string) => void;
  onEdit: (next: CountdownSteps, message?: string) => void;
  onRetime: (index: number, atMs: number) => void;
}): JSX.Element {
  const key = tokenKey(token);
  const step = token === 'before' ? undefined : steps.steps[token];
  const transition = token === 'before' ? steps.before?.transition : step?.transition;
  const kind = transition?.kind ?? 'fade';
  const changes = changesAt(steps, token);
  const grouped = new Map<string, IndexedChange[]>();
  changes.forEach((change, index) => {
    if (filter !== '' && change.elementId !== filter) return;
    const group = grouped.get(change.elementId);
    if (group === undefined) grouped.set(change.elementId, [{ change, index }]);
    else group.push({ change, index });
  });
  const images = useImageChoices();

  const patch = (p: { name?: string; transition?: typeof transition }): void => {
    if (token === 'before') {
      onEdit({
        ...steps,
        before: { ...(steps.before ?? { name: DEFAULT_STEP_NAME, changes: [] }), ...p },
      });
      return;
    }
    onEdit({ ...steps, steps: steps.steps.map((st, j) => (j === token ? { ...st, ...p } : st)) });
  };
  const setChanges = (next: ElementChange[], message?: string): void =>
    onEdit(withChanges(steps, token, next), message);

  // With no filter a new change starts on the COUNTDOWN ITSELF, its text colour first — the change a
  // step is most often for (the preset's), and how the default colours are chosen.
  const addTarget =
    filter === ''
      ? (targets.find((g) => g.element.id === clockId) ?? targets[0])?.element
      : targets.find((g) => g.element.id === filter)?.element;
  const freeProperty = (el: Element | undefined): ElementChangeProperty | undefined => {
    if (el === undefined) return undefined;
    const used = new Set(changes.filter((c) => c.elementId === el.id).map((c) => c.property));
    const free = changePropertiesOf(el).filter((p) => p !== 'image' && !used.has(p));
    return free.includes('textColor') ? 'textColor' : free[0];
  };
  const addProperty = freeProperty(addTarget);
  const parts = step === undefined ? null : thresholdParts(step.atMs);

  return (
    <>
      <TextField
        label="name"
        value={token === 'before' ? (steps.before?.name ?? DEFAULT_STEP_NAME) : (step?.name ?? '')}
        resetKey={`${clockId}-${key}`}
        onCommit={(name) => patch({ name })}
      />
      {step !== undefined && parts !== null && step.atMs === 0 && (
        <div className={s.line}>
          <Tag>At zero</Tag>
        </div>
      )}
      {token !== 'before' && step !== undefined && parts !== null && step.atMs !== 0 && (
        <div className={s.line} data-testid="step-when">
          <div className={s.grow}>
            <NumberField
              label="when"
              value={parts.value}
              min={1}
              step={1}
              onCommit={(v) => onRetime(token, atMsOf(v, parts.unit, parts.side))}
            />
          </div>
          <div className={s.narrow}>
            <SelectField
              bare
              label="unit"
              value={parts.unit}
              options={['min', 's'] as const}
              labels={['min', 's']}
              onCommit={(unit) => onRetime(token, atMsOf(parts.value, unit, parts.side))}
            />
          </div>
          <div className={s.grow}>
            <SelectField
              bare
              label="side"
              value={parts.side}
              options={['before', 'after'] as const}
              labels={['or less remain', 'after zero']}
              onCommit={(side) => onRetime(token, atMsOf(parts.value, parts.unit, side))}
            />
          </div>
        </div>
      )}
      <div className={s.line} data-testid="step-transition">
        <div className={s.grow}>
          <SelectField
            label="transition"
            value={kind}
            options={['fade', 'cut'] as const}
            labels={['Fade', 'Cut']}
            onCommit={(k) =>
              patch({ transition: k === 'cut' ? { kind: 'cut' } : { kind: 'fade', ms: 300 } })
            }
          />
        </div>
        {kind === 'fade' && (
          <div className={s.narrow}>
            <NumberField
              bare
              label="fade"
              value={transition?.kind === 'fade' ? transition.ms : 300}
              min={1}
              max={10000}
              step={50}
              suffix="ms"
              onCommit={(ms) =>
                patch({ transition: { kind: 'fade', ms: Math.max(1, Math.round(ms)) } })
              }
            />
          </div>
        )}
      </div>
      {issue !== undefined && (
        <p className={dds.warn} data-step-issue={key}>
          {issue}
        </p>
      )}

      <div className={s.tableHead}>
        <span>Changes</span>
        <div className={s.grow}>
          <SelectField
            bare
            label="element filter"
            value={filter}
            options={['', ...targets.map((g) => g.element.id)]}
            labels={['All elements', ...targets.map(elementLabel)]}
            onCommit={onFilter}
          />
        </div>
      </div>
      <table className={s.table} data-testid="step-changes">
        <thead>
          <tr>
            <th className={`${s.th} ${s.elementCol}`} scope="col">
              Element
            </th>
            <th className={s.th} scope="col">
              <span className={s.changeLine}>
                <span>Property</span>
                <span>Value</span>
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {[...grouped].map(([elementId, group]) => (
            <ElementChangesRow
              key={`${key}:${elementId}`}
              elementId={elementId}
              stepKey={key}
              group={group}
              changes={changes}
              targets={targets}
              images={images}
              addProperty={freeProperty(targets.find((g) => g.element.id === elementId)?.element)}
              onChange={setChanges}
            />
          ))}
        </tbody>
      </table>
      <div className={s.line}>
        <Button
          variant="secondary"
          size="sm"
          data-testid="steps-add-change"
          disabled={addTarget === undefined || addProperty === undefined}
          title={
            addTarget !== undefined && addProperty === undefined
              ? 'Every property of this element already has a change in this step'
              : undefined
          }
          onClick={() => {
            if (addTarget === undefined || addProperty === undefined) return;
            setChanges([...changes, defaultChange(addTarget.id, addProperty)]);
          }}
        >
          <Icon icon={Plus} size={14} /> Add change
        </Button>
      </div>
    </>
  );
}

interface IndexedChange {
  change: ElementChange;
  index: number;
}

/** One element identity for all the properties the step changes on it. */
function ElementChangesRow({
  elementId,
  stepKey,
  group,
  changes,
  targets,
  images,
  addProperty,
  onChange,
}: {
  elementId: string;
  stepKey: string;
  group: readonly IndexedChange[];
  changes: readonly ElementChange[];
  targets: readonly GovernedElement[];
  images: readonly ImageChoice[];
  addProperty: ElementChangeProperty | undefined;
  onChange: (changes: ElementChange[], message?: string) => void;
}): JSX.Element {
  const governed = targets.find((t) => t.element.id === elementId);
  const target = governed?.element;
  const name = governed === undefined ? '(missing element)' : elementLabel(governed);
  const moveTargets = (picked: readonly IndexedChange[]): GovernedElement[] =>
    targets.filter(({ element }) => {
      if (element.id === elementId) return false;
      const occupied = new Set(
        changes.filter((c) => c.elementId === element.id).map((c) => c.property),
      );
      return picked.every(({ change }) => {
        const property = retargetChange(change, element).property;
        if (occupied.has(property)) return false;
        occupied.add(property);
        return true;
      });
    });
  const move = (picked: readonly IndexedChange[], id: string): void => {
    const nextTarget = moveTargets(picked).find(({ element }) => element.id === id)?.element;
    if (nextTarget === undefined) return;
    const indexes = new Set(picked.map((entry) => entry.index));
    onChange(
      changes.map((change, index) =>
        indexes.has(index) ? retargetChange(change, nextTarget) : change,
      ),
    );
  };
  const destinations = moveTargets(group);

  return (
    <tr data-step-element={elementId}>
      <th className={`${s.td} ${s.elementHeading}`} scope="row">
        <SelectField
          bare
          label="element"
          value={elementId}
          options={[elementId, ...destinations.map((t) => t.element.id)]}
          labels={[name, ...destinations.map(elementLabel)]}
          withheld={
            destinations.length === 0 ? 'No element can receive all these properties' : undefined
          }
          onCommit={(id) => move(group, id)}
        />
      </th>
      <td className={s.td}>
        {group.map((entry) => (
          <ChangeControls
            key={entry.index}
            rowKey={`${stepKey}:${String(entry.index)}`}
            change={entry.change}
            target={target}
            name={name}
            images={images}
            individualTargets={group.length > 1 ? moveTargets([entry]) : []}
            onMove={(id) => move([entry], id)}
            onChange={(next) =>
              onChange(changes.map((c, index) => (index === entry.index ? next : c)))
            }
            onRemove={(label) =>
              onChange(
                changes.filter((_, index) => index !== entry.index),
                `Deleted change: ${label}.`,
              )
            }
          />
        ))}
        {addProperty !== undefined && (
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Add property to ${name}`}
            onClick={() => onChange([...changes, defaultChange(elementId, addProperty)])}
          >
            <Icon icon={Plus} size={14} /> Add property
          </Button>
        )}
      </td>
    </tr>
  );
}

/** One property's controls, value and actions inside its element's row. */
function ChangeControls({
  change,
  target,
  name,
  images,
  individualTargets,
  rowKey,
  onMove,
  onChange,
  onRemove,
}: {
  change: ElementChange;
  target: Element | undefined;
  name: string;
  images: readonly ImageChoice[];
  individualTargets: readonly GovernedElement[];
  rowKey: string;
  onMove: (elementId: string) => void;
  onChange: (next: ElementChange) => void;
  onRemove: (label: string) => void;
}): JSX.Element {
  const [moving, setMoving] = useState(false);
  const owned: ElementChangeProperty[] =
    target === undefined
      ? [change.property]
      : changePropertiesOf(target).filter((p) => p !== 'image' || images.length > 0);
  const label = `${name} · ${PROPERTY_LABELS[change.property]}`;
  // `-F` — on a composition instance, show / hide plays its own entrance / exit.
  const instance = target?.type === 'composition';

  return (
    <div
      className={s.changeLine}
      data-change={rowKey}
      data-change-missing={target === undefined ? 'true' : 'false'}
    >
      <div>
        <SelectField
          bare
          label="property"
          value={change.property}
          options={owned}
          labels={owned.map((p) => PROPERTY_LABELS[p])}
          onCommit={(property) => {
            if (property === 'image') {
              const first = images[0]?.value;
              if (first === undefined) return;
              const i = first.indexOf(':');
              onChange({
                elementId: change.elementId,
                property: 'image',
                value: {
                  source: first.slice(0, i) as 'project' | 'shared',
                  assetId: first.slice(i + 1),
                },
              });
              return;
            }
            onChange(defaultChange(change.elementId, property));
          }}
        />
      </div>
      <div>
        {change.property === 'visible' && (
          <SelectField
            bare
            label="value"
            value={change.value ? 'show' : 'hide'}
            options={['hide', 'show'] as const}
            labels={instance ? ['Hide (exit)', 'Show (entrance)'] : ['Hide', 'Show']}
            onCommit={(v) => onChange({ ...change, value: v === 'show' })}
          />
        )}
        {change.property === 'blink' && (
          <BlinkControls change={change} target={target} onChange={onChange} />
        )}
        {change.property === 'opacity' && (
          <NumberField
            bare
            label="value"
            value={Math.round(change.value * 100)}
            min={0}
            max={100}
            step={5}
            suffix="%"
            onCommit={(v) => onChange({ ...change, value: Math.min(100, Math.max(0, v)) / 100 })}
          />
        )}
        {(change.property === 'textColor' ||
          change.property === 'backgroundColor' ||
          change.property === 'fill' ||
          change.property === 'stroke') && (
          <ColorField
            bare
            label="value"
            value={change.value}
            resetKey={rowKey}
            onCommit={(value) => onChange({ ...change, value } as ElementChange)}
          />
        )}
        {change.property === 'image' && (
          <ImageChoicePicker
            label="value"
            value={`${change.value.source}:${change.value.assetId}`}
            allowEmpty={false}
            choices={images}
            currentThumbnailUrl={
              images.find(
                (image) => image.value === `${change.value.source}:${change.value.assetId}`,
              )?.thumbnailUrl
            }
            onChange={(encoded) => {
              const i = encoded.indexOf(':');
              onChange({
                ...change,
                value: {
                  source: encoded.slice(0, i) as 'project' | 'shared',
                  assetId: encoded.slice(i + 1),
                },
              });
            }}
          />
        )}
      </div>
      <div>
        <ActionMenu
          label={`Actions for change: ${label}`}
          testId={`change-menu-${rowKey}`}
          items={[
            {
              label: 'Delete change',
              ariaLabel: `Delete change: ${label}`,
              onSelect: () => onRemove(label),
            },
            ...(individualTargets.length === 0
              ? []
              : [
                  {
                    label: 'Move change…',
                    ariaLabel: `Move change: ${label}`,
                    onSelect: () => setMoving(true),
                  },
                ]),
          ]}
        />
      </div>
      {moving && individualTargets.length > 0 && (
        <div className={s.moveChange}>
          <SelectField
            bare
            label={`Move change: ${label}`}
            value=""
            options={['', ...individualTargets.map((t) => t.element.id)]}
            labels={['Move to…', ...individualTargets.map(elementLabel)]}
            onCommit={(elementId) => {
              if (elementId === '') return;
              setMoving(false);
              onMove(elementId);
            }}
          />
          <Button variant="ghost" size="sm" onClick={() => setMoving(false)}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}

type BlinkChange = Extract<ElementChange, { property: 'blink' }>;

function BlinkControls({
  change,
  target,
  onChange,
}: {
  change: BlinkChange;
  target: Element | undefined;
  onChange: (change: BlinkChange) => void;
}): JSX.Element {
  const colors = target === undefined ? [] : colorPropertiesOf(target);
  const firstColor = colors[0];
  const color =
    change.color === undefined || firstColor === undefined
      ? undefined
      : {
          ...change.color,
          property: colors.includes(change.color.property) ? change.color.property : firstColor,
        };
  return (
    <div className={s.blinkControls}>
      <SelectField
        bare
        label="value"
        value={isTimedBlink(change) ? 'timed' : change.value ? 'on' : 'off'}
        options={['on', 'timed', 'off'] as const}
        labels={['On', 'Timed', 'Off']}
        onCommit={(mode) => {
          const { durationMs, ...blink } = change;
          onChange({
            ...blink,
            value: mode !== 'off',
            ...(mode === 'timed' ? { durationMs: durationMs ?? 3000 } : {}),
          });
        }}
      />
      {change.value && (
        <>
          <div className={s.blinkTiming}>
            {isTimedBlink(change) && (
              <div className={s.blinkField}>
                <span className={s.fieldLabel}>Duration</span>
                <NumberField
                  bare
                  label="blink duration"
                  value={change.durationMs / 1000}
                  min={0.001}
                  step={0.1}
                  suffix="s"
                  onCommit={(seconds) =>
                    onChange({ ...change, durationMs: Math.max(1, Math.round(seconds * 1000)) })
                  }
                />
              </div>
            )}
            <div className={s.blinkField}>
              <span className={s.fieldLabel} title="Time for one full blink cycle">
                Period (full cycle)
              </span>
              <NumberField
                bare
                label="blink period"
                value={change.periodMs ?? DEFAULT_STEP_BLINK_PERIOD_MS}
                min={MIN_STEP_BLINK_PERIOD_MS}
                max={MAX_STEP_BLINK_PERIOD_MS}
                step={100}
                suffix="ms"
                onCommit={(ms) => {
                  const periodMs = Math.max(
                    MIN_STEP_BLINK_PERIOD_MS,
                    Math.min(MAX_STEP_BLINK_PERIOD_MS, Math.round(ms)),
                  );
                  onChange({ ...change, periodMs });
                }}
              />
            </div>
          </div>
          {firstColor !== undefined && (
            <div className={s.blinkField}>
              <span className={s.fieldLabel}>Effect</span>
              <SelectField
                bare
                label="blink effect"
                value={color === undefined ? 'visibility' : 'color'}
                options={['visibility', 'color'] as const}
                labels={['Show/Hide', 'Alternate color']}
                onCommit={(effect) => {
                  if (effect === 'color') {
                    onChange({
                      ...change,
                      color: color ?? { property: firstColor, value: '#d50000' },
                    });
                    return;
                  }
                  const { color: _color, ...blink } = change;
                  onChange(blink);
                }}
              />
            </div>
          )}
          {color !== undefined && (
            <>
              <div className={s.blinkField}>
                <span className={s.fieldLabel}>Color property</span>
                <SelectField
                  bare
                  label="blink color property"
                  value={color.property}
                  options={colors}
                  labels={colors.map((property) => PROPERTY_LABELS[property])}
                  onCommit={(property) => onChange({ ...change, color: { ...color, property } })}
                />
              </div>
              <div className={s.blinkField}>
                <span className={s.fieldLabel}>Alternate color</span>
                <ColorField
                  bare
                  label="alternate color"
                  value={color.value}
                  resetKey={`${change.elementId}:${color.property}`}
                  onCommit={(value) => onChange({ ...change, color: { ...color, value } })}
                />
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

/**
 * The ONE Steps dialog, mounted at the app root: both Inspector doors open it through the store
 * (`openStepsDialog`), so an undo — which clears the selection and swaps the Inspector — never
 * closes it. A countdown that an undo removes closes it.
 */
export function StepsDialogHost(): JSX.Element | null {
  const open = useDesignerSelector((st) => st.stepsDialog);
  if (open === null) return null;
  return (
    <StepsDialog
      key={`${open.clockId}|${open.filter ?? ''}`}
      clockId={open.clockId}
      {...(open.filter === null ? {} : { initialFilter: open.filter })}
      onClose={() => designerStore.closeStepsDialog()}
    />
  );
}
