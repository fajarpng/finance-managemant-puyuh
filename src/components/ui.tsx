import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Summary } from '../../supabase/functions/_shared/summary.ts';
import { C, R, S } from '@/constants/theme';
import { feedback } from '@/lib/feedback';
import { costShare, fromISO, monthLabel, monthRange, MONTHS, rupiah, shiftMonth, toISO, todayISO } from '@/lib/format';

export function Screen({ children, title, subtitle, right }: { children: ReactNode; title?: string; subtitle?: string; right?: ReactNode }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {title ? (
        <View style={styles.header}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.muted}>{subtitle}</Text> : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </SafeAreaView>
  );
}

/** SF Symbol on iOS, Material Symbol on Android and web. Decorative: label the button around it. */
export function Icon({ ios, md, size = 22, color = C.text }: { ios: SFSymbol; md: AndroidSymbol; size?: number; color?: string }) {
  return <SymbolView name={{ ios, android: md, web: md }} size={size} tintColor={color} />;
}

/** Rounded tinted square that holds an icon or emoji. */
export function Tile({ children, bg = C.primarySoft, size = 40 }: { children: ReactNode; bg?: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>{children}</View>;
}

export function IconButton({
  ios,
  md,
  label,
  onPress,
  disabled,
  color = C.primaryDark,
  bordered,
}: {
  ios: SFSymbol;
  md: AndroidSymbol;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
  bordered?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      onPress={() => {
        feedback('tap');
        onPress();
      }}
      disabled={disabled}
      hitSlop={4}
      style={({ pressed }) => [
        { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.3 : pressed ? 0.6 : 1 },
        bordered && { borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
      ]}>
      <Icon ios={ios} md={md} size={20} color={color} />
    </Pressable>
  );
}

/** Month picker bar. Stops at the current month: there is nothing to see after it. */
export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const atNow = month >= monthRange(todayISO()).start;
  return (
    <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 2 }]}>
      <IconButton ios="chevron.left" md="chevron_left" label="Bulan sebelumnya" onPress={() => onChange(shiftMonth(month, -1))} />
      <MonthPicker month={month} onChange={onChange} />
      <IconButton ios="chevron.right" md="chevron_right" label="Bulan berikutnya" onPress={() => onChange(shiftMonth(month, 1))} disabled={atNow} />
    </View>
  );
}

