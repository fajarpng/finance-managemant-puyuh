import * as XLSX from 'xlsx';
import { categoryOf } from '../../supabase/functions/_shared/categories.ts';
import { formatDate } from './format';
import type { Tx } from './transactions';

const TYPE = { income: 'Pemasukan', expense: 'Pengeluaran' } as const;

/** Builds the .xlsx (sheets "Transaksi" + "Ringkasan") and returns it as base64. */
export function buildWorkbook(rows: Tx[], start: string, end: string): string {
  const tx = [
    ['Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Jumlah', 'Satuan', 'Nominal (Rp)'],
    ...rows.map((r) => [r.tx_date, TYPE[r.type], categoryOf(r.category).label, r.description, r.qty ?? '', r.unit ?? '', r.amount]),
  ];

  let income = 0;
  let expense = 0;
  const byCat = new Map<string, { type: Tx['type']; category: string; total: number; count: number }>();
  for (const r of rows) {
    if (r.type === 'income') income += r.amount;
    else expense += r.amount;
    const k = `${r.type}:${r.category}`;
    const c = byCat.get(k) ?? { type: r.type, category: r.category, total: 0, count: 0 };
    c.total += r.amount;
    c.count += 1;
    byCat.set(k, c);
  }
  const cats = [...byCat.values()].sort((a, b) => (a.type === b.type ? b.total - a.total : a.type === 'income' ? -1 : 1));

  const summary = [
    ['Periode', `${formatDate(start)} - ${formatDate(end)}`],
    ['Total pemasukan', income],
    ['Total pengeluaran', expense],
    [income - expense >= 0 ? 'Untung' : 'Rugi', income - expense],
    ['Jumlah transaksi', rows.length],
    [],
    ['Jenis', 'Kategori', 'Transaksi', 'Total (Rp)'],
    ...cats.map((c) => [TYPE[c.type], categoryOf(c.category).label, c.count, c.total]),
  ];

  const wb = XLSX.utils.book_new();
  const s1 = XLSX.utils.aoa_to_sheet(tx);
  s1['!cols'] = [{ wch: 11 }, { wch: 12 }, { wch: 20 }, { wch: 32 }, { wch: 8 }, { wch: 8 }, { wch: 14 }];
  const s2 = XLSX.utils.aoa_to_sheet(summary);
  s2['!cols'] = [{ wch: 18 }, { wch: 28 }, { wch: 10 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, s1, 'Transaksi');
  XLSX.utils.book_append_sheet(wb, s2, 'Ringkasan');
  return XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
}
