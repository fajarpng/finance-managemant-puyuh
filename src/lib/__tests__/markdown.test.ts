import { expect, test } from '@jest/globals';
import { parseBlocks, parseInline } from '../markdown';

test('inline bold, italic, code', () => {
  expect(parseInline('Untung **Rp 2.450.000**, *naik* `12%`')).toEqual([
    { text: 'Untung ' },
    { text: 'Rp 2.450.000', bold: true },
    { text: ', ' },
    { text: 'naik', italic: true },
    { text: ' ' },
    { text: '12%', code: true },
  ]);
});

test('blocks: heading, paragraph, lists', () => {
  const b = parseBlocks('## Ringkasan\nUntung bulan ini:\nnaik.\n\n- Telur **Rp 5jt**\n* Pakan\n1. Okt\n2) Nov');
  expect(b.map((x) => x.kind)).toEqual(['heading', 'paragraph', 'bullet', 'bullet', 'numbered', 'numbered']);
  expect(b[1]).toEqual({ kind: 'paragraph', spans: [{ text: 'Untung bulan ini:\nnaik.' }] });
  expect(b[5]).toEqual({ kind: 'numbered', n: '2', spans: [{ text: 'Nov' }] });
});

test('plain text and lone asterisk stay as text', () => {
  expect(parseBlocks('5 * 3 = 15')).toEqual([{ kind: 'paragraph', spans: [{ text: '5 * 3 = 15' }] }]);
});
