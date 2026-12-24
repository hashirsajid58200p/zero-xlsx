import type { CellFormat, CellStyle } from './types';
import { escapeXml, normalizeArgb } from './xml';

interface FontSpec {
  name: string;
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  color: string;
}

interface XfSpec {
  numFmtId: number;
  fontId: number;
  fillId: number;
  borderId: number;
  align?: string;
  verticalAlign?: string;
  wrapText?: boolean;
}

/**
 * Deduplicated OOXML stylesheet registry producing spec-compliant `xl/styles.xml`.
 * Always pre-populates required Excel fills (index 0 = none, index 1 = gray125)
 * and assigns custom numFmt IDs starting at 164.
 */
export class StyleRegistry {
  private readonly customNumFmts: Array<{ id: number; code: string }> = [];
  private readonly numFmtMap = new Map<string, number>();
  private nextNumFmtId = 164;

  private readonly fonts: FontSpec[] = [];
  private readonly fontMap = new Map<string, number>();

  private readonly fills: string[] = [];
  private readonly fillMap = new Map<string, number>();

  private readonly borders: string[] = [];
  private readonly borderMap = new Map<string, number>();

  private readonly xfs: XfSpec[] = [];
  private readonly xfMap = new Map<string, number>();

  constructor() {
    // Font 0: default
    this.registerFont({
      name: 'Calibri',
      size: 11,
      bold: false,
      italic: false,
      underline: false,
      color: 'FF1E293B',
    });

    // Required Excel reserved fills: 0 = none, 1 = gray125
    this.fills.push('<fill><patternFill patternType="none"/></fill>');
    this.fills.push('<fill><patternFill patternType="gray125"/></fill>');
    this.fillMap.set('__none__', 0);
    this.fillMap.set('__gray125__', 1);

    // Border 0: none
    this.borders.push('<border><left/><right/><top/><bottom/><diagonal/></border>');
    this.borderMap.set('__none__', 0);

    // XF 0: default style
    this.xfs.push({ numFmtId: 0, fontId: 0, fillId: 0, borderId: 0 });
    this.xfMap.set('0|0|0|0|||0', 0);
  }

