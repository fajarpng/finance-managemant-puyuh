// Turns tx_summary() rows into totals. Used by the chat function and the app's home/export screens.
import { categoryOf, type TxType } from './categories.ts';

export type SummaryRow = {
  month: string; // YYYY-MM
  type: TxType;
  category: string;
  unit: string | null;
  total: number | string; // numeric comes back as string from PostgREST in some setups
  n: number | string;
  qty: number | string | null;
};

export type Summary = {
  income: number;
  expense: number;
  profit: number;
  count: number;
  by_category: { type: TxType; category: string; label: string; total: number; count: number; qty: number | null; unit: string | null }[];
  by_month: { month: string; income: number; expense: number; profit: number }[];
};

export function summarize(rows: SummaryRow[], filter: { type?: TxType; category?: string } = {}): Summary {
  const s: Summary = { income: 0, expense: 0, profit: 0, count: 0, by_category: [], by_month: [] };
  const months = new Map<string, Summary['by_month'][number]>();

  for (const r of rows) {
    if (filter.type && r.type !== filter.type) continue;
    if (filter.category && r.category !== filter.category) continue;
    const total = Number(r.total);
    const n = Number(r.n);
    s[r.type] += total;
    s.count += n;
    s.by_category.push({
      type: r.type,
      category: r.category,
      label: categoryOf(r.category).label,
      total,
      count: n,
      qty: r.qty === null ? null : Number(r.qty),
      unit: r.unit,
    });
    const m = months.get(r.month) ?? { month: r.month, income: 0, expense: 0, profit: 0 };
    m[r.type] += total;
    m.profit = m.income - m.expense;
    months.set(r.month, m);
  }

  s.profit = s.income - s.expense;
  s.by_category.sort((a, b) => b.total - a.total);
  s.by_month = [...months.values()].sort((a, b) => a.month.localeCompare(b.month));
  return s;
}
