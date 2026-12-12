import { useMemo, useState, useSyncExternalStore } from 'react';
import { formatOffset } from '@cg/text-shaping';
import {
  CircleCheck,
  FolderOpen,
  RefreshCw,
  Save,
  TriangleAlert,
  Unlink2,
  Unplug,
} from 'lucide-react';
import {
  fieldDigitsOf,
  fileSourceContentToFieldValue,
  fileSourcePolicyOf,
  preserveRepeaterCalendarTimes,
  repeaterRowLimit,
  type Composition,
  type DynamicField,
  type ListItem,
  type ListItemField,
  type RepeaterElement,
  type Scene,
  type SequenceElement,
} from '@cg/shared-schema';
import {
  buildStructuredRowsXlsx,
  decodeStructuredText,
  structuredRowsXlsxToCsv,
} from '@cg/vcg-format';
import { designerStore } from '../../state/store.js';
import { calendarToday, demoDay, moveDemoDeadlines } from '../../../shared/calendar-demo.js';
import { Button } from '../../ui/Button.js';
import { Control } from '../../ui/Control.js';
import { Icon } from '../../ui/Icon.js';
import { CalendarDayPicker } from '../../ui/DateTimeInput.js';
import { Modal, ModalButton } from '../shell/Modal.js';
import { isVisibleWindowsSourcePath } from '../inspector/bridgeTextFile.js';
import { useAssets } from '../assets/useAssets.js';
import { useSharedImages } from '../sharedLibrary/useSharedImages.js';
import { ListItemsEditor, shown } from './ListItemsEditor.js';
import { columnsForRepeaterComposition, imageChoicesForAssets } from './repeater-columns.js';
import {
  calendarWorkbookDates,
  calendarWorkbookEditorTime,
  clearEditedCalendarDeadlineSources,
  copyCalendarDeadlines,
  hasPublishedCalendarDeadline,
  rowsForCalendarWorkbook,
} from './repeater-workbook.js';
import {
  getSequencePageDataAttachment,
  sequencePageDataAttachmentNeedsUpdate,
  sequencePageDataAttachmentsVersion,
  setSequencePageDataAttachment,
  subscribeSequencePageDataAttachments,
} from './sequencePageDataAttachmentStore.js';
import * as s from './SequencePageDataPanel.css.js';
import { useImageAssetUrls } from './useImageAssetUrls.js';
import { OperatorColumnLocks } from './OperatorColumnLocks.js';

type FieldDoc = Scene | Composition;

function activeDoc(scene: Scene): FieldDoc {
  const activeId = designerStore.get().activeCompositionId;
  return activeId === null
    ? scene
    : (scene.compositions?.find((composition) => composition.id === activeId) ?? scene);
}

function listFieldFor(
  doc: FieldDoc,
  repeaterId: string,
): Extract<DynamicField, { type: 'list' }> | null {
  const binding = (doc.bindings ?? []).find(
    (candidate) =>
      candidate.target.kind === 'repeater-items' && candidate.target.elementId === repeaterId,
  );
  const field =
    binding === undefined
      ? undefined
      : (doc.fields ?? []).find((candidate) => candidate.id === binding.fieldId);
  return field?.type === 'list' ? field : null;
}

function attachmentId(repeaterId: string): string {
  return `repeater:${repeaterId}`;
}

function workbookFilename(name: string): string {
  const stem = name
    .trim()
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return `${stem || 'repeater'}-rows.sample.xlsx`;
}

function schemaSignature(repeater: RepeaterElement, itemFields: readonly ListItemField[]): string {
  return JSON.stringify({
    format: 'xlsx',
    maxItems: repeaterRowLimit(repeater),
    itemFields,
  });
}

function generatedDataKey(doc: FieldDoc, repeater: RepeaterElement): string {
  const stem = repeater.name
    .trim()
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  const base = `${stem || 'repeater'}-rows`;
  const used = new Set((doc.fields ?? []).map((field) => field.id));
  if (!used.has(base)) return base;
  let suffix = 2;
  while (used.has(`${base}-${String(suffix)}`)) suffix += 1;
  return `${base}-${String(suffix)}`;
}

