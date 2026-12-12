import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { showAlert } from '@/components/dialog';
import { Button, Chip, Icon, Screen, styles, Tile } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { feedback } from '@/lib/feedback';
import { parseInput, type ParseInput } from '@/lib/api';
import { setDraft } from '@/lib/draft';
import type { Source } from '@/lib/transactions';

const PHRASES = ['jual telur', 'beli pakan', 'beli obat'];

export default function Add() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const rec = useAudioRecorderState(recorder);
  const recording = useRef(false);
  const pressing = useRef(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  async function run(input: ParseInput, source: Source, imageUri?: string) {
    setBusy('AI sedang membaca...');
    try {
      const result = await parseInput(input);
      if (!result.readable) {
        showAlert(
          'Tidak terbaca',
          source === 'image' ? 'Struk tidak terbaca. Coba foto ulang dengan cahaya terang, atau isi manual.' : 'Tidak ada transaksi yang dikenali. Coba ulangi atau isi manual.',
          [
            { text: 'Coba lagi', style: 'cancel' },
            { text: 'Isi manual', onPress: () => router.push({ pathname: '/tx/[id]', params: { id: 'new' } }) },
          ],
          'warning',
        );
        return;
      }
      feedback('success');
      setDraft({ source, result, imageUri });
      if (source === 'text') setText('');
      router.push('/review');
    } catch (e) {
      showAlert('Gagal', (e as Error).message, undefined, 'error');
    } finally {
      setBusy(null);
    }
  }

  async function startRecording() {
    pressing.current = true;
    const perm = await AudioModule.getRecordingPermissionsAsync();
    if (!perm.granted) {
      // First time: ask, user presses again after granting.
      const asked = await AudioModule.requestRecordingPermissionsAsync();
      if (!asked.granted) showAlert('Izin mikrofon', 'Izinkan mikrofon di pengaturan HP untuk mencatat dengan suara.', undefined, 'warning');
      return;
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      // A quick tap can leave the recorder prepared but unused; reuse it instead of preparing twice.
      if (!recorder.getStatus().canRecord) await recorder.prepareToRecordAsync();
      if (!pressing.current) {
        showAlert('Tahan tombolnya', 'Tahan tombol mikrofon sambil bicara, lalu lepas.', undefined, 'warning');
        return;
      }
      recorder.record();
      feedback('tap');
      recording.current = true;
    } catch (e) {
      showAlert('Mikrofon gagal', (e as Error).message, undefined, 'error');
    }
  }

  async function stopRecording() {
    pressing.current = false;
    if (!recording.current) return;
    recording.current = false;
    try {
      const ms = recorder.currentTime * 1000;
      await recorder.stop();
      // Back to UI-sound mode: respect the silent switch, mix with music.
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
      if (!recorder.uri) return;
      const file = new File(recorder.uri);
      if (ms < 800) {
        file.delete();
        showAlert('Terlalu singkat', 'Tahan tombol mikrofon sambil bicara, lalu lepas.', undefined, 'warning');
        return;
      }
      const data = await file.base64();
      file.delete();
      await run({ kind: 'audio', data, mime: 'audio/m4a' }, 'voice');
    } catch (e) {
      showAlert('Rekaman gagal', (e as Error).message, undefined, 'error');
    }
  }

  async function pickImage(from: 'camera' | 'library') {
    const perm = from === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showAlert('Izin dibutuhkan', 'Izinkan akses kamera/galeri di pengaturan HP.', undefined, 'warning');
      return;
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const res = from === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled) return;

    setBusy('Menyiapkan foto...');
    try {
      const asset = res.assets[0];
      const ctx = ImageManipulator.manipulate(asset.uri);
      // Long receipts need detail: cap the longest side, not the width.
      const MAX = 2000;
      if (Math.max(asset.width, asset.height) > MAX) {
        ctx.resize(asset.height > asset.width ? { width: null, height: MAX } : { width: MAX, height: null });
      }
      const img = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
      if (!img.base64) throw new Error('Foto gagal diproses');
      await run({ kind: 'image', data: img.base64, mime: 'image/jpeg' }, 'image', img.uri);
    } catch (e) {
      setBusy(null);
      showAlert('Gagal', (e as Error).message, undefined, 'error');
    }
  }

  const seconds = Math.floor(rec.durationMillis / 1000);
  const recColor = rec.isRecording ? C.expense : C.primary;

  // Quick-start phrases: append to what is typed and keep the keyboard on the box.
  function addPhrase(p: string) {
    setText((t) => `${t.trim() ? `${t.trim()}, ` : ''}${p} `);
    input.current?.focus();
  }

  return (
    <Screen title="Catat transaksi" subtitle="Pilih cara yang paling mudah. AI yang mengisi.">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: S.lg, paddingTop: S.xs, gap: S.md }} keyboardShouldPersistTaps="handled">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tahan untuk merekam suara"
            disabled={!!busy}
            onPressIn={startRecording}
            onPressOut={stopRecording}
            style={{ backgroundColor: recColor, borderRadius: 20, padding: S.xl - 4, alignItems: 'center', gap: 10, opacity: busy ? 0.5 : 1 }}>
            <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
              <Icon ios="mic.fill" md="mic" size={32} color={recColor} />
            </View>
            <Text style={{ fontSize: 20, fontWeight: '800', color: '#fff' }}>
              {rec.isRecording ? `Merekam... ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : 'Tahan & bicara'}
            </Text>
            <Text style={{ fontSize: 14, color: rec.isRecording ? '#fff' : C.primarySoft, textAlign: 'center' }}>
              {rec.isRecording ? 'Lepas untuk kirim' : '“jual telur 20 kilo 560 ribu kemarin”'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={!!busy}
            onPress={() =>
              showAlert('Foto struk', undefined, [
                { text: 'Kamera', onPress: () => pickImage('camera') },
                { text: 'Galeri', onPress: () => pickImage('library') },
                { text: 'Batal', style: 'cancel' },
              ], 'info')
            }
            style={({ pressed }) => [styles.card, { flexDirection: 'row', alignItems: 'center', gap: S.md, minHeight: 72, paddingVertical: S.md, opacity: pressed ? 0.7 : 1 }]}>
            <Tile size={44}>
              <Icon ios="camera.fill" md="photo_camera" color={C.primary} />
            </Tile>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: C.text }}>Foto struk / nota</Text>
              <Text style={[styles.muted, { fontSize: 13 }]}>Kamera atau galeri</Text>
            </View>
            <Icon ios="chevron.right" md="chevron_right" size={18} color={C.muted} />
          </Pressable>

          <View style={[styles.card, { gap: 10 }]}>
            <Text style={styles.section}>Atau ketik</Text>
            <TextInput
              ref={input}
              style={[styles.input, { minHeight: 84, paddingTop: S.md, textAlignVertical: 'top', backgroundColor: C.bg }]}
              multiline
              value={text}
              onChangeText={setText}
              placeholder={'mis. "jual telur 20kg 560rb kemarin, beli pakan 2 sak 640rb"'}
              accessibilityLabel="Ketik transaksi"
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }}>
              {PHRASES.map((p) => (
                <Chip key={p} label={`+ ${p[0].toUpperCase()}${p.slice(1)}`} onPress={() => addPhrase(p)} />
              ))}
            </View>
            <Button label="Proses" onPress={() => run({ kind: 'text', text }, 'text')} disabled={!text.trim() || !!busy} />
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={!!busy}
            onPress={() => router.push({ pathname: '/tx/[id]', params: { id: 'new' } })}
            style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: C.primaryDark, fontSize: 15, fontWeight: '700', textDecorationLine: 'underline' }}>Isi manual tanpa AI</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      {busy && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: '#0006', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: C.card, padding: S.xl, borderRadius: R, alignItems: 'center', gap: S.md }}>
            <ActivityIndicator size="large" color={C.primary} />
            <Text style={{ fontSize: 16, color: C.text }}>{busy}</Text>
          </View>
        </View>
      )}
    </Screen>
  );
}
