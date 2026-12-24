<p align="center">
  <img src="./assets/icon-256.png" width="96" height="96" alt="zero-xlsx logo" />
</p>

<h1 align="center">zero-xlsx</h1>

<p align="center">
  <strong>Zero-dependency, ~8.1 KB gzipped TypeScript JSON-to-XLSX exporter for Node, Browser, and Edge runtimes.</strong><br />
  Styled executive themes, pre-computed cached Excel formulas, auto-width columns, print setup, RTL support, and formula-injection defense — in one call.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/zero-xlsx"><img src="https://img.shields.io/badge/npm-zero--xlsx-16A34A?style=flat-square&logo=npm&logoColor=white" alt="npm zero-xlsx" /></a>
  <img src="https://img.shields.io/badge/gzipped-8.1%20KB-22C55E?style=flat-square" alt="8.1 KB gzipped" />
  <img src="https://img.shields.io/badge/dependencies-0-16A34A?style=flat-square" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/TypeScript-First-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript First" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-111112?style=flat-square" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="https://www.patreon.com/c/HashirSajid"><img src="https://img.shields.io/badge/Tip%20Me-Patreon-FF424D?style=for-the-badge&logo=patreon&logoColor=white" alt="Tip me on Patreon" /></a>
  <a href="https://x.com/hs58200p"><img src="https://img.shields.io/badge/Follow%20on%20X-%40hs58200p-000000?style=for-the-badge&logo=x&logoColor=white" alt="Follow on X" /></a>
  <a href="https://discord.com/users/1348037205976940547"><img src="https://img.shields.io/badge/Discord-hashirsajid58200p-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Connect on Discord" /></a>
  <a href="https://github.com/hashirsajid58200p"><img src="https://img.shields.io/badge/GitHub-hashirsajid58200p-181717?style=for-the-badge&logo=github&logoColor=white" alt="Follow on GitHub" /></a>
</p>

<p align="center">
  <img src="./docs/social-preview.png" alt="zero-xlsx preview converting JSON to styled Excel spreadsheet" width="760" />
</p>

---

## Why `zero-xlsx` Exists

90% of Excel exports in web apps are typed JSON arrays turned into clean, styled reports. Existing libraries force painful trade-offs:

| Feature | `exceljs` | `xlsx` (SheetJS npm) | `write-excel-file` | **`zero-xlsx`** |
| :--- | :---: | :---: | :---: | :---: |
| **Gzipped Size** | ~500 KB | ~150 KB | ~25 KB | **8.1 KB** |
| **Runtime Dependencies** | 9 | 7 | 2 | **0** |
| **Edge / Workers / Browser** | Node polyfill pain | Partial | Yes | **Native (Zero Polyfill)** |
| **Built-in Executive Themes** | Manual (80+ lines) | Paid Pro only | Manual | **5 Themes (`emerald`, `corporate`, ...)** |
| **Cached Formula `<v>` Values** | Manual | No | No *(shows 0 in previews)* | **Automatic (`sum`, `avg`, `count`, `min`, `max`)** |
| **Title Banner + Print Fit-to-Page + RTL** | Manual XML | No | No | **1-Line Built-in** |
| **Nested Dot-Path Keys (`a.b.c`)** | No | No | No | **Built-in** |
| **Formula Injection Defense** | No | No | No | **Default ON (`escapeFormulas`)** |
| **Zero-Config CLI (`npx`)** | No | Separate | No | **Included** |
| **Maintenance Status** | Unmaintained (2023) | Frozen on npm (2022) | Active | **Modern 2026 TS/ESM** |

---

## Install

```bash
npm install zero-xlsx
# or
pnpm add zero-xlsx
# or
bun add zero-xlsx
```

Works natively in **Node.js 18+**, **Browsers**, **Cloudflare Workers**, **Vercel Edge**, **Deno**, and **Bun** — zero polyfills required.

---

## Quick Start

### 1. One-Line Zero-Config Export

```ts
import { toXlsx } from 'zero-xlsx';

const bytes = await toXlsx(
  [
    { firstName: 'Ayesha', monthlySpend: 1200, active: true },
    { firstName: 'Bilal', monthlySpend: 450, active: false },
  ],
  { theme: 'emerald' }
);
```

Automatically humanizes headers (`First Name`, `Monthly Spend`), sizes columns cleanly, freezes the header row, enables Excel AutoFilter dropdowns, and applies zebra striping.

