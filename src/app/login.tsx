import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native';

import { showAlert } from '@/components/dialog';
import { Button, Icon, Screen, Segmented, styles, Tile } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email.trim() || password.length < 6) {
      showAlert('Lengkapi data', 'Isi email dan password (minimal 6 karakter).', undefined, 'warning');
      return;
    }
    setBusy(true);
    const creds = { email: email.trim(), password };
    const { data, error } =
      mode === 'in' ? await supabase.auth.signInWithPassword(creds) : await supabase.auth.signUp(creds);
    setBusy(false);
    if (error) showAlert('Gagal', error.message, undefined, 'error');
    else if (mode === 'up' && !data.session) showAlert('Cek email', 'Buka link konfirmasi di email kamu, lalu masuk.', undefined, 'info');
  }

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'center', padding: S.xl, gap: S.md }}>
        <View style={{ alignItems: 'center', gap: S.sm, marginBottom: S.md }}>
          <Tile size={72} bg={C.primary}>
            <Icon ios="bird.fill" md="egg" size={36} color="#fff" />
          </Tile>
          <Text style={[styles.title, { textAlign: 'center', fontSize: 28 }]}>Puyuh Finance</Text>
          <Text style={[styles.muted, { textAlign: 'center' }]}>Catat pemasukan & pengeluaran ternak puyuh</Text>
        </View>
        <View style={[styles.card, { gap: S.md }]}>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'in', label: 'Masuk' },
              { value: 'up', label: 'Daftar' },
            ]}
          />
          <View style={{ gap: S.xs }}>
            <Text style={styles.label}>Email</Text>
            <TextInput style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          </View>
          <View style={{ gap: S.xs }}>
            <Text style={styles.label}>Password</Text>
            <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
          </View>
          <Button label={mode === 'in' ? 'Masuk' : 'Buat akun'} onPress={submit} loading={busy} style={{ marginTop: S.sm }} />
        </View>
        <Text style={[styles.muted, { textAlign: 'center' }]}>Satu akun bisa dipakai di beberapa HP.</Text>
      </KeyboardAvoidingView>
    </Screen>
  );
}
