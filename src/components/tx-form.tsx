import { Pressable, Text, TextInput, View } from 'react-native';

import { CATEGORIES, OTHER } from '../../supabase/functions/_shared/categories.ts';
import type { Field } from '../../supabase/functions/_shared/parse-result.ts';
import { DateField } from '@/components/date-field';
import { Card, Chip, Notice, Segmented, styles } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { parseAmount, rupiah } from '@/lib/format';
import type { FormItem } from '@/lib/form';

const warnStyle = { borderColor: C.warn, backgroundColor: C.warnSoft };

export function TxForm({ value, onChange, onRemove }: { value: FormItem; onChange: (v: FormItem) => void; onRemove?: () => void }) {
  const unsure = (f: Field) => value.unsure.includes(f);
  // Editing a field means the user checked it: drop its warning.
  const set = (patch: Partial<FormItem>, field?: Field) =>
    onChange({ ...value, ...patch, unsure: field ? value.unsure.filter((u) => u !== field) : value.unsure });
  const amount = parseAmount(value.amount);

  return (
    <Card>
      {value.unsure.length > 0 && <Notice text="Cek bagian yang ditandai kuning" />}

      <View style={unsure('type') && { borderRadius: 14, borderWidth: 2, borderColor: C.warn }}>
        <Segmented
          value={value.type}
          onChange={(type) => {
            const ok = CATEGORIES.some((c) => c.id === value.category && c.type === type);
            set({ type, category: ok ? value.category : OTHER[type] }, 'type');
          }}
          options={[
            { value: 'income', label: 'Masuk', color: C.primary },
            { value: 'expense', label: 'Keluar', color: C.expense },
          ]}
        />
      </View>

      <Text style={styles.label}>Jumlah (Rp)</Text>
      <TextInput
        style={[styles.input, { fontSize: 20, fontWeight: '700' }, unsure('amount') && warnStyle]}
        keyboardType="number-pad"
        value={value.amount}
        onChangeText={(t) => set({ amount: t.replace(/\D/g, '') }, 'amount')}
        placeholder="0"
        accessibilityLabel="Jumlah uang"
      />
      {amount > 0 && <Text style={styles.muted}>{rupiah(amount)}</Text>}

      <Text style={styles.label}>Kategori</Text>
      <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }, unsure('category') && { ...warnStyle, borderWidth: 1, borderRadius: 10, padding: S.xs }]}>
        {CATEGORIES.filter((c) => c.type === value.type).map((c) => (
          <Chip key={c.id} label={`${c.icon} ${c.label}`} selected={c.id === value.category} onPress={() => set({ category: c.id }, 'category')} />
        ))}
      </View>

      <Text style={styles.label}>Tanggal</Text>
      <DateField value={value.date} onChange={(date) => set({ date }, 'date')} warn={unsure('date')} />

      <Text style={styles.label}>Keterangan</Text>
      <TextInput
        style={[styles.input, unsure('name') && warnStyle]}
        value={value.description}
        onChangeText={(description) => set({ description }, 'name')}
        placeholder="mis. Pakan BR-1"
      />

      <View style={{ flexDirection: 'row', gap: S.sm }}>
        <View style={{ flex: 1, gap: S.xs }}>
          <Text style={styles.label}>Jumlah barang</Text>
          <TextInput
            style={[styles.input, unsure('qty') && warnStyle]}
            keyboardType="decimal-pad"
            value={value.qty}
            onChangeText={(qty) => set({ qty }, 'qty')}
            placeholder="opsional"
          />
        </View>
        <View style={{ flex: 1, gap: S.xs }}>
          <Text style={styles.label}>Satuan</Text>
          <TextInput
            style={[styles.input, unsure('unit') && warnStyle]}
            value={value.unit}
            onChangeText={(unit) => set({ unit }, 'unit')}
            placeholder="kg, sak, butir"
          />
        </View>
      </View>

      {onRemove && (
        <Pressable accessibilityRole="button" onPress={onRemove} style={{ alignSelf: 'flex-end', padding: S.sm }}>
          <Text style={{ color: C.expense, fontWeight: '600' }}>Hapus item ini</Text>
        </Pressable>
      )}
    </Card>
  );
}
