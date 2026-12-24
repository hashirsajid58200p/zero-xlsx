import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { inflateRawSync } from 'node:zlib';
import {
  XLSX_MIME_TYPE,
  toXlsx,
  toXlsxBlob,
  toXlsxResponse,
} from '../dist/index.js';

/** Minimal ZIP reader for test verification of generated .xlsx buffers */
function readZipEntries(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();
  const entries = new Map();
  let pos = 0;

  while (pos + 4 <= bytes.byteLength && view.getUint32(pos, true) === 0x04034b50) {
    const method = view.getUint16(pos + 8, true);
    const compSize = view.getUint32(pos + 18, true);
    const nameLen = view.getUint16(pos + 26, true);
    const extraLen = view.getUint16(pos + 28, true);
    const name = decoder.decode(bytes.subarray(pos + 30, pos + 30 + nameLen));
    const dataStart = pos + 30 + nameLen + extraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + compSize);
    const payload = method === 8 ? inflateRawSync(rawSlice) : rawSlice;
    entries.set(name, decoder.decode(payload));
    pos = dataStart + compSize;
  }

  return entries;
}

test('zero-config array export + 2nd arg options produces valid compressed XLSX', async () => {
  const bytes = await toXlsx(
    [
      { firstName: 'Ayesha', monthlySpend: 1200, active: true },
      { firstName: 'Bilal', monthlySpend: 450, active: false },
    ],
    { theme: 'emerald' }
  );

  assert.ok(bytes instanceof Uint8Array);
  assert.equal(bytes[0], 0x50); // 'P'
  assert.equal(bytes[1], 0x4b); // 'K'

  const entries = readZipEntries(bytes);
  assert.ok(entries.has('[Content_Types].xml'));
  assert.ok(entries.has('xl/workbook.xml'));
  assert.ok(entries.has('xl/styles.xml'));
  assert.ok(entries.has('xl/sharedStrings.xml'));
  assert.ok(entries.has('xl/worksheets/sheet1.xml'));

  const appXml = entries.get('docProps/app.xml');
  assert.match(appXml, /<Application>zero-xlsx<\/Application>/);

  const stringsXml = entries.get('xl/sharedStrings.xml');
  assert.match(stringsXml, /First Name/);
  assert.match(stringsXml, /Monthly Spend/);
  assert.match(stringsXml, /Ayesha/);

  const stylesXml = entries.get('xl/styles.xml');
  assert.match(stylesXml, /FF16A34A/); // Emerald header

  const sheetXml = entries.get('xl/worksheets/sheet1.xml');
  assert.match(sheetXml, /state="frozen"/);
  assert.match(sheetXml, /<autoFilter ref="A1:C3"\/>/);
});

