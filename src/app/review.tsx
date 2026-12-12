import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { showAlert } from '@/components/dialog';
import { TxForm } from '@/components/tx-form';
import { Button, Card, Icon, Notice, styles, Tile } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { feedback } from '@/lib/feedback';
import { getDraft, setDraft } from '@/lib/draft';
import { formatDate, parseAmount, rupiah } from '@/lib/format';
import { fromParsed, toRow, type FormItem } from '@/lib/form';
import { supabase, userId } from '@/lib/supabase';
import { insertTx, type NewTx } from '@/lib/transactions';

export default function Review() {
  const draft = getDraft();
  const [items, setItems] = useState<FormItem[]>(() => draft?.result.items.map(fromParsed) ?? []);
  const [saving, setSaving] = useState(false);

  if (!draft) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={styles.muted}>Tidak ada data. Kembali ke Catat.</Text>
      </View>
    );
  }
  const { result, source, imageUri } = draft;
  const sum = items.reduce((a, f) => a + (parseAmount(f.amount) || 0), 0);
  const mismatch = result.receipt_total !== null && Math.abs(sum - result.receipt_total) >= 1;

  function done() {
    setDraft(null);
    router.back();
  }

  async function save() {
    const rows: NewTx[] = [];
    for (const [i, f] of items.entries()) {
      const r = toRow(f, source);
      if (typeof r === 'string') {
        showAlert('Periksa item', `Item ${i + 1}: ${r}`, undefined, 'warning');
        return;
      }
      rows.push(r);
    }
    if (rows.length === 0) return done();

    setSaving(true);
    let path: string | null = null;
    try {
      if (imageUri) {
        path = `${await userId()}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        const bytes = await new File(imageUri).bytes();
        const { error } = await supabase.storage.from('receipts').upload(path, bytes, { contentType: 'image/jpeg' });
        if (error) throw error;
      }
      await insertTx(rows.map((r) => ({ ...r, receipt_path: path })));
      feedback('success');
      done();
    } catch (e) {
      // Rows failed after upload: remove the photo so no orphan file is left.
      if (path) await supabase.storage.from('receipts').remove([path]);
      showAlert('Gagal menyimpan', (e as Error).message, undefined, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ padding: S.lg, gap: S.md, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        {source === 'image' && (
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
              <Tile size={44}>
                <Icon ios="doc.text.fill" md="receipt_long" color={C.primary} />
              </Tile>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>
                  {result.store ?? 'Struk'}
                  {result.receipt_date ? ` · ${formatDate(result.receipt_date)}` : ''}
                </Text>
                {result.receipt_total !== null && <Text style={styles.muted}>Total struk {rupiah(result.receipt_total)}</Text>}
              </View>
            </View>
            {mismatch && <Notice text={`Jumlah item ${rupiah(sum)} tidak sama dengan total struk. Cek lagi.`} />}
          </Card>
        )}
        <Text style={styles.section}>{items.length} item · cek lalu simpan</Text>
        {items.map((f, i) => (
          <TxForm
            key={i}
            value={f}
            onChange={(v) => setItems(items.map((x, j) => (j === i ? v : x)))}
            onRemove={items.length > 1 ? () => setItems(items.filter((_, j) => j !== i)) : undefined}
          />
        ))}
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: S.md, padding: S.lg, paddingBottom: S.xl, backgroundColor: C.bg, borderTopWidth: 1, borderColor: C.border }}>
        <Button label="Batal" variant="secondary" onPress={done} disabled={saving} style={{ flex: 1 }} />
        <Button label={items.length > 1 ? 'Simpan semua' : 'Simpan'} onPress={save} loading={saving} style={{ flex: 2 }} />
      </View>
    </KeyboardAvoidingView>
  );
}
