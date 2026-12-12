import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text } from 'react-native';

import { showAlert } from '@/components/dialog';
import { TxForm } from '@/components/tx-form';
import { Button, Card, Icon, styles } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { feedback } from '@/lib/feedback';
import { blankForm, fromTx, toRow, type FormItem } from '@/lib/form';
import { supabase } from '@/lib/supabase';
import { deleteTx, getTx, insertTx, updateTx, type Tx } from '@/lib/transactions';

export default function EditTx() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const [tx, setTx] = useState<Tx | null>(null);
  const [form, setForm] = useState<FormItem | null>(isNew ? blankForm() : null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isNew) return;
    getTx(id)
      .then(async (t) => {
        setTx(t);
        setForm(fromTx(t));
        if (t.receipt_path) {
          const { data } = await supabase.storage.from('receipts').createSignedUrl(t.receipt_path, 3600);
          setReceiptUrl(data?.signedUrl ?? null);
        }
      })
      .catch((e) => {
        showAlert('Gagal memuat', (e as Error).message, undefined, 'error');
        router.back();
      });
  }, [id, isNew]);

  if (!form) return <ActivityIndicator style={{ marginTop: S.xl }} color={C.primary} />;

  async function save() {
    const row = toRow(form!, tx?.source ?? 'manual');
    if (typeof row === 'string') return showAlert('Periksa data', row, undefined, 'warning');
    setBusy(true);
    try {
      if (tx) {
        const { source: _keep, ...changes } = row; // keep original source on edit
        await updateTx(tx.id, changes);
      } else {
        await insertTx([row]);
      }
      feedback('success');
      router.back();
    } catch (e) {
      showAlert('Gagal menyimpan', (e as Error).message, undefined, 'error');
    } finally {
      setBusy(false);
    }
  }

  function remove() {
    showAlert('Hapus transaksi?', 'Data ini akan dihapus permanen.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await deleteTx(tx!);
            feedback('success');
            router.back();
          } catch (e) {
            showAlert('Gagal menghapus', (e as Error).message, undefined, 'error');
            setBusy(false);
          }
        },
      },
    ], 'danger');
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ title: isNew ? 'Isi manual' : 'Ubah transaksi' }} />
      <ScrollView contentContainerStyle={{ padding: S.lg, gap: S.md, paddingBottom: S.xl * 2 }} keyboardShouldPersistTaps="handled">
        <TxForm value={form} onChange={setForm} />
        {receiptUrl && (
          <Card>
            <Text style={styles.section}>Foto struk</Text>
            <Image source={{ uri: receiptUrl }} style={{ width: '100%', height: 360 }} contentFit="contain" accessibilityLabel="Foto struk" />
          </Card>
        )}
        <Button label="Simpan" onPress={save} loading={busy} />
        {tx && (
          <Pressable
            accessibilityRole="button"
            onPress={remove}
            disabled={busy}
            style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: S.sm, opacity: busy ? 0.5 : 1 }}>
            <Icon ios="trash" md="delete" size={18} color={C.expense} />
            <Text style={{ color: C.expense, fontSize: 16, fontWeight: '700' }}>Hapus transaksi</Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
