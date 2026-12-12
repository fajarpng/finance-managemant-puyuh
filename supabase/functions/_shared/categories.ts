// Shared by the app (src/lib) and the Edge Functions. Keep this file free of imports.
export type TxType = 'income' | 'expense';

export type Category = { id: string; label: string; icon: string; type: TxType };

export const CATEGORIES: Category[] = [
  { id: 'telur', label: 'Telur', icon: '🥚', type: 'income' },
  { id: 'afkir', label: 'Puyuh afkir / daging', icon: '🐦', type: 'income' },
  { id: 'bibit_jual', label: 'Bibit / DOQ dijual', icon: '🐣', type: 'income' },
  { id: 'pupuk', label: 'Kotoran / pupuk', icon: '🪴', type: 'income' },
  { id: 'lain_masuk', label: 'Lainnya', icon: '➕', type: 'income' },
  { id: 'pakan', label: 'Pakan', icon: '🌾', type: 'expense' },
  { id: 'bibit', label: 'Bibit / DOQ', icon: '🐣', type: 'expense' },
  { id: 'obat', label: 'Obat & vitamin', icon: '💊', type: 'expense' },
  { id: 'listrik', label: 'Listrik & air', icon: '💡', type: 'expense' },
  { id: 'gaji', label: 'Gaji', icon: '👷', type: 'expense' },
  { id: 'kandang', label: 'Kandang & alat', icon: '🛠️', type: 'expense' },
  { id: 'transport', label: 'Transport', icon: '🚚', type: 'expense' },
  { id: 'lain_keluar', label: 'Lainnya', icon: '➖', type: 'expense' },
];

export const OTHER: Record<TxType, string> = { income: 'lain_masuk', expense: 'lain_keluar' };

export function categoryOf(id: string): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES.find((c) => c.id === 'lain_keluar')!;
}
