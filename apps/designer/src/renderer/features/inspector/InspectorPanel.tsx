import { defaultLookOf, flattenElements, resolveOperatorAutoLayout } from '@cg/shared-schema';
import type { AnimatableProperty, Element, FieldBinding, Scene } from '@cg/shared-schema';
import { colors } from '../../theme.js';
import { Control } from '../../ui/Control.js';
import { designerStore, useDesignerSelector } from '../../state/store.js';
import {
  projectLookGroup,
  projectLookGroupHomeId,
  registeredLookForComposition,
} from '../../state/slices/looks.js';
import { BackgroundControl } from '../canvas/BackgroundControl.js';
import { describeBinding, elementNameResolver } from '../fields/bind-resolver.js';
import { isFixedFileFieldId } from '../fields/fixedFileField.js';
import { CollapseSection } from './CollapseSection.js';
import { RealtimeNumberInput, SelectField, VectorField } from './controls.js';
import { CheckRow, DynamicDataSection, FixedFileSourceSection } from './DynamicDataSection.js';
import { SinglePlateArrange } from './FrameArrange.js';
import { PresetFocusSettings } from './PresetFocusSettings.js';
import { PresetEffectSettings } from './PresetEffectSettings.js';
import { KeyframeInspector } from './KeyframeInspector.js';
import { MultiSelectSection } from './MultiSelectSection.js';
import { LooksSection } from './LooksSection.js';
import { LivePlateCompositionSettings } from './LivePlateControlSection.js';
import { PlayoutSection } from './PlayoutSection.js';
import { selectedElements } from './shared-properties.js';
import { StyleSection } from './StyleSection.js';
import { TransformSection } from './TransformSection.js';
import { UpcomingProgramsSection } from './UpcomingProgramsSection.js';
import { ElementStepsSection } from './CountdownStepsSection.js';
import { ValueRulesSection } from './ValueRulesSection.js';
import * as s from './InspectorPanel.css.js';

interface Props {
  scene: Scene | null;
  selection: ReadonlySet<string>;
  selectedKeyframe: { elementId: string; property: AnimatableProperty; frame: number } | null;
  selectedKeyframes: readonly {
    elementId: string;
    property: AnimatableProperty;
    frame: number;
  }[];
  keyframeInspectorOpen: boolean;
}

/**
 * Right-pane Inspector. When an element is selected, shows Transform +
 * Style sections that mutate the store. When nothing's selected, shows
 * scene metadata.
 */
export function InspectorPanel({
  scene,
  selection,
  selectedKeyframe,
  selectedKeyframes,
  keyframeInspectorOpen,
}: Props): JSX.Element {
  if (scene === null) {
    return (
      <aside className={s.panel} aria-label="Inspector">
        <h2 className={s.headingFirst}>INSPECTOR</h2>
        <p className={s.empty}>No project selected.</p>
      </aside>
    );
  }

  // Clicking a timeline point (or segment) opens the Keyframe Inspector for the
  // selection — one point shows all per-point fields; several show just the
  // shared easing editor.
  if (keyframeInspectorOpen && selectedKeyframes.length > 0) {
    return <KeyframeInspector scene={scene} selectedKeyframes={selectedKeyframes} />;
  }

  const selected = findSelected(scene, selection);
  if (selected === null) {
    // D-041 — more than one element selected → the shared-property multi editor;
    // zero selected → the scene metadata inspector (unchanged).
    if (selection.size > 1) {
      return <MultiSelectSection elements={selectedElements(scene, selection)} />;
    }
    return <SceneInspector scene={scene} />;
  }
  return <ElementInspector element={selected} scene={scene} selectedKeyframe={selectedKeyframe} />;
}

