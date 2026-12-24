<p align="center">
  <img src="https://raw.githubusercontent.com/hashirsajid58200p/zero-xlsx/main/assets/icon-256.png" width="96" height="96" alt="zero-xlsx logo" />
</p>

<h1 align="center">zero-xlsx</h1>

<p align="center">
  <strong>Export typed JSON arrays to styled <code>.xlsx</code> spreadsheets in Node.js, browsers, and Edge runtimes.</strong><br />
  Zero dependencies · 10.5 KB gzipped (unminified, readable build) · Built-in TypeScript types · Pre-computed Excel summary formulas.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/zero-xlsx"><img src="https://img.shields.io/npm/v/zero-xlsx?color=16A34A&style=flat-square" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/zero-xlsx"><img src="https://img.shields.io/npm/dm/zero-xlsx?color=22C55E&style=flat-square" alt="npm monthly downloads" /></a>
  <a href="https://github.com/hashirsajid58200p/zero-xlsx/actions/workflows/ci.yml"><img src="https://github.com/hashirsajid58200p/zero-xlsx/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/dependencies-0-16A34A?style=flat-square" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/gzipped-10.5%20KB-22C55E?style=flat-square" alt="10.5 KB gzipped" />
  <a href="https://github.com/hashirsajid58200p/zero-xlsx/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-MIT-111112?style=flat-square" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="https://hashirsajid58200p.github.io/zero-xlsx/"><strong>Live Browser Playground</strong></a> ·
  <a href="https://www.npmjs.com/package/zero-xlsx">npm</a> ·
  <a href="https://github.com/hashirsajid58200p/zero-xlsx">GitHub</a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/hashirsajid58200p/zero-xlsx/main/docs/social-preview.png" alt="zero-xlsx JSON to styled Excel preview" width="760" />
</p>

---

## Install

```bash
npm install zero-xlsx
```

Supports **Node.js 18+**, **Browsers**, **Cloudflare Workers**, **Vercel Edge**, **Deno**, and **Bun** with zero Node.js built-ins or polyfills in the library bundle.

---

## Quick Start

```ts
import { toXlsx } from 'zero-xlsx';

interface Invoice {
  id: string;
  customer: { name: string; city: string };
  amount: number;
  margin: number;
  dueDate: Date;
}

const bytes = await toXlsx<Invoice>(invoices, {
  theme: 'emerald',
  title: 'Q4 2026 Revenue Report',
  print: true,
  columns: [
    { key: 'id', header: 'Invoice #', width: 14, summary: { label: 'Totals' } },
    { key: 'customer.name', header: 'Client', summary: 'count' },
    { key: 'customer.city', header: 'City' },
    {
      key: 'amount',
      header: 'Amount',
      format: 'currency',
      summary: 'sum',
      style: (v) =>
        typeof v === 'number' && v < 0
          ? { color: '#DC2626', bold: true }
          : { color: '#15803D', bold: true },
    },
    { key: 'margin', header: 'Margin', format: 'percent', summary: 'avg' },
    { key: 'dueDate', header: 'Due Date', format: 'date' },
  ],
});
```

### Rendered Spreadsheet Output

| Invoice # | Client | City | Amount | Margin | Due Date |
| :--- | :--- | :--- | ---: | ---: | :---: |
| INV-2026-01 | Northstar IT Solutions | Lahore | $2,450.50 | 34.0% | 2026-12-31 |
| INV-2026-02 | Delta Managed Services | Karachi | $1,890.00 | 28.0% | 2027-01-05 |
| INV-2026-03 | Atlas Cloud Ops | Islamabad | ($320.00) | 12.0% | 2027-01-12 |
| **Totals** | **3** `=COUNTA(B3:B5)` | | **$4,020.50** `=SUM(D3:D5)` | **24.7%** `=AVERAGE(E3:E5)` | |

Every summary cell writes both the live OOXML `<f>` formula and the pre-computed `<v>` cached result, so totals display immediately in macOS Quick Look, Gmail previews, mobile viewers, and spreadsheets that do not recalculate on open.

---

## Contents

