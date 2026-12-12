import { useState } from 'react';
import {
  autoTextAnchorFraction,
  elementDigitsOf,
  FieldDigitsSchema,
  type AnimatableProperty,
  type Element,
  type TextElement,
} from '@cg/shared-schema';
import { designerStore, useDesignerSelector } from '../../state/store.js';
import { elementDataField } from '../../state/slices/fields.js';
import { DigitsField } from './DigitsField.js';
import { effectiveColorAt, effectiveNumberAt } from '../timeline/keyframe-helpers.js';
import { KeyframeDot } from './keyframe-diamond.js';
import { isAutoSizedText } from './field-registry.js';
import { applyFillModeChange } from './fill-commit.js';
import {
  hasSizeKeyframes,
  setAutoTextAnchor,
  switchTextToAutoSize,
  switchTextToFixedSize,
} from './sizing-commit.js';
import { SizingAutoConfirmModal } from './SizingAutoConfirmModal.js';
import { CollapseSection } from './CollapseSection.js';
import { FillField } from './FillPopover.js';
import { FontFamilySelect } from './FontFamilySelect.js';
import { AlignButtonGroup, H_ALIGN_OPTIONS, V_ALIGN_OPTIONS } from './AlignButtonGroup.js';
import { RealtimeNumberInput, SelectField } from './controls.js';
import { InfoTip } from './InfoTip.js';
import { TextSettingsButton } from './TextSettingsPopover.js';
import { TextVerticalOffsetField } from './TextVerticalOffsetField.js';
import { cx } from '../../cx.js';
import { Button } from '../../ui/Button.js';
import * as s from './TextStyleSection.css.js';

/**
 * D-010-pic-5 — the Text section in the right Inspector. Custom layout
 * (not built from the generic NumberField / ColorField primitives)
 * because the reference uses dedicated widgets:
 *
 *   Sizing                [ Auto | Fixed ]
 *   Shrink to Fit         [ Yes  | No    ]   (TEXT-FIT-01 — a fixed box only)
 *   Overflow              [ Clip | Ellipsis ] (while shrinking)
 *   Text Wrap             [ Yes  | No    ]
 *   Text Color    █ 000000 ◇
 *   Background    ⣿ FFFFFF ◇
 *   [ Arial ▾ ]
 *   tT 72                 ◇
 *   ↕ 1.2  ◇ | VA 0       ◇
 *   [⫷][☰][⫸]   [▭][▭][▭]   ⚙
 *
 * D-051 — the keyframe diamond on each row comes from the shared `KeyframeDot`,
 * which renders iff the central field registry marks the property keyframe-able for
 * this element: text colour / background (solid only), font size, line height, and
 * letter spacing get a diamond; font-family and the alignment groups never do.
 */

interface Props {
  element: TextElement;
  currentFrame?: number;
  selectedKeyframe?: { elementId: string; property: AnimatableProperty; frame: number } | null;
}