function SceneInspector({ scene }: { scene: Scene }): JSX.Element {
  const hasLivePlates = flattenElements(scene).some(
    ({ element }) => element.type === 'video-placeholder',
  );
  return (
    <aside className={s.panel} aria-label="Inspector">
      <h2 className={s.headingFirst}>COMPOSITION</h2>
      <NameRow name={scene.name} />
      <SizeRow scene={scene} />
      <DurationRow scene={scene} />
      <FrameRateRow scene={scene} />
      <Row label="elements" value={String(countElements(scene))} />
      <BackgroundControl editorBackdrop={scene.editorBackdrop} variant="full" />
      {(hasLivePlates || scene.allowLivePlateOverlap !== undefined) && (
        <LivePlateCompositionSettings composition={scene} />
      )}
      <PresetSettings />
      <PlayoutSection scene={scene} />
      {/* `multibox-layout-switch` C2 — beside Playout, because an arrangement is a property
          of the COMPOSITION: the thing that becomes the `.vcg` on one layer. */}
      {/* A′'s ArrangementsSection is DISABLED, not deleted (owner, 2026-08-19):
          authoring uses LOOKS only, and the A′ code stays compiling-but-unreachable so a
          bug in the new surface cannot strand the owner. `tasks.md` §1b P2.DEL deletes it. */}
      <LooksSection scene={scene} />
    </aside>
  );
}

function PresetSettings(): JSX.Element | null {
  const project = useDesignerSelector((state) => state.scene);
  const compositionId = useDesignerSelector((state) => state.activeCompositionId);
  const activeLookId = useDesignerSelector((state) => state.activeLookId);
  const group = projectLookGroup(project);
  if (project === null || group === undefined) return null;
  const homeId = projectLookGroupHomeId(project);
  const preset =
    compositionId === homeId
      ? (group.looks.find(({ id }) => id === activeLookId) ?? defaultLookOf(group))
      : compositionId === null
        ? undefined
        : registeredLookForComposition(project, compositionId, activeLookId);
  if (preset === undefined) return null;
  const home = homeId === null ? project : project.compositions?.find((doc) => doc.id === homeId);
  return (
    <>
      {compositionId !== homeId && (
        <CheckRow
          label="Allow Auto layout in CG Control"
          title="Enable Allow move and unlock Resize on the plates the operator can arrange."
          checked={resolveOperatorAutoLayout(preset, home?.allowOperatorAutoLayout)}
          onChange={(allowed) => designerStore.setLookOperatorAutoLayout(preset.id, allowed)}
        />
      )}
      <PresetEffectSettings key={preset.id} preset={preset} />
      <PresetFocusSettings
        key={'focus-' + preset.id}
        project={project}
        preset={preset}
        homeId={homeId}
      />
    </>
  );
}

function ElementInspector({
  element,
  scene,
  selectedKeyframe,
}: {
  element: Element;
  scene: Scene;
  selectedKeyframe: { elementId: string; property: AnimatableProperty; frame: number } | null;
}): JSX.Element {
  // Live transform/style values are sampled at the playhead, but only the
  // value-bearing sections (TransformSection / StyleSection) subscribe to the
  // frame tick themselves — so the inspector chrome (KeyRow, section wrappers,
  // bindings) doesn't re-render on every playback frame.
  const bindings = scene.bindings
    .map((b, idx) => ({ b, idx }))
    .filter(({ b }) => bindingTargetsElement(b, element.id) && !isFixedFileFieldId(b.fieldId));
  const hasDynamicData =
    element.type === 'text' ||
    element.type === 'image' ||
    element.type === 'ticker' ||
    element.type === 'sequence' ||
    element.type === 'repeater';
  return (
    <aside className={s.panel} aria-label="Inspector">
      <ElementNameRow elementId={element.id} name={element.name} />
      {/* `D-165` — a sound draws nothing: it has no transform to show. */}
      {element.type !== 'audio' && (
        <CollapseSection title="Transform" pinned>
          <TransformSection element={element} selectedKeyframe={selectedKeyframe} />
        </CollapseSection>
      )}
      {(element.type === 'video-placeholder' || element.type === 'composition') && (
        <SinglePlateArrange element={element} />
      )}
      {element.type === 'upcomingPrograms' && <UpcomingProgramsSection element={element} />}
      <StyleSection element={element} selectedKeyframe={selectedKeyframe} />
      <LiveForegroundSection element={element} scene={scene} />
      {hasDynamicData ? (
        <>
          {element.type !== 'image' && (
            <FixedFileSourceSection
              key={`fixed-file-${element.id}`}
              element={element}
              scene={scene}
            />
          )}
          <DynamicDataSection element={element} scene={scene} />
          <ValueRulesSection element={element} scene={scene} />
        </>
      ) : (
        <ValueRulesSection element={element} scene={scene} />
      )}
      {/* DELTA-RUN-NEXT-VERSION-01-B — this element's door to the steps that change it. */}
      <ElementStepsSection element={element} />
      {bindings.length > 0 && (
        <CollapseSection title="Bindings" defaultExpanded>
          <ElementBindings bindings={bindings} nameOf={elementNameResolver(scene)} />
        </CollapseSection>
      )}
    </aside>
  );
}

