import { writeFileSync } from 'node:fs';
import { toXlsx } from '../dist/index.js';

const invoices = [
  {
    id: 'INV-2026-01',
    customer: { name: 'Northstar IT Solutions', city: 'Lahore' },
    amount: 2450.5,
    margin: 0.34,
    status: 'Paid',
    dueDate: new Date('2026-12-31T00:00:00Z'),
    portal: 'https://example.com/invoices/01',
  },
  {
    id: 'INV-2026-02',
    customer: { name: 'Delta Managed Services', city: 'Karachi' },
    amount: 1890.0,
    margin: 0.28,
    status: 'Paid',
    dueDate: new Date('2027-01-05T00:00:00Z'),
    portal: 'https://example.com/invoices/02',
  },
  {
    id: 'INV-2026-03',
    customer: { name: 'Atlas Cloud Ops', city: 'Islamabad' },
    amount: -320.0,
    margin: 0.12,
    status: 'Refund',
    dueDate: new Date('2027-01-12T00:00:00Z'),
    portal: 'https://example.com/invoices/03',
  },
];

const bytes = await toXlsx({
  theme: 'emerald',
  sheets: [
    {
      name: 'Q4 Invoices',
      title: 'Q4 2026 Client Revenue Report',
      subtitle: 'Exported with zero-xlsx (0 dependencies, cached Excel formulas)',
      print: true,
      rows: invoices,
      columns: [
        { key: 'id', header: 'Invoice #', width: 15, summary: { label: 'Total' } },
        { key: 'customer.name', header: 'Client', summary: 'count' },
        { key: 'customer.city', header: 'City' },
        {
          key: 'amount',
          header: 'Amount',
          format: 'currency',
          summary: 'sum',
          style: (v) =>
            typeof v === 'number' && v < 0
              ? { color: '#DC2626', bold: true }
              : { color: '#15803D', bold: true },
        },
        { key: 'margin', header: 'Margin', format: 'percent', summary: 'avg' },
        { key: 'dueDate', header: 'Due Date', format: 'date' },
        {
          header: 'Portal Link',
          value: (row) => ({ text: 'Open Invoice', url: row.portal }),
        },
      ],
    },
  ],
});

writeFileSync('examples/sample-report.xlsx', bytes);
console.log(`Generated examples/sample-report.xlsx (${(bytes.byteLength / 1024).toFixed(1)} KB)`);
