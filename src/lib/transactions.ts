import { type TxType } from '../../supabase/functions/_shared/categories.ts';
import { summarize, type Summary, type SummaryRow } from '../../supabase/functions/_shared/summary.ts';
import { supabase } from './supabase';

export type Source = 'manual' | 'text' | 'voice' | 'image';

export type Tx = {
  id: string;
  type: TxType;
  amount: number;
  category: string;
  description: string;
  qty: number | null;
  unit: string | null;
  tx_date: string;
  source: Source;
  receipt_path: string | null;
  created_at: string;
};

export type NewTx = Omit<Tx, 'id' | 'created_at' | 'receipt_path' | 'source'> & { source?: Source; receipt_path?: string | null };

const PAGE = 1000; // PostgREST max rows per request

function clean(r: Tx): Tx {
  return { ...r, amount: Number(r.amount), qty: r.qty === null ? null : Number(r.qty) };
}

/** All rows in [start, end], oldest first. Pages through the 1000-row API limit. */
export async function fetchRange(start: string, end: string): Promise<Tx[]> {
  const out: Tx[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .gte('tx_date', start)
      .lte('tx_date', end)
      .order('tx_date')
      .order('created_at')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data as Tx[]).map(clean));
    if (data.length < PAGE) return out;
  }
}

export async function fetchRecent(start: string, end: string, limit = 50): Promise<Tx[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .gte('tx_date', start)
    .lte('tx_date', end)
    .order('tx_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data as Tx[]).map(clean);
}

export async function fetchSummary(start: string, end: string): Promise<Summary> {
  const { data, error } = await supabase.rpc('tx_summary', { p_start: start, p_end: end });
  if (error) throw error;
  return summarize((data ?? []) as SummaryRow[]);
}

export async function getTx(id: string): Promise<Tx> {
  const { data, error } = await supabase.from('transactions').select('*').eq('id', id).single();
  if (error) throw error;
  return clean(data as Tx);
}

export async function insertTx(rows: NewTx[]): Promise<void> {
  const { error } = await supabase.from('transactions').insert(rows);
  if (error) throw error;
}

export async function updateTx(id: string, row: Partial<NewTx>): Promise<void> {
  const { error } = await supabase.from('transactions').update(row).eq('id', id);
  if (error) throw error;
}

/** Deletes the row, and its receipt photo when no other row still points at it. */
export async function deleteTx(tx: Pick<Tx, 'id' | 'receipt_path'>): Promise<void> {
  const { error } = await supabase.from('transactions').delete().eq('id', tx.id);
  if (error) throw error;
  if (!tx.receipt_path) return;
  const { count } = await supabase
    .from('transactions')
    .select('id', { count: 'exact', head: true })
    .eq('receipt_path', tx.receipt_path);
  if (count === 0) await supabase.storage.from('receipts').remove([tx.receipt_path]);
}