export function TextStyleSection({
  element,
  currentFrame = 0,
  selectedKeyframe = null,
}: Props): JSX.Element {
  const id = element.id;
  const dataBound = useDesignerSelector(
    (st) => st.scene !== null && elementDataField(st.scene, id) !== undefined,
  );
  // TEXT-FIT-01 — shrink-to-fit keeps the authored box, so it is a FIXED box (it read as Auto).
  const sizingValue = isAutoSizedText(element) ? 'auto' : 'fixed';
  const shrinking = element.fitMode === 'shrink-to-fit';
  // D-046 — guard the switch TO auto when the element has size keyframes (they
  // become content-driven, so they're removed on confirm). No modal otherwise.
  const [confirmAuto, setConfirmAuto] = useState(false);
  const onSizingChange = (v: string): void => {
    if (v === 'fixed') {
      // A shrink-to-fit box is already fixed: pressing Fixed must not switch the shrink off.
      if (shrinking) return;
      // D-046 §E — commit the current measured hug size once (no snap-back).
      switchTextToFixedSize(element);
      return;
    }
    if (sizingValue === 'auto') return; // already auto — no-op
    if (hasSizeKeyframes(element)) setConfirmAuto(true);
    else switchTextToAutoSize([id]);
  };
  // Auto honours explicit newlines only. Preserve the author's Fixed preference.
  const wrapValue = sizingValue === 'auto' || element.wrap === false ? 'no' : 'yes';
  const verticalAlign = element.verticalAlign ?? 'top';
  // Evaluated-at-playhead values so animated text fields reflect the canvas and a
  // colour edit's result shows immediately (B-005/B-006).
  const textColor = effectiveColorAt(element, 'text.color', currentFrame, element.color);
  const bgColor = effectiveColorAt(
    element,
    'backgroundColor',
    currentFrame,
    element.backgroundColor ?? '#FFFFFF00',
  );
  const fontSize = effectiveNumberAt(element, 'font.size', currentFrame, element.font.size);
  const lineHeight = effectiveNumberAt(
    element,
    'font.lineHeight',
    currentFrame,
    element.font.lineHeight,
  );
  const letterSpacing = effectiveNumberAt(
    element,
    'font.letterSpacing',
    currentFrame,
    element.font.letterSpacing,
  );

  return (
    <>
      <CollapseSection title="Text" defaultExpanded>
        <div className={s.body}>
          {/* Sizing */}
          <div className={s.labeledRow}>
            <span className={s.label}>Sizing</span>
            <TogglePair
              value={sizingValue}
              options={[
                { value: 'auto', label: 'Auto' },
                { value: 'fixed', label: 'Fixed' },
              ]}
              onChange={onSizingChange}
            />
          </div>

          {sizingValue === 'auto' && (
            <div className={s.labeledRow}>
              <span className={s.label}>Keep fixed</span>
              <SelectField
                bare
                label="Keep fixed"
                value={
                  element.autoSizeAnchor ??
                  (autoTextAnchorFraction(element) === 1 ? 'right' : 'left')
                }
                options={['left', 'center', 'right'] as const}
                labels={['Left', 'Centre', 'Right']}
                onCommit={(anchor) => setAutoTextAnchor(element, anchor)}
                trailing={
                  <InfoTip title="Auto text anchor">
                    <p>Choose which part of the text box stays at X when the text changes.</p>
                    <p>
                      Left grows to the right. Centre grows equally on both sides. Right grows to
                      the left.
                    </p>
                  </InfoTip>
                }
              />
            </div>
          )}

          {/* 🔴 `TEXT-FIT-01` (`B-147`, owner Q8 (b)) — SHRINK TO FIT, the one spelling
              (`fitMode: 'shrink-to-fit'`). It replaces the interim "not available" fact: the page now
              shrinks the rendered text until it fits the box, down to half its size. Offered on a
              FIXED box only — an Auto box grows to its text, so nothing could overflow it. */}
          {sizingValue === 'fixed' && (
            <div className={s.labeledRow}>
              <span className={s.label}>Shrink to Fit</span>
              <TogglePair
                value={shrinking ? 'yes' : 'no'}
                options={[
                  { value: 'yes', label: 'Yes' },
                  { value: 'no', label: 'No' },
                ]}
                onChange={(v) =>
                  designerStore.updateElement(id, {
                    fitMode: v === 'yes' ? 'shrink-to-fit' : 'fixed',
                  } as Partial<Element>)
                }
              />
            </div>
          )}
          {/* TEXT-FIT-01 — what a text still too long at half size does. Read only while shrinking. */}
          {shrinking && (
            <div className={s.labeledRow}>
              <span className={s.label}>Overflow</span>
              <TogglePair
                value={element.overflow === 'ellipsis' ? 'ellipsis' : 'clip'}
                options={[
                  { value: 'clip', label: 'Clip' },
                  { value: 'ellipsis', label: 'Ellipsis' },
                ]}
                onChange={(v) =>
                  designerStore.updateElement(id, { overflow: v } as Partial<Element>)
                }
              />
            </div>
          )}

          {/* Text Wrap */}
          <div className={s.labeledRow}>
            <span className={s.label}>Text Wrap</span>
            <TogglePair
              value={wrapValue}
              disabled={sizingValue === 'auto'}
              options={[
                { value: 'yes', label: 'Yes' },
                { value: 'no', label: 'No' },
              ]}
              onChange={(v) =>
                designerStore.updateElement(id, {
                  wrap: v === 'yes',
                } as unknown as Partial<Element>)
              }
            />
          </div>

          {/* Text Color — solid or gradient (gradient renders via background-clip). */}
          <FillField
            label="Text Color"
            labelWidth={90}
            value={element.colorFill ?? { kind: 'solid', color: textColor }}
            onChange={(f) => {
              if (f.kind === 'solid') {
                designerStore.updateElement(id, {
                  colorFill: undefined,
                } as unknown as Partial<Element>);
                designerStore.commitAnimatable(id, 'text.color', f.color);
              } else {
                // B-014 — gradient text colour isn't keyframe-able; drop the orphaned
                // text.color track in the same undo step.
                applyFillModeChange(element, 'text.color', {
                  colorFill: f,
                } as unknown as Partial<Element>);
              }
            }}
            trailing={KeyframeDot(element, 'text.color', currentFrame, selectedKeyframe)}
          />

          {/* Background — solid or gradient text-box background. */}
          <FillField
            label="Background"
            labelWidth={90}
            value={element.backgroundFill ?? { kind: 'solid', color: bgColor }}
            onChange={(f) => {
              if (f.kind === 'solid') {
                designerStore.updateElement(id, {
                  backgroundFill: undefined,
                } as unknown as Partial<Element>);
                designerStore.commitAnimatable(id, 'backgroundColor', f.color);
              } else {
                // B-014 — gradient background isn't keyframe-able; drop the orphaned
                // backgroundColor track in the same undo step.
                applyFillModeChange(element, 'backgroundColor', {
                  backgroundFill: f,
                } as unknown as Partial<Element>);
              }
            }}
            trailing={KeyframeDot(element, 'backgroundColor', currentFrame, selectedKeyframe)}
          />

          {/* Font family dropdown (shared with the Ticker inspector) */}
          <FontFamilySelect
            className={s.fontSelect}
            value={element.font.family}
            onCommit={(family) =>
              designerStore.updateElement(id, {
                font: { ...element.font, family },
              } as Partial<Element>)
            }
          />

          {/* D-048 — font-weight moved into the "More text options" popover (with font
            style), replacing the D-044 inline control. See TextSettingsButton below. */}

          {/* Font size (full-width chip with tT icon) */}
          <div className="cg-field">
            <span className={s.chipIcon} aria-hidden>
              tT
            </span>
            <RealtimeNumberInput
              className={s.chipInput}
              value={fontSize}
              step={1}
              min={1}
              onCommit={(n) => {
                if (n > 0) designerStore.commitAnimatable(id, 'font.size', n);
              }}
              ariaLabel="Font size"
            />
            {KeyframeDot(element, 'font.size', currentFrame, selectedKeyframe)}
          </div>

          {/* Line height + Letter spacing side-by-side */}
          <div className={s.pairRow}>
            <div className="cg-field">
              <span className={s.chipIcon} aria-hidden title="Line height">
                ↕
              </span>
              <RealtimeNumberInput
                className={s.chipInput}
                value={lineHeight}
                step={0.05}
                min={0.1}
                onCommit={(n) => {
                  if (n > 0) designerStore.commitAnimatable(id, 'font.lineHeight', n);
                }}
                ariaLabel="Line height"
              />
              {KeyframeDot(element, 'font.lineHeight', currentFrame, selectedKeyframe)}
            </div>
            <div className="cg-field">
              <span className={s.chipIcon} aria-hidden title="Letter spacing">
                VA
              </span>
              <RealtimeNumberInput
                className={s.chipInput}
                value={letterSpacing}
                step={0.01}
                onCommit={(n) => designerStore.commitAnimatable(id, 'font.letterSpacing', n)}
                ariaLabel="Letter spacing"
              />
              {KeyframeDot(element, 'font.letterSpacing', currentFrame, selectedKeyframe)}
            </div>
          </div>

          {/* Alignment row — D-045: the shared AlignButtonGroup (this group is the model the
            ticker / clock / sequence inspectors now reuse). 'justify' stays schema-only and
            is never exposed here. Both groups are non-keyframable (updateElement, no diamond). */}
          <div className={s.alignmentRow}>
            <AlignButtonGroup
              ariaLabel="Horizontal alignment"
              current={element.align}
              options={H_ALIGN_OPTIONS}
              onChange={(align) => designerStore.updateElement(id, { align } as Partial<Element>)}
            />
            <AlignButtonGroup
              ariaLabel="Vertical alignment"
              current={verticalAlign}
              options={V_ALIGN_OPTIONS}
              // D-060 §D — vertical-align has no slack when the box hugs content, so it is
              // disabled (shown, inert) while sizing is Auto; horizontal stays enabled (it
              // positions shorter lines in a multi-line box). The stored value is untouched.
              disabled={sizingValue === 'auto'}
              onChange={(v) =>
                designerStore.updateElement(id, { verticalAlign: v } as unknown as Partial<Element>)
              }
            />
            <span className={s.alignSpacer} />
            <TextSettingsButton element={element} />
          </div>
          <TextVerticalOffsetField element={element} />
        </div>
        {/* TEXT-DIGITS-01 — the one Digits control, for the text typed INTO this element. While a
            Data key binds it the text is the field's value, so the field's own control (Dynamic /
            Data) is the one shown: one control per element or field. */}
        {!dataBound && (
          <DigitsField
            value={elementDigitsOf(element)}
            options={FieldDigitsSchema.options}
            onCommit={(digits) => designerStore.updateElement(id, { digits } as Partial<Element>)}
          />
        )}
      </CollapseSection>
      {confirmAuto && (
        <SizingAutoConfirmModal
          count={1}
          onConfirm={() => {
            switchTextToAutoSize([id]);
            setConfirmAuto(false);
          }}
          onCancel={() => setConfirmAuto(false)}
        />
      )}
    </>
  );
}

// ────────────────────────────────────────────────────────────────────────
//                          Sub-components
// ────────────────────────────────────────────────────────────────────────

export function TogglePair<T extends string>({
  value,
  options,
  onChange,
  disabled = false,
}: {
  value: T;
  disabled?: boolean;
  options: readonly [{ value: T; label: string }, { value: T; label: string }];
  onChange: (v: T) => void;
}): JSX.Element {
  return (
    <div className={s.toggle} role="group">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Button
            key={opt.value}
            variant="bare"
            className={cx(s.toggleOption, active && s.toggleOptionActive)}
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
          >
            {opt.label}
          </Button>
        );
      })}
    </div>
  );
}
