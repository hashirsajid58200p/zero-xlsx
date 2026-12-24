import { XLSX_MIME_TYPE, toXlsx } from './vendor/zero-xlsx.js';

const PRESETS = {
  invoices: {
    sheetName: 'Q4 Invoices',
    filename: 'q4-invoices.xlsx',
    title: 'Q4 2026 Executive Revenue Report',
    subtitle: 'Exported locally in your browser with zero-xlsx',
    theme: 'emerald',
    rtl: false,
    columns: [
      { key: 'id', header: 'Invoice #', width: 15, summary: { label: 'Totals' } },
      { key: 'customer.name', header: 'Client', summary: 'count' },
      { key: 'customer.city', header: 'City' },
      {
        key: 'amount',
        header: 'Amount (USD)',
        format: 'currency',
        summary: 'sum',
        conditional: true,
      },
      { key: 'margin', header: 'Margin', format: 'percent', summary: 'avg' },
      { key: 'dueDate', header: 'Due Date', format: 'date' },
    ],
    rows: [
      {
        id: 'INV-2026-01',
        customer: { name: 'Northstar IT Solutions', city: 'Lahore' },
        amount: 2450.5,
        margin: 0.34,
        dueDate: '2026-12-31',
      },
      {
        id: 'INV-2026-02',
        customer: { name: 'Delta Managed Services', city: 'Karachi' },
        amount: 1890.0,
        margin: 0.28,
        dueDate: '2027-01-05',
      },
      {
        id: 'INV-2026-03',
        customer: { name: 'Atlas Cloud Ops', city: 'Islamabad' },
        amount: -320.0,
        margin: 0.12,
        dueDate: '2027-01-12',
      },
      {
        id: 'INV-2026-04',
        customer: { name: 'Vertex Cyber Ltd', city: 'Dubai' },
        amount: 4200.0,
        margin: 0.42,
        dueDate: '2027-01-20',
      },
    ],
  },
  kpis: {
    sheetName: 'Regional KPIs',
    filename: 'regional-kpis-pkr.xlsx',
    title: 'Regional Revenue Breakdown (PKR)',
    subtitle: 'Custom currency formatting with cached SUM and AVERAGE formulas',
    theme: 'corporate',
    rtl: false,
    columns: [
      { key: 'region', header: 'Region', summary: { label: 'Grand Total' } },
      { key: 'accounts', header: 'Active Accounts', format: 'integer', summary: 'sum' },
      {
        key: 'revenue',
        header: 'Revenue (PKR)',
        format: { currency: 'PKR', decimals: 0 },
        summary: 'sum',
      },
      { key: 'growth', header: 'YoY Growth', format: 'percent', summary: 'avg' },
    ],
    rows: [
      { region: 'Pakistan', accounts: 42, revenue: 1250000, growth: 0.45 },
      { region: 'UAE', accounts: 19, revenue: 890000, growth: 0.31 },
      { region: 'United Kingdom', accounts: 14, revenue: 640000, growth: 0.19 },
      { region: 'North America', accounts: 27, revenue: 1520000, growth: 0.38 },
    ],
  },
  urdu: {
    sheetName: 'اردو رپورٹ',
    filename: 'urdu-rtl-report.xlsx',
    title: 'ماہانہ مالیاتی خلاصہ',
    subtitle: 'Right-to-Left (RTL) ورک شیٹ سپورٹ — zero-xlsx',
    theme: 'midnight',
    rtl: true,
    columns: [
      { key: 'item', header: 'تفصیل', summary: { label: 'کل رقم' } },
      { key: 'category', header: 'شعبہ', summary: 'count' },
      {
        key: 'cost',
        header: 'رقم (PKR)',
        format: { currency: 'PKR', decimals: 0 },
        summary: 'sum',
      },
    ],
    rows: [
      { item: 'کلاؤڈ ہوسٹنگ', category: 'انفراسٹرکچر', cost: 45000 },
      { item: 'سپورٹ معاہدہ', category: 'سروسز', cost: 120000 },
      { item: 'سیکیورٹی آڈٹ', category: 'کمپلائنس', cost: 85000 },
    ],
  },
  stress: {
    sheetName: '1000 Rows',
    filename: 'zero-xlsx-1000-rows.xlsx',
    title: '1,000-Row Browser Export Benchmark',
    subtitle: 'Generated and compressed with native Web CompressionStream in your browser',
    theme: 'clean',
    rtl: false,
    columns: [
      { key: 'id', header: 'Order #', summary: { label: 'Totals' } },
      { key: 'region', header: 'Region', summary: 'count' },
      { key: 'amount', header: 'Amount', format: 'currency', summary: 'sum' },
      { key: 'margin', header: 'Margin', format: 'percent', summary: 'avg' },
    ],
    rows: Array.from({ length: 1000 }, (_, i) => ({
      id: `ORD-${String(i + 1).padStart(4, '0')}`,
      region: ['Pakistan', 'UAE', 'UK', 'USA'][i % 4],
      amount: Number((((i * 73) % 4500) + 95.5).toFixed(2)),
      margin: Number((((i % 40) + 12) / 100).toFixed(2)),
    })),
  },
};