- [Runtime Guides (Node, Browser, Next.js / Edge, CLI)](#runtime-guides)
- [Built-in Themes](#built-in-themes)
- [Comparison & Trade-offs](#comparison--trade-offs)
- [API Reference](#api-reference)
- [Measured Benchmark](#measured-benchmark)
- [Security](#security)
- [Architecture](#architecture)

---

## Runtime Guides

<details open>
<summary><strong>Zero-config array export (Node.js / Bun / Deno)</strong></summary>

```ts
import { writeFileSync } from 'node:fs';
import { toXlsx } from 'zero-xlsx';

const xlsx = await toXlsx([
  { firstName: 'Ayesha', monthlySpend: 1200, active: true },
  { firstName: 'Bilal', monthlySpend: 450, active: false },
]);

writeFileSync('customers.xlsx', xlsx);
```

Columns are inferred automatically, headers are humanized (`First Name`, `Monthly Spend`), widths adjust to content, and the header row is frozen with AutoFilter enabled.

</details>

<details>
<summary><strong>Next.js App Router, Hono, & Cloudflare Workers (Web Response)</strong></summary>

```ts
import { toXlsxResponse } from 'zero-xlsx';

export async function GET() {
  const rows = await db.invoices.findMany();
  return toXlsxResponse(rows, 'q4-invoices.xlsx', {
    theme: 'corporate',
    print: true,
  });
}
```

Sets `Content-Type`, `Content-Disposition`, `Content-Length`, and `Cache-Control: no-store` headers automatically.

</details>

<details>
<summary><strong>Browser direct download & Blob</strong></summary>

```ts
import { downloadXlsx, toXlsxBlob } from 'zero-xlsx';

// Trigger an immediate file download in the browser
await downloadXlsx(rows, 'report.xlsx', { theme: 'emerald' });

// Or obtain a Blob for uploading or sharing
const blob = await toXlsxBlob(rows);
```

</details>

<details>
<summary><strong>Multi-sheet workbooks, hyperlinks, & RTL (Urdu / Arabic / Hebrew)</strong></summary>

```ts
import { toXlsx } from 'zero-xlsx';

const bytes = await toXlsx({
  theme: 'corporate',
  sheets: [
    {
      name: 'Invoices',
      title: 'Q4 Invoices',
      subtitle: 'All figures in PKR',
      rows: invoices,
      columns: [
        { key: 'id', header: 'Invoice #' },
        { key: 'amount', header: 'Amount', format: { currency: 'PKR', decimals: 0 }, summary: 'sum' },
        { header: 'Portal', value: (row) => ({ text: 'Open', url: row.portalUrl }) },
      ],
    },
    {
      name: 'اردو رپورٹ',
      theme: 'midnight',
      title: 'ماہانہ مالیاتی خلاصہ',
      rtl: true,
      rows: [{ item: 'کلاؤڈ ہوسٹنگ', cost: 45000 }],
      columns: [
        { key: 'item', header: 'تفصیل', summary: { label: 'کل رقم' } },
        { key: 'cost', header: 'رقم (PKR)', format: { currency: 'PKR', decimals: 0 }, summary: 'sum' },
      ],
    },
  ],
});
```

</details>

<details>
<summary><strong>Zero-config CLI (<code>npx zero-xlsx</code>)</strong></summary>

Convert a JSON file or piped stream into a styled `.xlsx` report:

```bash
npx zero-xlsx data.json -o report.xlsx --theme emerald --title "Q4 Sales" --landscape

# Or pipe from stdin
cat invoices.json | npx zero-xlsx -o invoices.xlsx --theme corporate --rtl
```

| Flag | Description |
| :--- | :--- |
| `-o, --out <file>` | Output `.xlsx` path (default: `<input>.xlsx` or `export.xlsx`) |
| `-t, --theme <name>` | `clean`, `emerald`, `corporate`, `minimal`, or `midnight` |
| `-s, --sheet <name>` | Worksheet tab name |
| `--title <text>` | Add a merged report title banner at Row 1 |
| `--subtitle <text>` | Add a merged subtitle banner beneath `--title` |
| `--landscape` | Enable print-ready Landscape A4 fit-to-1-page-wide setup |
| `--rtl` | Enable Right-to-Left worksheet layout |
| `--no-freeze` | Disable frozen header row |
| `--no-filter` | Disable Excel AutoFilter dropdowns |

</details>

---

## Built-in Themes

| Theme | Header Fill | Zebra Striping | Summary Row |
| :--- | :--- | :--- | :--- |
| `'clean'` *(default)* | Slate `#F1F5F9` | `#F8FAFC` | Soft indigo `#EEF2FF` |
| `'emerald'` | Emerald `#16A34A` | `#F0FDF4` | Mint `#DCFCE7` |
| `'corporate'` | Navy `#1E3A8A` | `#F3F6FB` | Ice blue `#DBEAFE` |
| `'minimal'` | White `#FFFFFF` | Off | Light neutral `#F4F4F5` |
| `'midnight'` | Obsidian `#18181B` | `#F8FAFC` | Slate `#E2E8F0` |

---

## Comparison & Trade-offs

*Snapshot verified against public npm registry metadata as of December 2026.*

| Capability | `exceljs` (`4.4.0`) | `xlsx` (`0.18.5` npm) | `write-excel-file` (`4.1.23`) | **`zero-xlsx` (`0.1.1`)** |
| :--- | :---: | :---: | :---: | :---: |
| **Write styled `.xlsx`** | Yes (manual setup) | Paid Pro edition | Yes (per-cell options) | **Yes (1-line themes + conditional)** |
| **Read / parse `.xlsx`** | **Yes** | **Yes** | No *(separate package)* | **No (write-only)** |
| **Runtime Dependencies** | 9 | 7 | 2 | **0** |
| **Library Gzipped Size** | ~500 KB | ~150 KB | ~25 KB | **10.5 KB** *(unminified)* |
| **Edge / Workers Support** | Requires polyfills | Partial | Yes | **Native (0 Node built-ins)** |
| **Cached `<v>` Summary Formulas** | Manual | Manual | No | **Automatic** |
| **Merged Title, Print Fit, RTL** | Manual XML/API | Paid / Manual | Manual | **1-line options** |
| **Formula Injection Guard** | Opt-in manual | Opt-in manual | Opt-in manual | **Enabled by default** |
| **Last npm Release** | Oct 2023 | Mar 2022 | Dec 2026 | **Dec 2026** |

### When to Choose Another Library
- **Need to read, parse, or modify existing `.xlsx` templates?** Use **SheetJS (`xlsx`)** or **ExcelJS** — `zero-xlsx` is intentionally write-only to stay tiny and dependency-free.
- **Need embedded charts, pivot tables, images, or streaming 1M+ row workbooks?** Use **ExcelJS** or a server-side native library.
- **Need fast, typed JSON-to-styled-`.xlsx` report exports in Node, browsers, or Edge runtimes?** `zero-xlsx` is built specifically for that job.

---

## API Reference

### Exports
- `toXlsx(rows, options?)` / `toXlsx(sheetOrWorkbook)` → `Promise<Uint8Array>`
- `toXlsxBlob(input, options?)` → `Promise<Blob>`
- `toXlsxResponse(input, filename?, options?)` → `Promise<Response>`
- `downloadXlsx(input, filename?, options?)` → `Promise<void>` *(browser only)*
- `XLSX_MIME_TYPE` → `'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'`

<details>
<summary><strong><code>SheetInput&lt;T&gt;</code> options</strong></summary>

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `rows` | `readonly T[]` | required | Array of row objects (supports TypeScript `interface` types) |
| `name` | `string` | `'Sheet1'` | Tab name (sanitized to <=31 Excel-safe chars, deduplicated) |
| `title` | `string` | — | Merged report title banner row at top of sheet |
| `subtitle` | `string` | — | Merged subtitle row beneath `title` |
| `columns` | `ColumnDef<T>[]` | inferred | Column headers, widths, formats, styles, and summary formulas |
| `theme` | `ThemeName` | `'clean'` | `'clean' \| 'emerald' \| 'corporate' \| 'minimal' \| 'midnight'` |
| `freezeHeader` | `boolean` | `true` | Freezes rows above data when scrolling |
| `autoFilter` | `boolean` | `true` | Adds Excel filter dropdowns to header row |
| `zebra` | `boolean` | theme default | Alternating row background striping |
| `rtl` | `boolean` | `false` | Right-to-Left worksheet view (`rightToLeft="1"`) |
| `print` | `boolean \| PrintOptions` | `false` | `true` = Landscape A4, `fitToWidth: 1`, `fitToHeight: 0` |
| `escapeFormulas` | `boolean` | `true` | Neutralizes plain strings starting with `=`, `+`, `-`, `@` |

</details>

<details>
<summary><strong><code>ColumnDef&lt;T&gt;</code> &amp; <code>CellFormat</code> options</strong></summary>

| Option | Type | Description |
| :--- | :--- | :--- |
| `key` | `keyof T \| string` | Top-level key (full autocomplete) or nested dot-path (`'customer.address.city'`) |
| `header` | `string` | Column header label (auto-humanized from `key` if omitted) |
| `value` | `(row, idx) => CellValue` | Custom value extractor; supports primitives, `Date`, `{ text, url }`, `{ formula, result }` |
| `format` | `CellFormat` | `'auto' \| 'text' \| 'number' \| 'integer' \| 'currency' \| 'percent' \| 'date' \| 'datetime' \| { currency, decimals? } \| { custom }` |
| `style` | `CellStyle \| (val, row, idx) => CellStyle` | Static or conditional cell styling (`bold`, `italic`, `color`, `fill`, `align`, `border`, `wrapText`) |
| `summary` | `SummaryType` | `'sum' \| 'avg' \| 'count' \| 'min' \| 'max' \| { label } \| { formula, result? }` |
| `width` / `minWidth` / `maxWidth` | `number` | Fixed column width or auto-width bounds (default `10`–`48`) |

</details>

---

## Measured Benchmark

Reproduce locally with `pnpm run bench` (Node.js v24, 10,000 rows × 7 columns = **70,000 styled cells**, merged title banner, currency/percent/date formats, cached summary formulas, and native Web `CompressionStream('deflate-raw')` compression):

| Metric | Measured Value |
| :--- | ---: |
| **Library Bundle (`dist/index.js`, unminified)** | **42.7 KB raw / 10.5 KB gzipped** |
| **Runtime Dependencies** | **0** |
| **10,000 Rows × 7 Cols (70,000 cells)** | **~200 ms** |
| **Compressed `.xlsx` Output** | **378.9 KB** |

---

## Security

Plain string cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` are prefixed with a leading apostrophe by default (`escapeFormulas: true`) to defend against spreadsheet formula injection (CSV/Excel DDE). Explicit `{ formula: 'SUM(A2:A10)' }` values remain active formulas. Set `escapeFormulas: false` on a sheet or workbook to disable neutralization when exporting trusted formula strings.

---

## Architecture

```mermaid
flowchart LR
  A["Typed JSON Rows / WorkbookInput"] --> B["sheet.ts\nDot-paths · Auto-width · Cached <v> stats"]
  B --> C["styles.ts\nDeduplicated OOXML cellXfs & numFmts"]
  B --> D["sharedStrings.ts\nDeduplicated UTF-8 string pool"]
  B --> E["xml.ts\nFormula-injection guard & ECMA-376 escaping"]
  C & D & E --> F["workbook.ts\nStrict ECMA-376 OOXML parts"]
  F --> G["zip.ts\nPure-TS CRC-32 + Web CompressionStream"]
  G --> H["Uint8Array · Blob · Response · Download · CLI"]
```

---

## Support & Links

<p align="center">
  <a href="https://www.patreon.com/c/HashirSajid"><img src="https://img.shields.io/badge/Patreon-Support-FF424D?style=for-the-badge&logo=patreon&logoColor=white" alt="Support on Patreon" /></a>
  <a href="https://x.com/hs58200p"><img src="https://img.shields.io/badge/X-%40hs58200p-000000?style=for-the-badge&logo=x&logoColor=white" alt="Follow on X" /></a>
  <a href="https://discord.com/users/1348037205976940547"><img src="https://img.shields.io/badge/Discord-hashirsajid58200p-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Connect on Discord" /></a>
  <a href="https://github.com/hashirsajid58200p/zero-xlsx"><img src="https://img.shields.io/badge/GitHub-zero--xlsx-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub Repository" /></a>
</p>

## License

Released under the **[MIT License](./LICENSE)** — Copyright (c) 2026 Hashir Sajid.
