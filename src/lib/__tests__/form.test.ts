import { expect, test } from '@jest/globals';
import { blankForm, toRow } from '../form';

test('toRow validates and converts', () => {
  expect(toRow({ ...blankForm(), amount: '' }, 'manual')).toBe('Jumlah uang harus lebih dari 0');
  expect(toRow({ ...blankForm(), amount: '5000', qty: '-1' }, 'manual')).toBe('Jumlah barang tidak valid');
  const r = toRow({ ...blankForm(), amount: '640000', qty: '2,5', unit: ' sak ', date: '2026-12-08' }, 'voice');
  expect(r).toMatchObject({ amount: 640000, qty: 2.5, unit: 'sak', tx_date: '2026-12-08', source: 'voice' });
});
