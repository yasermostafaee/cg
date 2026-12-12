import { useUiText } from '../../i18n/locale.js';
import { Fragment, useId, useRef, useState, type ReactNode } from 'react';
import { GripVertical, Plus, TableProperties, X } from 'lucide-react';
import {
  fieldOperatorEditable,
  fieldDigitsOf,
  numberFieldAllowedValues,
  numberFieldValueLabel,
  numberFieldValueError,
  type DynamicField,
  type FieldValue,
  type ListItem,
  type ListItemField,
} from '@cg/shared-schema';
import { writeFieldDigits } from '@cg/text-shaping';
import { colors } from '../../theme.js';
import { uuid } from '../../lib/uuid.js';
import { AutoGrowTextarea } from '../../ui/AutoGrowTextarea.js';
import { Checkbox } from '../../ui/Checkbox.js';
import { ColorInput } from '../../ui/ColorInput.js';
import { writeFieldText } from '../../ui/fieldDigitsInput.js';
import { Button } from '../../ui/Button.js';
import { Icon } from '../../ui/Icon.js';
import { NumericInput } from '../../ui/NumericInput.js';
import { SelectInput } from '../../ui/SelectInput.js';
import { TextInput } from '../../ui/TextInput.js';
import { Modal, ModalAction } from '../../ui/Modal.js';
import { CountdownTargetField } from './CountdownTargetField.js';
import { ImageFieldControl } from './ImageFieldControl.js';
import {
  addItem,
  dropTargetIndex,
  itemText,
  moveItem,
  removeItem,
  setItemText,
  toListItems,
  type DropEdge,
} from './listField.js';

/**
 * R-003 — the operator Inspector's editor for a `list` (array) dynamic field.
 * Ordinary list edits STAGE immediately through `onStage` as the whole
 * `ListItem[]`. Structured Repeater rows are the deliberate exception: their
 * roomy modal owns a temporary copy and transfers it to the Inspector draft only
 * on Apply. Close, ×, Escape and backdrop dismissal therefore discard that modal
 * copy without changing the Inspector or the on-air value.
 *
 * Item text is an auto-growing `<textarea>` so multi-line item text (newlines)
 * survives display AND apply (B-040); Enter inserts a newline — it never
 * commits or submits.
 *
 * THE LAYOUT — ONE ITEM IS ONE ROW: a single control cluster, then its text.
 *
 * This supersedes the previous arrangement, whose reasoning is kept because half of
 * it is still load-bearing. The controls once sat BESIDE the textarea and took their
 * width from it: inside a 320px Inspector that left the text about 80px, in which
 * Persian broke mid-word across three lines. The answer then was to give the controls
 * their OWN LINE beneath the text — which fixed the narrow case and created the wide
 * one. That line was full-width with a `flex: 1` spacer in it, so at FULLSCREEN the
 * reorder arrows and the delete button ended up roughly 1800px apart: five controls
 * acting on one item, scattered across a monitor, below the thing they act on.
 *
 * Both failures are the same failure — the controls sizing themselves from the row
 * instead of from THEMSELVES. A fixed-size cluster that neither grows nor shrinks,
 * with the text taking whatever is left, is right at BOTH widths, and the row wraps
 * as a whole when even that will not fit. The width was never the problem.
 *
 * THE DURABLE RULE: the five controls that act on one item stay together as ONE
 * cluster, always. Wrapping onto its own line is fine; SPLITTING is not. See
 * `.cg-list-item` in `controls.css`, which also explains the `order: -1` that keeps
 * the textarea first in the DOM (tab order) while the cluster leads on screen.
 *
 * THE CONTROLS ARE `icon`, NOT `verb` — a correction, and the reason is worth keeping.
 * They were `verb` first, which carries `width: 100%` because a row verb fills a
 * table column the sticky header sized. In this flex row that made three buttons each
 * ask for the full width and come out STRETCHED (the owner's report). `icon` is the
 * same neutral look with a small FIXED square and `flex: 0 0 auto`, so it neither
 * grows nor shrinks: the text reflows around them, the controls never resize. That
 * fixed-size-plus-reflow split is what makes the row responsive rather than fragile.
 *
 * A DISABLED MINI STAYS IN PLACE. `↑` on the first item and `↓` on the last render
 * inert rather than absent: a control that vanishes changes the cluster's width, so
 * the first, middle and last rows would each align differently — reflow between rows
 * being its own kind of mess. `--icon:disabled` keeps a visible boundary for the same
 * reason (see `controls.css`).
 *
 * REORDERING IS THE HANDLE ALONE NOW, AND THE HANDLE GREW A KEYBOARD.
 *
 * Owner: «آیکونهای بالا و پایین برای اینپوتها بهتره مخفی بشن با وجود آیکون درگ
 * اونها دیگه نیاز نیستن و فقط فضا اشغال کردن» — with a drag handle the ↑/↓ pair
 * is redundant and only costs space. True of a POINTER, and the previous design
 * said the opposite for a reason that had to be dealt with rather than dropped:
 * drag is unreachable by keyboard, so the buttons were the complete path and the
 * handle was deliberately `aria-hidden` + `tabIndex={-1}` — announcing a control a
 * screen-reader user cannot operate is worse than silence.
 *
 * Deleting the buttons and leaving that handle would have removed the only
 * keyboard route to reordering. So the handle became a real focusable BUTTON with
 * an accessible name, and ↑/↓ move the item while it holds focus. One control,
 * both input methods, and the row gets its space back.
 *
 * `e.key` for the arrows, not `e.code`: Arrow keys are layout-stable, which is the
 * documented exception to this repo's physical-key rule. `preventDefault` because
 * an un-handled arrow scrolls the panel out from under the operator mid-reorder.
 */
