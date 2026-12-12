// Q&A about the user's own finances, plus proposing add/edit/delete.
// Every DB call runs as the calling user (RLS). The function never writes: proposals go back to
// the app, which saves them only after the user taps "Terapkan".
import { requireUser } from '../_shared/auth.ts';
import { type Proposal, type Row, validateChanges } from '../_shared/changes.ts';
import { CATEGORIES } from '../_shared/categories.ts';
import { type Content, errorResponse, generate, HttpError, jakartaToday, json, textOf } from '../_shared/gemini.ts';
import { summarize, type SummaryRow } from '../_shared/summary.ts';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ROUNDS = 6;
const ROW_COLS = 'id, type, amount, category, description, qty, unit, tx_date, receipt_path';

const TOOL = {
  functionDeclarations: [
    {
      name: 'get_summary',
      description:
        'Ambil ringkasan keuangan pengguna untuk rentang tanggal: total pemasukan, pengeluaran, untung, per kategori (dengan qty dan satuan), dan per bulan.',
      parameters: {
        type: 'object',
        properties: {
          start_date: { type: 'string', description: 'YYYY-MM-DD, inklusif' },
          end_date: { type: 'string', description: 'YYYY-MM-DD, inklusif' },
          type: { type: 'string', enum: ['income', 'expense'] },
          category: { type: 'string', enum: CATEGORIES.map((c) => c.id) },
        },
        required: ['start_date', 'end_date'],
      },
    },
    {
      name: 'find_transactions',
      description: 'Cari transaksi pengguna (maks 30, terbaru dulu) untuk mendapatkan id sebelum mengubah atau menghapus.',
      parameters: {
        type: 'object',
        properties: {
          start_date: { type: 'string', description: 'YYYY-MM-DD, inklusif' },
          end_date: { type: 'string', description: 'YYYY-MM-DD, inklusif' },
          type: { type: 'string', enum: ['income', 'expense'] },
          category: { type: 'string', enum: CATEGORIES.map((c) => c.id) },
          text: { type: 'string', description: 'kata di keterangan, mis. "pakan"' },
          amount: { type: 'number', description: 'nominal persis dalam Rupiah' },
        },
        required: ['start_date', 'end_date'],
      },
    },
    {
      name: 'propose_changes',
      description:
        'Usulkan tambah/ubah/hapus transaksi. TIDAK langsung tersimpan: usulan ditampilkan ke pengguna yang harus menekan Terapkan.',
      parameters: {
        type: 'object',
        properties: {
          changes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                action: { type: 'string', enum: ['add', 'update', 'delete'] },
                id: { type: 'string', description: 'wajib untuk update/delete, dari find_transactions' },
                type: { type: 'string', enum: ['income', 'expense'] },
                amount: { type: 'number', description: 'Rupiah' },
                category: { type: 'string', enum: CATEGORIES.map((c) => c.id) },
                date: { type: 'string', description: 'YYYY-MM-DD' },
                description: { type: 'string' },
                qty: { type: 'number' },
                unit: { type: 'string' },
              },
              required: ['action'],
            },
          },
        },
        required: ['changes'],
      },
    },
  ],
};

