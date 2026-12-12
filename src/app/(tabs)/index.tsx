import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, SectionList, Text, View } from 'react-native';

import { categoryOf } from '../../../supabase/functions/_shared/categories.ts';
import type { Summary } from '../../../supabase/functions/_shared/summary.ts';
import { showAlert } from '@/components/dialog';
import { IconButton, MonthSwitcher, Screen, styles, SummaryCard, Tile } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { groupByDate, monthRange, rupiah, todayISO } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { fetchRecent, fetchSummary, type Tx } from '@/lib/transactions';

const SOURCE = { manual: 'manual', text: 'teks', voice: 'suara', image: 'struk' } as const;

export default function Home() {
  const [month, setMonth] = useState(() => monthRange(todayISO()).start);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [rows, setRows] = useState<Tx[]>([]);
  const [loading, setLoading] = useState(false);
  const sections = useMemo(() => groupByDate(rows), [rows]);

  const load = useCallback(async () => {
    const { start, end } = monthRange(month);
    setLoading(true);
    try {
      const [s, r] = await Promise.all([fetchSummary(start, end), fetchRecent(start, end)]);
      setSummary(s);
      setRows(r);
    } catch (e) {
      showAlert('Gagal memuat', (e as Error).message, undefined, 'error');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const thisMonth = month === monthRange(todayISO()).start;

  return (
    <Screen
      title="Puyuh Finance"
      right={<IconButton ios="rectangle.portrait.and.arrow.right" md="logout" label="Keluar" color={C.muted} bordered onPress={() => supabase.auth.signOut()} />}>
      <SectionList
        sections={sections}
        keyExtractor={(t) => t.id}
        stickySectionHeadersEnabled={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        contentContainerStyle={{ padding: S.lg, paddingTop: S.xs, paddingBottom: S.xl * 2 }}
        ListHeaderComponent={
          <View style={{ gap: S.lg }}>
            <MonthSwitcher month={month} onChange={setMonth} />
            <SummaryCard summary={summary} caption={thisMonth ? 'bulan ini' : 'bulan itu'} />
          </View>
        }
        renderSectionHeader={({ section }) => <Text style={[styles.section, { marginTop: S.xl - 4, marginBottom: S.sm }]}>{section.title}</Text>}
        ListEmptyComponent={
          loading ? undefined : (
            <Text style={[styles.muted, { textAlign: 'center', marginTop: S.xl }]}>Belum ada catatan bulan ini. Buka tab Catat untuk mencatat.</Text>
          )
        }
        renderItem={({ item, index, section }) => <Row tx={item} first={index === 0} last={index === section.data.length - 1} />}
      />
    </Screen>
  );
}

/** One row of a date group; the rows of a group together look like one card. */
function Row({ tx, first, last }: { tx: Tx; first: boolean; last: boolean }) {
  const cat = categoryOf(tx.category);
  const income = tx.type === 'income';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/tx/[id]', params: { id: tx.id } })}
      style={({ pressed }) => ({
        backgroundColor: pressed ? C.bg : C.card,
        borderColor: C.border,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderTopWidth: first ? 1 : 0,
        borderBottomWidth: last ? 1 : 0,
        borderTopLeftRadius: first ? R : 0,
        borderTopRightRadius: first ? R : 0,
        borderBottomLeftRadius: last ? R : 0,
        borderBottomRightRadius: last ? R : 0,
      })}>
      {!first && <View style={{ height: 1, backgroundColor: C.border, marginLeft: 66 }} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md, minHeight: 64, paddingHorizontal: 14, paddingVertical: 10 }}>
        <Tile bg={income ? C.primarySoft : C.expenseSoft}>
          <Text style={{ fontSize: 20 }}>{cat.icon}</Text>
        </Tile>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: C.text }} numberOfLines={1}>
            {tx.description || cat.label}
            {tx.qty ? ` · ${tx.qty} ${tx.unit ?? ''}` : ''}
          </Text>
          <Text style={[styles.muted, { fontSize: 13 }]} numberOfLines={1}>
            {cat.label} · {SOURCE[tx.source]}
          </Text>
        </View>
        <Text style={{ fontSize: 16, fontWeight: '700', color: income ? C.primary : C.expense }}>
          {income ? '+' : '−'}
          {rupiah(tx.amount).replace('Rp ', 'Rp')}
        </Text>
      </View>
    </Pressable>
  );
}
