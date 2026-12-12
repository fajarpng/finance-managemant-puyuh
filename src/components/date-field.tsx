import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, Text } from 'react-native';

import { Icon, styles } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { formatDate, fromISO, toISO } from '@/lib/format';

export function DateField({ value, onChange, warn }: { value: string; onChange: (iso: string) => void; warn?: boolean }) {
  if (Platform.OS === 'ios') {
    return (
      <DateTimePicker
        value={fromISO(value)}
        mode="date"
        display="compact"
        locale="id-ID"
        onChange={(_e, d) => d && onChange(toISO(d))}
        style={{ alignSelf: 'flex-start' }}
      />
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Tanggal ${formatDate(value)}, ubah`}
      onPress={() =>
        DateTimePickerAndroid.open({
          value: fromISO(value),
          mode: 'date',
          onChange: (e, d) => e.type === 'set' && d && onChange(toISO(d)),
        })
      }
      style={[styles.input, { flexDirection: 'row', alignItems: 'center', gap: S.sm }, warn && { borderColor: C.warn, backgroundColor: C.warnSoft }]}>
      <Icon ios="calendar" md="calendar_today" size={18} color={C.primaryDark} />
      <Text style={{ fontSize: 16, color: C.text }}>{formatDate(value)}</Text>
    </Pressable>
  );
}
