import { FunctionsHttpError } from '@supabase/supabase-js';
import type { Proposal } from '../../supabase/functions/_shared/changes.ts';
import type { ParseResult } from '../../supabase/functions/_shared/parse-result.ts';
import { todayISO } from './format';
import { supabase } from './supabase';

export type ParseInput = { kind: 'text'; text: string } | { kind: 'audio' | 'image'; data: string; mime: string };
export type ChatMessage = { role: 'user' | 'model'; text: string };

async function call<T>(name: string, body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body: { ...body, today: todayISO() } });
  if (error) {
    // Edge Functions return { error: "<pesan>" } on failure; show that message.
    if (error instanceof FunctionsHttpError) {
      const msg = await error.context.json().then((j: { error?: string }) => j.error).catch(() => null);
      throw new Error(msg ?? 'Server error');
    }
    throw new Error('Tidak bisa terhubung ke server. Cek internet.');
  }
  return data as T;
}

export const parseInput = (input: ParseInput) => call<ParseResult>('parse', input);

export const askChat = (messages: ChatMessage[]) =>
  call<{ text: string; proposals?: Proposal[] }>('chat', { messages }).then((r) => ({ text: r.text, proposals: r.proposals ?? [] }));
