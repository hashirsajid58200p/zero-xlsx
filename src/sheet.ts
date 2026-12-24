import type { SharedStringsRegistry } from './sharedStrings';
import type { StyleRegistry } from './styles';
import { THEMES } from './themes';
import type {
  CellFormat,
  CellStyle,
  CellValue,
  ColumnDef,
  FormulaValue,
  HyperlinkValue,
  PrintOptions,
  SheetInput,
  SummaryType,
  ThemeName,
} from './types';
import {
  colIndexToLetter,
  dateToExcelSerial,
  escapeXml,
  getNestedValue,
  humanizeKey,
  neutralizeFormulaString,
  roundClean,
} from './xml';

export interface BuiltSheet {
  name: string;
  xml: string;
  relsXml: string | null;
}

interface SummaryAccumulator {
  sum: number;
  numCount: number;
  nonEmptyCount: number;
  min: number;
  max: number;
}

function isHyperlink(value: CellValue): value is HyperlinkValue {
  return (
    typeof value === 'object' &&
    value !== null &&
    !(value instanceof Date) &&
    'url' in value &&
    typeof value.url === 'string' &&
    'text' in value &&
    typeof value.text === 'string'
  );
}

function isFormula(value: CellValue): value is FormulaValue {
  return (
    typeof value === 'object' &&
    value !== null &&
    !(value instanceof Date) &&
    'formula' in value &&
    typeof value.formula === 'string'
  );
}

function inferColumns<T extends object>(
  rows: readonly T[]
): ColumnDef<T>[] {
  const seen = new Set<string>();
  const cols: ColumnDef<T>[] = [];
  const sampleLimit = Math.min(rows.length, 50);
  for (let i = 0; i < sampleLimit; i++) {
    const row = rows[i];
    if (!row || typeof row !== 'object') continue;
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        cols.push({
          key: key as keyof T & string,
          header: humanizeKey(key),
        });
      }
    }
  }
  return cols;
}

function estimateDisplayLength(value: CellValue, format?: CellFormat): number {
  if (value === null || value === undefined) return 0;
  if (isHyperlink(value)) return value.text.length;
  if (isFormula(value)) {
    return value.result !== undefined ? String(value.result).length + 2 : 12;
  }
  if (value instanceof Date) {
    return format === 'datetime' ? 17 : 11;
  }
  if (typeof value === 'boolean') return 5;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 0;
    const base = Math.floor(Math.abs(value)).toLocaleString('en-US').length;
    if (format === 'currency') return base + 5;
    if (typeof format === 'object' && 'currency' in format) {
      return base + format.currency.length + (format.decimals ?? 2) + 3;
    }
    if (format === 'percent') return 7;
    if (format === 'number') return base + 4;
    return String(value).length + 1;
  }
  const str = String(value);
  if (!str.includes('\n')) return str.length;
  return str.split('\n').reduce((max, line) => Math.max(max, line.length), 0);
}

function resolveDefaultAlign(
  value: CellValue,
  format?: CellFormat
): 'left' | 'right' | 'center' | undefined {
  if (
    format === 'currency' ||
    format === 'number' ||
    format === 'integer' ||
    format === 'percent' ||
    (typeof format === 'object' && 'currency' in format)
  ) {
    return 'right';
  }
  if (format === 'date' || format === 'datetime') return 'center';
  if (typeof value === 'number') return 'right';
  if (typeof value === 'boolean') return 'center';
  return undefined;
}

function buildSummaryFormula(
  summary: SummaryType,
  range: string,
  acc: SummaryAccumulator
): { formula: string; cached?: number | string } | null {
  if (typeof summary === 'object') {
    if ('formula' in summary) {
      return {
        formula: summary.formula(range).replace(/^=/, ''),
        cached: summary.result,
      };
    }
    return null;
  }
  switch (summary) {
    case 'sum':
      return { formula: `SUM(${range})`, cached: roundClean(acc.sum) };
    case 'avg':
      return {
        formula: `AVERAGE(${range})`,
        cached: acc.numCount > 0 ? roundClean(acc.sum / acc.numCount) : undefined,
      };
    case 'count':
      return { formula: `COUNTA(${range})`, cached: acc.nonEmptyCount };
    case 'min':
      return {
        formula: `MIN(${range})`,
        cached: acc.numCount > 0 ? roundClean(acc.min) : undefined,
      };
    case 'max':
      return {
        formula: `MAX(${range})`,
        cached: acc.numCount > 0 ? roundClean(acc.max) : undefined,
      };
  }
}

