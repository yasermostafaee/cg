import { useEffect, useRef, type CSSProperties } from 'react';
import { writeDigitsIntoEditable } from '@cg/gesture';
import { autoTextAnchorFraction, type TextElement } from '@cg/shared-schema';
import { detectDirection, writeFieldDigits, ZWNJ } from '@cg/text-shaping';
import { keyboardLanguage } from '../../keyboardLanguage.js';
import { typedTextDigits } from '../../state/slices/fields.js';
import { designerStore, useDesignerSelector } from '../../state/store.js';
import * as s from './TextEditor.css.js';

interface Props {
  element: TextElement;
  scale: number;
  onCommit: () => void;
}

/**
 * Inline text editor overlaid on the canvas — the operator double-clicks
 * a text element to enter edit mode; this component takes focus, renders
 * a contenteditable div in the same position, and commits on blur or
 * Escape.
 *
 * RTL behavior (Phase 4 §5 / Phase 6 §13):
 *   - `dir="rtl"` when the element's `direction` is `'rtl'` OR when
 *     `direction === 'auto'` and the text scans RTL via
 *     `@cg/text-shaping/detectDirection`. The caret then moves
 *     right-to-left and Backspace deletes the rightmost code point.
 *   - **Shift+Space** inserts ZWNJ (U+200C) at the caret. Persian
 *     keyboards typically bind this to Shift+Space; the operator
 *     guide notes it.
 *
 * Stylistic note: we intentionally use a system-rendered native
 * contenteditable rather than a custom caret. Browser caret handling
 * is the closest thing to the production CEF's behavior (Phase 4 §5),
 * so what the operator sees here is what they'll see on air.
 */
export function TextEditor({ element, scale, onCommit }: Props): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const { transform, font, color, align, direction } = element;
  // TEXT-DIGITS-01 — what is edited looks like what goes on air: the text in its Digits choice (a
  // bound element's field's, else its own), each typed digit written in it, the caret kept.
  const digits = useDesignerSelector((st) => typedTextDigits(st.scene, element));
  const shownText = writeFieldDigits(element.text, digits);
  // Caret direction follows auto-detected RTL content so backspace
  // deletes the rightmost code point in Persian — but this is *not*
  // the same as the container direction the on-air runtime uses,
  // which only flips to RTL when the element explicitly opts in.
  const effectiveDir =
    direction === 'auto' ? (detectDirection(element.text) === 'rtl' ? 'rtl' : 'ltr') : direction;
  // Alignment must match what the operator sees on the canvas, where
  // the runtime treats `direction: 'auto'` as LTR for container
  // purposes. Resolving start/end to explicit left/right against the
  // runtime's effective direction keeps the editor's layout in sync —
  // otherwise an end-aligned Persian element appeared right on the
  // canvas and left in the inline editor.
  const runtimeDir: 'ltr' | 'rtl' = direction === 'rtl' ? 'rtl' : 'ltr';
  const resolvedTextAlign: 'left' | 'right' | 'center' | 'justify' =
    align === 'start'
      ? runtimeDir === 'rtl'
        ? 'right'
        : 'left'
      : align === 'end'
        ? runtimeDir === 'rtl'
          ? 'left'
          : 'right'
        : align;

  // Mount/focus the editor + select every character so an immediate
  // keystroke replaces the existing label outright (the operator
  // usually double-clicks a placeholder to overwrite it, not to
  // append).
  useEffect(() => {
    const node = ref.current;
    if (node === null) return;
    node.focus();
    const range = document.createRange();
    range.selectNodeContents(node);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, []);

  function commitText(): void {
    const next = ref.current?.innerText ?? '';
    // Opened and closed with no edit is no edit, even when the stored text's digits differ from the
    // choice it is shown (and drawn) in.
    if (next !== element.text && next !== shownText) {
      // setElementText also syncs a Data-key field's default so a bound
      // element's edit shows on the canvas instead of snapping back.
      designerStore.setElementText(element.id, next);
    }
    onCommit();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      onCommit();
      return;
    }
    if (e.shiftKey && e.key === ' ') {
      e.preventDefault();
      insertZwnjAtCaret();
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      commitText();
    }
  }

  const scaleX = transform.scale.x * scale;
  const scaleY = transform.scale.y * scale;
  const auto = element.fitMode === 'autosize';
  const offset = auto ? 0 : (element.textOffsetY ?? 0);
  const boxStyle: CSSProperties = auto
    ? autoEditorBox(element, scale)
    : {
        left: transform.position.x * scale,
        top: transform.position.y * scale,
        width: transform.size.w * scaleX,
        height: transform.size.h * scaleY,
        transform:
          transform.rotation === 0 ? undefined : `rotate(${String(transform.rotation)}deg)`,
      };
  const textStyle: CSSProperties = {
    color,
    // Mirror @cg/template-runtime's fallback stack so Persian glyphs use the same face.
    fontFamily: `${font.family}, Vazirmatn, "Noto Sans Arabic", "Segoe UI", system-ui, -apple-system, "Noto Sans", sans-serif`,
    fontWeight: font.weight,
    fontStyle: font.style,
    fontSize: font.size * scale,
    lineHeight: font.lineHeight,
    letterSpacing: font.letterSpacing,
    textAlign: resolvedTextAlign,
  };

  const editable = (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      onBlur={commitText}
      onKeyDown={onKeyDown}
      onInput={(e) => {
        if (ref.current !== null) {
          writeDigitsIntoEditable(ref.current, e.nativeEvent, digits, keyboardLanguage);
        }
      }}
      dir={effectiveDir}
      className={offset === 0 ? s.editor : s.offsetContent}
      style={
        offset === 0
          ? { ...textStyle, ...boxStyle }
          : {
              ...textStyle,
              top: offset * scaleY,
              whiteSpace: element.wrap === false ? 'nowrap' : undefined,
            }
      }
    >
      {shownText}
    </div>
  );
  if (auto) {
    // Keep shaping in scene pixels, then zoom the result like the preview iframe.
    // Scaling the font first introduces cumulative width errors on long lines.
    return (
      <div
        style={{
          position: 'absolute',
          left: transform.position.x * scale,
          top: transform.position.y * scale,
          transform: `scale(${String(scale)})`,
          transformOrigin: '0 0',
        }}
      >
        {editable}
      </div>
    );
  }
  if (offset === 0) return editable;

  const padding = element.padding;
  return (
    <div
      className={s.editor}
      style={{
        ...boxStyle,
        display: 'flex',
        flexDirection: 'column',
        justifyContent:
          element.verticalAlign === 'middle'
            ? 'center'
            : element.verticalAlign === 'bottom'
              ? 'flex-end'
              : 'flex-start',
        paddingTop: (typeof padding === 'number' ? padding : (padding?.top ?? 0)) * scaleY,
        paddingRight: (typeof padding === 'number' ? padding : (padding?.right ?? 0)) * scaleX,
        paddingBottom: (typeof padding === 'number' ? padding : (padding?.bottom ?? 0)) * scaleY,
        paddingLeft: (typeof padding === 'number' ? padding : (padding?.left ?? 0)) * scaleX,
      }}
    >
      {editable}
    </div>
  );
}