const RECIPES = {
  quick: `import { writeFileSync } from 'node:fs';
import { toXlsx } from 'zero-xlsx';

const xlsx = await toXlsx(
  [
    { firstName: 'Ayesha', monthlySpend: 1200, active: true },
    { firstName: 'Bilal', monthlySpend: 450, active: false },
  ],
  { theme: 'emerald' }
);

writeFileSync('customers.xlsx', xlsx);`,
  edge: `import { toXlsxResponse } from 'zero-xlsx';

export async function GET() {
  const rows = await db.invoices.findMany();
  return toXlsxResponse(rows, 'q4-invoices.xlsx', {
    theme: 'corporate',
    title: 'Q4 Invoices',
    print: true,
  });
}`,
  browser: `import { downloadXlsx } from 'zero-xlsx';

button.addEventListener('click', async () => {
  await downloadXlsx(rows, 'monthly-report.xlsx', {
    theme: 'emerald',
    title: 'Monthly Revenue',
    print: true,
  });
});`,
  cli: `# Convert a JSON file to a styled .xlsx report
npx zero-xlsx invoices.json -o report.xlsx --theme emerald --title "Q4 Sales" --landscape

# Or pipe directly from curl / jq
cat invoices.json | npx zero-xlsx -o report.xlsx --theme corporate --rtl`,
};

const state = {
  presetKey: 'invoices',
  theme: 'emerald',
  showTitle: true,
  showSummary: true,
  printLandscape: true,
  rtl: false,
  editorTab: 'json',
  recipeKey: 'quick',
  parsedRows: PRESETS.invoices.rows,
};

const els = {
  jsonInput: document.getElementById('json-input'),
  tsOutput: document.getElementById('ts-output'),
  tsCode: document.querySelector('#ts-output code'),
  jsonError: document.getElementById('json-error'),
  sheetPreview: document.getElementById('sheet-preview'),
  previewSheetLabel: document.getElementById('preview-sheet-label'),
  previewMeta: document.getElementById('preview-meta'),
  exportStatus: document.getElementById('export-status'),
  btnDownload: document.getElementById('btn-download'),
  btnCopyCode: document.getElementById('btn-copy-code'),
  optTitle: document.getElementById('opt-title'),
  optSummary: document.getElementById('opt-summary'),
  optPrint: document.getElementById('opt-print'),
  optRtl: document.getElementById('opt-rtl'),
  recipeCode: document.querySelector('#recipe-code code'),
  btnCopyRecipe: document.getElementById('btn-copy-recipe'),
};

function getNested(row, key) {
  if (!row || typeof row !== 'object') return undefined;
  if (key in row) return row[key];
  if (!key.includes('.')) return undefined;
  return key.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), row);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatCell(val, fmt) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    if (fmt === 'currency') {
      const abs = Math.abs(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return val < 0 ? `($${abs})` : `$${abs}`;
    }
    if (fmt && typeof fmt === 'object' && 'currency' in fmt) {
      const dec = fmt.decimals ?? 2;
      const abs = Math.abs(val).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
      return `${val < 0 ? '-' : ''}${fmt.currency} ${abs}`;
    }
    if (fmt === 'percent') return `${(val * 100).toFixed(1)}%`;
    if (fmt === 'integer') return Math.round(val).toLocaleString('en-US');
    return val.toLocaleString('en-US');
  }
  return String(val);
}

function activeColumns(rows) {
  const preset = PRESETS[state.presetKey];
  if (preset && preset.columns && rows.length > 0) {
    // Check if preset columns match at least one key in the user's edited JSON
    const first = rows[0];
    const matches = preset.columns.some((c) => getNested(first, c.key) !== undefined);
    if (matches) return preset.columns;
  }
  const first = rows[0] || {};
  return Object.keys(first).map((k) => ({
    key: k,
    header: k
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase()),
  }));
}

