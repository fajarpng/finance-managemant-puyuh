// Styled replacement for Alert.alert. Mount <DialogHost /> once (root layout), then call showAlert() anywhere.
import type { AndroidSymbol, SFSymbol } from 'expo-symbols';
import { useEffect, useSyncExternalStore } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

import { Button, Icon, Tile } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { feedback, type Feedback } from '@/lib/feedback';

export type Tone = 'info' | 'success' | 'warning' | 'error' | 'danger';
export type DialogButton = { text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void };
type Dialog = { title: string; message?: string; buttons: DialogButton[]; tone: Tone };

const TONE: Record<Tone, { ios: SFSymbol; md: AndroidSymbol; color: string; bg: string; sound: Feedback | null }> = {
  info: { ios: 'info.circle.fill', md: 'info', color: C.primaryDark, bg: C.primarySoft, sound: null },
  success: { ios: 'checkmark.circle.fill', md: 'check_circle', color: C.primary, bg: C.primarySoft, sound: 'success' },
  warning: { ios: 'exclamationmark.triangle.fill', md: 'warning', color: C.warn, bg: C.warnSoft, sound: 'warning' },
  error: { ios: 'xmark.octagon.fill', md: 'error', color: C.expense, bg: C.expenseSoft, sound: 'error' },
  danger: { ios: 'trash.fill', md: 'delete', color: C.expense, bg: C.expenseSoft, sound: 'warning' },
};

// Tiny external store: a queue of dialogs, first one is shown.
let queue: Dialog[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const current = () => queue[0] ?? null;

/** Same arguments as Alert.alert, plus a tone that picks icon, color, sound and vibration. */
export function showAlert(title: string, message?: string, buttons?: DialogButton[], tone: Tone = 'info') {
  queue = [...queue, { title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }], tone }];
  emit();
}

function close(b?: DialogButton) {
  queue = queue.slice(1);
  emit();
  b?.onPress?.();
}

export function DialogHost() {
  const dialog = useSyncExternalStore(subscribe, current, current);

  useEffect(() => {
    const sound = dialog && TONE[dialog.tone].sound;
    if (sound) feedback(sound);
  }, [dialog]);

  if (!dialog) return null;
  const t = TONE[dialog.tone];

  const cancel = dialog.buttons.find((b) => b.style === 'cancel');
  const stacked = dialog.buttons.length > 2;
  // Cancel goes left (or last when stacked), like the system alert.
  const ordered = stacked ? [...dialog.buttons.filter((b) => b !== cancel), ...(cancel ? [cancel] : [])] : [...(cancel ? [cancel] : []), ...dialog.buttons.filter((b) => b !== cancel)];

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={() => close(cancel)}>
      <Pressable
        accessibilityLabel="Tutup"
        onPress={() => cancel && close(cancel)}
        style={{ flex: 1, backgroundColor: '#0008', alignItems: 'center', justifyContent: 'center', padding: S.xl }}>
        <Pressable
          accessibilityRole="alert"
          style={{ width: '100%', maxWidth: 380, backgroundColor: C.card, borderRadius: R + 6, padding: S.xl, gap: S.md, alignItems: 'center' }}>
          <Tile size={56} bg={t.bg}>
            <Icon ios={t.ios} md={t.md} size={30} color={t.color} />
          </Tile>
          <Text style={{ fontSize: 19, fontWeight: '800', color: C.text, textAlign: 'center' }}>{dialog.title}</Text>
          {dialog.message ? <Text style={{ fontSize: 15, lineHeight: 21, color: C.muted, textAlign: 'center' }}>{dialog.message}</Text> : null}
          <View style={{ alignSelf: 'stretch', flexDirection: stacked ? 'column' : 'row', gap: S.sm, marginTop: S.sm }}>
            {ordered.map((b) => (
              <Button
                key={b.text}
                label={b.text}
                variant={b.style === 'cancel' ? 'secondary' : b.style === 'destructive' ? 'danger' : 'primary'}
                onPress={() => close(b)}
                style={stacked ? undefined : { flex: 1 }}
              />
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
