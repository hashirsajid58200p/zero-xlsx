import { readFileSync, writeFileSync } from 'node:fs';
import { basename, extname, resolve } from 'node:path';
import type { ThemeName, XlsxInput } from './types';
import { toXlsx } from './workbook';

const VALID_THEMES = new Set<ThemeName>([
  'clean',
  'emerald',
  'corporate',
  'minimal',
  'midnight',
]);

const HELP = `zero-xlsx — Zero-dependency JSON to styled .xlsx CLI

Usage:
  zero-xlsx <input.json> [-o output.xlsx] [options]
  cat data.json | zero-xlsx -o report.xlsx [options]

Options:
  -o, --out <file>       Output .xlsx path (default: <input>.xlsx or export.xlsx)
  -t, --theme <name>     Theme: clean | emerald | corporate | minimal | midnight
  -s, --sheet <name>     Worksheet tab name (default: Sheet1)
  --title <text>         Add an executive merged report title banner row
  --subtitle <text>      Add a subtitle row beneath --title
  --landscape            Enable print-ready landscape fit-to-1-page-wide setup
  --rtl                  Enable Right-to-Left sheet layout (Urdu/Arabic/Hebrew)
  --no-freeze            Disable frozen header row
  --no-filter            Disable Excel AutoFilter dropdowns
  -h, --help             Show this help message
  -v, --version          Show version
`;

function readStdin(): Promise<string> {
  return new Promise((resolveStr, reject) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => resolveStr(data));
    process.stdin.on('error', reject);
  });
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  let inputPath: string | undefined;
  let outputPath: string | undefined;
  let theme: ThemeName = 'emerald';
  let sheetName: string | undefined;
  let title: string | undefined;
  let subtitle: string | undefined;
  let landscape = false;
  let rtl = false;
  let freezeHeader = true;
  let autoFilter = true;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '-h' || arg === '--help') {
      process.stdout.write(HELP);
      return;
    }
    if (arg === '-v' || arg === '--version') {
      process.stdout.write('zero-xlsx 0.1.0\n');
      return;
    }
    if ((arg === '-o' || arg === '--out') && args[i + 1]) {
      outputPath = args[++i];
    } else if ((arg === '-t' || arg === '--theme') && args[i + 1]) {
      const candidate = args[++i] as ThemeName;
      if (!VALID_THEMES.has(candidate)) {
        throw new Error(
          `Unknown theme "${candidate}". Use: clean, emerald, corporate, minimal, midnight.`
        );
      }
      theme = candidate;
    } else if ((arg === '-s' || arg === '--sheet') && args[i + 1]) {
      sheetName = args[++i];
    } else if (arg === '--title' && args[i + 1]) {
      title = args[++i];
    } else if (arg === '--subtitle' && args[i + 1]) {
      subtitle = args[++i];
    } else if (arg === '--landscape') {
      landscape = true;
    } else if (arg === '--rtl') {
      rtl = true;
    } else if (arg === '--no-freeze') {
      freezeHeader = false;
    } else if (arg === '--no-filter') {
      autoFilter = false;
    } else if (!arg.startsWith('-') && !inputPath) {
      inputPath = arg;
    } else {
      throw new Error(`Unknown option: ${arg}. Run "zero-xlsx --help" for usage.`);
    }
  }

  let rawJson = '';
  if (inputPath) {
    rawJson = readFileSync(resolve(inputPath), 'utf8');
  } else if (!process.stdin.isTTY) {
    rawJson = await readStdin();
  } else {
    process.stdout.write(HELP);
    process.exitCode = 1;
    return;
  }

  const parsed = JSON.parse(rawJson) as unknown;
  const start = performance.now();

  let bytes: Uint8Array;
  let rowCount = 0;

  if (Array.isArray(parsed)) {
    rowCount = parsed.length;
    bytes = await toXlsx(parsed as Record<string, unknown>[], {
      name: sheetName ?? 'Sheet1',
      theme,
      title,
      subtitle,
      print: landscape ? true : undefined,
      rtl,
      freezeHeader,
      autoFilter,
    });
  } else if (parsed && typeof parsed === 'object' && ('sheets' in parsed || 'rows' in parsed)) {
    const config = parsed as XlsxInput;
    if ('sheets' in config && Array.isArray(config.sheets)) {
      rowCount = config.sheets.reduce((sum, s) => sum + (s.rows?.length ?? 0), 0);
    } else if ('rows' in config && Array.isArray(config.rows)) {
      rowCount = config.rows.length;
    }
    bytes = await toXlsx(config);
  } else {
    throw new Error(
      'Input JSON must be an array of row objects or a zero-xlsx Sheet/Workbook object.'
    );
  }

  const resolvedOut = resolve(
    outputPath ??
      (inputPath
        ? `${basename(inputPath, extname(inputPath))}.xlsx`
        : 'export.xlsx')
  );
  writeFileSync(resolvedOut, bytes);
  const elapsed = (performance.now() - start).toFixed(1);
  const kb = (bytes.byteLength / 1024).toFixed(1);
  process.stdout.write(
    `✓ Exported ${rowCount.toLocaleString('en-US')} rows -> ${resolvedOut} (${kb} KB in ${elapsed} ms)\n`
  );
}

main().catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err);
  process.stderr.write(`zero-xlsx error: ${msg}\n`);
  process.exitCode = 1;
});