  public resolveNumFmtId(format?: CellFormat): number {
    if (!format || format === 'auto') return 0;
    if (format === 'text') return 49;
    if (format === 'integer') return 3; // #,##0
    if (format === 'number') return 4; // #,##0.00
    if (format === 'percent') return this.registerCustomNumFmt('0.0%');
    if (format === 'currency') return this.registerCustomNumFmt('$#,##0.00;($#,##0.00);"-"');
    if (format === 'date') return this.registerCustomNumFmt('yyyy-mm-dd');
    if (format === 'datetime') return this.registerCustomNumFmt('yyyy-mm-dd hh:mm');

    if (typeof format === 'object') {
      if ('currency' in format) {
        const decimals = format.decimals ?? 2;
        const frac = decimals > 0 ? `.${'0'.repeat(decimals)}` : '';
        const sym = format.currency.replace(/"/g, '');
        const prefix = sym.length === 1 ? sym : `"${sym} "`;
        return this.registerCustomNumFmt(`${prefix}#,##0${frac};-${prefix}#,##0${frac};"-"`);
      }
      if ('custom' in format) {
        return this.registerCustomNumFmt(format.custom);
      }
    }
    return 0;
  }

  public registerStyle(
    style: CellStyle,
    format: CellFormat | undefined,
    defaultBorderColor: string
  ): number {
    const numFmtId = this.resolveNumFmtId(format);

    const fontId = this.registerFont({
      name: style.fontName ?? 'Calibri',
      size: style.fontSize ?? 11,
      bold: Boolean(style.bold),
      italic: Boolean(style.italic),
      underline: Boolean(style.underline),
      color: style.color ? normalizeArgb(style.color) : 'FF1E293B',
    });

    const fillId = style.fill ? this.registerFill(normalizeArgb(style.fill)) : 0;

    let borderId = 0;
    if (style.border) {
      const borderColor =
        typeof style.border === 'string'
          ? normalizeArgb(style.border)
          : normalizeArgb(defaultBorderColor);
      borderId = this.registerBorder(borderColor);
    }

    const align = style.align ?? '';
    const vAlign = style.verticalAlign ?? '';
    const wrap = style.wrapText ? '1' : '0';

    const key = `${numFmtId}|${fontId}|${fillId}|${borderId}|${align}|${vAlign}|${wrap}`;
    const existing = this.xfMap.get(key);
    if (existing !== undefined) return existing;

    const index = this.xfs.length;
    this.xfs.push({
      numFmtId,
      fontId,
      fillId,
      borderId,
      align: align || undefined,
      verticalAlign: vAlign || undefined,
      wrapText: Boolean(style.wrapText),
    });
    this.xfMap.set(key, index);
    return index;
  }

  private registerCustomNumFmt(code: string): number {
    const existing = this.numFmtMap.get(code);
    if (existing !== undefined) return existing;
    const id = this.nextNumFmtId++;
    this.customNumFmts.push({ id, code });
    this.numFmtMap.set(code, id);
    return id;
  }

  private registerFont(spec: FontSpec): number {
    const key = `${spec.name}|${spec.size}|${spec.bold ? 1 : 0}|${spec.italic ? 1 : 0}|${spec.underline ? 1 : 0}|${spec.color}`;
    const existing = this.fontMap.get(key);
    if (existing !== undefined) return existing;
    const id = this.fonts.length;
    this.fonts.push(spec);
    this.fontMap.set(key, id);
    return id;
  }

  private registerFill(argb: string): number {
    const existing = this.fillMap.get(argb);
    if (existing !== undefined) return existing;
    const id = this.fills.length;
    this.fills.push(
      `<fill><patternFill patternType="solid"><fgColor rgb="${argb}"/><bgColor indexed="64"/></patternFill></fill>`
    );
    this.fillMap.set(argb, id);
    return id;
  }

  private registerBorder(argb: string): number {
    const existing = this.borderMap.get(argb);
    if (existing !== undefined) return existing;
    const id = this.borders.length;
    const side = `<color rgb="${argb}"/>`;
    this.borders.push(
      `<border><left style="thin">${side}</left><right style="thin">${side}</right><top style="thin">${side}</top><bottom style="thin">${side}</bottom><diagonal/></border>`
    );
    this.borderMap.set(argb, id);
    return id;
  }

  public toXml(): string {
    const numFmtsXml =
      this.customNumFmts.length > 0
        ? `<numFmts count="${this.customNumFmts.length}">${this.customNumFmts
            .map((f) => `<numFmt numFmtId="${f.id}" formatCode="${escapeXml(f.code)}"/>`)
            .join('')}</numFmts>`
        : '';

    const fontsXml = `<fonts count="${this.fonts.length}">${this.fonts
      .map(
        (f) =>
          `<font>${f.bold ? '<b/>' : ''}${f.italic ? '<i/>' : ''}${
            f.underline ? '<u/>' : ''
          }<sz val="${f.size}"/><color rgb="${f.color}"/><name val="${escapeXml(f.name)}"/></font>`
      )
      .join('')}</fonts>`;

    const fillsXml = `<fills count="${this.fills.length}">${this.fills.join('')}</fills>`;
    const bordersXml = `<borders count="${this.borders.length}">${this.borders.join('')}</borders>`;

    const cellXfsXml = `<cellXfs count="${this.xfs.length}">${this.xfs
      .map((xf) => {
        const attrs = [
          `numFmtId="${xf.numFmtId}"`,
          `fontId="${xf.fontId}"`,
          `fillId="${xf.fillId}"`,
          `borderId="${xf.borderId}"`,
          'xfId="0"',
        ];
        if (xf.numFmtId !== 0) attrs.push('applyNumberFormat="1"');
        if (xf.fontId !== 0) attrs.push('applyFont="1"');
        if (xf.fillId !== 0) attrs.push('applyFill="1"');
        if (xf.borderId !== 0) attrs.push('applyBorder="1"');

        const hasAlignment = Boolean(xf.align || xf.verticalAlign || xf.wrapText);
        if (hasAlignment) {
          attrs.push('applyAlignment="1"');
          const alignAttrs: string[] = [];
          if (xf.align) alignAttrs.push(`horizontal="${xf.align}"`);
          if (xf.verticalAlign) alignAttrs.push(`vertical="${xf.verticalAlign}"`);
          if (xf.wrapText) alignAttrs.push('wrapText="1"');
          return `<xf ${attrs.join(' ')}><alignment ${alignAttrs.join(' ')}/></xf>`;
        }
        return `<xf ${attrs.join(' ')}/>`;
      })
      .join('')}</cellXfs>`;

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${numFmtsXml}${fontsXml}${fillsXml}${bordersXml}<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>${cellXfsXml}<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  }
}
