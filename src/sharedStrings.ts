import { escapeXml } from './xml';

export class SharedStringsRegistry {
  private readonly strings: string[] = [];
  private readonly indexMap = new Map<string, number>();
  private totalCount = 0;

  public add(value: string): number {
    this.totalCount += 1;
    const existing = this.indexMap.get(value);
    if (existing !== undefined) return existing;
    const idx = this.strings.length;
    this.strings.push(value);
    this.indexMap.set(value, idx);
    return idx;
  }

  public get uniqueCount(): number {
    return this.strings.length;
  }

  public toXml(): string {
    const items = this.strings
      .map((str) => {
        const escaped = escapeXml(str);
        const preserve =
          str.length > 0 &&
          (str.startsWith(' ') || str.endsWith(' ') || str.includes('\n'));
        return preserve
          ? `<si><t xml:space="preserve">${escaped}</t></si>`
          : `<si><t>${escaped}</t></si>`;
      })
      .join('');

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${this.totalCount}" uniqueCount="${this.strings.length}">${items}</sst>`;
  }
}
