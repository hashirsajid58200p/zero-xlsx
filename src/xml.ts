// Strip illegal XML 1.0 control characters (keep tab 0x09, LF 0x0A, CR 0x0D)
// eslint-disable-next-line no-control-regex
const ILLEGAL_XML_CHARS = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

export function escapeXml(input: string): string {
  return input
    .replace(ILLEGAL_XML_CHARS, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function colIndexToLetter(index: number): string {
  let col = '';
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

// Excel epoch is 1899-12-30T00:00:00Z to account for Lotus 1-2-3 / Excel 1900 leap-year bug
const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);
const MS_PER_DAY = 86_400_000;

export function dateToExcelSerial(date: Date): number {
  return (date.getTime() - EXCEL_EPOCH_MS) / MS_PER_DAY;
}

export function sanitizeSheetName(raw: string | undefined, used: Set<string>): string {
  const cleaned = (raw ?? '')
    .replace(/[\\/*?:[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^'+|'+$/g, '');

  const base = (cleaned || 'Sheet').slice(0, 31);
  if (!used.has(base.toLowerCase())) {
    used.add(base.toLowerCase());
    return base;
  }

  let n = 2;
  while (true) {
    const suffix = ` (${n})`;
    const candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    if (!used.has(candidate.toLowerCase())) {
      used.add(candidate.toLowerCase());
      return candidate;
    }
    n += 1;
  }
}

export function normalizeArgb(color: string): string {
  const hex = color.trim().replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{3}$/.test(hex)) {
    return `FF${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`;
  }
  if (/^[0-9A-F]{6}$/.test(hex)) {
    return `FF${hex}`;
  }
  if (/^[0-9A-F]{8}$/.test(hex)) {
    return hex;
  }
  return 'FF1E293B';
}

export function humanizeKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function getNestedValue(row: object, key: string): unknown {
  const record = row as Record<string, unknown>;
  if (key in record) return record[key];
  if (!key.includes('.')) return undefined;
  let current: unknown = record;
  const parts = key.split('.');
  for (let i = 0; i < parts.length; i++) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[parts[i]];
  }
  return current;
}

export function roundClean(num: number): number {
  return Math.round(num * 1e10) / 1e10;
}

export function neutralizeFormulaString(text: string): string {
  if (!text) return text;
  const first = text.charAt(0);
  if (
    first === '=' ||
    first === '+' ||
    first === '-' ||
    first === '@' ||
    first === '\t' ||
    first === '\r'
  ) {
    return `'${text}`;
  }
  return text;
}
