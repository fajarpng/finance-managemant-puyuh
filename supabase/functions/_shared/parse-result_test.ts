import { assertEquals } from 'jsr:@std/assert@1';
import { normalize } from './parse-result.ts';

const TODAY = '2026-12-09';

Deno.test('keeps a clean item', () => {
  const r = normalize(
    { readable: true, items: [{ type: 'income', name: 'Telur', qty: 20, unit: 'kg', amount: 560000, category: 'telur', date: '2026-12-08', unsure_fields: [] }] },
    TODAY,
  );
  assertEquals(r.readable, true);
  assertEquals(r.items[0], { type: 'income', name: 'Telur', qty: 20, unit: 'kg', unit_price: null, amount: 560000, category: 'telur', date: '2026-12-08', unsure_fields: [] });
});

Deno.test('fixes category that does not match type, bad date, computes amount', () => {
  const r = normalize(
    { readable: true, receipt_date: '2026-12-01', items: [{ type: 'expense', name: 'x', qty: 2, unit_price: 320000, category: 'telur', date: 'kemarin', unsure_fields: ['bogus'] }] },
    TODAY,
  );
  const it = r.items[0];
  assertEquals(it.amount, 640000);
  assertEquals(it.category, 'lain_keluar');
  assertEquals(it.date, '2026-12-01');
  assertEquals(new Set(it.unsure_fields), new Set(['amount', 'category', 'date']));
});

Deno.test('drops items without positive amount; unreadable when none left', () => {
  const r = normalize({ readable: true, items: [{ type: 'expense', amount: 0 }, { amount: -5 }, 'junk'] }, TODAY);
  assertEquals(r.items.length, 0);
  assertEquals(r.readable, false);
});

Deno.test('garbage input is unreadable', () => {
  assertEquals(normalize('nope', TODAY), { readable: false, store: null, receipt_date: null, receipt_total: null, items: [] });
});
