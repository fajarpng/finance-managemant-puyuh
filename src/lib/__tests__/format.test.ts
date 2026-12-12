import { expect, test } from '@jest/globals';
import { addDays, costShare, groupByDate, monthRange, parseAmount, relativeDate, rupiah, shiftMonth } from '../format';

test('rupiah formatting', () => {
  expect(rupiah(560000)).toBe('Rp 560.000');
  expect(rupiah(0)).toBe('Rp 0');
  expect(rupiah(-1250000)).toBe('-Rp 1.250.000');
});

test('parseAmount', () => {
  expect(parseAmount('Rp 560.000')).toBe(560000);
  expect(Number.isNaN(parseAmount('abc'))).toBe(true);
});

test('month ranges incl. leap year and year rollover', () => {
  expect(monthRange('2028-02-10')).toEqual({ start: '2028-02-01', end: '2028-02-29' });
  expect(monthRange('2026-12-31')).toEqual({ start: '2026-12-01', end: '2026-12-31' });
  expect(shiftMonth('2026-12-31', 1)).toBe('2027-01-01');
  expect(shiftMonth('2026-03-31', -1)).toBe('2026-02-01');
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
});

test('relativeDate', () => {
  expect(relativeDate('2026-12-09', '2026-12-09')).toBe('Hari ini');
  expect(relativeDate('2026-12-08', '2026-12-09')).toBe('Kemarin');
  expect(relativeDate('2026-12-01', '2026-12-09')).toBe('1 Des 2026');
});

test('costShare', () => {
  expect(costShare(1000, 420)).toBe(0.42);
  expect(costShare(1000, 5000)).toBe(1);
  expect(costShare(0, 500)).toBe(1);
  expect(costShare(0, 0)).toBeNull();
});

test('groupByDate keeps order and titles each date', () => {
  const rows = [{ tx_date: '2026-12-09', id: 'a' }, { tx_date: '2026-12-09', id: 'b' }, { tx_date: '2026-12-08', id: 'c' }, { tx_date: '2026-12-01', id: 'd' }];
  expect(groupByDate(rows, '2026-12-09')).toEqual([
    { title: 'Hari ini', data: [rows[0], rows[1]] },
    { title: 'Kemarin', data: [rows[2]] },
    { title: '1 Des 2026', data: [rows[3]] },
  ]);
  expect(groupByDate([])).toEqual([]);
});
