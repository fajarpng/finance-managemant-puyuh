import { OTHER, type TxType } from '../../supabase/functions/_shared/categories.ts';
import type { Field, ParsedItem } from '../../supabase/functions/_shared/parse-result.ts';
import { parseAmount, todayISO } from './format';
import type { NewTx, Source, Tx } from './transactions';

/** Editable form state: numbers kept as strings while typing. */
export type FormItem = {
  type: TxType;
  amount: string;
  category: string;
  date: string;
  description: string;
  qty: string;
  unit: string;
  unsure: Field[];
};

export const blankForm = (): FormItem => ({
  type: 'expense',
  amount: '',
  category: OTHER.expense,
  date: todayISO(),
  description: '',
  qty: '',
  unit: '',
  unsure: [],
});

export const fromParsed = (p: ParsedItem): FormItem => ({
  type: p.type,
  amount: String(p.amount),
  category: p.category,
  date: p.date,
  description: p.name,
  qty: p.qty === null ? '' : String(p.qty),
  unit: p.unit ?? '',
  unsure: p.unsure_fields,
});

export const fromTx = (t: Tx): FormItem => ({
  type: t.type,
  amount: String(t.amount),
  category: t.category,
  date: t.tx_date,
  description: t.description,
  qty: t.qty === null ? '' : String(t.qty),
  unit: t.unit ?? '',
  unsure: [],
});

/** Validates a form; returns the DB row or an error message in Indonesian. */
export function toRow(f: FormItem, source: Source): NewTx | string {
  const amount = parseAmount(f.amount);
  if (!(amount > 0)) return 'Jumlah uang harus lebih dari 0';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return 'Tanggal tidak valid';
  const qtyText = f.qty.trim().replace(',', '.');
  const qty = qtyText ? Number(qtyText) : null;
  if (qty !== null && !(qty > 0)) return 'Jumlah barang tidak valid';
  return {
    type: f.type,
    amount,
    category: f.category,
    tx_date: f.date,
    description: f.description.trim(),
    qty,
    unit: f.unit.trim() || null,
    source,
  };
}
