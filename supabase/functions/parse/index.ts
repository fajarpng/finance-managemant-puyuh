// Turns text, a voice note or a receipt photo into transaction items. Saves nothing.
import { requireUser } from '../_shared/auth.ts';
import { CATEGORIES } from '../_shared/categories.ts';
import { errorResponse, generate, HttpError, jakartaToday, json, textOf } from '../_shared/gemini.ts';
import { normalize, PARSE_SCHEMA } from '../_shared/parse-result.ts';

const MIMES = new Set(['audio/m4a', 'audio/mp4', 'audio/aac', 'audio/mpeg', 'audio/wav', 'image/jpeg', 'image/png', 'image/webp']);
const MAX_BASE64 = 14_000_000; // ~10 MB file

function prompt(today: string): string {
  const cats = CATEGORIES.map((c) => `- ${c.id} (${c.type === 'income' ? 'pemasukan' : 'pengeluaran'}): ${c.label}`).join('\n');
  return `Kamu pencatat keuangan peternakan burung puyuh di Indonesia. Hari ini ${today}.
Ambil semua transaksi dari input pengguna (teks, rekaman suara, atau foto struk/nota, termasuk tulisan tangan).

Aturan:
- type "income" = uang masuk (jual telur, jual puyuh, dsb). type "expense" = uang keluar (beli pakan, obat, bayar listrik, dsb).
- amount = total nominal baris dalam Rupiah, angka bulat. "rb"/"ribu"/"k" = x1.000, "jt"/"juta" = x1.000.000. "20rb" = 20000.
- Jika ada jumlah dan harga satuan tapi tidak ada total, amount = qty x unit_price.
- date format YYYY-MM-DD. "kemarin" = sehari sebelum hari ini. Untuk struk, pakai tanggal struk. Jika tidak disebut, pakai hari ini.
- name = nama barang/transaksi singkat. unit = satuan (kg, sak, butir, ekor, bks, pcs, kWh).
- Satu struk dengan beberapa barang = beberapa item. Satu kalimat/rekaman bisa berisi beberapa transaksi.
- category wajib salah satu id di bawah dan harus sesuai type:
${cats}
- unsure_fields = daftar field yang kamu tebak atau kurang jelas terbaca. Kosongkan jika yakin.
- Untuk foto struk/nota:
  1. Isi "lines" dulu: salin setiap baris struk dari atas ke bawah persis seperti tertulis.
  2. Catat SEMUA barang yang dibeli di struk, apa pun jenisnya, walau tidak terkait puyuh. Barang yang tidak cocok kategori lain pakai kategori "lain_keluar".
  3. Rupiah tidak punya sen. Titik ATAU koma yang diikuti tepat 3 digit adalah pemisah ribuan: "25,000" = "25.000" = 25000, "1,250,000" = 1250000.
     Koma desimal hanya untuk jumlah barang, mis. "2,5 kg" = 2.5.
  4. Satu barang sering memakai dua baris: baris nama (kadang diawali kode barcode/SKU panjang), lalu baris "qty x harga : subtotal".
     Contoh:
       "745114272621 LIFE CAT ADULT TUNA 400GR"
       "1  x  16,500  :  16,500"
     -> name "LIFE CAT ADULT TUNA 400GR", qty 1, unit_price 16500, amount 16500.
     Kode barcode/SKU (deret angka panjang) bukan harga dan bukan qty; buang dari name.
  5. amount = subtotal baris barang (biasanya kolom paling kanan), BUKAN harga satuan.
  6. Jangan jadikan item: subtotal, total, total sales, PPN/pajak, cash/tunai, total payment/bayar, change/kembalian, nomor struk, kasir, shift, jumlah item/qty ringkasan.
  7. Diskon untuk satu barang: kurangi dari amount barang itu. Diskon untuk seluruh struk: kurangi dari item terakhir dan tandai "amount" di unsure_fields.
  8. Tanggal di struk Indonesia biasanya DD/MM/YYYY ("14/04/2023" = 2023-04-14).
  9. Periksa: jumlah amount semua item harus sama dengan total struk, dan banyak item harus sama dengan "Item : N" jika ada.
     Jika berbeda, baca ulang "lines" dan cari barang yang terlewat.
- readable = false jika input bukan transaksi, foto bukan struk/nota, atau tidak terbaca. Jangan mengarang angka.`;
}

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') throw new HttpError(405, 'POST only');
    await requireUser(req);
    const body = await req.json().catch(() => null);
    const kind = body?.kind;
    const today = typeof body?.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : jakartaToday();

    let part: Record<string, unknown>;
    if (kind === 'text') {
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text || text.length > 2000) throw new HttpError(400, 'Teks kosong atau terlalu panjang');
      part = { text };
    } else if (kind === 'audio' || kind === 'image') {
      const { data, mime } = body;
      if (typeof data !== 'string' || !data || data.length > MAX_BASE64) throw new HttpError(400, 'File kosong atau terlalu besar');
      if (!MIMES.has(mime) || !mime.startsWith(kind === 'audio' ? 'audio/' : 'image/')) throw new HttpError(400, 'Format file tidak didukung');
      part = { inlineData: { mimeType: mime, data } };
    } else {
      throw new HttpError(400, 'kind harus text, audio, atau image');
    }

    const content = await generate({
      systemInstruction: { parts: [{ text: prompt(today) }] },
      contents: [{ role: 'user', parts: [part] }],
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: PARSE_SCHEMA, temperature: 0 },
    });

    let raw: unknown = null;
    try {
      raw = JSON.parse(textOf(content));
    } catch {
      // model returned non-JSON: treat as unreadable
    }
    return json(normalize(raw, today));
  } catch (e) {
    return errorResponse(e);
  }
});
