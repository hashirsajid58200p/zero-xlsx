import { toXlsx } from '../dist/index.js';

const ROW_COUNT = 10_000;
const regions = ['North America', 'Europe', 'Middle East', 'Asia Pacific'];
const statuses = ['Paid', 'Pending', 'Overdue'];

const rows = Array.from({ length: ROW_COUNT }, (_, i) => ({
  id: `INV-${String(i + 1).padStart(5, '0')}`,
  client: `Enterprise Client #${(i % 250) + 1}`,
  region: regions[i % regions.length],
  amount: Number((((i * 73) % 9500) + 125.5).toFixed(2)),
  margin: Number((((i % 45) + 10) / 100).toFixed(2)),
  status: statuses[i % statuses.length],
  createdAt: new Date(Date.UTC(2026, i % 12, (i % 28) + 1)),
}));

// Warmup JIT
await toXlsx(rows.slice(0, 100), { theme: 'emerald' });

const start = performance.now();
const bytes = await toXlsx({
  theme: 'emerald',
  sheets: [
    {
      name: '10k Benchmark',
      title: '10,000-Row Styled Report Benchmark',
      print: true,
      rows,
      columns: [
        { key: 'id', header: 'Invoice #', summary: { label: 'Totals' } },
        { key: 'client', header: 'Client', summary: 'count' },
        { key: 'region', header: 'Region' },
        { key: 'amount', header: 'Amount', format: 'currency', summary: 'sum' },
        { key: 'margin', header: 'Margin', format: 'percent', summary: 'avg' },
        { key: 'status', header: 'Status' },
        { key: 'createdAt', header: 'Date', format: 'date' },
      ],
    },
  ],
});
const elapsedMs = performance.now() - start;

console.log(
  JSON.stringify(
    {
      rows: ROW_COUNT,
      columns: 7,
      cells: ROW_COUNT * 7,
      elapsedMs: Number(elapsedMs.toFixed(1)),
      outputKb: Number((bytes.byteLength / 1024).toFixed(1)),
    },
    null,
    2
  )
);