function buildExportConfig() {
  const preset = PRESETS[state.presetKey];
  const rows = state.parsedRows.map((row) => {
    // Convert ISO yyyy-mm-dd strings in dueDate to real Date objects for Excel formatting
    if (row && typeof row.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.dueDate)) {
      return { ...row, dueDate: new Date(`${row.dueDate}T00:00:00Z`) };
    }
    return row;
  });
  const cols = activeColumns(rows).map((c) => {
    const out = { key: c.key, header: c.header };
    if (c.width) out.width = c.width;
    if (c.format) out.format = c.format;
    if (state.showSummary && c.summary) out.summary = c.summary;
    if (c.conditional) {
      out.style = (v) =>
        typeof v === 'number' && v < 0
          ? { color: '#DC2626', bold: true }
          : { color: '#15803D', bold: true };
    }
    return out;
  });

  return {
    theme: state.theme,
    sheets: [
      {
        name: preset.sheetName,
        title: state.showTitle ? preset.title : undefined,
        subtitle: state.showTitle ? preset.subtitle : undefined,
        print: state.printLandscape ? true : undefined,
        rtl: state.rtl,
        rows,
        columns: cols,
      },
    ],
  };
}

function buildGeneratedSnippet() {
  const preset = PRESETS[state.presetKey];
  const cols = activeColumns(state.parsedRows);
  const colLines = cols
    .map((c) => {
      const parts = [`key: '${c.key}'`, `header: '${c.header}'`];
      if (c.format) parts.push(`format: ${JSON.stringify(c.format)}`);
      if (state.showSummary && c.summary) parts.push(`summary: ${JSON.stringify(c.summary)}`);
      return `    { ${parts.join(', ')} },`;
    })
    .join('\n');

  const opts = [`  theme: '${state.theme}',`];
  if (state.showTitle) {
    opts.push(`  title: '${preset.title}',`);
    opts.push(`  subtitle: '${preset.subtitle}',`);
  }
  if (state.printLandscape) opts.push(`  print: true,`);
  if (state.rtl) opts.push(`  rtl: true,`);

  return `import { downloadXlsx } from 'zero-xlsx';

await downloadXlsx(rows, '${preset.filename}', {
${opts.join('\n')}
  columns: [
${colLines}
  ],
});`;
}

function renderPreview() {
  const preset = PRESETS[state.presetKey];
  const rows = state.parsedRows;
  const cols = activeColumns(rows);

  els.previewSheetLabel.textContent = `Sheet: ${preset.sheetName}`;
  els.previewMeta.textContent = `${rows.length.toLocaleString('en-US')} rows · ${cols.length} columns`;

  const frame = els.sheetPreview;
  frame.className = `sheet-frame theme-${state.theme}${state.rtl ? ' is-rtl' : ''}`;

  const previewLimit = 12;
  const shownRows = rows.slice(0, previewLimit);

  let html = '';
  if (state.showTitle) {
    html += `<div class="sheet-title-row">${escapeHtml(preset.title)}</div>`;
    html += `<div class="sheet-subtitle-row">${escapeHtml(preset.subtitle)}</div>`;
  }

  html += '<table class="sheet-table"><thead><tr>';
  for (const c of cols) {
    const isNum = c.format === 'currency' || c.format === 'percent' || c.format === 'integer' || (c.format && typeof c.format === 'object');
    html += `<th class="${isNum ? 'num' : ''}">${escapeHtml(c.header)}</th>`;
  }
  html += '</tr></thead><tbody>';

  for (const row of shownRows) {
    html += '<tr>';
    for (const c of cols) {
      const val = getNested(row, c.key);
      const isNum = typeof val === 'number';
      const classes = [];
      if (isNum) classes.push('num');
      if (c.format === 'date') classes.push('center');
      if (c.conditional && isNum) classes.push(val < 0 ? 'neg' : 'pos');
      html += `<td class="${classes.join(' ')}">${escapeHtml(formatCell(val, c.format))}</td>`;
    }
    html += '</tr>';
  }

  if (rows.length > previewLimit) {
    html += `<tr><td colspan="${cols.length}" class="center" style="color:#64748b;font-style:italic;">+ ${(rows.length - previewLimit).toLocaleString('en-US')} more rows included in downloaded .xlsx</td></tr>`;
  }
  html += '</tbody>';

  if (state.showSummary && rows.length > 0 && cols.some((c) => c.summary)) {
    html += '<tfoot><tr>';
    for (const c of cols) {
      if (!c.summary) {
        html += '<td></td>';
      } else if (typeof c.summary === 'object' && 'label' in c.summary) {
        html += `<td>${escapeHtml(c.summary.label)}</td>`;
      } else if (c.summary === 'count') {
        const count = rows.filter((r) => {
          const v = getNested(r, c.key);
          return v !== null && v !== undefined && v !== '';
        }).length;
        html += `<td class="num">${count.toLocaleString('en-US')}</td>`;
      } else {
        const nums = rows.map((r) => getNested(r, c.key)).filter((v) => typeof v === 'number' && Number.isFinite(v));
        let val = 0;
        if (c.summary === 'sum') val = nums.reduce((a, b) => a + b, 0);
        if (c.summary === 'avg' && nums.length) val = nums.reduce((a, b) => a + b, 0) / nums.length;
        html += `<td class="num">${escapeHtml(formatCell(val, c.format))}</td>`;
      }
    }
    html += '</tr></tfoot>';
  }

  html += '</table>';
  frame.innerHTML = html;
  els.tsCode.textContent = buildGeneratedSnippet();
}

