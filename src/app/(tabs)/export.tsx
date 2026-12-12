import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import type { Summary } from '../../../supabase/functions/_shared/summary.ts';
import { showAlert } from '@/components/dialog';
import { DateField } from '@/components/date-field';
import { Button, MonthSwitcher, Segmented, Screen, styles, SummaryCard } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { feedback } from '@/lib/feedback';
import { buildWorkbook } from '@/lib/excel';
import { formatDate, monthRange, shiftMonth, todayISO } from '@/lib/format';
import { fetchRange, fetchSummary } from '@/lib/transactions';

type Mode = 'this' | 'month' | 'range';
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export default function Export() {
  const [mode, setMode] = useState<Mode>('this');
  const [month, setMonth] = useState(() => shiftMonth(todayISO(), -1));
  const [start, setStart] = useState(() => monthRange(todayISO()).start);
  const [end, setEnd] = useState(todayISO);
  const [preview, setPreview] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false);

  const range = useMemo(() => {
    if (mode === 'this') return monthRange(todayISO());
    if (mode === 'month') return monthRange(month);
    return { start, end };
  }, [mode, month, start, end]);
  const invalid = range.start > range.end;

  useEffect(() => {
    if (invalid) return;
    let live = true;
    fetchSummary(range.start, range.end)
      .then((s) => live && setPreview(s))
      .catch(() => live && setPreview(null));
    return () => {
      live = false;
    };
  }, [range, invalid]);

  async function exportFile() {
    setBusy(true);
    try {
      const rows = await fetchRange(range.start, range.end);
      if (rows.length === 0) {
        showAlert('Kosong', 'Tidak ada transaksi di rentang ini.', undefined, 'warning');
        return;
      }
      const file = new File(Paths.cache, `puyuh_${range.start}_${range.end}.xlsx`);
      if (file.exists) file.delete();
      file.create();
      file.write(buildWorkbook(rows, range.start, range.end), { encoding: 'base64' });
      if (!(await Sharing.isAvailableAsync())) throw new Error('Fitur berbagi tidak tersedia di perangkat ini');
      feedback('success');
      await Sharing.shareAsync(file.uri, { mimeType: XLSX_MIME, UTI: 'org.openxmlformats.spreadsheetml.sheet', dialogTitle: 'Simpan / bagikan Excel' });
    } catch (e) {
      showAlert('Gagal ekspor', (e as Error).message, undefined, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Ekspor Excel" subtitle="Simpan catatan ke file Excel untuk dibagikan.">
      <ScrollView contentContainerStyle={{ padding: S.lg, paddingTop: S.xs, gap: S.lg }}>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'this', label: 'Bulan ini' },
            { value: 'month', label: 'Pilih bulan' },
            { value: 'range', label: 'Rentang' },
          ]}
        />

        {mode === 'month' && <MonthSwitcher month={month} onChange={setMonth} />}

        {mode === 'range' && (
          <View style={{ gap: S.sm }}>
            <Text style={styles.label}>Dari</Text>
            <DateField value={start} onChange={setStart} />
            <Text style={styles.label}>Sampai</Text>
            <DateField value={end} onChange={setEnd} />
            {invalid && <Text style={{ color: C.expense }}>Tanggal awal harus sebelum tanggal akhir.</Text>}
          </View>
        )}

        <View style={{ gap: S.sm }}>
          <Text style={styles.section}>
            {formatDate(range.start)} – {formatDate(range.end)}
            {invalid ? '' : preview ? ` · ${preview.count} transaksi` : ' · ...'}
          </Text>
          {!invalid && <SummaryCard summary={preview} caption="di rentang ini" />}
        </View>

        <Button label="Unduh & bagikan Excel" onPress={exportFile} loading={busy} disabled={invalid} />
        <Text style={styles.muted}>File berisi 2 sheet: Transaksi (semua baris) dan Ringkasan (total per kategori).</Text>
      </ScrollView>
    </Screen>
  );
}
