// Shape of what the "parse" Edge Function returns, the JSON schema sent to Gemini,
// and normalize(): the trust boundary that cleans whatever the model answered.
import { CATEGORIES, OTHER, type TxType } from './categories.ts';

export const FIELDS = ['type', 'name', 'qty', 'unit', 'unit_price', 'amount', 'category', 'date'] as const;
export type Field = (typeof FIELDS)[number];

export type ParsedItem = {
  type: TxType;
  name: string;
  qty: number | null;
  unit: string | null;
  unit_price: number | null;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  unsure_fields: Field[];
};

export type ParseResult = {
  readable: boolean;
  store: string | null;
  receipt_date: string | null;
  receipt_total: number | null;
  items: ParsedItem[];
};

export const PARSE_SCHEMA = {
  type: 'object',
  properties: {
    // Listed first on purpose: transcribing lines before extracting items makes multi-item receipts more accurate.
    lines: { type: 'array', items: { type: 'string' }, description: 'salinan setiap baris struk/nota apa adanya; kosong untuk teks/suara' },
    readable: { type: 'boolean', description: 'false jika tidak ada transaksi yang bisa dibaca' },
    store: { type: 'string', description: 'nama toko/pembeli di struk, jika ada' },
    receipt_date: { type: 'string', description: 'tanggal struk YYYY-MM-DD, jika ada' },
    receipt_total: { type: 'number', description: 'total di struk dalam Rupiah, jika ada' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['income', 'expense'] },
          name: { type: 'string' },
          qty: { type: 'number' },
          unit: { type: 'string' },
          unit_price: { type: 'number' },
          amount: { type: 'number', description: 'nominal total baris dalam Rupiah' },
          category: { type: 'string', enum: CATEGORIES.map((c) => c.id) },
          date: { type: 'string', description: 'YYYY-MM-DD' },
          unsure_fields: { type: 'array', items: { type: 'string', enum: [...FIELDS] } },
        },
        required: ['type', 'name', 'amount', 'category', 'date', 'unsure_fields'],
      },
    },
  },
  required: ['lines', 'readable', 'items'],
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function num(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

function date(v: unknown): string | null {
  return typeof v === 'string' && ISO_DATE.test(v) && !Number.isNaN(Date.parse(v)) ? v : null;
}

export function normalize(raw: unknown, today: string): ParseResult {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const receipt_date = date(r.receipt_date);
  const items: ParsedItem[] = [];

  for (const x of Array.isArray(r.items) ? r.items : []) {
    if (!x || typeof x !== 'object') continue;
    const it = x as Record<string, unknown>;
    const unsure = new Set<Field>(
      (Array.isArray(it.unsure_fields) ? it.unsure_fields : []).filter((f): f is Field =>
        (FIELDS as readonly unknown[]).includes(f),
      ),
    );

    const qty = num(it.qty);
    const unit_price = num(it.unit_price);
    let amount = num(it.amount);
    if ((amount === null || amount <= 0) && qty && unit_price) {
      amount = qty * unit_price;
      unsure.add('amount');
    }
    if (amount === null || amount <= 0) continue;

    let type: TxType = it.type === 'income' ? 'income' : 'expense';
    if (it.type !== 'income' && it.type !== 'expense') unsure.add('type');

    let category = typeof it.category === 'string' ? it.category : '';
    if (!CATEGORIES.some((c) => c.id === category && c.type === type)) {
      category = OTHER[type];
      unsure.add('category');
    }

    let d = date(it.date);
    if (!d) {
      d = receipt_date ?? today;
      unsure.add('date');
    }

    items.push({
      type,
      name: str(it.name) ?? '',
      qty,
      unit: str(it.unit),
      unit_price,
      amount: Math.round(amount),
      category,
      date: d,
      unsure_fields: [...unsure],
    });
  }

  return {
    readable: r.readable !== false && items.length > 0,
    store: str(r.store),
    receipt_date,
    receipt_total: num(r.receipt_total),
    items,
  };
}