/* Spacing from the scale (`--r-space-*`): item→item is one step up from the gaps
   INSIDE an item's cluster, which is what makes each row read as one object. */
const styles = {
  list: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 'var(--r-space-2)',
    minWidth: 0,
  },
  empty: { color: colors.textMuted, fontSize: 'var(--r-text-sm)', margin: 0 },
  /*
   * THE FIELD'S FOOTER — "Add item" and "From file…" on ONE row, per the mock.
   *
   * They are the field's two SOURCES of content (type one, or point at a file), so
   * they belong side by side; stacked, the from-file affordance read as a separate
   * thing that had drifted below the list. `flex-wrap` because that control grows a
   * whole block once a file is attached (name, Reload, detach, split options) and
   * must be allowed to take its own line then.
   */
  addWrap: { marginTop: 'var(--r-space-1)' },
  pictures: { margin: 0, paddingInlineStart: 'var(--r-space-4)', fontSize: 'var(--r-text-sm)' },
  summary: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 'var(--r-space-2)',
    border: `1px solid ${colors.border}`,
    borderRadius: 'var(--r-radius-md)',
    padding: 'var(--r-space-3)',
  },
  summaryRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--r-space-2)',
    flexWrap: 'wrap' as const,
  },
  summaryText: { margin: 0, color: colors.textMuted, fontSize: 'var(--r-text-sm)' },
} as const;

function newStructuredItem(id: string, fields: readonly ListItemField[]): ListItem {
  const item: Record<string, unknown> = { id };
  for (const field of fields) {
    if (field.type === 'image') {
      if (field.defaultAssetId !== undefined) item[field.id] = { assetId: field.defaultAssetId };
    } else {
      item[field.id] = field.default;
    }
  }
  return item as ListItem;
}

