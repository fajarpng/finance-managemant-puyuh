// Hands the AI result from the Catat screen to the review screen (too big for route params).
import type { ParseResult } from '../../supabase/functions/_shared/parse-result.ts';
import type { Source } from './transactions';

export type Draft = { source: Source; result: ParseResult; imageUri?: string };

let current: Draft | null = null;

export const setDraft = (d: Draft | null) => {
  current = d;
};
export const getDraft = () => current;