/** D-201 — opt a visual element into the transparent page composited above live producers. */
function LiveForegroundSection({
  element,
  scene,
}: {
  element: Element;
  scene: Scene;
}): JSX.Element | null {
  if (element.type === 'video-placeholder' || element.type === 'audio') return null;
  const hasPlate = flattenElements(scene, 'document').some(
    ({ element: candidate }) => candidate.type === 'video-placeholder',
  );
  if (!hasPlate && element.liveForeground !== true) return null;
  return (
    <CollapseSection title="Live foreground">
      {element.type !== 'composition' && element.type !== 'container' ? (
        <SelectField
          label="Live order"
          options={['auto', 'above', 'behind'] as const}
          labels={['Automatic', 'Above inputs', 'Behind inputs']}
          value={
            element.liveForeground === undefined
              ? 'auto'
              : element.liveForeground
                ? 'above'
                : 'behind'
          }
          onCommit={(value) =>
            designerStore.updateElement(element.id, {
              liveForeground: value === 'auto' ? undefined : value === 'above',
            } as Partial<Element>)
          }
        />
      ) : (
        <label className={s.row}>
          <span className={s.label}>Above inputs</span>
          <input
            type="checkbox"
            aria-label="Show above live inputs"
            checked={element.liveForeground === true}
            onChange={(event) =>
              designerStore.updateElement(element.id, {
                liveForeground: event.currentTarget.checked ? true : undefined,
              } as Partial<Element>)
            }
          />
        </label>
      )}
      <p className={s.empty}>
        Elements above an overlapping plate in the same preset are placed in front of its video.
      </p>
    </CollapseSection>
  );
}

/**
 * The element's display name — the same label shown in the timeline layer list
 * (`element.name`). Renamed from "Key" to "Name" so it isn't confused with the
 * Dynamic / Data section's "Data key" (which drives the text from field data).
 */