function StructuredRowEditor({
  fieldId,
  row,
  rowNumber,
  fields,
  templateId,
  channel,
  modalForm,
  onChange,
}: {
  fieldId: string;
  row: ListItem;
  rowNumber: string;
  fields: readonly ListItemField[];
  templateId?: string | undefined;
  channel?: number | undefined;
  modalForm: boolean;
  onChange: (key: string, value: unknown) => void;
}): JSX.Element {
  const localizeUi = useUiText();
  const id = useId();
  return (
    <div className="cg-list-item__structured">
      {fields.map((field) => {
        const value = row[field.id];
        const label = field.label.trim() === '' ? field.id : field.label;
        const editable = fieldOperatorEditable(field);
        const ariaLabel = `${fieldId} item ${rowNumber} ${label}`;
        const cellClass = modalForm ? 'cg-form-field cg-list-cell' : 'cg-list-cell';
        const heading = (
          <span title={field.id}>
            {label}
            {!editable && <small className="cg-list-cell__lock"> {localizeUi('· locked')}</small>}
          </span>
        );
        if (field.type === 'text' && field.countdown !== undefined) {
          // Done edits this cell of the rows dialog's draft. Only Apply stages the whole list.
          return (
            <div key={field.id} className={cellClass} role="group" aria-label={ariaLabel}>
              {heading}
              <CountdownTargetField
                compact
                disabled={!editable}
                field={field}
                countdown={field.countdown}
                fieldId={ariaLabel}
                value={typeof value === 'string' ? value : ''}
                dirty={false}
                onStage={(next) => {
                  if (editable && typeof next === 'string') onChange(field.id, next);
                }}
              />
            </div>
          );
        }
        const allowedNumberValues =
          field.type === 'number' ? numberFieldAllowedValues(field) : undefined;
        const selectId =
          field.type === 'select' || allowedNumberValues !== undefined
            ? `${id}-${field.id}`
            : undefined;
        const colorControl =
          field.type === 'color' ? (
            <ColorInput
              {...(modalForm
                ? { appearance: 'swatch' as const }
                : { className: 'cg-list-cell__color' })}
              value={typeof value === 'string' ? value : field.default}
              aria-label={ariaLabel}
              disabled={!editable}
              onChange={(next) => onChange(field.id, next)}
            />
          ) : null;
        return (
          <label key={field.id} className={cellClass} htmlFor={selectId}>
            {heading}
            {field.type === 'boolean' ? (
              <Checkbox
                checked={value === true}
                aria-label={ariaLabel}
                disabled={!editable}
                onChange={(next) => onChange(field.id, next)}
              />
            ) : field.type === 'select' ? (
              <SelectInput
                id={selectId}
                value={typeof value === 'string' ? value : field.default}
                aria-label={ariaLabel}
                disabled={!editable}
                onChange={(event) => onChange(field.id, event.currentTarget.value)}
              >
                {field.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </SelectInput>
            ) : field.type === 'multiline' ? (
              <AutoGrowTextarea
                dir="auto"
                value={typeof value === 'string' ? value : ''}
                aria-label={ariaLabel}
                disabled={!editable}
                onChange={(event) => onChange(field.id, event.currentTarget.value)}
              />
            ) : field.type === 'number' && allowedNumberValues !== undefined ? (
              <SelectInput
                id={selectId}
                value={String(
                  typeof value === 'number' && allowedNumberValues.includes(value)
                    ? value
                    : (allowedNumberValues[0] ?? field.default),
                )}
                aria-label={ariaLabel}
                disabled={!editable}
                onChange={(event) => onChange(field.id, Number(event.currentTarget.value))}
              >
                {allowedNumberValues.map((choice) => (
                  <option key={choice} value={choice}>
                    {numberFieldValueLabel(field, choice)}
                  </option>
                ))}
              </SelectInput>
            ) : field.type === 'number' ? (
              <NumericInput
                className="cg-field"
                value={String(typeof value === 'number' ? value : field.default)}
                min={field.min}
                max={field.max}
                step={field.step ?? 1}
                decimal
                allow="number"
                aria-label={ariaLabel}
                disabled={!editable}
                onValueChange={(raw) => {
                  const next = Number(raw);
                  if (numberFieldValueError(field, next) === undefined) onChange(field.id, next);
                }}
              />
            ) : field.type === 'color' ? (
              modalForm ? (
                <span>{colorControl}</span>
              ) : (
                colorControl
              )
            ) : field.type === 'image' ? (
              <ImageFieldControl
                field={field}
                value={value}
                ariaLabel={ariaLabel}
                disabled={!editable}
                templateId={templateId}
                channel={channel}
                onChange={(assetId) =>
                  onChange(field.id, assetId === undefined ? undefined : { assetId })
                }
              />
            ) : (
              <TextInput
                dir="auto"
                value={typeof value === 'string' ? value : ''}
                aria-label={ariaLabel}
                disabled={!editable}
                onChange={(next) => onChange(field.id, next)}
              />
            )}
          </label>
        );
      })}
    </div>
  );
}

/**
 * 🔴 `B-353` — the sentence a list of PICTURES gets when it reaches this editor instead of the book's
 * (`BookBlock`): a template imported before CG Control read such a list as a book. A refusal
 * with its remedy, in the operator's words.
 */
export const PICTURE_LIST_SENTENCE = 'These are pictures. Import the template again to turn them.';

/** A picture item (`{ kind: 'image', … }`): a page of a book, never text to type. */
function isPictureItem(item: ListItem): boolean {
  return item['kind'] === 'image';
}

export function ListFieldEditor({
  fieldId,
  field = null,
  value,
  onStage,
  footer,
  expanded = false,
  fileManaged = false,
  pageSize,
  templateId,
  channel,
}: {
  fieldId: string;
  /**
   * `TEXT-DIGITS-01` — the list field, for its Digits: each cell shows its text in them and writes
   * each digit as it is typed. `null` (no resolved schema) writes nothing.
   */
  field?: DynamicField | null;
  value: FieldValue | undefined;
  /** Stage the whole structured array. A `ListItem[]` is a valid `FieldValue`. */
  onStage: (next: ListItem[]) => void;
  /**
   * Rendered BESIDE "Add item", on the field's one footer row — the from-file
   * affordance. It arrives as a slot rather than being imported here because the
   * two are separate concerns (this editor knows nothing about file sources); the
   * slot exists only so they can share a ROW, which is a layout fact and belongs
   * to whoever owns the row.
   */
  footer?: ReactNode;
  /** Internal: the full editor is mounted only inside the structured-row modal. */
  expanded?: boolean;
  /** A connected workbook owns these rows; the Inspector shows its fact, not a second editor. */
  fileManaged?: boolean;
  /** Paged Repeater rows per Sequence page; draws live page boundaries in the modal. */
  pageSize?: number | undefined;
  /** Template page that owns packaged image choices, used to show their thumbnails. */
  templateId?: string | undefined;
  channel?: number | undefined;
}): JSX.Element {
  const localizeUi = useUiText();
  const items = toListItems(value);
  // `RUN-NEXT-VERSION-02` Q4 — the most items the list takes (a repeater's row limit, from import).
  const maxItems = field?.type === 'list' ? field.maxItems : undefined;
  const itemFields = field?.type === 'list' ? field.itemFields : undefined;
  const rowStructureLocked =
    itemFields?.some((itemField) => !fieldOperatorEditable(itemField)) === true;
  const atLimit = maxItems !== undefined && items.length >= maxItems;
  // Drag state is PURELY presentational (which row is lifted, where it would land).
  // The value still changes only through `onStage`, on drop.
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [drop, setDrop] = useState<{ index: number; edge: DropEdge } | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorDraft, setEditorDraft] = useState<ListItem[]>([]);
  const [editorBaseline, setEditorBaseline] = useState<ListItem[]>([]);
  const editorChanged = JSON.stringify(editorDraft) !== JSON.stringify(editorBaseline);
  // The row elements, so the handle can arm the row it belongs to. A ref rather
  // than state: `draggable` has to be true on the element BEFORE the browser
  // decides a drag is starting, and a state update would not have re-rendered yet.
  const rows = useRef<Map<number, HTMLDivElement>>(new Map());

  const endDrag = (): void => {
    setDragIndex(null);
    setDrop(null);
    // Disarm every row: the panel is back to a normal editor until a handle is
    // pressed again. Leaving a row draggable is what would let a text selection
    // inside the textarea start a drag of the whole item.
    for (const el of rows.current.values()) el.draggable = false;
  };

  const commitDrop = (over: number, edge: DropEdge): void => {
    if (dragIndex === null) return;
    const to = dropTargetIndex(dragIndex, over, edge);
    if (to !== dragIndex) onStage(moveItem(items, dragIndex, to));
    endDrag();
  };

  /*
    🔴 `B-353` — **NEVER A BLANK TEXT BOX FOR A PICTURE.** The owner's book reached this editor (its
    page list unread at an earlier import) and showed six EMPTY boxes: a picture has no `text`, and an
    Update from them would have replaced his pages with empty text on air. Pictures are named, read
    only, and nothing is staged.
  */
  if (items.some(isPictureItem)) {
    return (
      <div style={styles.list} aria-label={localizeUi('{field} items', { field: fieldId })}>
        <p style={styles.empty} data-testid="list-pictures">
          {PICTURE_LIST_SENTENCE}
        </p>
        <ol style={styles.pictures} aria-label={localizeUi('{field} pictures', { field: fieldId })}>
          {items.map((item) => (
            <li key={item.id}>
              <bdi>{typeof item['name'] === 'string' ? item['name'] : item.id}</bdi>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  // Structured Repeater/Sequence rows are too tall and too wide for the Inspector.
  // Keep one concise fact there and move the complete typed editor into one roomy modal.
  if (itemFields !== undefined && itemFields.length > 0 && !expanded) {
    if (fileManaged) return <div style={styles.summary}>{footer}</div>;
    const title = field?.label?.trim() || fieldId;
    return (
      <div
        style={styles.summary}
        aria-label={localizeUi('{field} rows summary', { field: fieldId })}
      >
        <div style={styles.summaryRow}>
          <p style={styles.summaryText}>
            {String(items.length)} {items.length === 1 ? localizeUi('row') : localizeUi('rows')}
            {maxItems === undefined
              ? ''
              : localizeUi(' · {count} maximum', { count: String(maxItems) })}
            {rowStructureLocked ? localizeUi('· row structure locked') : ''}
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              const snapshot = items.map((item) => ({ ...item }));
              setEditorDraft(snapshot);
              setEditorBaseline(snapshot.map((item) => ({ ...item })));
              setEditorOpen(true);
            }}
          >
            <Icon icon={TableProperties} />
            {localizeUi('Edit rows…')}
          </Button>
        </div>
        {footer}
        {editorOpen && (
          <Modal
            title={localizeUi('Edit {name}', { name: title })}
            subtitle={localizeUi('{count} {rows}', {
              count: String(items.length),
              rows: items.length === 1 ? 'row' : 'rows',
            })}
            ariaLabel={localizeUi('Edit {field} rows', { field: fieldId })}
            size="wide"
            frame="fixed"
            onClose={() => setEditorOpen(false)}
            footer={
              <>
                <ModalAction actionRole="cancel" onClick={() => setEditorOpen(false)}>
                  {localizeUi('Close')}
                </ModalAction>
                <ModalAction
                  actionRole="primary"
                  disabled={!editorChanged}
                  onClick={() => {
                    onStage(editorDraft.map((item) => ({ ...item })));
                    setEditorOpen(false);
                  }}
                >
                  {localizeUi('Apply')}
                </ModalAction>
              </>
            }
          >
            <ListFieldEditor
              fieldId={fieldId}
              field={field}
              value={editorDraft}
              onStage={setEditorDraft}
              expanded
              pageSize={pageSize}
              templateId={templateId}
              channel={channel}
            />
          </Modal>
        )}
      </div>
    );
  }

  return (
    <div
      className={expanded ? 'cg-form' : undefined}
      style={styles.list}
      aria-label={localizeUi('{field} items', { field: fieldId })}
    >
      {items.length === 0 && <p style={styles.empty}>{localizeUi('No items.')}</p>}
      {items.map((item, i) => {
        const n = String(i + 1);
        const isDropTarget = drop !== null && drop.index === i && dragIndex !== i;
        const className = [
          'cg-list-item',
          dragIndex === i ? 'is-dragging' : '',
          isDropTarget && drop.edge === 'before' ? 'is-drop-before' : '',
          isDropTarget && drop.edge === 'after' ? 'is-drop-after' : '',
        ]
          .filter(Boolean)
          .join(' ');
        const pageNumber =
          pageSize !== undefined && pageSize > 0 && i % pageSize === 0
            ? Math.floor(i / pageSize) + 1
            : undefined;
        return (
          <Fragment key={item.id}>
            {pageNumber !== undefined && (
              <div
                className="cg-list-page-boundary"
                role="separator"
                aria-label={localizeUi('Page {page}', { page: String(pageNumber) })}
              >
                {localizeUi('Page')} {String(pageNumber)}
              </div>
            )}
            <div
              className={className}
              ref={(el) => {
                if (el === null) rows.current.delete(i);
                else rows.current.set(i, el);
              }}
              onDragStart={(e) => {
                setDragIndex(i);
                e.dataTransfer.effectAllowed = 'move';
                // Firefox ignores a drag with no payload; the index travels in our
                // own state, so the data is only there to make the drag valid.
                e.dataTransfer.setData('text/plain', n);
              }}
              onDragEnd={endDrag}
              onDragOver={(e) => {
                if (dragIndex === null) return;
                e.preventDefault(); // required, or the drop event never fires
                e.dataTransfer.dropEffect = 'move';
                const box = e.currentTarget.getBoundingClientRect();
                const edge: DropEdge = e.clientY < box.top + box.height / 2 ? 'before' : 'after';
                setDrop((prev) =>
                  prev !== null && prev.index === i && prev.edge === edge
                    ? prev
                    : { index: i, edge },
                );
              }}
              onDrop={(e) => {
                e.preventDefault();
                const box = e.currentTarget.getBoundingClientRect();
                commitDrop(i, e.clientY < box.top + box.height / 2 ? 'before' : 'after');
              }}
            >
              {/* FIRST IN THE DOM, SECOND ON SCREEN — see the header and
                `.cg-list-item__tools`'s `order: -1`. Tab order reaches an item's
                text before its controls; the picture puts the cluster first. */}
              {itemFields !== undefined && itemFields.length > 0 ? (
                <StructuredRowEditor
                  fieldId={fieldId}
                  row={item}
                  rowNumber={n}
                  fields={itemFields}
                  templateId={templateId}
                  channel={channel}
                  modalForm={expanded}
                  onChange={(key, next) =>
                    onStage(
                      items.map((candidate, index) =>
                        index === i
                          ? next === undefined
                            ? (Object.fromEntries(
                                Object.entries(candidate).filter(
                                  ([candidateKey]) => candidateKey !== key,
                                ),
                              ) as ListItem)
                            : { ...candidate, [key]: next }
                          : candidate,
                      ),
                    )
                  }
                />
              ) : (
                <AutoGrowTextarea
                  className="cg-list-item__text"
                  value={writeFieldDigits(itemText(item), fieldDigitsOf(field))}
                  aria-label={localizeUi('{field} item {item}', { field: fieldId, item: n })}
                  onChange={(e) =>
                    onStage(
                      setItemText(items, i, writeFieldText(e.currentTarget, field, e.nativeEvent)),
                    )
                  }
                />
              )}
              <div className="cg-list-item__tools">
                {/*
                The handle ARMS its row for dragging on pointer-down and is otherwise
                inert. `aria-hidden` + `tabIndex={-1}` are deliberate: it cannot be
                operated by keyboard, and announcing a control a screen-reader user
                cannot use would be worse than silence — the ↑/↓ buttons beside it are
                the labelled, complete, keyboard-reachable path to the same result.
              */}
                <button
                  type="button"
                  className="cg-list-handle"
                  disabled={rowStructureLocked}
                  aria-label={localizeUi('Reorder {field} item {item}', {
                    field: fieldId,
                    item: n,
                  })}
                  title={localizeUi('Drag to reorder, or focus this and press ↑ / ↓')}
                  onPointerDown={() => {
                    const el = rows.current.get(i);
                    if (el !== undefined) el.draggable = true;
                  }}
                  onPointerUp={() => {
                    const el = rows.current.get(i);
                    if (el !== undefined) el.draggable = false;
                  }}
                  onKeyDown={(e) => {
                    // `e.key`, not `e.code`: Arrow keys are layout-STABLE, which is
                    // the documented exception to the physical-key rule.
                    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                    const to = e.key === 'ArrowUp' ? i - 1 : i + 1;
                    if (to < 0 || to >= items.length) return;
                    // Or the browser scrolls the panel out from under the operator.
                    e.preventDefault();
                    onStage(moveItem(items, i, to));
                  }}
                >
                  <Icon icon={GripVertical} />
                </button>
                {/* THE ITEM'S IDENTITY is this number, and it is the whole reason no
                  bracketed key is printed per row: the FIELD is named once in its
                  header, the ITEMS are numbered. `ROTATOR[0]` on every row named
                  the field three times and the item never. */}
                <span className="cg-list-item__index" aria-hidden="true">
                  {n}
                </span>
                {/* NEUTRAL AT REST, RED ON HOVER. The strip of glyphs still has to say
                  "this one is different in kind", but it says it under the pointer
                  now rather than by standing at the opposite end of the panel. */}
                <Button
                  variant="icon"
                  className="cg-list-remove"
                  aria-label={localizeUi('Remove {field} item {item}', { field: fieldId, item: n })}
                  disabled={rowStructureLocked}
                  onClick={() => onStage(removeItem(items, i))}
                >
                  <Icon icon={X} />
                </Button>
              </div>
            </div>
          </Fragment>
        );
      })}
      {/* `cg-field-foot` owns the row's layout AND its controls' height, so
          "Add item" and "From file…" cannot arrive at two different heights from
          two different variants — the owner's report. See `controls.css`. */}
      <div className="cg-field-foot" style={styles.addWrap}>
        {/* ONE OF THE THREE ACCENTED ACTIONS (owner request), with Apply position
            and Update. This supersedes the `neutral` it briefly was: adding an item
            is what an operator opens a list field to do, and in the Inspector colour
            marks HIERARCHY. It does not spread to the layer table, where colour
            means STATE — the full rule is at `.cg-btn--accent` in `controls.css`. */}
        <Button
          variant="accent"
          aria-label={localizeUi('Add {field} item', { field: fieldId })}
          // `RUN-NEXT-VERSION-02` Q4 — a repeater's list stops at its row limit: the page shows no more.
          disabled={atLimit || rowStructureLocked}
          {...(rowStructureLocked
            ? { title: 'Row structure is locked by authored columns' }
            : atLimit && maxItems !== undefined
              ? { title: `At most ${String(maxItems)}` }
              : {})}
          onClick={() => {
            const id = `item-${uuid()}`;
            onStage(
              itemFields !== undefined && itemFields.length > 0
                ? [...items, newStructuredItem(id, itemFields)]
                : addItem(items, id),
            );
          }}
        >
          {/* lucide, not the mock's `＋` glyph — the design system routes every icon
              through `Icon` so it inherits `currentColor` and one size. */}
          <Icon icon={Plus} />
          {localizeUi('Add item')}
        </Button>
        {maxItems !== undefined && (
          <span style={styles.empty} data-list-count={fieldId}>
            {`${String(items.length)} / ${String(maxItems)}`}
          </span>
        )}
        {footer}
      </div>
    </div>
  );
}