function resolvePrintConfig(print?: boolean | PrintOptions): Required<PrintOptions> | null {
  if (!print) return null;
  if (print === true) {
    return {
      orientation: 'landscape',
      fitToWidth: 1,
      fitToHeight: 0,
      paperSize: 'a4',
    };
  }
  return {
    orientation: print.orientation ?? 'landscape',
    fitToWidth: print.fitToWidth ?? 1,
    fitToHeight: print.fitToHeight ?? 0,
    paperSize: print.paperSize ?? 'a4',
  };
}

export function buildWorksheet<T extends object>(
  input: SheetInput<T>,
  sanitizedName: string,
  defaultTheme: ThemeName,
  defaultEscapeFormulas: boolean,
  styles: StyleRegistry,
  sharedStrings: SharedStringsRegistry
): BuiltSheet {
  const themeName = input.theme ?? defaultTheme;
  const palette = THEMES[themeName] ?? THEMES.clean;
  const rows = input.rows ?? [];
  const columns: readonly ColumnDef<T>[] =
    input.columns && input.columns.length > 0 ? input.columns : inferColumns(rows);

  const freezeHeader = input.freezeHeader !== false;
  const autoFilter = input.autoFilter !== false;
  const useZebra = input.zebra ?? palette.zebraFill !== null;
  const headerHeight = input.headerHeight ?? 26;
  const rowHeight = input.rowHeight ?? 21;
  const escapeFormulas = input.escapeFormulas ?? defaultEscapeFormulas;
  const isRtl = Boolean(input.rtl);
  const printConfig = resolvePrintConfig(input.print);

  const colCount = columns.length;
  const colWidths = new Array<number>(colCount).fill(10);
  const colLetters = columns.map((_, idx) => colIndexToLetter(idx));
  const summaryStats: SummaryAccumulator[] = columns.map(() => ({
    sum: 0,
    numCount: 0,
    nonEmptyCount: 0,
    min: Number.POSITIVE_INFINITY,
    max: Number.NEGATIVE_INFINITY,
  }));

  const hyperlinks: Array<{ ref: string; rId: string; url: string }> = [];
  const mergeRefs: string[] = [];
  const rowXmlParts: string[] = [];

  let nextRowNum = 1;
  const spanEndCol = colCount > 0 ? colLetters[colCount - 1] : 'A';

  // ── 0. Optional Title & Subtitle Executive Banner Rows ─────────────────────
  if (input.title) {
    const titleRowNum = nextRowNum++;
    const titleStyleIdx = styles.registerStyle(
      {
        fontName: palette.fontName,
        ...palette.title,
        align: isRtl ? 'right' : 'left',
      },
      undefined,
      palette.defaultBorderColor
    );
    const safeTitle = escapeFormulas ? neutralizeFormulaString(input.title) : input.title;
    const titleStrIdx = sharedStrings.add(safeTitle);
    const cells: string[] = [
      `<c r="A${titleRowNum}" t="s" s="${titleStyleIdx}"><v>${titleStrIdx}</v></c>`,
    ];
    for (let c = 1; c < colCount; c++) {
      cells.push(`<c r="${colLetters[c]}${titleRowNum}" s="${titleStyleIdx}"/>`);
    }
    rowXmlParts.push(
      `<row r="${titleRowNum}" ht="30" customHeight="1">${cells.join('')}</row>`
    );
    if (colCount > 1) {
      mergeRefs.push(`A${titleRowNum}:${spanEndCol}${titleRowNum}`);
    }
  }

  if (input.subtitle) {
    const subRowNum = nextRowNum++;
    const subStyleIdx = styles.registerStyle(
      {
        fontName: palette.fontName,
        ...palette.subtitle,
        align: isRtl ? 'right' : 'left',
      },
      undefined,
      palette.defaultBorderColor
    );
    const safeSub = escapeFormulas ? neutralizeFormulaString(input.subtitle) : input.subtitle;
    const subStrIdx = sharedStrings.add(safeSub);
    const cells: string[] = [
      `<c r="A${subRowNum}" t="s" s="${subStyleIdx}"><v>${subStrIdx}</v></c>`,
    ];
    for (let c = 1; c < colCount; c++) {
      cells.push(`<c r="${colLetters[c]}${subRowNum}" s="${subStyleIdx}"/>`);
    }
    rowXmlParts.push(
      `<row r="${subRowNum}" ht="20" customHeight="1">${cells.join('')}</row>`
    );
    if (colCount > 1) {
      mergeRefs.push(`A${subRowNum}:${spanEndCol}${subRowNum}`);
    }
  }

  // ── 1. Header Row ──────────────────────────────────────────────────────────
  const headerRowNum = nextRowNum;
  if (colCount > 0) {
    nextRowNum++;
    const headerCells: string[] = [];
    for (let c = 0; c < colCount; c++) {
      const col = columns[c];
      const label = col.header ?? (col.key ? humanizeKey(col.key) : `Column ${c + 1}`);
      colWidths[c] = Math.max(
        col.minWidth ?? 10,
        Math.ceil(label.length * 1.15) + (autoFilter ? 4 : 2)
      );

      const headerStyle: CellStyle = {
        fontName: palette.fontName,
        ...palette.header,
        align: col.align ?? palette.header.align,
        ...col.headerStyle,
      };
      const styleIdx = styles.registerStyle(
        headerStyle,
        undefined,
        palette.defaultBorderColor
      );
      const strIdx = sharedStrings.add(label);
      headerCells.push(
        `<c r="${colLetters[c]}${headerRowNum}" t="s" s="${styleIdx}"><v>${strIdx}</v></c>`
      );
    }
    rowXmlParts.push(
      `<row r="${headerRowNum}" ht="${headerHeight}" customHeight="1">${headerCells.join('')}</row>`
    );
  }

  // ── 2. Data Rows ───────────────────────────────────────────────────────────
  const firstDataRow = nextRowNum;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const excelRow = nextRowNum++;
    const isZebraRow = useZebra && r % 2 === 1 && palette.zebraFill !== null;
    const cellParts: string[] = [];

    for (let c = 0; c < colCount; c++) {
      const col = columns[c];
      const rawVal: CellValue = col.value
        ? col.value(row, r)
        : col.key !== undefined
          ? (getNestedValue(row, col.key) as CellValue)
          : undefined;

      // Track live summary stats for pre-computed cached formula values (<v>)
      if (col.summary !== undefined) {
        const stat = summaryStats[c];
        if (rawVal !== null && rawVal !== undefined && rawVal !== '') {
          stat.nonEmptyCount += 1;
        }
        const numericVal =
          typeof rawVal === 'number'
            ? rawVal
            : isFormula(rawVal) && typeof rawVal.result === 'number'
              ? rawVal.result
              : null;
        if (numericVal !== null && Number.isFinite(numericVal)) {
          stat.sum += numericVal;
          stat.numCount += 1;
          if (numericVal < stat.min) stat.min = numericVal;
          if (numericVal > stat.max) stat.max = numericVal;
        }
      }

      const dynamicStyle =
        typeof col.style === 'function' ? col.style(rawVal, row, r) : col.style;

      const inferredFormat: CellFormat | undefined =
        col.format && col.format !== 'auto'
          ? col.format
          : rawVal instanceof Date
            ? 'date'
            : undefined;

      const baseStyle: CellStyle = {
        fontName: palette.fontName,
        ...palette.body,
        ...(isZebraRow ? { fill: palette.zebraFill! } : {}),
        ...(col.align
          ? { align: col.align }
          : { align: resolveDefaultAlign(rawVal, inferredFormat) }),
        ...(isHyperlink(rawVal)
          ? { color: palette.hyperlinkColor, underline: true }
          : {}),
        ...dynamicStyle,
      };

      const styleIdx = styles.registerStyle(
        baseStyle,
        inferredFormat,
        palette.defaultBorderColor
      );

      const ref = `${colLetters[c]}${excelRow}`;
      const displayLen = estimateDisplayLength(rawVal, inferredFormat);
      if (displayLen + 3 > colWidths[c]) {
        colWidths[c] = displayLen + 3;
      }

      if (rawVal === null || rawVal === undefined) {
        cellParts.push(`<c r="${ref}" s="${styleIdx}"/>`);
      } else if (isHyperlink(rawVal)) {
        const safeText = escapeFormulas
          ? neutralizeFormulaString(rawVal.text)
          : rawVal.text;
        const strIdx = sharedStrings.add(safeText);
        const rId = `rId${hyperlinks.length + 1}`;
        hyperlinks.push({ ref, rId, url: rawVal.url });
        cellParts.push(`<c r="${ref}" t="s" s="${styleIdx}"><v>${strIdx}</v></c>`);
      } else if (isFormula(rawVal)) {
        const cleanFormula = rawVal.formula.replace(/^=/, '');
        const cached =
          rawVal.result !== undefined
            ? `<v>${escapeXml(String(rawVal.result))}</v>`
            : '';
        const strType = typeof rawVal.result === 'string' ? ' t="str"' : '';
        cellParts.push(
          `<c r="${ref}"${strType} s="${styleIdx}"><f>${escapeXml(cleanFormula)}</f>${cached}</c>`
        );
      } else if (rawVal instanceof Date) {
        if (Number.isNaN(rawVal.getTime())) {
          cellParts.push(`<c r="${ref}" s="${styleIdx}"/>`);
        } else {
          const serial = dateToExcelSerial(rawVal);
          cellParts.push(`<c r="${ref}" s="${styleIdx}"><v>${serial}</v></c>`);
        }
      } else if (typeof rawVal === 'number') {
        if (!Number.isFinite(rawVal)) {
          cellParts.push(`<c r="${ref}" s="${styleIdx}"/>`);
        } else {
          cellParts.push(`<c r="${ref}" s="${styleIdx}"><v>${rawVal}</v></c>`);
        }
      } else if (typeof rawVal === 'boolean') {
        cellParts.push(
          `<c r="${ref}" t="b" s="${styleIdx}"><v>${rawVal ? 1 : 0}</v></c>`
        );
      } else {
        const strVal = String(rawVal);
        const safeText = escapeFormulas ? neutralizeFormulaString(strVal) : strVal;
        const strIdx = sharedStrings.add(safeText);
        cellParts.push(`<c r="${ref}" t="s" s="${styleIdx}"><v>${strIdx}</v></c>`);
      }
    }

    rowXmlParts.push(
      `<row r="${excelRow}" ht="${rowHeight}" customHeight="1">${cellParts.join('')}</row>`
    );
  }
  const lastDataRow = rows.length > 0 ? firstDataRow + rows.length - 1 : headerRowNum;

  // ── 3. Summary Row with Live Formulas + Pre-Computed Cached <v> Values ─────
  const hasSummary = rows.length > 0 && columns.some((col) => col.summary !== undefined);
  if (hasSummary && colCount > 0) {
    const summaryRowNum = nextRowNum++;
    const summaryCells: string[] = [];

    for (let c = 0; c < colCount; c++) {
      const col = columns[c];
      const ref = `${colLetters[c]}${summaryRowNum}`;
      const summary = col.summary;
      const summaryFormat: CellFormat | undefined =
        summary === 'count'
          ? 'integer'
          : col.format && col.format !== 'auto'
            ? col.format
            : undefined;

      const summaryStyle: CellStyle = {
        fontName: palette.fontName,
        ...palette.summary,
        align:
          col.align ??
          (summary && typeof summary === 'object' && 'label' in summary
            ? isRtl
              ? 'right'
              : 'left'
            : resolveDefaultAlign(0, summaryFormat)),
      };
      const styleIdx = styles.registerStyle(
        summaryStyle,
        summaryFormat,
        palette.defaultBorderColor
      );

      if (!summary) {
        summaryCells.push(`<c r="${ref}" s="${styleIdx}"/>`);
      } else if (typeof summary === 'object' && 'label' in summary) {
        const strIdx = sharedStrings.add(summary.label);
        colWidths[c] = Math.max(colWidths[c], summary.label.length + 4);
        summaryCells.push(`<c r="${ref}" t="s" s="${styleIdx}"><v>${strIdx}</v></c>`);
      } else {
        const range = `${colLetters[c]}${firstDataRow}:${colLetters[c]}${lastDataRow}`;
        const built = buildSummaryFormula(summary, range, summaryStats[c]);
        if (built) {
          const cachedXml =
            built.cached !== undefined
              ? `<v>${escapeXml(String(built.cached))}</v>`
              : '';
          const strType = typeof built.cached === 'string' ? ' t="str"' : '';
          if (typeof built.cached === 'number') {
            const len = estimateDisplayLength(built.cached, summaryFormat);
            if (len + 3 > colWidths[c]) colWidths[c] = len + 3;
          }
          summaryCells.push(
            `<c r="${ref}"${strType} s="${styleIdx}"><f>${escapeXml(built.formula)}</f>${cachedXml}</c>`
          );
        } else {
          summaryCells.push(`<c r="${ref}" s="${styleIdx}"/>`);
        }
      }
    }

    rowXmlParts.push(
      `<row r="${summaryRowNum}" ht="${headerHeight}" customHeight="1">${summaryCells.join('')}</row>`
    );
  }

  // ── 4. Assemble Strictly-Ordered ECMA-376 OOXML Worksheet ──────────────────
  // Order: sheetPr -> sheetViews -> sheetFormatPr -> cols -> sheetData ->
  //        autoFilter -> mergeCells -> hyperlinks -> pageMargins -> pageSetup
  const sheetPrXml = printConfig
    ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'
    : '';

  const rtlAttr = isRtl ? ' rightToLeft="1"' : '';
  const sheetViewsXml =
    freezeHeader && colCount > 0
      ? `<sheetViews><sheetView workbookViewId="0"${rtlAttr}><pane ySplit="${headerRowNum}" topLeftCell="A${firstDataRow}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      : `<sheetViews><sheetView workbookViewId="0"${rtlAttr}/></sheetViews>`;

  const colsXml =
    colCount > 0
      ? `<cols>${columns
          .map((col, idx) => {
            const minW = col.minWidth ?? 10;
            const maxW = col.maxWidth ?? 48;
            const computed =
              col.width !== undefined
                ? col.width
                : Math.min(maxW, Math.max(minW, colWidths[idx]));
            return `<col min="${idx + 1}" max="${idx + 1}" width="${computed}" customWidth="1"/>`;
          })
          .join('')}</cols>`
      : '';

  const autoFilterXml =
    autoFilter && colCount > 0 && rows.length > 0
      ? `<autoFilter ref="A${headerRowNum}:${spanEndCol}${lastDataRow}"/>`
      : '';

  const mergeCellsXml =
    mergeRefs.length > 0
      ? `<mergeCells count="${mergeRefs.length}">${mergeRefs
          .map((ref) => `<mergeCell ref="${ref}"/>`)
          .join('')}</mergeCells>`
      : '';

  const hyperlinksXml =
    hyperlinks.length > 0
      ? `<hyperlinks>${hyperlinks
          .map((h) => `<hyperlink ref="${h.ref}" r:id="${h.rId}"/>`)
          .join('')}</hyperlinks>`
      : '';

  const pageSetupXml = printConfig
    ? `<pageMargins left="0.5" right="0.5" top="0.75" bottom="0.75" header="0.3" footer="0.3"/><pageSetup paperSize="${
        printConfig.paperSize === 'letter' ? 1 : 9
      }" orientation="${printConfig.orientation}" fitToWidth="${printConfig.fitToWidth}" fitToHeight="${printConfig.fitToHeight}"/>`
    : '';

  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${sheetPrXml}${sheetViewsXml}<sheetFormatPr defaultRowHeight="${rowHeight}"/>${colsXml}<sheetData>${rowXmlParts.join('')}</sheetData>${autoFilterXml}${mergeCellsXml}${hyperlinksXml}${pageSetupXml}</worksheet>`;

  const relsXml =
    hyperlinks.length > 0
      ? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hyperlinks
          .map(
            (h) =>
              `<Relationship Id="${h.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${escapeXml(
                h.url
              )}" TargetMode="External"/>`
          )
          .join('')}</Relationships>`
      : null;

  return { name: sanitizedName, xml, relsXml };
}
