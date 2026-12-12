/** @vitest-environment jsdom */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { DynamicField, ListItem } from '@cg/shared-schema';
import { isoOfInstant } from '@cg/text-shaping';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ListFieldEditor } from '../src/renderer/features/inspector/ListFieldEditor.js';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FIELD: DynamicField = {
  id: 'weather',
  type: 'list',
  label: 'Weather',
  required: false,
  default: [],
  itemFields: [
    { id: 'city', type: 'text', label: 'City', required: true, default: 'Tehran' },
    { id: 'temperature', type: 'number', label: 'Temperature', required: false, default: 20 },
    {
      id: 'icon',
      type: 'image',
      label: 'Icon',
      required: false,
      accept: ['png'],
      defaultAssetId: 'img-01',
      assetOptions: [
        { assetId: 'img-01', label: 'sunny.png' },
        { assetId: 'img-02', label: 'rain.png' },
      ],
    },
  ],
};

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  if (root !== null) act(() => root?.unmount());
  root = null;
  host?.remove();
  host = null;
});

function render(
  value: ListItem[],
  onStage: (next: ListItem[]) => void,
  field: DynamicField = FIELD,
): HTMLDivElement {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      createElement(ListFieldEditor, {
        fieldId: 'weather',
        field,
        value,
        onStage,
      }),
    ),
  );
  return host;
}