test('pre-computed cached <v> summary values, nested dot-path keys, title banner, RTL & print setup', async () => {
  const invoices = [
    {
      id: 'INV-101',
      customer: { name: 'Northstar IT', address: { city: 'Lahore' } },
      amount: 2450.5,
      margin: 0.34,
      dueDate: new Date('2026-12-31T00:00:00Z'),
      portal: 'https://example.com/inv/101',
    },
    {
      id: 'INV-102',
      customer: { name: 'Delta MSP', address: { city: 'Karachi' } },
      amount: -320,
      margin: 0.18,
      dueDate: new Date('2027-01-15T00:00:00Z'),
      portal: 'https://example.com/inv/102',
    },
  ];

  const bytes = await toXlsx({
    theme: 'corporate',
    creator: 'Test Suite',
    sheets: [
      {
        name: 'Q4/2026: Invoices * [Final] Extra Long Name',
        title: 'Q4 2026 Executive Revenue Report',
        subtitle: 'Generated offline with zero-xlsx',
        print: true,
        rows: invoices,
        columns: [
          { key: 'id', header: 'Invoice #', width: 14, summary: { label: 'Total' } },
          { key: 'customer.name', header: 'Client', summary: 'count' },
          { key: 'customer.address.city', header: 'City' },
          {
            key: 'amount',
            header: 'Amount (PKR)',
            format: { currency: 'PKR', decimals: 0 },
            summary: 'sum',
            style: (v) =>
              typeof v === 'number' && v < 0
                ? { color: '#DC2626', bold: true }
                : { color: '#16A34A' },
          },
          { key: 'margin', header: 'Margin', format: 'percent', summary: 'avg' },
          { key: 'dueDate', header: 'Due Date', format: 'date' },
          {
            header: 'Portal',
            value: (row) => ({ text: 'View Invoice', url: row.portal }),
          },
          {
            header: 'With Tax',
            format: 'currency',
            value: (_row, i) => ({ formula: `D${i + 4}*1.15`, result: Number((invoices[i].amount * 1.15).toFixed(2)) }),
          },
        ],
      },
      {
        name: 'اردو رپورٹ',
        theme: 'midnight',
        rtl: true,
        print: { orientation: 'portrait', paperSize: 'letter', fitToWidth: 1, fitToHeight: 1 },
        rows: [{ metric: 'کل رسیدیں', value: 2 }],
      },
    ],
  });

  const entries = readZipEntries(bytes);
  assert.ok(entries.has('xl/worksheets/sheet1.xml'));
  assert.ok(entries.has('xl/worksheets/sheet2.xml'));
  assert.ok(entries.has('xl/worksheets/_rels/sheet1.xml.rels'));

  // Required Excel fills (none + gray125) and custom numFmts >= 164
  const stylesXml = entries.get('xl/styles.xml');
  assert.match(stylesXml, /<patternFill patternType="none"\/>/);
  assert.match(stylesXml, /<patternFill patternType="gray125"\/>/);
  assert.match(stylesXml, /numFmtId="164"/);
  assert.match(stylesXml, /FFDC2626/);
  assert.match(stylesXml, /FF1E3A8A/);

  // Nested dot-path strings present
  const stringsXml = entries.get('xl/sharedStrings.xml');
  assert.match(stringsXml, /Northstar IT/);
  assert.match(stringsXml, /Lahore/);
  assert.match(stringsXml, /Karachi/);
  assert.match(stringsXml, /Q4 2026 Executive Revenue Report/);

  // Sheet name sanitized to <= 31 chars without illegal chars
  const workbookXml = entries.get('xl/workbook.xml');
  const match = workbookXml.match(/name="([^"]+)"/);
  assert.ok(match);
  assert.ok(match[1].length <= 31);
  assert.doesNotMatch(match[1], /[\\/*?:[\]]/);

  // Strict ECMA-376 tag order:
  // sheetPr -> sheetViews -> sheetFormatPr -> cols -> sheetData -> autoFilter -> mergeCells -> hyperlinks -> pageMargins -> pageSetup
  const sheet1 = entries.get('xl/worksheets/sheet1.xml');
  const order = [
    sheet1.indexOf('<sheetPr>'),
    sheet1.indexOf('<sheetViews>'),
    sheet1.indexOf('<sheetFormatPr '),
    sheet1.indexOf('<cols>'),
    sheet1.indexOf('<sheetData>'),
    sheet1.indexOf('<autoFilter '),
    sheet1.indexOf('<mergeCells '),
    sheet1.indexOf('<hyperlinks>'),
    sheet1.indexOf('<pageMargins '),
    sheet1.indexOf('<pageSetup '),
  ];
  for (let i = 0; i < order.length; i++) {
    assert.ok(order[i] !== -1, `Expected OOXML tag index ${i} to be present`);
    if (i > 0) {
      assert.ok(order[i - 1] < order[i], `OOXML tag order violated at index ${i}`);
    }
  }

  // Shifted row positions because Row 1 = title, Row 2 = subtitle, Row 3 = header, Rows 4-5 = data
  assert.match(sheet1, /ySplit="3" topLeftCell="A4"/);
  assert.match(sheet1, /<autoFilter ref="A3:H5"\/>/);
  assert.match(sheet1, /<mergeCell ref="A1:H1"\/>/);
  assert.match(sheet1, /<mergeCell ref="A2:H2"\/>/);

  // Live Excel summary formulas WITH pre-computed cached <v> values!
  assert.match(sheet1, /<f>COUNTA\(B4:B5\)<\/f><v>2<\/v>/);
  assert.match(sheet1, /<f>SUM\(D4:D5\)<\/f><v>2130\.5<\/v>/);
  assert.match(sheet1, /<f>AVERAGE\(E4:E5\)<\/f><v>0\.26<\/v>/);
  assert.match(sheet1, /orientation="landscape" fitToWidth="1" fitToHeight="0"/);

  // Sheet 2 RTL + portrait letter print setup
  const sheet2 = entries.get('xl/worksheets/sheet2.xml');
  assert.match(sheet2, /rightToLeft="1"/);
  assert.match(sheet2, /paperSize="1" orientation="portrait" fitToWidth="1" fitToHeight="1"/);

  // Hyperlink relationship file
  const rels = entries.get('xl/worksheets/_rels/sheet1.xml.rels');
  assert.match(rels, /Target="https:\/\/example\.com\/inv\/101"/);
});

test('neutralizes Excel formula injection in plain strings while preserving UTF-8 and explicit formulas', async () => {
  const bytes = await toXlsx({
    rows: [
      {
        payload: "=CMD|' /C calc'!A0",
        urdu: 'سلام دنیا — رپورٹ',
        xmlChars: 'A < B & C > "D" \x00\x07',
        safeFormula: { formula: '=1+1', result: 2 },
      },
    ],
  });

  const entries = readZipEntries(bytes);
  const strings = entries.get('xl/sharedStrings.xml');
  assert.match(strings, /&apos;=CMD/);
  assert.match(strings, /سلام دنیا — رپورٹ/);
  assert.match(strings, /A &lt; B &amp; C &gt; &quot;D&quot;/);
  assert.doesNotMatch(strings, /\x00|\x07/);

  const sheet = entries.get('xl/worksheets/sheet1.xml');
  assert.match(sheet, /<f>1\+1<\/f><v>2<\/v>/);
});

test('handles empty rows, duplicate sheet names, min/max summaries, and uncompressed STORE mode', async () => {
  const bytes = await toXlsx({
    compress: false,
    sheets: [
      { name: 'Report', rows: [] },
      {
        name: 'Report',
        rows: [
          { score: 10, note: null },
          { score: 42, note: undefined },
          { score: 25, note: Number.NaN },
        ],
        columns: [
          { key: 'score', header: 'Min Score', summary: 'min' },
          { key: 'score', header: 'Max Score', summary: 'max' },
          { key: 'note', header: 'Note' },
        ],
      },
    ],
  });

  const entries = readZipEntries(bytes);
  const wbXml = entries.get('xl/workbook.xml');
  assert.match(wbXml, /name="Report"/);
  assert.match(wbXml, /name="Report \(2\)"/);

  const sheet2 = entries.get('xl/worksheets/sheet2.xml');
  assert.match(sheet2, /<f>MIN\(A2:A4\)<\/f><v>10<\/v>/);
  assert.match(sheet2, /<f>MAX\(B2:B4\)<\/f><v>42<\/v>/);
});

test('toXlsxBlob and toXlsxResponse return valid MIME type and download headers', async () => {
  const rows = [{ item: 'Server Hosting', cost: 49 }];
  const blob = await toXlsxBlob(rows, { theme: 'minimal' });
  assert.equal(blob.type, XLSX_MIME_TYPE);
  assert.ok(blob.size > 200);

  const res = await toXlsxResponse(rows, 'monthly-report', { theme: 'emerald' });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), XLSX_MIME_TYPE);
  assert.equal(
    res.headers.get('content-disposition'),
    'attachment; filename="monthly-report.xlsx"'
  );
  const body = new Uint8Array(await res.arrayBuffer());
  assert.equal(body[0], 0x50);
  assert.equal(body[1], 0x4b);
});

test('CLI converts JSON file into styled .xlsx with title and landscape print flags', () => {
  const dir = mkdtempSync(join(tmpdir(), 'zero-xlsx-cli-'));
  try {
    const jsonFile = join(dir, 'sales.json');
    const xlsxFile = join(dir, 'sales.xlsx');
    writeFileSync(
      jsonFile,
      JSON.stringify([
        { region: 'EMEA', revenue: 15000 },
        { region: 'APAC', revenue: 22400 },
      ])
    );

    const out = execFileSync(
      process.execPath,
      [
        'dist/cli.js',
        jsonFile,
        '-o',
        xlsxFile,
        '--theme',
        'emerald',
        '--title',
        'Regional Revenue',
        '--landscape',
      ],
      { encoding: 'utf8' }
    );
    assert.match(out, /Exported 2 rows/);

    const bytes = readFileSync(xlsxFile);
    assert.equal(bytes[0], 0x50);
    assert.equal(bytes[1], 0x4b);

    const entries = readZipEntries(bytes);
    const sheet1 = entries.get('xl/worksheets/sheet1.xml');
    assert.match(sheet1, /orientation="landscape"/);
    const strings = entries.get('xl/sharedStrings.xml');
    assert.match(strings, /Regional Revenue/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