/** Month label that opens a year + 12-month grid. Future months are disabled. */
function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(() => fromISO(month).getFullYear());
  const now = fromISO(todayISO());
  const sel = fromISO(month);

  function pick(m: number) {
    feedback('tap');
    onChange(toISO(new Date(year, m, 1)));
    setOpen(false);
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${monthLabel(month)}, pilih bulan`}
        onPress={() => {
          feedback('tap');
          setYear(sel.getFullYear());
          setOpen(true);
        }}
        hitSlop={8}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: S.xs, paddingHorizontal: S.sm, minHeight: 44, opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>{monthLabel(month)}</Text>
        <Icon ios="chevron.down" md="expand_more" size={14} color={C.muted} />
      </Pressable>

      <Modal transparent visible={open} animationType="fade" statusBarTranslucent onRequestClose={() => setOpen(false)}>
        <Pressable
          accessibilityLabel="Tutup"
          onPress={() => setOpen(false)}
          style={{ flex: 1, backgroundColor: '#0008', alignItems: 'center', justifyContent: 'center', padding: S.xl }}>
          <Pressable style={{ width: '100%', maxWidth: 380, backgroundColor: C.card, borderRadius: R + 6, padding: S.lg, gap: S.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <IconButton ios="chevron.left" md="chevron_left" label="Tahun sebelumnya" onPress={() => setYear(year - 1)} />
              <Text style={{ fontSize: 18, fontWeight: '800', color: C.text }}>{year}</Text>
              <IconButton ios="chevron.right" md="chevron_right" label="Tahun berikutnya" onPress={() => setYear(year + 1)} disabled={year >= now.getFullYear()} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: S.sm }}>
              {MONTHS.map((label, m) => {
                const selected = year === sel.getFullYear() && m === sel.getMonth();
                const future = year > now.getFullYear() || (year === now.getFullYear() && m > now.getMonth());
                return (
                  <Pressable
                    key={label}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: future }}
                    accessibilityLabel={`${label} ${year}`}
                    disabled={future}
                    onPress={() => pick(m)}
                    style={({ pressed }) => ({
                      width: '31%',
                      minHeight: 48,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: selected ? C.primary : C.bg,
                      borderWidth: 1,
                      borderColor: selected ? C.primary : C.border,
                      opacity: future ? 0.35 : pressed ? 0.7 : 1,
                    })}>
                    <Text style={{ fontSize: 16, fontWeight: '700', color: selected ? '#fff' : C.text }}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Button
              label="Bulan ini"
              variant="secondary"
              onPress={() => {
                onChange(monthRange(todayISO()).start);
                setOpen(false);
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

/** Green (profit) or red (loss) hero card: profit, a cost-share bar, then income and expense. */
export function SummaryCard({ summary, caption }: { summary: Summary | null; caption: string }) {
  const income = summary?.income ?? 0;
  const expense = summary?.expense ?? 0;
  const profit = summary?.profit ?? 0;
  const share = costShare(income, expense);
  const box = { flex: 1, backgroundColor: 'rgba(0,0,0,0.14)', borderRadius: 12, paddingVertical: 10, paddingHorizontal: S.md, gap: 2 } as const;
  return (
    <View style={{ backgroundColor: profit >= 0 ? C.primary : C.expense, borderRadius: 20, padding: S.xl - 4, gap: S.lg }}>
      <View style={{ gap: S.xs }}>
        <Text style={{ color: C.primarySoft, fontSize: 14, fontWeight: '600' }}>
          {profit >= 0 ? 'Untung' : 'Rugi'} {caption}
        </Text>
        <Text style={{ color: '#fff', fontSize: 34, fontWeight: '800' }} adjustsFontSizeToFit numberOfLines={1}>
          {rupiah(profit)}
        </Text>
      </View>
      <View
        style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' }}
        accessible
        accessibilityLabel={share === null ? 'Belum ada pemasukan' : `Biaya ${Math.round(share * 100)} persen dari pemasukan`}>
        <View style={{ width: `${Math.round((share ?? 0) * 100)}%`, height: '100%', backgroundColor: '#fff', borderRadius: 4 }} />
      </View>
      <View style={{ flexDirection: 'row', gap: S.md }}>
        <View style={box}>
          <Text style={{ color: C.primarySoft, fontSize: 13 }}>↓ Masuk</Text>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }} adjustsFontSizeToFit numberOfLines={1}>
            {rupiah(income)}
          </Text>
        </View>
        <View style={box}>
          <Text style={{ color: C.primarySoft, fontSize: 13 }}>
            ↑ Keluar{share === null ? '' : ` · ${Math.round(share * 100)}%`}
          </Text>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }} adjustsFontSizeToFit numberOfLines={1}>
            {rupiah(expense)}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** Yellow warning line, for things the user must check. */
export function Notice({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, backgroundColor: C.warnSoft, borderRadius: 10, padding: S.md }}>
      <Icon ios="exclamationmark.triangle.fill" md="warning" size={18} color={C.warn} />
      <Text style={{ flex: 1, color: C.warn, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'primary', loading, disabled, style }: ButtonProps) {
  const off = disabled || loading;
  const bg = variant === 'primary' ? C.primary : variant === 'danger' ? C.expense : C.card;
  const fg = variant === 'secondary' ? C.text : '#fff';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: loading }}
      onPress={() => {
        feedback('tap');
        onPress();
      }}
      disabled={off}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: off ? 0.5 : pressed ? 0.8 : 1 },
        variant === 'secondary' && styles.buttonSecondary,
        style,
      ]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>}
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; color?: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segmented} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => {
              feedback('tap');
              onChange(o.value);
            }}
            style={[styles.segment, on && { backgroundColor: o.color ?? C.primary }]}>
            <Text style={[styles.segmentText, on && { color: '#fff' }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        feedback('tap');
        onPress();
      }}
      style={[styles.chip, selected && { backgroundColor: C.primary, borderColor: C.primary }]}>
      <Text style={[styles.chipText, selected && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: S.lg, paddingVertical: S.md },
  title: { fontSize: 24, fontWeight: '800', color: C.text },
  card: { backgroundColor: C.card, borderRadius: R, borderWidth: 1, borderColor: C.border, padding: S.lg, gap: S.sm },
  button: { minHeight: 52, borderRadius: R, alignItems: 'center', justifyContent: 'center', paddingHorizontal: S.lg },
  buttonSecondary: { borderWidth: 1, borderColor: C.border },
  buttonText: { fontSize: 17, fontWeight: '700' },
  segmented: { flexDirection: 'row', backgroundColor: C.card, borderRadius: R, borderWidth: 1, borderColor: C.border, padding: 3 },
  segment: { flex: 1, minHeight: 44, borderRadius: R - 3, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontSize: 15, fontWeight: '600', color: C.text },
  chip: { paddingHorizontal: S.md, minHeight: 40, justifyContent: 'center', borderRadius: 20, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  chipText: { fontSize: 14, fontWeight: '600', color: C.text },
  label: { fontSize: 13, fontWeight: '600', color: C.muted },
  section: { fontSize: 13, fontWeight: '700', color: C.muted, letterSpacing: 0.4, textTransform: 'uppercase' },
  input: { minHeight: 48, borderWidth: 1, borderColor: C.border, borderRadius: 10, paddingHorizontal: S.md, fontSize: 16, color: C.text, backgroundColor: C.card },
  muted: { fontSize: 14, color: C.muted },
});
