// Chat-proposed changes: validated here, shown to the user, written by the app only after "Terapkan".
import { CATEGORIES, OTHER, type TxType } from './categories.ts';

export type Fields = {
  type: TxType;
  amount: number;
  category: string;
  tx_date: string;
  description: string;
  qty: number | null;
  unit: string | null;
};

export type Row = Fields & { id: string; receipt_path: string | null };

export type Proposal =
  | { action: 'add'; item: Fields }
  | { action: 'update'; id: string; before: Row; changes: Partial<Fields> }
  | { action: 'delete'; id: string; before: Row };

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (v: unknown): v is string => typeof v === 'string' && ISO.test(v) && !Number.isNaN(Date.parse(v));
const fits = (category: string, type: TxType) => CATEGORIES.some((c) => c.id === category && c.type === type);

/** Reads optional fields from a raw change; returns an error string for any bad value. */
function readFields(c: Record<string, unknown>): Partial<Fields> | string {
  const f: Partial<Fields> = {};
  if (c.type !== undefined) {
    if (c.type !== 'income' && c.type !== 'expense') return 'type harus income atau expense';
    f.type = c.type;
  }
  if (c.amount !== undefined) {
    const n = Number(c.amount);
    if (!Number.isFinite(n) || n <= 0) return 'amount harus lebih dari 0';
    f.amount = Math.round(n);
  }
  if (c.category !== undefined) {
    if (!CATEGORIES.some((x) => x.id === c.category)) return `kategori "${c.category}" tidak dikenal`;
    f.category = c.category as string;
  }
  if (c.date !== undefined) {
    if (!validDate(c.date)) return 'date harus YYYY-MM-DD';
    f.tx_date = c.date;
  }
  if (c.description !== undefined) f.description = String(c.description).trim().slice(0, 200);
  if (c.qty !== undefined && c.qty !== null) {
    const n = Number(c.qty);
    if (!Number.isFinite(n) || n <= 0) return 'qty harus lebih dari 0';
    f.qty = n;
  }
  if (c.unit !== undefined && c.unit !== null) f.unit = String(c.unit).trim().slice(0, 20) || null;
  return f;
}

export function validateChanges(raw: unknown, existing: Map<string, Row>, today: string): { proposals: Proposal[]; errors: string[] } {
  const proposals: Proposal[] = [];
  const errors: string[] = [];
  const list = Array.isArray(raw) ? raw.slice(0, 20) : [];
  if (list.length === 0) errors.push('changes kosong');

  list.forEach((x, i) => {
    const c = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
    const err = (m: string) => errors.push(`perubahan ${i + 1}: ${m}`);
    const f = readFields(c);
    if (typeof f === 'string') return err(f);

    if (c.action === 'add') {
      if (!f.type) return err('type wajib untuk tambah');
      if (!f.amount) return err('amount wajib untuk tambah');
      const category = f.category && fits(f.category, f.type) ? f.category : OTHER[f.type];
      proposals.push({
        action: 'add',
        item: { type: f.type, amount: f.amount, category, tx_date: f.tx_date ?? today, description: f.description ?? '', qty: f.qty ?? null, unit: f.unit ?? null },
      });
      return;
    }

    const before = typeof c.id === 'string' ? existing.get(c.id) : undefined;
    if (!before) return err('id tidak ditemukan; cari dulu dengan find_transactions');

    if (c.action === 'delete') {
      proposals.push({ action: 'delete', id: before.id, before });
      return;
    }
    if (c.action !== 'update') return err('action harus add, update, atau delete');

    // Keep only fields that actually change.
    const changes: Partial<Fields> = {};
    for (const k of Object.keys(f) as (keyof Fields)[]) {
      if (f[k] !== before[k]) (changes as Record<string, unknown>)[k] = f[k];
    }
    const type = changes.type ?? before.type;
    const category = changes.category ?? before.category;
    if (!fits(category, type)) {
      if (changes.category) return err(`kategori ${category} tidak cocok dengan type ${type}`);
      changes.category = OTHER[type];
    }
    if (Object.keys(changes).length === 0) return err('tidak ada yang berubah');
    proposals.push({ action: 'update', id: before.id, before, changes });
  });

  return { proposals, errors };
}