function loadPreset(key) {
  const preset = PRESETS[key];
  state.presetKey = key;
  state.theme = preset.theme;
  state.rtl = Boolean(preset.rtl);
  state.parsedRows = preset.rows;

  els.optRtl.checked = state.rtl;
  document.querySelectorAll('.preset-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.preset === key);
  });
  document.querySelectorAll('.theme-pill').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.theme === state.theme);
  });

  if (key === 'stress') {
    els.jsonInput.value = JSON.stringify(preset.rows.slice(0, 10), null, 2) + `\n// ... (${preset.rows.length.toLocaleString('en-US')} rows will be exported on download)`;
  } else {
    els.jsonInput.value = JSON.stringify(preset.rows, null, 2);
  }
  els.jsonError.classList.add('is-hidden');
  renderPreview();
}

// Event bindings
document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => loadPreset(btn.dataset.preset));
});

document.querySelectorAll('.theme-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.theme = btn.dataset.theme;
    document.querySelectorAll('.theme-pill').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.theme === state.theme);
    });
    renderPreview();
  });
});

els.optTitle.addEventListener('change', () => {
  state.showTitle = els.optTitle.checked;
  renderPreview();
});
els.optSummary.addEventListener('change', () => {
  state.showSummary = els.optSummary.checked;
  renderPreview();
});
els.optPrint.addEventListener('change', () => {
  state.printLandscape = els.optPrint.checked;
  renderPreview();
});
els.optRtl.addEventListener('change', () => {
  state.rtl = els.optRtl.checked;
  renderPreview();
});

document.querySelectorAll('.pane-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    state.editorTab = tab.dataset.editorTab;
    document.querySelectorAll('.pane-tab').forEach((t) => {
      t.classList.toggle('is-active', t.dataset.editorTab === state.editorTab);
    });
    els.jsonInput.classList.toggle('is-hidden', state.editorTab !== 'json');
    els.tsOutput.classList.toggle('is-hidden', state.editorTab !== 'code');
  });
});

els.jsonInput.addEventListener('input', () => {
  if (state.presetKey === 'stress' && els.jsonInput.value.includes('// ...')) return;
  try {
    const parsed = JSON.parse(els.jsonInput.value);
    if (!Array.isArray(parsed)) throw new Error('JSON must be an array of row objects.');
    state.parsedRows = parsed;
    els.jsonError.classList.add('is-hidden');
    renderPreview();
  } catch (err) {
    els.jsonError.textContent = err instanceof Error ? err.message : 'Invalid JSON';
    els.jsonError.classList.remove('is-hidden');
  }
});

els.btnDownload.addEventListener('click', async () => {
  const preset = PRESETS[state.presetKey];
  const config = buildExportConfig();
  const t0 = performance.now();
  const bytes = await toXlsx(config);
  const elapsed = (performance.now() - t0).toFixed(1);
  const blob = new Blob([bytes], { type: XLSX_MIME_TYPE });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = preset.filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  const kb = (bytes.byteLength / 1024).toFixed(1);
  els.exportStatus.textContent = `Downloaded ${preset.filename} · ${state.parsedRows.length.toLocaleString('en-US')} rows · ${kb} KB · ${elapsed} ms · 100% client-side`;
  els.exportStatus.classList.add('is-success');
});

async function copyText(text, btn) {
  await navigator.clipboard.writeText(text);
  const orig = btn.textContent;
  btn.textContent = 'Copied';
  setTimeout(() => {
    btn.textContent = orig;
  }, 1400);
}

document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', () => copyText(btn.dataset.copy, btn));
});

els.btnCopyCode.addEventListener('click', () => copyText(buildGeneratedSnippet(), els.btnCopyCode));

function renderRecipe(key) {
  state.recipeKey = key;
  document.querySelectorAll('.recipe-tab').forEach((t) => {
    t.classList.toggle('is-active', t.dataset.recipe === key);
  });
  els.recipeCode.textContent = RECIPES[key];
}

document.querySelectorAll('.recipe-tab').forEach((tab) => {
  tab.addEventListener('click', () => renderRecipe(tab.dataset.recipe));
});

els.btnCopyRecipe.addEventListener('click', () => copyText(RECIPES[state.recipeKey], els.btnCopyRecipe));

// Boot
loadPreset('invoices');
renderRecipe('quick');
