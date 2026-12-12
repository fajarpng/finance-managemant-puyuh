import { assertEquals } from 'jsr:@std/assert@1';
import { summarize } from './summary.ts';

const rows = [
  { month: '2026-11', type: 'income' as const, category: 'telur', unit: 'kg', total: '5000000', n: '10', qty: '180' },
  { month: '2026-11', type: 'expense' as const, category: 'pakan', unit: 'sak', total: '3000000', n: '4', qty: '10' },
  { month: '2026-12', type: 'income' as const, category: 'telur', unit: 'kg', total: 1000000, n: 2, qty: 36 },
];

Deno.test('totals and per-month profit', () => {
  const s = summarize(rows);
  assertEquals([s.income, s.expense, s.profit, s.count], [6000000, 3000000, 3000000, 16]);
  assertEquals(s.by_month, [
    { month: '2026-11', income: 5000000, expense: 3000000, profit: 2000000 },
    { month: '2026-12', income: 1000000, expense: 0, profit: 1000000 },
  ]);
  assertEquals(s.by_category[0].label, 'Telur');
});

Deno.test('filters by category', () => {
  const s = summarize(rows, { category: 'pakan' });
  assertEquals([s.income, s.expense, s.profit], [0, 3000000, -3000000]);
});