function itemFieldsFor(
  child: Composition | undefined,
  imageChoices: readonly { value: string; label: string }[],
): ListItemField[] {
  const assetOptions = imageChoices.map((choice) => ({
    assetId: choice.value,
    label: choice.label,
  }));
  return (child?.fields ?? [])
    .filter((field): field is ListItemField => field.type !== 'list')
    .map((field) => {
      if (field.type !== 'image') return field;
      if (field.assetOptions !== undefined) {
        return { ...field, assetOptions: field.assetOptions.map((option) => ({ ...option })) };
      }
      // B-413 — retain the old implicit-all contract only for fields authored before inputMode.
      // A modern field whose author checked nothing exports an explicit empty allowlist.
      if (field.inputMode === undefined) return { ...field, assetOptions } as ListItemField;
      return { ...field, assetOptions: [] } as ListItemField;
    });
}

function owningSequences(scene: Scene, compositionId: string | null): SequenceElement[] {
  if (compositionId === null) return [];
  const docs: FieldDoc[] = [scene, ...(scene.compositions ?? [])];
  const owners: SequenceElement[] = [];
  for (const doc of docs) {
    for (const layer of doc.layers) {
      for (const element of layer.children) {
        if (
          element.type === 'sequence' &&
          element.items.some(
            (item) => item.kind === 'composition' && item.compositionId === compositionId,
          )
        ) {
          owners.push(element);
        }
      }
    }
  }
  return owners;
}

function compositionContainingRepeater(scene: Scene, repeaterId: string): string | null {
  return (
    scene.compositions?.find((composition) =>
      composition.layers.some((layer) =>
        layer.children.some((element) => element.id === repeaterId && element.type === 'repeater'),
      ),
    )?.id ?? null
  );
}

