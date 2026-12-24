export type CellPrimitive = string | number | boolean | Date | null | undefined;

export interface HyperlinkValue {
  text: string;
  url: string;
}

export interface FormulaValue {
  formula: string;
  /** Optional cached display value for viewers that do not recalculate on open */
  result?: number | string;
}

export type CellValue = CellPrimitive | HyperlinkValue | FormulaValue;

export type CellFormat =
  | 'auto'
  | 'text'
  | 'number'
  | 'integer'
  | 'currency'
  | 'percent'
  | 'date'
  | 'datetime'
  | { currency: string; decimals?: number }
  | { custom: string };

export type CellAlign = 'left' | 'center' | 'right';
export type VerticalAlign = 'top' | 'center' | 'bottom';

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  fontSize?: number;
  fontName?: string;
  color?: string;
  fill?: string;
  align?: CellAlign;
  verticalAlign?: VerticalAlign;
  wrapText?: boolean;
  /** Pass `true` for subtle hairline border or a hex color string like `#CBD5E1` */
  border?: boolean | string;
}

export type SummaryType =
  | 'sum'
  | 'avg'
  | 'count'
  | 'min'
  | 'max'
  | { label: string }
  | { formula: (range: string) => string; result?: number | string };

export interface ColumnDef<T extends Record<string, unknown> = Record<string, unknown>> {
  /**
   * Property key on each row object (provides full TypeScript autocomplete)
   * or a nested dot-path like `"customer.address.city"`.
   */
  key?: (keyof T & string) | (string & {});
  /** Column header label (auto-humanized from `key` if omitted) */
  header?: string;
  /** Custom value extractor (overrides `key` when provided) */
  value?: (row: T, rowIndex: number) => CellValue;
  /** Fixed character width (overrides smart auto-width) */
  width?: number;
  /** Minimum auto-width in characters (default: 10) */
  minWidth?: number;
  /** Maximum auto-width in characters (default: 48) */
  maxWidth?: number;
  /** Number, currency, percentage, or date formatting */
  format?: CellFormat;
  /** Default horizontal alignment for data cells */
  align?: CellAlign;
  /** Optional style overrides for this column's header cell */
  headerStyle?: CellStyle;
  /** Static style or dynamic conditional style callback per row */
  style?:
    | CellStyle
    | ((value: CellValue, row: T, rowIndex: number) => CellStyle | undefined);
  /** Adds a styled bottom totals/summary row using live Excel formulas + pre-computed cached values */
  summary?: SummaryType;
}

export type ThemeName = 'clean' | 'emerald' | 'corporate' | 'minimal' | 'midnight';

export interface PrintOptions {
  /** Page orientation when printing or saving as PDF (default: "landscape") */
  orientation?: 'portrait' | 'landscape';
  /** Fit all columns onto N pages wide (default: 1) */
  fitToWidth?: number;
  /** Fit rows onto N pages tall; 0 = automatic pagination (default: 0) */
  fitToHeight?: number;
  /** Paper size (default: "a4") */
  paperSize?: 'a4' | 'letter';
}

export interface SheetInput<T extends Record<string, unknown> = Record<string, unknown>> {
  /** Worksheet tab name (sanitized to <=31 Excel-safe chars; default: "Sheet1") */
  name?: string;
  /** Optional merged executive report title banner row at the top of the sheet */
  title?: string;
  /** Optional merged subtitle row rendered beneath `title` */
  subtitle?: string;
  /** Row objects to export */
  rows: readonly T[];
  /** Optional typed column definitions (auto-inferred from row keys if omitted) */
  columns?: readonly ColumnDef<T>[];
  /** Freeze the table header row when scrolling (default: true) */
  freezeHeader?: boolean;
  /** Enable Excel filter dropdown arrows on the header row (default: true) */
  autoFilter?: boolean;
  /** Enable alternating row striping (defaults to theme setting) */
  zebra?: boolean;
  /** Header row height in points (default: 26) */
  headerHeight?: number;
  /** Data row height in points (default: 21) */
  rowHeight?: number;
  /** Built-in visual theme override for this sheet */
  theme?: ThemeName;
  /** Neutralize plain strings starting with =, +, -, @ to prevent Excel formula injection (default: true) */
  escapeFormulas?: boolean;
  /** Enable Right-to-Left worksheet layout (ideal for Urdu, Arabic, and Hebrew reports) */
  rtl?: boolean;
  /** Configure print-ready page setup (`true` = Landscape, A4, fit all columns to 1 page wide) */
  print?: boolean | PrintOptions;
}

export interface WorkbookInput {
  /** One or more worksheets */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sheets: readonly SheetInput<any>[];
  /** Default visual theme applied to sheets (default: "clean") */
  theme?: ThemeName;
  /** Workbook creator metadata (default: "zero-xlsx") */
  creator?: string;
  /** Compress ZIP entries with native Web deflate-raw (default: true) */
  compress?: boolean;
  /** Default formula-injection neutralization across all sheets (default: true) */
  escapeFormulas?: boolean;
}

export type ArrayExportOptions<T extends Record<string, unknown> = Record<string, unknown>> =
  Omit<SheetInput<T>, 'rows'> & Pick<WorkbookInput, 'creator' | 'compress'>;

export type XlsxInput<T extends Record<string, unknown> = Record<string, unknown>> =
  | readonly T[]
  | SheetInput<T>
  | WorkbookInput;
