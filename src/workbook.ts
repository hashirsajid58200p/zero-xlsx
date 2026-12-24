import { SharedStringsRegistry } from './sharedStrings';
import { buildWorksheet, type BuiltSheet } from './sheet';
import { StyleRegistry } from './styles';
import type {
  ArrayExportOptions,
  SheetInput,
  WorkbookInput,
  XlsxInput,
} from './types';
import { escapeXml, sanitizeSheetName } from './xml';
import { createZip, type ZipEntry } from './zip';

export const XLSX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function normalizeInput<T extends Record<string, unknown>>(
  input: XlsxInput<T>,
  options?: ArrayExportOptions<T>
): WorkbookInput {
  if (Array.isArray(input)) {
    const { creator, compress, ...sheetOpts } = options ?? {};
    return {
      creator,
      compress,
      theme: sheetOpts.theme,
      escapeFormulas: sheetOpts.escapeFormulas,
      sheets: [{ name: sheetOpts.name ?? 'Sheet1', ...sheetOpts, rows: input }],
    };
  }
  if ('sheets' in input) {
    return input;
  }
  const sheet = input as SheetInput<T>;
  return {
    sheets: [sheet],
    theme: sheet.theme,
    escapeFormulas: sheet.escapeFormulas,
  };
}

/**
 * Converts typed JSON rows, a single sheet config, or a multi-sheet workbook
 * into a styled, spec-compliant `.xlsx` file (`Uint8Array`). Zero runtime dependencies.
 */
export async function toXlsx<
  T extends Record<string, unknown> = Record<string, unknown>,
>(input: readonly T[], options?: ArrayExportOptions<T>): Promise<Uint8Array>;
export async function toXlsx<
  T extends Record<string, unknown> = Record<string, unknown>,
>(input: SheetInput<T> | WorkbookInput): Promise<Uint8Array>;
export async function toXlsx<
  T extends Record<string, unknown> = Record<string, unknown>,
>(input: XlsxInput<T>, options?: ArrayExportOptions<T>): Promise<Uint8Array>;
export async function toXlsx<
  T extends Record<string, unknown> = Record<string, unknown>,
>(input: XlsxInput<T>, options?: ArrayExportOptions<T>): Promise<Uint8Array> {
  const wb = normalizeInput(input, options);
  const defaultTheme = wb.theme ?? 'clean';
  const defaultEscapeFormulas = wb.escapeFormulas ?? true;
  const creator = wb.creator ?? 'zero-xlsx';
  const compress = wb.compress ?? true;

  const rawSheets =
    wb.sheets.length > 0 ? wb.sheets : [{ name: 'Sheet1', rows: [] }];

  const styles = new StyleRegistry();
  const sharedStrings = new SharedStringsRegistry();
  const usedNames = new Set<string>();

  const builtSheets: BuiltSheet[] = rawSheets.map((sheetInput, idx) => {
    const safeName = sanitizeSheetName(
      sheetInput.name ?? `Sheet${idx + 1}`,
      usedNames
    );
    return buildWorksheet(
      sheetInput,
      safeName,
      defaultTheme,
      defaultEscapeFormulas,
      styles,
      sharedStrings
    );
  });

  const nowIso = new Date().toISOString();

  // [Content_Types].xml
  const sheetOverrides = builtSheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('');

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheetOverrides}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`;

  // _rels/.rels
  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`;

  // docProps/core.xml & docProps/app.xml
  const corePropsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:creator>${escapeXml(
    creator
  )}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:modified></cp:coreProperties>`;

  const appPropsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>zero-xlsx</Application></Properties>`;

  // xl/workbook.xml
  const sheetsTagXml = builtSheets
    .map(
      (s, i) =>
        `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
    )
    .join('');
  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetsTagXml}</sheets></workbook>`;

  // xl/_rels/workbook.xml.rels
  const sheetRels = builtSheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('');
  const stylesRelId = builtSheets.length + 1;
  const stringsRelId = builtSheets.length + 2;
  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheetRels}<Relationship Id="rId${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId${stringsRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>`;

  const entries: ZipEntry[] = [
    { name: '[Content_Types].xml', data: contentTypesXml },
    { name: '_rels/.rels', data: rootRelsXml },
    { name: 'docProps/core.xml', data: corePropsXml },
    { name: 'docProps/app.xml', data: appPropsXml },
    { name: 'xl/workbook.xml', data: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', data: workbookRelsXml },
    { name: 'xl/styles.xml', data: styles.toXml() },
    { name: 'xl/sharedStrings.xml', data: sharedStrings.toXml() },
  ];

  builtSheets.forEach((sheet, idx) => {
    entries.push({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      data: sheet.xml,
    });
    if (sheet.relsXml) {
      entries.push({
        name: `xl/worksheets/_rels/sheet${idx + 1}.xml.rels`,
        data: sheet.relsXml,
      });
    }
  });

  return createZip(entries, compress);
}

function normalizeFilename(filename: string): string {
  const safe = filename.replace(/[\r\n"\\]/g, '').trim();
  const base = safe || 'export.xlsx';
  return base.toLowerCase().endsWith('.xlsx') ? base : `${base}.xlsx`;
}

/**
 * Generates an `.xlsx` `Blob` ready for Browser or Edge environments.
 */
export async function toXlsxBlob<
  T extends Record<string, unknown> = Record<string, unknown>,
>(input: XlsxInput<T>, options?: ArrayExportOptions<T>): Promise<Blob> {
  const bytes = await toXlsx(input, options);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type: XLSX_MIME_TYPE });
}

/**
 * Generates a Web Standard `Response` with `.xlsx` download headers.
 * Ideal for Next.js App Router, Hono, Cloudflare Workers, Deno, and Bun.
 */
export async function toXlsxResponse<
  T extends Record<string, unknown> = Record<string, unknown>,
>(
  input: XlsxInput<T>,
  filename = 'export.xlsx',
  options?: ArrayExportOptions<T>
): Promise<Response> {
  const bytes = await toXlsx(input, options);
  const safeName = normalizeFilename(filename);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Response(copy, {
    status: 200,
    headers: {
      'Content-Type': XLSX_MIME_TYPE,
      'Content-Disposition': `attachment; filename="${safeName}"`,
      'Content-Length': String(copy.byteLength),
      'Cache-Control': 'no-store',
    },
  });
}

/**
 * Triggers an instant `.xlsx` file download in the browser.
 */
export async function downloadXlsx<
  T extends Record<string, unknown> = Record<string, unknown>,
>(
  input: XlsxInput<T>,
  filename = 'export.xlsx',
  options?: ArrayExportOptions<T>
): Promise<void> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    throw new Error('downloadXlsx() can only be called in a browser environment.');
  }
  const blob = await toXlsxBlob(input, options);
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = normalizeFilename(filename);
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    URL.revokeObjectURL(url);
  }
}
