import { useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

import { showAlert } from "@/components/dialog";
import { Markdown } from "@/components/markdown";
import { ProposalCard, type ProposalStatus } from "@/components/proposal-card";
import { Chip, Icon, Screen, styles, Tile } from "@/components/ui";
import { C, S } from "@/constants/theme";
import { feedback } from "@/lib/feedback";
import { askChat, type ChatMessage } from "@/lib/api";
import { deleteTx, insertTx, updateTx } from "@/lib/transactions";
import type { Proposal } from "../../../supabase/functions/_shared/changes.ts";

type Message = ChatMessage & {
  proposals?: Proposal[];
  status?: ProposalStatus;
  error?: boolean;
};

const STATUS_NOTE: Partial<Record<ProposalStatus, string>> = {
  pending: "(Usulan menunggu konfirmasi pengguna, belum tersimpan.)",
  applied: "(Pengguna menekan Terapkan; perubahan sudah tersimpan.)",
  cancelled: "(Pengguna membatalkan usulan ini; tidak ada yang disimpan.)",
  failed: "(Gagal menyimpan; sebagian mungkin tersimpan.)",
};

/** What the AI sees: text plus what happened to any proposal, minus error bubbles. */
function history(msgs: Message[]): ChatMessage[] {
  return msgs
    .filter((m) => !m.error)
    .map((m) => ({
      role: m.role,
      text: m.status ? `${m.text}\n${STATUS_NOTE[m.status] ?? ""}` : m.text,
    }));
}

const QUICK = [
  "Berapa untung bulan ini?",
  "Pengeluaran pakan bulan ini berapa?",
  "Bandingkan untung 3 bulan terakhir",
  "Catat jual telur 15kg 420rb hari ini",
  "Ubah pakan terakhir jadi 650rb",
];

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useRef<FlatList<Message>>(null);

  const setStatus = (i: number, status: ProposalStatus) =>
    setMessages((ms) => ms.map((m, j) => (j === i ? { ...m, status } : m)));

  async function apply(i: number) {
    const proposals = messages[i].proposals ?? [];
    setStatus(i, "applying");
    try {
      const adds = proposals.flatMap((p) =>
        p.action === "add" ? [{ ...p.item, source: "text" as const }] : [],
      );
      if (adds.length) await insertTx(adds);
      for (const p of proposals) {
        if (p.action === "update") await updateTx(p.id, p.changes);
        if (p.action === "delete") await deleteTx(p.before);
      }
      setStatus(i, "applied");
      feedback("success");
    } catch (e) {
      // shortcut: steps are not one DB transaction, so a mid-way failure can leave part saved; "failed" blocks a duplicate retry.
      setStatus(i, "failed");
      showAlert("Gagal menyimpan", (e as Error).message, undefined, 'error');
    }
  }

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const next: Message[] = [...messages, { role: "user", text: q }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const { text: answer, proposals } = await askChat(history(next));
      setMessages([
        ...next,
        proposals.length
          ? { role: "model", text: answer, proposals, status: "pending" }
          : { role: "model", text: answer },
      ]);
    } catch (e) {
      setMessages([
        ...next,
        { role: "model", text: `⚠ ${(e as Error).message}`, error: true },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      title="Tanya AI"
      subtitle="Tanya, catat, atau ubah catatan keuanganmu."
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <FlatList
          ref={list}
          data={
            busy
              ? [...messages, { role: "model" as const, text: "..." }]
              : messages
          }
          keyExtractor={(_, i) => String(i)}
          onContentSizeChange={() =>
            list.current?.scrollToEnd({ animated: true })
          }
          contentContainerStyle={{ padding: S.lg, gap: S.sm, flexGrow: 1 }}
          ListEmptyComponent={
            <View style={{ flex: 1, justifyContent: "flex-end", gap: S.md }}>
              <View
                style={[
                  styles.card,
                  { flexDirection: "row", alignItems: "center", gap: S.md },
                ]}
              >
                <Tile size={44}>
                  <Icon ios="sparkles" md="auto_awesome" color={C.primary} />
                </Tile>
                <Text style={[styles.muted, { flex: 1 }]}>
                  Perubahan baru tersimpan setelah kamu tekan Terapkan.
                </Text>
              </View>
              <Text style={styles.section}>Contoh</Text>
              <View
                style={{ flexDirection: "row", flexWrap: "wrap", gap: S.sm }}
              >
                {QUICK.map((q) => (
                  <Chip key={q} label={q} onPress={() => send(q)} />
                ))}
              </View>
            </View>
          }
          renderItem={({ item, index }) => {
            const me = item.role === "user";
            return (
              <View style={{ gap: S.sm }}>
                <View
                  style={{
                    alignSelf: me ? "flex-end" : "flex-start",
                    maxWidth: "85%",
                    backgroundColor: me ? C.primary : C.card,
                    borderWidth: me ? 0 : 1,
                    borderColor: C.border,
                    borderRadius: 16,
                    padding: S.md,
                  }}
                >
                  {me ? (
                    <Text
                      style={{ fontSize: 16, lineHeight: 22, color: "#fff" }}
                      selectable
                    >
                      {item.text}
                    </Text>
                  ) : (
                    <Markdown text={item.text} />
                  )}
                </View>
                {item.proposals && item.status && (
                  <ProposalCard
                    proposals={item.proposals}
                    status={item.status}
                    onApply={() => apply(index)}
                    onCancel={() => setStatus(index, "cancelled")}
                  />
                )}
              </View>
            );
          }}
        />
        <View
          style={{
            flexDirection: "row",
            gap: S.sm,
            padding: S.md,
            borderTopWidth: 1,
            borderColor: C.border,
            backgroundColor: C.bg,
          }}
        >
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={input}
            onChangeText={setInput}
            placeholder="Tanya, catat, atau ubah data..."
            onSubmitEditing={() => send(input)}
            returnKeyType="send"
            accessibilityLabel="Pertanyaan"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kirim"
            onPress={() => send(input)}
            disabled={busy || !input.trim()}
            style={{
              width: 48,
              height: 48,
              alignSelf: "center",
              borderRadius: 24,
              backgroundColor: C.primary,
              alignItems: "center",
              justifyContent: "center",
              opacity: busy || !input.trim() ? 0.5 : 1,
            }}
          >
            <Icon ios="paperplane.fill" md="send" size={20} color="#fff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