function ElementNameRow({ elementId, name }: { elementId: string; name: string }): JSX.Element {
  return (
    <div className={s.keyRow}>
      <span className={s.keyLabel}>Name</span>
      <input
        className={s.keyInput}
        type="text"
        defaultValue={name}
        aria-label="Element name"
        onBlur={(e) => {
          const next = e.target.value.trim();
          if (next.length > 0 && next !== name) {
            designerStore.updateElement(elementId, { name: next } as Partial<Element>);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
        // Key by the SELECTED element id (+ name) so the input re-initialises to
        // the newly-selected element's name rather than keeping the previous
        // element's uncommitted draft (B-009).
        key={`name-${elementId}-${name}`}
      />
    </div>
  );
}

function bindingTargetsElement(b: FieldBinding, elementId: string): boolean {
  const t = b.target;
  if (t.kind === 'scene-background') return false;
  return t.elementId === elementId;
}

function ElementBindings({
  bindings,
  nameOf,
}: {
  bindings: readonly { b: FieldBinding; idx: number }[];
  nameOf: (id: string) => string;
}): JSX.Element {
  if (bindings.length === 0) {
    return <p className={s.empty}>no bindings target this element</p>;
  }
  return (
    <div className={s.bindList}>
      {bindings.map(({ b, idx }) => (
        <div key={idx} className={s.bindRow}>
          <span style={{ color: colors.text, fontSize: '0.8rem' }}>
            <strong>{b.fieldId}</strong> → {describeBinding(b, nameOf)}
          </span>
          <Control
            variant="danger"
            size="sm"
            title="Unbind (keeps the field)"
            aria-label="Unbind"
            onClick={() => designerStore.removeBindingAt(idx)}
          >
            ×
          </Control>
        </div>
      ))}
    </div>
  );
}

/**
 * Total element count across every layer, recursing into containers.
 * The Scene inspector displays this as "elements" because the operator
 * thinks in terms of shapes/text on the canvas, not in terms of the
 * logical layer grouping the schema uses underneath.
 */
function countElements(scene: Scene): number {
  let n = 0;
  function walk(
    children: readonly { type: string; children?: readonly { type: string }[] }[],
  ): void {
    for (const child of children) {
      n += 1;
      if (child.type === 'container' && Array.isArray(child.children)) {
        walk(child.children as readonly { type: string; children?: readonly { type: string }[] }[]);
      }
    }
  }
  for (const layer of scene.layers) {
    walk(layer.children as readonly { type: string; children?: readonly { type: string }[] }[]);
  }
  return n;
}

function NameRow({ name }: { name: string }): JSX.Element {
  return (
    <div className={s.row}>
      <span className={s.label}>name</span>
      <input
        style={{
          background: colors.panelMuted,
          color: colors.text,
          border: `1px solid ${colors.border}`,
          borderRadius: '0.18rem',
          padding: '0.1rem 0.35rem',
          fontSize: '0.72rem',
          width: '100%',
          boxSizing: 'border-box',
        }}
        type="text"
        defaultValue={name}
        onBlur={(e) => {
          const next = e.target.value.trim();
          if (next.length > 0 && next !== name) {
            designerStore.updateScene({ name: next });
          } else if (next.length === 0) {
            // Snap back to the previous value rather than commit an
            // empty name — the schema requires at least one char.
            e.target.value = name;
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'Escape') {
            (e.target as HTMLInputElement).value = name;
            (e.target as HTMLInputElement).blur();
          }
        }}
        key={`scene-name-${name}`}
        aria-label="Scene name"
      />
    </div>
  );
}

function DurationRow({ scene }: { scene: Scene }): JSX.Element {
  const duration = scene.frameRange.out - scene.frameRange.in;
  const seconds = duration / scene.frameRate;
  return (
    <div className={s.row}>
      <span className={s.label}>duration</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
        <RealtimeNumberInput
          style={{
            background: colors.panelMuted,
            color: colors.text,
            border: `1px solid ${colors.border}`,
            borderRadius: '0.18rem',
            padding: '0.1rem 0.35rem',
            fontSize: '0.72rem',
            width: 70,
            fontVariantNumeric: 'tabular-nums',
            boxSizing: 'border-box',
          }}
          min={1}
          step={1}
          value={duration}
          onCommit={(n) => {
            if (n >= 1) designerStore.setSceneDurationFrames(Math.round(n));
          }}
          ariaLabel="Scene duration in frames"
        />
        <span style={{ color: colors.textMuted, fontSize: '0.66rem' }}>
          frames · {seconds.toFixed(2)}s
        </span>
      </div>
    </div>
  );
}

/** Editable composition size (width × height). Routes to the active document. */
function SizeRow({ scene }: { scene: Scene }): JSX.Element {
  return (
    <VectorField
      label="size"
      style={{ gridTemplateColumns: '90px 1fr' }}
      axes={[
        {
          icon: 'W',
          ariaLabel: 'Composition width',
          min: 1,
          step: 1,
          value: scene.resolution.width,
          onCommit: (n) => {
            if (n >= 1)
              designerStore.updateScene({
                resolution: { width: Math.round(n), height: scene.resolution.height },
              });
          },
        },
        {
          icon: 'H',
          ariaLabel: 'Composition height',
          min: 1,
          step: 1,
          value: scene.resolution.height,
          onCommit: (n) => {
            if (n >= 1)
              designerStore.updateScene({
                resolution: { width: scene.resolution.width, height: Math.round(n) },
              });
          },
        },
      ]}
    />
  );
}

/**
 * D-026 — frame rate is a single PROJECT-level setting (`Scene.frameRate`) shared
 * by every composition (one CasparCG channel fps), so the inspector shows it
 * READ-ONLY here. It is set once for the project, not per composition.
 */
function FrameRateRow({ scene }: { scene: Scene }): JSX.Element {
  return (
    <div className={s.row}>
      <span className={s.label}>frame rate</span>
      <span className={s.value} aria-label="Project frame rate (read-only)">
        {scene.frameRate} fps
      </span>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className={s.row}>
      <span className={s.label}>{label}</span>
      <span className={s.value}>{value}</span>
    </div>
  );
}

function findSelected(scene: Scene, selection: ReadonlySet<string>): Element | null {
  if (selection.size !== 1) return null;
  for (const layer of scene.layers) {
    for (const el of layer.children) {
      if (selection.has(el.id)) return el;
    }
  }
  return null;
}