/** Direct Repeater workbook management; an outer Sequence is deliberately optional. */
export function RepeaterDataControl({
  scene,
  repeater,
}: {
  scene: Scene;
  repeater: RepeaterElement;
}): JSX.Element {
  useSyncExternalStore(subscribeSequencePageDataAttachments, sequencePageDataAttachmentsVersion);
  const assets = useAssets();
  const sharedImages = useSharedImages();
  const imageUrls = useImageAssetUrls();
  const imageChoices = useMemo(
    () => imageChoicesForAssets(assets, sharedImages, imageUrls),
    [assets, imageUrls, sharedImages],
  );
  const child = scene.compositions?.find(
    (composition) => composition.id === repeater.compositionId,
  );
  const { schedule } = repeater;
  const calendar = schedule?.calendar;
  const derivedFieldId = calendar?.displayFieldId;
  const columns = useMemo(
    () => columnsForRepeaterComposition(scene, child, imageChoices, schedule),
    [scene, child, imageChoices, schedule],
  );
  const itemFields = useMemo(() => itemFieldsFor(child, imageChoices), [child, imageChoices]);
  // Legacy sheets may still carry the derived field. Accept it on import, while new sheets
  // offer just the date/time that controls both the countdown and its displayed local time.
  const worksheetFields = itemFields.filter((itemField) => itemField.id !== derivedFieldId);
  const doc = activeDoc(scene);
  const activeCompositionId = designerStore.get().activeCompositionId;
  const sequenceOwners = owningSequences(
    scene,
    compositionContainingRepeater(scene, repeater.id) ?? activeCompositionId,
  );
  const sequenceManaged = sequenceOwners.length > 0;
  const field = listFieldFor(doc, repeater.id);
  const authoredBridgePath = field?.fileSource?.bridgePath;
  const currentSignature = schemaSignature(repeater, worksheetFields);
  const storeId = attachmentId(repeater.id);
  const attachment = getSequencePageDataAttachment(scene.id, storeId);
  const connected = attachment !== null || authoredBridgePath !== undefined;
  const saveLabel = connected
    ? 'Save and connect another Excel file…'
    : 'Save and connect Excel file…';
  const connectedName =
    attachment?.name ?? authoredBridgePath?.split(/[\\/]/u).at(-1) ?? authoredBridgePath;
  const operatorEditingAllowed =
    connected && fileSourcePolicyOf(field)?.inputMode === 'operator-choice';
  const needsUpdate =
    attachment !== null && sequencePageDataAttachmentNeedsUpdate(attachment, currentSignature);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ListItem[]>([]);
  const [selectedDate, setTimetableDate] = useState<string>();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rowsChanged = JSON.stringify(draft) !== JSON.stringify(repeater.items);
  const targetFieldId = schedule?.targetFieldId ?? '';
  const targetPrecision = columns.find((column) => column.key === targetFieldId)?.precision;
  const requestedField = itemFields.find((itemField) => itemField.id === targetFieldId);
  const shownField = itemFields.find((itemField) => itemField.id === derivedFieldId);
  const deadlineLabel = requestedField?.label || targetFieldId;
  const timeLabel = shownField?.label || derivedFieldId || '';
  const availableDates = open && calendar !== undefined ? calendarWorkbookDates(calendar) : [];
  const hasDemo =
    calendar !== undefined &&
    draft.some((item) => demoDay(item, targetFieldId, calendar) !== undefined);
  const movedDraft =
    calendar && hasDemo && selectedDate !== undefined
      ? moveDemoDeadlines(draft, targetFieldId, calendar, selectedDate)
      : draft;
  const movedCount = movedDraft.filter((item, index) => item !== draft[index]).length;
  const missingDay = selectedDate !== undefined && !availableDates.includes(selectedDate);
  const filledDraft =
    calendar?.explicitDeadlines === true && selectedDate !== undefined
      ? copyCalendarDeadlines(draft, targetFieldId, calendar, selectedDate, 'blank')
      : draft;
  const filledCount = filledDraft.filter((item, index) => item !== draft[index]).length;
  const updatedDraft =
    calendar?.explicitDeadlines === true && selectedDate !== undefined
      ? copyCalendarDeadlines(draft, targetFieldId, calendar, selectedDate, 'published')
      : draft;
  const updatedCount = updatedDraft.filter((item, index) => item !== draft[index]).length;
  const applyPublishedDraft = (items: ListItem[], count: number, demo = false): void => {
    setDraft(items);
    setError(null);
    setNotice(
      demo
        ? `Moved ${String(count)} demo deadlines to ${selectedDate ?? ''}.`
        : `${String(count)} ${count === 1 ? 'deadline' : 'deadlines'} set from ${selectedDate ?? ''}.`,
    );
  };
  const hourColumn =
    calendar === undefined
      ? undefined
      : {
          label: timeLabel,
          value: (item: ListItem) => {
            const hour = calendarWorkbookEditorTime(
              item,
              targetFieldId,
              calendar,
              selectedDate,
              targetPrecision,
            );
            if (hour === undefined) {
              const entry = item[targetFieldId];
              const detail =
                typeof entry === 'string' && entry.trim() !== ''
                  ? 'Check the deadline'
                  : calendar.explicitDeadlines === true
                    ? 'No deadline'
                    : 'No time on this date';
              return { text: '—', detail };
            }
            const detail =
              hour.source === 'timetable'
                ? 'From timetable'
                : calendar.explicitDeadlines !== true && hour.date === selectedDate
                  ? 'From deadline'
                  : 'From deadline · ' + hour.date;
            const published = hasPublishedCalendarDeadline(item, targetFieldId, calendar);
            const demo = demoDay(item, targetFieldId, calendar) !== undefined;
            return {
              text: shown(hour.time, fieldDigitsOf(shownField)),
              detail: demo ? `${detail} · Demo` : published ? `${detail} · Timetable` : detail,
            };
          },
        };

  const ensureField = (): void => {
    const latest = designerStore.get().scene;
    if (latest === null) throw new Error('No project is open.');
    const latestDoc = activeDoc(latest);
    if (listFieldFor(latestDoc, repeater.id) === null) {
      const key = generatedDataKey(latestDoc, repeater);
      if (!designerStore.setElementDataKey(repeater.id, key)) {
        throw new Error('Could not create the Repeater data field. Choose a unique Data key.');
      }
    }
    designerStore.setElementFieldMeta(repeater.id, {
      title: repeater.name.trim() || 'Repeater rows',
      allowFileSource: true,
    });
  };

  const openManager = (): void => {
    setDraft(repeater.items.map((item) => ({ ...item })));
    setTimetableDate(
      calendar &&
        repeater.items.some((item) => demoDay(item, targetFieldId, calendar) !== undefined)
        ? calendarToday(calendar, Date.now())
        : undefined,
    );
    setNotice(null);
    setError(null);
    setOpen(true);
  };

  const connect = (sourcePath: string, selectedBridgePath?: string): void => {
    ensureField();
    const name = sourcePath.split(/[\\/]/u).at(-1) ?? sourcePath;
    const bridgePath = selectedBridgePath ?? name;
    const latest = designerStore.get().scene;
    const latestField = latest === null ? null : listFieldFor(activeDoc(latest), repeater.id);
    designerStore.setElementFieldMeta(repeater.id, {
      allowFileSource: true,
      fileSource: {
        ...latestField?.fileSource,
        bridgePath,
        format: 'csv',
        inputMode: 'file-only',
        lockFile: true,
      },
    });
    setSequencePageDataAttachment(scene.id, storeId, {
      bridgePath,
      sourcePath,
      name,
      format: 'xlsx',
      schemaSignature: currentSignature,
    });
    setNotice(`File connected: ${sourcePath}`);
    setError(null);
  };

  const detach = (): void => {
    const latest = designerStore.get().scene;
    const latestField = latest === null ? null : listFieldFor(activeDoc(latest), repeater.id);
    const previous = latestField?.fileSource;
    if (previous !== undefined) {
      const {
        bridgePath: _bridgePath,
        lockFile: _lockFile,
        inputMode: _inputMode,
        ...remaining
      } = previous;
      designerStore.setElementFieldMeta(repeater.id, {
        allowFileSource: true,
        fileSource: remaining,
      });
    }
    setSequencePageDataAttachment(scene.id, storeId, null);
    setNotice('File detached.');
    setError(null);
  };

  const setOperatorEditingAllowed = (allowed: boolean): void => {
    const latest = designerStore.get().scene;
    const latestField = latest === null ? null : listFieldFor(activeDoc(latest), repeater.id);
    if (latestField === null) return;
    designerStore.setElementFieldMeta(repeater.id, {
      allowFileSource: true,
      fileSource: {
        ...latestField.fileSource,
        inputMode: allowed ? 'operator-choice' : 'file-only',
      },
    });
  };

  const saveAndConnect = async (): Promise<void> => {
    if (worksheetFields.length === 0) {
      setError('The referenced composition has no fields to use as Excel columns.');
      return;
    }
    try {
      const workbook =
        schedule?.calendar === undefined
          ? { rows: draft }
          : {
              rows: rowsForCalendarWorkbook(
                draft,
                schedule.targetFieldId,
                schedule.calendar,
                Date.now(),
                selectedDate ?? '',
                targetPrecision,
              ),
              dateTimeFieldIds: [schedule.targetFieldId],
            };
      const saved = await window.cg.textSources.saveSample({
        suggestedName: workbookFilename(repeater.name),
        content: await buildStructuredRowsXlsx({ fields: worksheetFields, ...workbook }),
        format: 'xlsx',
      });
      if (saved === null) return;
      if (saved.kind === 'saved') {
        connect(saved.path);
      } else {
        setError(null);
        setNotice(
          'Download started. Use Connect existing Excel file to attach the downloaded workbook.',
        );
      }
    } catch (cause) {
      setNotice(null);
      setError(
        `Could not save and connect the Excel file: ${cause instanceof Error ? cause.message : String(cause)}`,
      );
    }
  };

  const parseRows = async (
    source: string | Uint8Array,
    format: 'json' | 'csv' | 'xlsx',
  ): Promise<ListItem[]> => {
    const bytes = typeof source === 'string' ? new TextEncoder().encode(source) : source;
    const content =
      format === 'xlsx' ? await structuredRowsXlsxToCsv(bytes) : decodeStructuredText(bytes);
    const value = fileSourceContentToFieldValue(content, 'list', {
      split: false,
      delimiter: '',
      format: format === 'json' ? 'json' : 'csv',
      itemFields,
    });
    if (!Array.isArray(value)) throw new Error('The selected workbook did not contain row data.');
    const rows = value as ListItem[];
    const limit = repeaterRowLimit(repeater);
    if (limit !== undefined && rows.length > limit) {
      throw new Error(
        repeater.schedule === undefined
          ? `The workbook has ${String(rows.length)} rows, but this Repeater shows at most ${String(limit)}. Raise max items or remove rows.`
          : `The workbook has ${String(rows.length)} rows and the source item limit is ${String(limit)}. Raise the source item limit or remove rows.`,
      );
    }
    return calendar === undefined
      ? rows
      : preserveRepeaterCalendarTimes(rows, repeater.items, calendar);
  };

  const connectExisting = async (): Promise<void> => {
    try {
      const selected = await window.cg.textSources.pickStructuredRows();
      if (selected === null) return;
      if (!/\.xlsx$/iu.test(selected.name)) throw new Error('Choose an .xlsx workbook.');
      const rows = await parseRows(selected.content, 'xlsx');
      designerStore.runAsSingleHistoryEntry(() => {
        connect(selected.sourcePath, selected.bridgePath);
        designerStore.setRepeaterItems(repeater.id, rows);
      });
      setDraft(rows.map((row) => ({ ...row })));
    } catch (cause) {
      setNotice(null);
      setError(
        `Could not connect the Excel file: ${cause instanceof Error ? cause.message : String(cause)}`,
      );
    }
  };

  const reload = async (): Promise<void> => {
    if (attachment === null) return;
    try {
      const source = await window.cg.textSources.reloadStructuredRows(attachment.sourcePath);
      const rows = await parseRows(source, attachment.format);
      designerStore.setRepeaterItems(repeater.id, rows);
      setDraft(rows.map((row) => ({ ...row })));
      ensureField();
      setNotice(`${String(rows.length)} rows reloaded from ${attachment.name}.`);
      setError(null);
    } catch (cause) {
      setNotice(null);
      setError(
        `Could not reload “${attachment.name}”: ${cause instanceof Error ? cause.message : String(cause)}`,
      );
    }
  };

  const apply = (): void => {
    designerStore.setRepeaterItems(repeater.id, draft);
    setOpen(false);
  };

  return (
    <>
      <section className={s.section} aria-label={`${repeater.name} data file`}>
        <div className={s.sourceRow}>
          <Button variant="secondary" onClick={openManager}>
            {sequenceManaged ? 'Rows…' : 'Rows and data file…'}
          </Button>
          {sequenceManaged && (
            <span className={s.connectionStatus}>
              File source · {sequenceOwners.map((owner) => owner.name).join(', ')}
            </span>
          )}
          {!sequenceManaged && attachment === null && authoredBridgePath === undefined ? (
            <span className={`${s.connectionStatus} ${s.disconnected}`}>
              <Icon icon={Unplug} size={14} /> Not connected
            </span>
          ) : !sequenceManaged ? (
            <>
              <span
                className={`${s.connectionStatus} ${needsUpdate ? s.updateNeeded : s.connected}`}
              >
                <Icon icon={needsUpdate ? TriangleAlert : CircleCheck} size={14} />
                {needsUpdate ? 'Connected · update file' : 'Connected'}
                {connectedName === undefined ? '' : ` · ${connectedName}`}
              </span>
              {attachment !== null && (
                <Button variant="secondary" onClick={() => void reload()}>
                  Reload
                </Button>
              )}
            </>
          ) : null}
          {!sequenceManaged && (attachment !== null || authoredBridgePath !== undefined) && (
            <span className={s.connectionStatus}>
              {operatorEditingAllowed
                ? 'CG Control · row editing allowed'
                : 'CG Control · file managed'}
            </span>
          )}
        </div>
        {!sequenceManaged && connected && (
          <label className={s.operatorChoice}>
            <input
              type="checkbox"
              aria-label="Allow row editing in CG Control"
              checked={operatorEditingAllowed}
              onChange={(event) => setOperatorEditingAllowed(event.target.checked)}
            />
            Allow row editing in CG Control
          </label>
        )}
        {!sequenceManaged && attachment !== null ? (
          <div className={s.path} title={attachment.sourcePath}>
            <span>
              {isVisibleWindowsSourcePath(attachment.sourcePath)
                ? 'Selected file · full Windows/UNC path'
                : 'Selected file'}
            </span>
            <code>{attachment.sourcePath}</code>
            <small>CG Control file: {attachment.bridgePath}</small>
          </div>
        ) : (
          !sequenceManaged &&
          authoredBridgePath !== undefined && (
            <div className={s.path} title={authoredBridgePath}>
              <span>CG Control file</span>
              <code>{authoredBridgePath}</code>
            </div>
          )
        )}
      </section>
      {open && (
        <Modal
          title={`Repeater data · ${repeater.name}`}
          onClose={() => setOpen(false)}
          width="min(1120px, 96vw)"
          maxHeight="90vh"
          footer={
            <>
              <ModalButton onClick={() => setOpen(false)}>Cancel</ModalButton>
              <ModalButton variant="primary" onClick={apply}>
                Apply rows
              </ModalButton>
            </>
          }
        >
          {!sequenceManaged && (
            <div className={s.modalSourceRow}>
              <span
                className={`${s.connectionStatus} ${attachment === null && authoredBridgePath === undefined ? s.disconnected : needsUpdate ? s.updateNeeded : s.connected}`}
              >
                <Icon
                  icon={
                    attachment === null && authoredBridgePath === undefined
                      ? Unplug
                      : needsUpdate
                        ? TriangleAlert
                        : CircleCheck
                  }
                  size={14}
                />
                {attachment === null && authoredBridgePath === undefined
                  ? 'Not connected'
                  : needsUpdate
                    ? 'Connected · update file'
                    : 'Connected'}
                {connectedName === undefined ? '' : ` · ${connectedName}`}
              </span>
              <Control
                variant="secondary"
                aria-label="Connect existing Excel file…"
                title="Connect existing Excel file…"
                onClick={() => void connectExisting()}
              >
                <Icon icon={FolderOpen} size={14} />
              </Control>
              <Control
                variant="secondary"
                aria-label={saveLabel}
                title={saveLabel}
                onClick={() => void saveAndConnect()}
              >
                <Icon icon={Save} size={14} />
              </Control>
              {attachment !== null && (
                <Control
                  variant="secondary"
                  aria-label="Reload connected file"
                  title="Reload connected file"
                  onClick={() => void reload()}
                >
                  <Icon icon={RefreshCw} size={14} />
                </Control>
              )}
              {(attachment !== null || authoredBridgePath !== undefined) && (
                <Control
                  variant="secondary"
                  aria-label="Detach file"
                  title="Detach file"
                  onClick={detach}
                >
                  <Icon icon={Unlink2} size={14} />
                </Control>
              )}
            </div>
          )}
          {sequenceManaged && (
            <div className={s.modalSourceRow}>
              <span className={s.connectionStatus}>
                File source · {sequenceOwners.map((owner) => owner.name).join(', ')}
              </span>
            </div>
          )}
          {!sequenceManaged && attachment !== null ? (
            <div className={s.path} title={attachment.sourcePath}>
              <span>
                {isVisibleWindowsSourcePath(attachment.sourcePath)
                  ? 'Selected file · full Windows/UNC path'
                  : 'Selected file'}
              </span>
              <code>{attachment.sourcePath}</code>
              <small>CG Control file: {attachment.bridgePath}</small>
            </div>
          ) : (
            !sequenceManaged &&
            authoredBridgePath !== undefined && (
              <div className={s.path} title={authoredBridgePath}>
                <span>CG Control file</span>
                <code>{authoredBridgePath}</code>
              </div>
            )
          )}
          {!sequenceManaged && connected && (
            <label className={s.operatorChoice}>
              <input
                type="checkbox"
                aria-label="Allow row editing in CG Control"
                checked={operatorEditingAllowed}
                onChange={(event) => setOperatorEditingAllowed(event.target.checked)}
              />
              Allow row editing in CG Control
            </label>
          )}
          {needsUpdate && (
            <p className={s.warning} role="status">
              Template fields changed after this file was generated. Reload still validates its
              data, but its Excel columns or choices may be outdated. Save and connect a new file.
            </p>
          )}
          {(attachment !== null || authoredBridgePath !== undefined) && rowsChanged && (
            <p className={s.warning} role="status">
              These row edits update the Designer preview only; they do not overwrite the connected
              workbook. Save and connect a new Excel file to keep the file in sync. Reloading first
              will replace these edits with the file contents.
            </p>
          )}
          {calendar === undefined && (
            <p className={s.bulkHint}>
              This workbook is generated from “{child?.name ?? repeater.compositionId}”. One row is
              one repeated item; Excel choices and number limits follow the template fields.
            </p>
          )}
          {calendar !== undefined && (
            <section className={s.timetable} aria-label="Schedule data flow">
              <p className={s.timetableHint}>
                <strong dir="auto">{deadlineLabel}</strong> sets when the countdown reaches zero.
                Its clock time is shown in <strong dir="auto">{timeLabel}</strong>.
              </p>
              {availableDates.length > 0 && (
                <div className={s.timetableDate}>
                  <span>Timetable date</span>
                  <CalendarDayPicker
                    value={selectedDate}
                    ariaLabel="Timetable date"
                    utcOffsetMinutes={calendar.utcOffsetMinutes}
                    onChange={(next) => {
                      setTimetableDate(next);
                      setNotice(null);
                    }}
                  />
                  {calendar.explicitDeadlines === true && (
                    <>
                      {hasDemo && (
                        <Button
                          disabled={movedCount === 0}
                          onClick={() => applyPublishedDraft(movedDraft, movedCount, true)}
                        >
                          Move demo to date
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        disabled={filledCount === 0}
                        onClick={() => applyPublishedDraft(filledDraft, filledCount)}
                      >
                        Fill blank deadlines
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={updatedCount === 0}
                        onClick={() => applyPublishedDraft(updatedDraft, updatedCount)}
                      >
                        Update timetable deadlines
                      </Button>
                    </>
                  )}
                </div>
              )}
              {hasDemo && (
                <p className={s.warning} role="status">
                  Demo times are for rehearsal. Replace them with verified times before broadcast.
                </p>
              )}
              {missingDay && !hasDemo && (
                <p className={s.warning} role="status">
                  No timetable for {selectedDate}. Enter deadlines below or import an Excel file.
                </p>
              )}
              <p className={s.timetableHint}>
                {availableDates.length > 0 && (
                  <>
                    Timetable available{' '}
                    <bdi>
                      {availableDates[0]} – {availableDates.at(-1)}
                    </bdi>
                    .{' '}
                  </>
                )}
                {calendar.explicitDeadlines === true
                  ? 'Update timetable deadlines replaces unchanged Demo and Timetable entries. Manual and Excel deadlines keep their dates. '
                  : 'A selected day supplies missing deadlines when saving a new Excel file. '}
                Times use <bdi>UTC{formatOffset(calendar.utcOffsetMinutes)}</bdi>.
              </p>
            </section>
          )}
          <OperatorColumnLocks compositionId={repeater.compositionId} fields={worksheetFields} />
          {notice !== null && <p className={s.notice}>{notice}</p>}
          {error !== null && <p className={s.error}>{error}</p>}
          <ListItemsEditor
            items={draft}
            onChange={(items) =>
              setDraft((previous) =>
                calendar?.explicitDeadlines === true
                  ? clearEditedCalendarDeadlineSources(previous, items, targetFieldId, calendar)
                  : items,
              )
            }
            label={repeater.name || 'Repeater row'}
            columns={columns}
            readOnlyColumn={hourColumn}
            maxItems={repeaterRowLimit(repeater)}
            maxItemsLabel={repeater.schedule === undefined ? undefined : 'source item limit'}
            comfortable
          />
        </Modal>
      )}
    </>
  );
}
