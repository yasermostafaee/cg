import { describe, expect, it } from 'vitest';
import { fileSourceContentToFieldValue, type ListItemField } from '@cg/shared-schema';
import {
  buildStructuredRowsXlsx,
  decodeStructuredText,
  structuredRowsXlsxToCsv,
} from '../src/structured-rows-xlsx.js';
import { readZip, writeZip } from '../src/zip.js';

const decoder = new TextDecoder();
const encoder = new TextEncoder();

describe('buildStructuredRowsXlsx', () => {
  it('decodes Excel CSV text saved as UTF-16LE', () => {
    const text = 'City;Weather\r\nتهران;بارانی';
    const bytes = new Uint8Array(2 + text.length * 2);
    bytes.set([0xff, 0xfe]);
    for (let index = 0; index < text.length; index += 1) {
      const code = text.charCodeAt(index);
      bytes[2 + index * 2] = code & 0xff;
      bytes[3 + index * 2] = code >> 8;
    }
    expect(decodeStructuredText(bytes)).toBe(text);
  });

  it('explains unsupported CSV text encoding', () => {
    expect(() => decodeStructuredText(Uint8Array.from([0xff, 0xff, 0xff]))).toThrow(
      /encoding.*UTF-8.*UTF-16/i,
    );
  });

  it('distinguishes a wrong or damaged workbook from row-value errors', async () => {
    await expect(structuredRowsXlsxToCsv(Uint8Array.from([1, 2, 3]))).rejects.toThrow(
      /wrong file or damaged workbook/i,
    );
  });

  it('writes current values and schema-derived dropdown validation', async () => {
    const fields: ListItemField[] = [
      { id: 'city', type: 'text', label: 'نام شهر', default: '', required: false },
      {
        id: 'temperature',
        type: 'number',
        label: 'دمای شهر',
        default: 0,
        min: -50,
        max: 60,
        required: false,
      },
      {
        id: 'weather',
        type: 'number',
        label: 'نوع آب و هوا',
        default: 0,
        allowedValues: [0, 2, 5],
        allowedValueLabels: { '0': 'بارانی', '2': 'آفتابی', '5': 'ابری' },
        required: false,
      },
    ];
    const bytes = await buildStructuredRowsXlsx({
      fields,
      rows: [{ id: 'row-1', city: 'تهران', temperature: 20, weather: 2 }],
      editableRows: 40,
    });
    const files = await readZip(bytes);
    const data = decoder.decode(files.get('xl/worksheets/sheet1.xml'));
    const choices = decoder.decode(files.get('xl/worksheets/sheet2.xml'));
    const workbook = decoder.decode(files.get('xl/workbook.xml'));

    expect(data).toContain('rightToLeft="1"');
    expect(data).toContain('تهران');
    expect(data).toContain('type="list"');
    expect(data).toContain('sqref="C2:C201"');
    expect(data).toContain('<formula1>_cg_choice_3</formula1>');
    expect(data).toContain('type="decimal" operator="between"');
    expect(data).toContain('آفتابی');
    expect(choices).toContain('بارانی');
    expect(choices).toContain('آفتابی');
    expect(choices).toContain('ابری');
    expect(choices).not.toContain('<v>2</v>');
    expect(workbook).toContain('state="veryHidden"');
    expect(workbook).toContain("'_choices'!$A$1:$A$3");

    const importedCsv = await structuredRowsXlsxToCsv(bytes);
    expect(importedCsv).toContain('تهران,20,آفتابی');
    expect(
      fileSourceContentToFieldValue(importedCsv, 'list', {
        split: false,
        delimiter: '',
        format: 'csv',
        itemFields: fields,
      }),
    ).toEqual([{ id: 'file-1', city: 'تهران', temperature: 20, weather: 2 }]);
  });

  it('writes a native Excel date and time with a formatted column and preserves other text', async () => {
    const fields: ListItemField[] = [
      { id: 'city', type: 'text', label: 'شهر', default: '', required: false },
      { id: 'targetTime', type: 'text', label: 'موعد اذان', default: '', required: false },
      { id: 'note', type: 'text', label: 'توضیح', default: '', required: false },
    ];
    const wallTime = '2027-02-08T19:28:17';
    const invalid = '2027-02-29T19:28:17';
    const withOffset = '2027-02-08T19:28:17+03:30';
    const workbook = await buildStructuredRowsXlsx({
      fields,
      dateTimeFieldIds: ['targetTime'],
      rows: [
        { id: 'one', city: 'تهران', targetTime: wallTime, note: wallTime },
        { id: 'two', city: 'اصفهان', targetTime: '' },
        { id: 'three', city: 'شیراز', targetTime: invalid },
        { id: 'four', city: 'اهواز', targetTime: withOffset },
      ],
    });
    const files = await readZip(workbook);
    const sheetPath = 'xl/worksheets/sheet1.xml';
    const data = decoder.decode(files.get(sheetPath));
    const styles = decoder.decode(files.get('xl/styles.xml'));
    const serial = /<c r="B2" s="3" t="n"><v>([^<]+)<\/v><\/c>/u.exec(data)?.[1];
    expect(Number(serial)).toBeCloseTo(46_426 + (19 * 3600 + 28 * 60 + 17) / 86_400, 9);
    expect(styles).toContain('<numFmt numFmtId="164" formatCode="yyyy-mm-dd hh:mm:ss"/>');
    expect(styles).toContain('<cellXfs count="4">');
    expect(styles).toContain('<xf numFmtId="164"');
    expect(data).toMatch(/<col min="2" max="2"[^>]*style="3"\/>/u);
    expect(data).toContain('<c r="B3" s="3"/>');
    expect(data).toContain(`<c r="C2" s="2" t="inlineStr"><is><t>${wallTime}</t></is></c>`);

    // A row added in a workbook can inherit the column style without a cell style.
    const addedRow = '<row r="6"><c r="B6"><v>46427.5</v></c></row>';
    files.set(sheetPath, encoder.encode(data.replace('</sheetData>', `${addedRow}</sheetData>`)));
    const csv = await structuredRowsXlsxToCsv(await writeZip(files));
    expect(
      fileSourceContentToFieldValue(csv, 'list', {
        split: false,
        delimiter: '',
        format: 'csv',
        itemFields: fields,
      }),
    ).toEqual([
      { id: 'file-1', city: 'تهران', targetTime: wallTime, note: wallTime },
      { id: 'file-2', city: 'اصفهان', targetTime: '', note: '' },
      { id: 'file-3', city: 'شیراز', targetTime: invalid, note: '' },
      { id: 'file-4', city: 'اهواز', targetTime: withOffset, note: '' },
      { id: 'file-5', city: '', targetTime: '2027-02-09T12:00:00', note: '' },
    ]);
  });
});

