// Tiny markdown subset for chat answers: headings, paragraphs, bullet/numbered lists, **bold**, *italic*, `code`.
// shortcut: no tables/links/nesting (the chat prompt forbids tables); switch to a full markdown lib if answers need more.
export type Span = { text: string; bold?: boolean; italic?: boolean; code?: boolean };
export type Block =
  | { kind: 'heading'; spans: Span[] }
  | { kind: 'paragraph'; spans: Span[] }
  | { kind: 'bullet'; spans: Span[] }
  | { kind: 'numbered'; n: string; spans: Span[] };

const INLINE = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\s][^*]*\*|_[^_\s][^_]*_|`[^`]+`)/;

export function parseInline(s: string): Span[] {
  return s
    .split(INLINE)
    .filter(Boolean)
    .map((p) => {
      if (/^(\*\*|__).+\1$/.test(p)) return { text: p.slice(2, -2), bold: true };
      if (/^`.+`$/.test(p)) return { text: p.slice(1, -1), code: true };
      if (/^([*_]).+\1$/.test(p)) return { text: p.slice(1, -1), italic: true };
      return { text: p };
    });
}

export function parseBlocks(md: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: 'paragraph', spans: parseInline(para.join('\n')) });
    para = [];
  };

  for (const raw of md.replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    let m: RegExpMatchArray | null;
    if (!line) flush();
    else if ((m = line.match(/^#{1,6}\s+(.*)$/))) {
      flush();
      blocks.push({ kind: 'heading', spans: parseInline(m[1].replace(/\*\*/g, '')) });
    } else if ((m = line.match(/^[-*•]\s+(.*)$/))) {
      flush();
      blocks.push({ kind: 'bullet', spans: parseInline(m[1]) });
    } else if ((m = line.match(/^(\d+)[.)]\s+(.*)$/))) {
      flush();
      blocks.push({ kind: 'numbered', n: m[1], spans: parseInline(m[2]) });
    } else para.push(line);
  }
  flush();
  return blocks;
}
