import { expect, test } from '@jest/globals';
import * as XLSX from 'xlsx';
import { buildWorkbook } from '../excel';
import type { Tx } from '../transactions';

const tx = (p: Partial<Tx>): Tx => ({
  id: 'x', type: 'expense', amount: 0, category: 'pakan', description: '', qty: null, unit: null,
  tx_date: '2026-12-01', source: 'manual', receipt_path: null, created_at: '', ...p,
});

test('workbook has rows and correct totals', () => {
  const rows = [
    tx({ type: 'income', category: 'telur', amount: 560000, qty: 20, unit: 'kg', description: 'Telur' }),
    tx({ amount: 640000, description: 'Pakan BR-1' }),
    tx({ type: 'income', category: 'telur', amount: 440000 }),
  ];
  const wb = XLSX.read(buildWorkbook(rows, '2026-12-01', '2026-12-31'), { type: 'base64' });
  expect(wb.SheetNames).toEqual(['Transaksi', 'Ringkasan']);

  const t = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets.Transaksi, { header: 1 });
  expect(t).toHaveLength(4);
  expect(t[1]).toEqual(['2026-12-01', 'Pemasukan', 'Telur', 'Telur', 20, 'kg', 560000]);

  const s = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets.Ringkasan, { header: 1 });
  expect(s[1]).toEqual(['Total pemasukan', 1000000]);
  expect(s[2]).toEqual(['Total pengeluaran', 640000]);
  expect(s[3]).toEqual(['Untung', 360000]);
  expect(s[7]).toEqual(['Pemasukan', 'Telur', 2, 1000000]);
});