// B-488 — mirror the runtime's intrinsic sizing on the editable node itself.
// Percent translations follow every browser edit without replacing the caret,
// measuring the previous text or writing a new scene on each keystroke.
function autoEditorBox(element: TextElement, zoom: number): CSSProperties {
  const { font, transform, padding, stroke } = element;
  const { anchor, rotation, scale, skew } = transform;
  const pin = autoTextAnchorFraction(element);
  const parts = [
    `translateX(${String(-100 * pin)}%)`,
    `scale(${String(scale.x)}, ${String(scale.y)})`,
    `rotate(${String(rotation)}deg)`,
  ];
  if (skew) parts.push(`skew(${String(skew.x)}deg, ${String(skew.y)}deg)`);
  return {
    left: 0,
    top: 0,
    width: 'max-content',
    height: 'max-content',
    minWidth: font.size * 0.5,
    minHeight: font.size * font.lineHeight,
    whiteSpace: 'pre',
    wordWrap: 'normal',
    fontSize: font.size,
    letterSpacing: `${String(font.letterSpacing)}em`,
    padding:
      typeof padding === 'object'
        ? [padding.top, padding.right, padding.bottom, padding.left]
            .map((n) => `${String(n)}px`)
            .join(' ')
        : padding,
    border: stroke ? `${String(stroke.width)}px solid transparent` : undefined,
    transform: parts.join(' '),
    transformOrigin: `${String(anchor.x * 100)}% ${String(anchor.y * 100)}%`,
    outlineWidth: 2 / zoom,
  };
}

function insertZwnjAtCaret(): void {
  const sel = window.getSelection();
  if (sel === null || sel.rangeCount === 0) return;
  const range = sel.getRangeAt(0);
  range.deleteContents();
  const node = document.createTextNode(ZWNJ);
  range.insertNode(node);
  // Move caret after the inserted ZWNJ.
  range.setStartAfter(node);
  range.setEndAfter(node);
  sel.removeAllRanges();
  sel.addRange(range);
}
