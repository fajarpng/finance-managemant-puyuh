import { Text, View } from 'react-native';

import { C, S } from '@/constants/theme';
import { parseBlocks, type Span } from '@/lib/markdown';

const base = { fontSize: 16, lineHeight: 23, color: C.text };

function Spans({ spans }: { spans: Span[] }) {
  return spans.map((s, i) => (
    <Text
      key={i}
      style={[
        s.bold && { fontWeight: '700' },
        s.italic && { fontStyle: 'italic' },
        s.code && { fontFamily: 'monospace', backgroundColor: C.bg, fontSize: 14 },
      ]}>
      {s.text}
    </Text>
  ));
}

export function Markdown({ text }: { text: string }) {
  return (
    <View style={{ gap: S.sm }}>
      {parseBlocks(text).map((b, i) => {
        if (b.kind === 'heading')
          return (
            <Text key={i} style={[base, { fontSize: 17, fontWeight: '800', color: C.primaryDark }]} selectable>
              <Spans spans={b.spans} />
            </Text>
          );
        if (b.kind === 'paragraph')
          return (
            <Text key={i} style={base} selectable>
              <Spans spans={b.spans} />
            </Text>
          );
        return (
          <View key={i} style={{ flexDirection: 'row', gap: S.sm, paddingLeft: S.xs }}>
            <Text style={[base, { color: C.primary, fontWeight: '700', minWidth: 14 }]}>{b.kind === 'bullet' ? '•' : `${b.n}.`}</Text>
            {/* flexShrink, not flex: 1 — the bubble sizes to content, so flex: 1 lets the text overflow instead of wrap */}
            <Text style={[base, { flexShrink: 1 }]} selectable>
              <Spans spans={b.spans} />
            </Text>
          </View>
        );
      })}
    </View>
  );
}