function system(today: string): string {
  const cats = CATEGORIES.map((c) => `${c.id}=${c.label} (${c.type})`).join(', ');
  return `Kamu asisten keuangan peternakan burung puyuh. Hari ini ${today}.
Jawab dalam bahasa yang dipakai pengguna (biasanya Bahasa Indonesia), singkat dan jelas.
Untuk angka apa pun, WAJIB panggil get_summary. Jangan mengarang angka. Jika data kosong, katakan belum ada catatan.
Tulis uang seperti "Rp 1.250.000". Untung = pemasukan - pengeluaran.
Format jawaban: markdown sederhana saja. Boleh **tebal** untuk angka penting, daftar "- " atau "1. ", dan judul "## " bila jawaban panjang. JANGAN pakai tabel, link, atau daftar bertingkat.
Kategori: ${cats}.
Menambah/mengubah/menghapus catatan:
- Tambah: langsung panggil propose_changes dengan action "add" (type, amount, category, date, description, qty, unit).
- Ubah/hapus: panggil find_transactions dulu untuk mendapat id. Jika ada beberapa yang cocok dan tidak jelas, tanyakan pengguna yang mana.
- Update hanya kirim field yang berubah.
- Perubahan BELUM tersimpan sampai pengguna menekan Terapkan. Jangan bilang "sudah disimpan"; minta pengguna mengecek lalu menekan Terapkan.
- Jika propose_changes mengembalikan errors, perbaiki lalu panggil lagi.`;
}

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') throw new HttpError(405, 'POST only');
    const db = await requireUser(req);

    const body = await req.json().catch(() => null);
    const today = typeof body?.today === 'string' && ISO.test(body.today) ? body.today : jakartaToday();
    const msgs = Array.isArray(body?.messages) ? body.messages.slice(-20) : [];
    const contents: Content[] = [];
    for (const m of msgs) {
      if ((m?.role !== 'user' && m?.role !== 'model') || typeof m.text !== 'string' || !m.text.trim()) continue;
      contents.push({ role: m.role, parts: [{ text: m.text.slice(0, 2000) }] });
    }
    if (contents.at(-1)?.role !== 'user') throw new HttpError(400, 'Pertanyaan kosong');

    const proposals: Proposal[] = [];

    async function runTool(name: string, a: Record<string, unknown>): Promise<unknown> {
      const type = a.type === 'income' || a.type === 'expense' ? a.type : undefined;
      const category = typeof a.category === 'string' ? a.category : undefined;

      if (name === 'get_summary' || name === 'find_transactions') {
        if (!ISO.test(String(a.start_date)) || !ISO.test(String(a.end_date))) return { error: 'start_date/end_date harus YYYY-MM-DD' };
      }
      if (name === 'get_summary') {
        const { data, error } = await db.rpc('tx_summary', { p_start: a.start_date, p_end: a.end_date });
        if (error) throw new HttpError(500, error.message);
        return summarize((data ?? []) as SummaryRow[], { type, category });
      }
      if (name === 'find_transactions') {
        let q = db.from('transactions').select(ROW_COLS).gte('tx_date', a.start_date).lte('tx_date', a.end_date);
        if (type) q = q.eq('type', type);
        if (category) q = q.eq('category', category);
        if (typeof a.text === 'string' && a.text.trim()) q = q.ilike('description', `%${a.text.trim().replace(/[%_]/g, '')}%`);
        if (typeof a.amount === 'number') q = q.eq('amount', a.amount);
        const { data, error } = await q.order('tx_date', { ascending: false }).limit(30);
        if (error) throw new HttpError(500, error.message);
        return { transactions: data };
      }
      if (name === 'propose_changes') {
        const raw = Array.isArray(a.changes) ? a.changes : [];
        const ids = raw.map((c) => (c && typeof c === 'object' ? (c as { id?: unknown }).id : null)).filter((id): id is string => typeof id === 'string');
        const existing = new Map<string, Row>();
        if (ids.length) {
          // RLS: only the caller's own rows come back, so foreign ids count as "not found".
          const { data, error } = await db.from('transactions').select(ROW_COLS).in('id', ids);
          if (error) throw new HttpError(500, error.message);
          for (const r of data as Row[]) existing.set(r.id, { ...r, amount: Number(r.amount), qty: r.qty === null ? null : Number(r.qty) });
        }
        const r = validateChanges(raw, existing, today);
        proposals.push(...r.proposals);
        return { shown_to_user: r.proposals.length, errors: r.errors, note: 'Belum tersimpan. Pengguna harus menekan Terapkan.' };
      }
      return { error: `tool ${name} tidak dikenal` };
    }

    for (let round = 0; round < MAX_ROUNDS; round++) {
      const reply = await generate({ systemInstruction: { parts: [{ text: system(today) }] }, contents, tools: [TOOL] });
      contents.push({ role: 'model', parts: reply.parts });

      const calls = reply.parts.filter((p) => p.functionCall).map((p) => p.functionCall as { id?: string; name: string; args?: Record<string, unknown> });
      if (calls.length === 0) return json({ text: textOf(reply).trim() || 'Maaf, saya belum bisa menjawab.', proposals });

      const responses = [];
      for (const call of calls) {
        const result = await runTool(call.name, call.args ?? {});
        responses.push({ functionResponse: { id: call.id, name: call.name, response: { result } } });
      }
      contents.push({ role: 'user', parts: responses });
    }
    return json({ text: proposals.length ? 'Cek usulan di bawah, lalu tekan Terapkan.' : 'Maaf, pertanyaan terlalu rumit. Coba lebih spesifik.', proposals });
  } catch (e) {
    return errorResponse(e);
  }
});