describe('structuredRowsXlsxToCsv clock times', () => {
  it('decodes Excel clock cells without changing other formats or text identifiers', async () => {
    const textField = (id: string, label = id): ListItemField => ({
      id,
      label,
      type: 'text',
      default: '',
      required: false,
    });
    const fields: ListItemField[] = [
      textField('maghrib', 'ساعت اذان'),
      textField('seconds'),
      textField('custom'),
      { id: 'plain', label: 'plain', type: 'number', default: 0, required: false },
      { id: 'fraction', label: 'fraction', type: 'number', default: 0, required: false },
      textField('date'),
      textField('elapsed'),
      textField('code'),
    ];
    const files = await readZip(await buildStructuredRowsXlsx({ fields, rows: [] }));
    const stylePath = 'xl/styles.xml';
    const styleXml = decoder
      .decode(files.get(stylePath))
      .replace(
        '<fonts',
        '<numFmts count="1"><numFmt numFmtId="164" formatCode="[$-409]hh\\:mm\\:ss;@"/></numFmts><fonts',
      )
      .replace('cellXfs count="3"', 'cellXfs count="9"')
      .replace(
        '</cellXfs>',
        [18, 21, 164, 12, 14, 46].map((id) => `<xf numFmtId="${String(id)}" xfId="0"/>`).join('') +
          '</cellXfs>',
      );
    files.set(stylePath, encoder.encode(styleXml));
    const dataPath = 'xl/worksheets/sheet1.xml';
    const typedTime = '0.8111111111111111';
    const timeWithSeconds = String((2 * 3600 + 6 * 60 + 7) / 86_400);
    files.set(
      dataPath,
      encoder.encode(
        decoder.decode(files.get(dataPath)).replace(
          /<row r="2"[^>]*>.*?<\/row>/u,
          `<row r="2">
            <c r="A2" s="3"><v>${typedTime}</v></c>
            <c r="B2" s="4" t="n"><v>${timeWithSeconds}</v></c>
            <c r="C2" s="5"><v>${timeWithSeconds}</v></c>
            <c r="D2"><v>${typedTime}</v></c>
            <c r="E2" s="6"><v>${typedTime}</v></c>
            <c r="F2" s="7"><v>46000.5</v></c>
            <c r="G2" s="8"><v>1.5</v></c>
            <c r="H2" s="3" t="inlineStr"><is><t>007</t></is></c>
          </row>`,
        ),
      ),
    );

    const csv = await structuredRowsXlsxToCsv(await writeZip(files));
    expect(
      fileSourceContentToFieldValue(csv, 'list', {
        split: false,
        delimiter: '',
        format: 'csv',
        itemFields: fields,
      }),
    ).toEqual([
      {
        id: 'file-1',
        maghrib: '19:28',
        seconds: '02:06:07',
        custom: '02:06:07',
        plain: Number(typedTime),
        fraction: Number(typedTime),
        date: '46000.5',
        elapsed: '1.5',
        code: '007',
      },
    ]);
  });

  it.each([
    { date1904: false, serial: 40_729 },
    { date1904: true, serial: 39_267 },
  ])(
    'decodes an Excel date and time without assigning a timezone (date1904=$date1904)',
    async ({ date1904, serial }) => {
      const fields: ListItemField[] = [
        { id: 'targetTime', label: 'موعد اذان', type: 'text', default: '', required: false },
        { id: 'custom', label: 'موعد دوم', type: 'text', default: '', required: false },
        { id: 'serial', label: 'Serial', type: 'number', default: 0, required: false },
      ];
      const files = await readZip(await buildStructuredRowsXlsx({ fields, rows: [] }));
      if (date1904) {
        const workbookPath = 'xl/workbook.xml';
        const workbook = decoder
          .decode(files.get(workbookPath))
          .replace('<sheets>', '<workbookPr date1904="1"/><sheets>');
        files.set(workbookPath, encoder.encode(workbook));
      }

      const stylePath = 'xl/styles.xml';
      const styleXml = decoder
        .decode(files.get(stylePath))
        .replace(
          '<fonts',
          '<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd&quot;T&quot;hh:mm:ss"/></numFmts><fonts',
        )
        .replace('cellXfs count="3"', 'cellXfs count="5"')
        .replace('</cellXfs>', '<xf numFmtId="22"/><xf numFmtId="164"/></cellXfs>');
      files.set(stylePath, encoder.encode(styleXml));
      const value = serial + (19 * 3600 + 28 * 60 + 17) / 86_400;
      const dataPath = 'xl/worksheets/sheet1.xml';
      const sheet = decoder
        .decode(files.get(dataPath))
        .replace(/<col min="2"[^>]*\/>/u, '<col min="2" max="2" style="4"/>')
        .replace(
          /<row r="2"[^>]*>.*?<\/row>/u,
          `<row r="2">
          <c r="A2" s="3"><v>${String(value)}</v></c>
          <c r="B2"><v>${String(value)}</v></c>
          <c r="C2" s="0"><v>${String(value)}</v></c>
        </row>`,
        );
      files.set(dataPath, encoder.encode(sheet));

      const csv = await structuredRowsXlsxToCsv(await writeZip(files));
      expect(
        fileSourceContentToFieldValue(csv, 'list', {
          split: false,
          delimiter: '',
          format: 'csv',
          itemFields: fields,
        }),
      ).toEqual([
        {
          id: 'file-1',
          targetTime: '2011-07-05T19:28:17',
          custom: '2011-07-05T19:28:17',
          serial: value,
        },
      ]);
    },
  );
});