describe('D-180 — structured Repeater rows in CG Control', () => {
  describe('D-141 — countdown columns', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it.each([
      ['datetime', 'minute', 'HH:MM', '17:42', '09:07'],
      ['timeofday', 'hour', 'HH', '17', '09'],
    ] as const)(
      'edits the %s cell at %s precision and stages only on Apply',
      (target, precision, placeholder, initial, edited) => {
        vi.stubGlobal('cg', {
          auth: { capabilities: () => null, onCapabilitiesChanged: () => () => undefined },
        });
        const onStage = vi.fn<(next: ListItem[]) => void>();
        const deadline = {
          id: 'target',
          type: 'text',
          label: 'Target',
          required: false,
          default: '',
          digits: 'latin',
          countdown: { target, precision, afterZero: 'hold' },
        } as const;
        const field: DynamicField = {
          ...FIELD,
          itemFields: [
            { id: 'city', type: 'text', label: 'City', required: false, default: '' },
            deadline,
            { ...deadline, id: 'locked', label: 'Locked time', operatorEditable: false },
          ],
        };
        const at = (h: number, m: number, s: number) =>
          isoOfInstant(new Date(2027, 1, 8, h, m, s).getTime());
        const saved = target === 'datetime' ? at(17, 42, 59) : '17:42:59';
        const rows = [
          { id: 'one', city: 'تبریز', target: saved, locked: saved, extra: 'retain' },
          { id: 'two', city: 'ارومیه', target: saved, locked: saved },
        ];
        const el = render(rows, onStage, field);
        const click = (parent: Element, caption: string) => {
          const action = [...parent.querySelectorAll('button')].find(
            (button) => button.textContent?.trim() === caption,
          );
          if (!action) throw new Error(`Missing action ${caption}`);
          act(() => action.click());
        };
        click(el, 'Edit rows…');
        const dialog = document.querySelector('[role="dialog"][aria-label="Edit weather rows"]');
        if (!dialog) throw new Error('Missing rows dialog');
        const targetCell = dialog.querySelector(
          '[role="group"][aria-label="weather item 1 Target"]',
        );
        const locked = dialog.querySelector(
          '[role="group"][aria-label="weather item 1 Locked time"]',
        );
        if (!targetCell || !locked) throw new Error('Missing countdown cells');
        const summary = (cell: Element) =>
          cell.querySelector('[data-countdown-target]')?.textContent?.split(' · ').at(-1);
        expect(summary(targetCell)).toBe(initial);
        expect(summary(locked)).toBe(initial);
        expect(locked.querySelector<HTMLButtonElement>('button')?.disabled).toBe(true);
        expect(
          dialog.querySelector<HTMLInputElement>('[aria-label="weather item 1 City"]')?.value,
        ).toBe('تبریز');
        expect(
          dialog.querySelector<HTMLButtonElement>('[aria-label="Add weather item"]')?.disabled,
        ).toBe(true);

        const edit = (action: 'Cancel' | 'Done') => {
          click(targetCell, 'Edit…');
          const editor = document.querySelector(
            '[role="dialog"][aria-label="Edit countdown target"]',
          );
          const time = editor?.querySelector<HTMLInputElement>('[data-datetime-mask="time"]');
          if (!editor || !time) throw new Error('Missing countdown editor');
          expect(time.placeholder).toBe(placeholder);
          expect(time.value).toBe(initial);
          expect(editor.querySelectorAll('[data-datetime-mask="date"]')).toHaveLength(
            target === 'datetime' ? 1 : 0,
          );
          act(() => {
            const ev = new Event('paste', { bubbles: true, cancelable: true });
            Object.defineProperty(ev, 'clipboardData', { value: { getData: () => '۰۹:۰۷:۵۹' } });
            time.dispatchEvent(ev);
          });
          expect(time.value).toBe(edited);
          click(editor, action);
        };

        edit('Cancel');
        expect(summary(targetCell)).toBe(initial);
        edit('Done');
        expect(summary(targetCell)).toBe(edited);
        expect(onStage).not.toHaveBeenCalled();
        click(dialog, 'Apply');
        expect(onStage).toHaveBeenCalledTimes(1);
        expect(onStage).toHaveBeenCalledWith([
          { ...rows[0], target: target === 'datetime' ? at(9, 7, 0) : '09:00' },
          rows[1],
        ]);
        expect(rows[0]?.target).toBe(saved);
      },
    );
  });

  it('renders one typed control per child field and seeds a new row from child defaults', () => {
    const onStage = vi.fn<(next: ListItem[]) => void>();
    const el = render(
      [{ id: 'row-1', city: 'Shiraz', temperature: 27, icon: { assetId: 'img-02' } }],
      onStage,
    );

    expect(el.querySelector('input[aria-label="weather item 1 City"]')).toBeNull();
    expect(el.textContent).toContain('1 row');
    act(() =>
      [...el.querySelectorAll('button')]
        .find((button) => button.textContent?.trim() === 'Edit rows…')
        ?.click(),
    );
    const dialog = document.body.querySelector<HTMLElement>(
      '[role="dialog"][aria-label="Edit weather rows"]',
    );
    expect(
      [...(dialog?.querySelectorAll('button') ?? [])].find(
        (button) => button.textContent?.trim() === 'Apply',
      )?.disabled,
    ).toBe(true);
    expect(
      dialog?.querySelector<HTMLInputElement>('input[aria-label="weather item 1 City"]')?.value,
    ).toBe('Shiraz');
    expect(
      dialog?.querySelector<HTMLInputElement>('input[aria-label="weather item 1 Temperature"]')
        ?.value,
    ).toBe('27');
    const picture = dialog?.querySelector<HTMLButtonElement>(
      'button[aria-label="weather item 1 Icon"]',
    );
    expect(picture?.textContent).toContain('rain.png');
    expect(dialog?.querySelector('textarea[aria-label="weather item 1"]')).toBeNull();

    act(() =>
      dialog?.querySelector<HTMLButtonElement>('button[aria-label="Add weather item"]')?.click(),
    );
    expect(onStage).not.toHaveBeenCalled();
    expect(
      [...(dialog?.querySelectorAll('button') ?? [])].find(
        (button) => button.textContent?.trim() === 'Apply',
      )?.disabled,
    ).toBe(false);
    act(() =>
      [...(dialog?.querySelectorAll('button') ?? [])]
        .find((button) => button.textContent?.trim() === 'Apply')
        ?.click(),
    );
    const next = onStage.mock.calls.at(-1)?.[0] ?? [];
    expect(next[1]).toMatchObject({
      city: 'Tehran',
      temperature: 20,
      icon: { assetId: 'img-01' },
    });
  });

  it('stages the canonical image object while the operator only sees filenames', () => {
    const onStage = vi.fn<(next: ListItem[]) => void>();
    const el = render([{ id: 'row-1', city: 'Tehran', icon: { assetId: 'img-01' } }], onStage);
    act(() =>
      [...el.querySelectorAll('button')]
        .find((button) => button.textContent?.trim() === 'Edit rows…')
        ?.click(),
    );
    const picture = document.body.querySelector<HTMLButtonElement>(
      '[role="dialog"] button[aria-label="weather item 1 Icon"]',
    );
    expect(picture?.textContent).not.toContain('img-01');
    act(() => picture?.click());
    const imageDialog = document.body.querySelector<HTMLElement>(
      '[role="dialog"][aria-label="Choose picture for weather item 1 Icon"]',
    );
    act(() =>
      [...(imageDialog?.querySelectorAll('button') ?? [])]
        .find((button) => button.textContent?.includes('rain.png'))
        ?.click(),
    );
    expect(onStage).not.toHaveBeenCalled();
    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]');
    act(() =>
      [...(dialog?.querySelectorAll('button') ?? [])]
        .find((button) => button.textContent?.trim() === 'Apply')
        ?.click(),
    );
    expect(onStage.mock.calls.at(-1)?.[0]?.[0]).toMatchObject({ icon: { assetId: 'img-02' } });
  });

  it('discards modal edits when Close is used without Apply', () => {
    const onStage = vi.fn<(next: ListItem[]) => void>();
    const el = render([{ id: 'row-1', city: 'Tehran', temperature: 20 }], onStage);
    const open = (): void => {
      [...el.querySelectorAll('button')]
        .find((button) => button.textContent?.trim() === 'Edit rows…')
        ?.click();
    };
    act(open);
    let dialog = document.body.querySelector<HTMLElement>('[role="dialog"]');
    const city = dialog?.querySelector<HTMLInputElement>('input[aria-label="weather item 1 City"]');
    act(() => {
      if (city === undefined || city === null) return;
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(city, 'Shiraz');
      city.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() =>
      [...(dialog?.querySelectorAll('button') ?? [])]
        .find((button) => button.textContent?.trim() === 'Close')
        ?.click(),
    );
    expect(onStage).not.toHaveBeenCalled();

    act(open);
    dialog = document.body.querySelector<HTMLElement>('[role="dialog"]');
    expect(
      dialog?.querySelector<HTMLInputElement>('input[aria-label="weather item 1 City"]')?.value,
    ).toBe('Tehran');
  });

  it('keeps authored locked columns visible but disabled', () => {
    const onStage = vi.fn<(next: ListItem[]) => void>();
    const locked: DynamicField = {
      ...FIELD,
      itemFields:
        FIELD.type === 'list'
          ? FIELD.itemFields?.map((field) =>
              field.id === 'temperature' ? field : { ...field, operatorEditable: false as const },
            )
          : [],
    };
    const el = render(
      [{ id: 'row-1', city: 'Persepolis', temperature: 7, icon: { assetId: 'img-01' } }],
      onStage,
      locked,
    );
    act(() =>
      [...el.querySelectorAll('button')]
        .find((button) => button.textContent?.trim() === 'Edit rows…')
        ?.click(),
    );
    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]');
    expect(
      dialog?.querySelector<HTMLInputElement>('input[aria-label="weather item 1 City"]')?.disabled,
    ).toBe(true);
    expect(
      dialog?.querySelector<HTMLInputElement>('input[aria-label="weather item 1 Temperature"]')
        ?.disabled,
    ).toBe(false);
    expect(
      dialog?.querySelector<HTMLButtonElement>('button[aria-label="weather item 1 Icon"]')
        ?.disabled,
    ).toBe(true);
    expect(
      dialog?.querySelector<HTMLButtonElement>('button[aria-label="Add weather item"]')?.disabled,
    ).toBe(true);
    expect(
      dialog?.querySelector<HTMLButtonElement>('button[aria-label="Remove weather item 1"]')
        ?.disabled,
    ).toBe(true);
    expect(
      dialog?.querySelector<HTMLButtonElement>('button[aria-label="Reorder weather item 1"]')
        ?.disabled,
    ).toBe(true);
    expect(dialog?.textContent).toContain('locked');
  });
});
