import { assertEquals } from 'jsr:@std/assert@1';
import { type Row, validateChanges } from './changes.ts';

const TODAY = '2026-12-09';
const row: Row = { id: 'a', type: 'expense', amount: 640000, category: 'pakan', tx_date: '2026-12-08', description: 'Pakan', qty: 2, unit: 'sak', receipt_path: null };
const existing = new Map([['a', row]]);

Deno.test('add fills defaults and fixes mismatched category', () => {
  const r = validateChanges([{ action: 'add', type: 'income', amount: '560000', category: 'pakan', description: 'Telur' }], existing, TODAY);
  assertEquals(r.errors, []);
  assertEquals(r.proposals[0], {
    action: 'add',
    item: { type: 'income', amount: 560000, category: 'lain_masuk', tx_date: TODAY, description: 'Telur', qty: null, unit: null },
  });
});

Deno.test('update keeps only changed fields', () => {
  const r = validateChanges([{ action: 'update', id: 'a', amount: 600000, category: 'pakan', unit: 'sak' }], existing, TODAY);
  assertEquals(r.proposals[0], { action: 'update', id: 'a', before: row, changes: { amount: 600000 } });
});

Deno.test('type change moves category to Lainnya unless given', () => {
  const r = validateChanges([{ action: 'update', id: 'a', type: 'income' }], existing, TODAY);
  assertEquals(r.proposals[0], { action: 'update', id: 'a', before: row, changes: { type: 'income', category: 'lain_masuk' } });
});

Deno.test('rejects unknown id, bad amount, missing type, no-op', () => {
  const r = validateChanges(
    [
      { action: 'delete', id: 'zzz' },
      { action: 'update', id: 'a', amount: -1 },
      { action: 'add', amount: 5000 },
      { action: 'update', id: 'a', amount: 640000 },
    ],
    existing,
    TODAY,
  );
  assertEquals(r.proposals, []);
  assertEquals(r.errors.length, 4);
});

Deno.test('delete of own row', () => {
  assertEquals(validateChanges([{ action: 'delete', id: 'a' }], existing, TODAY).proposals, [{ action: 'delete', id: 'a', before: row }]);
});
