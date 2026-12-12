import type { AndroidSymbol, SFSymbol } from 'expo-symbols';
import { Text, View } from 'react-native';

import { categoryOf } from '../../supabase/functions/_shared/categories.ts';
import type { Fields, Proposal } from '../../supabase/functions/_shared/changes.ts';
import { Button, Card, Icon, styles } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { formatDate, rupiah } from '@/lib/format';

export type ProposalStatus = 'pending' | 'applying' | 'applied' | 'cancelled' | 'failed';

const LABEL: Record<keyof Fields, string> = {
  type: 'Jenis',
  amount: 'Jumlah',
  category: 'Kategori',
  tx_date: 'Tanggal',
  description: 'Keterangan',
  qty: 'Jumlah barang',
  unit: 'Satuan',
};

function show<K extends keyof Fields>(k: K, v: Fields[K]): string {
  if (v === null || v === '') return '-';
  if (k === 'type') return v === 'income' ? 'Masuk' : 'Keluar';
  if (k === 'amount') return rupiah(v as number);
  if (k === 'category') return categoryOf(v as string).label;
  if (k === 'tx_date') return formatDate(v as string);
  return String(v);
}

function oneLine(f: Fields): string {
  const qty = f.qty ? ` (${f.qty} ${f.unit ?? ''})`.trimEnd() : '';
  return `${f.type === 'income' ? 'Masuk' : 'Keluar'} · ${categoryOf(f.category).label} · ${rupiah(f.amount)} · ${formatDate(f.tx_date)}${f.description ? ` · ${f.description}` : ''}${qty}`;
}

function Head({ ios, md, color, label }: { ios: SFSymbol; md: AndroidSymbol; color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.xs }}>
      <Icon ios={ios} md={md} size={18} color={color} />
      <Text style={{ fontWeight: '700', color }}>{label}</Text>
    </View>
  );
}

export function ProposalCard({
  proposals,
  status,
  onApply,
  onCancel,
}: {
  proposals: Proposal[];
  status: ProposalStatus;
  onApply: () => void;
  onCancel: () => void;
}) {
  return (
    <Card style={{ borderColor: C.primary, borderWidth: 2, gap: S.md }}>
      {proposals.map((p, i) => (
        <View key={i} style={{ gap: S.xs }}>
          {p.action === 'add' && (
            <>
              <Head ios="plus.circle.fill" md="add_circle" color={C.primaryDark} label="Tambah" />
              <Text style={{ color: C.text }}>{oneLine(p.item)}</Text>
            </>
          )}
          {p.action === 'update' && (
            <>
              <Head ios="pencil" md="edit" color={C.text} label="Ubah" />
              <Text style={styles.muted}>{oneLine(p.before)}</Text>
              {(Object.keys(p.changes) as (keyof Fields)[]).map((k) => (
                <Text key={k} style={{ color: C.text }}>
                  {LABEL[k]}: <Text style={{ textDecorationLine: 'line-through', color: C.muted }}>{show(k, p.before[k])}</Text> → <Text style={{ fontWeight: '700' }}>{show(k, p.changes[k] as never)}</Text>
                </Text>
              ))}
            </>
          )}
          {p.action === 'delete' && (
            <>
              <Head ios="trash" md="delete" color={C.expense} label="Hapus" />
              <Text style={{ color: C.text }}>{oneLine(p.before)}</Text>
            </>
          )}
        </View>
      ))}

      {status === 'pending' || status === 'applying' ? (
        <View style={{ flexDirection: 'row', gap: S.sm }}>
          <Button label="Batal" variant="secondary" onPress={onCancel} disabled={status === 'applying'} style={{ flex: 1 }} />
          <Button label="Terapkan" onPress={onApply} loading={status === 'applying'} style={{ flex: 2 }} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
          {status === 'applied' && <Icon ios="checkmark.circle.fill" md="check_circle" size={18} color={C.primary} />}
          {status === 'failed' && <Icon ios="exclamationmark.triangle.fill" md="warning" size={18} color={C.expense} />}
          <Text style={{ flex: 1, fontWeight: '700', color: status === 'applied' ? C.primary : status === 'failed' ? C.expense : C.muted }}>
            {status === 'applied' ? 'Tersimpan' : status === 'failed' ? 'Gagal, sebagian mungkin sudah tersimpan. Cek Beranda.' : 'Dibatalkan'}
          </Text>
        </View>
      )}
    </Card>
  );
}