### 2. Full Styled Executive Report (Cached Formulas, Nested Keys, Print-Ready)

```ts
import { toXlsx } from 'zero-xlsx';

const bytes = await toXlsx({
  theme: 'emerald',
  sheets: [
    {
      name: 'Q4 Invoices',
      title: 'Q4 2026 Executive Revenue Report',
      subtitle: 'Exported offline with zero-xlsx',
      print: true, // Landscape A4 + Fit all columns to 1 page wide
      rows: invoices,
      columns: [
        { key: 'id', header: 'Invoice #', width: 15, summary: { label: 'Total' } },
        { key: 'customer.name', header: 'Client', summary: 'count' },
        { key: 'customer.city', header: 'City' },
        {
          key: 'amount',
          header: 'Amount',
          format: { currency: 'PKR', decimals: 0 },
          summary: 'sum', // Writes BOTH <f>SUM(...)</f> AND pre-computed <v> value!
          style: (v) =>
            typeof v === 'number' && v < 0
              ? { color: '#DC2626', bold: true }
              : { color: '#15803D', bold: true },
        },
        { key: 'margin', header: 'Margin', format: 'percent', summary: 'avg' },
        { key: 'dueDate', header: 'Due Date', format: 'date' },
        {
          header: 'Portal',
          value: (row) => ({ text: 'Open Invoice', url: row.portal }),
        },
      ],
    },
  ],
});
```

### 3. Next.js App Router / Hono / Cloudflare Workers (1-Line HTTP Response)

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

### 4. Browser Instant Download

```ts
import { downloadXlsx } from 'zero-xlsx';

button.onclick = () =>
  downloadXlsx(rows, 'report.xlsx', { theme: 'emerald', title: 'Monthly Report' });
```

### 5. RTL Reports (Urdu / Arabic / Hebrew)

```ts
const bytes = await toXlsx(rows, {
  name: 'اردو رپورٹ',
  title: 'ماہانہ سیلز رپورٹ',
  rtl: true,
  theme: 'emerald',
});
```

### 6. Zero-Config CLI (`npx zero-xlsx`)

Convert any JSON array or workbook file straight from your terminal or pipe:

```bash
npx zero-xlsx data.json -o report.xlsx --theme emerald --title "Q4 Sales" --landscape

# Or pipe from curl / jq
cat invoices.json | npx zero-xlsx -o invoices.xlsx --theme corporate --rtl
```

---

## Built-in Themes

| Theme | Header Style | Best For |
| :--- | :--- | :--- |
| `'clean'` *(default)* | Soft slate `#F1F5F9` + subtle borders | Everyday exports & dashboards |
| `'emerald'` | Crisp emerald `#16A34A` + mint zebra | Financial sheets & brand reports |
| `'corporate'` | Deep navy `#1E3A8A` + ice-blue totals | Client-facing & enterprise reports |
| `'minimal'` | Borderless editorial white | Clean raw tables without heavy chrome |
| `'midnight'` | Obsidian `#18181B` header + clean body | Modern SaaS & developer reports |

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

## Measured Benchmark

Run locally anytime with `pnpm run bench` (Node.js v24, 10,000 rows × 7 columns = **70,000 styled cells**, merged title banner, currency/percent/date formatting, live summary formulas with cached `<v>` values, and native DEFLATE compression):

| Metric | Measured Result |
| :--- | ---: |
| **Library Bundle (`dist/index.js`)** | **25.3 KB raw / 8.1 KB gzipped** |
| **Runtime Dependencies** | **0** |
| **10,000 Rows × 7 Cols (70,000 cells)** | **~200 ms** |
| **Compressed `.xlsx` Output** | **378.9 KB** |

---

## Security: Built-in Excel Formula Injection Defense

Plain string cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` are automatically neutralized with a leading apostrophe (`escapeFormulas: true` by default) to prevent CSV/Excel DDE injection attacks — while explicit `{ formula: 'SUM(A2:A10)' }` cells remain active formulas. Set `escapeFormulas: false` to opt out per sheet or workbook.

---

## Development

```bash
pnpm install
pnpm run typecheck
pnpm test
pnpm run bench
```

---

## License

Released under the **[MIT License](./LICENSE)** — Copyright (c) 2026 Hashir Sajid.
