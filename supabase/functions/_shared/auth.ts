import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { HttpError } from './gemini.ts';

/** Client acting as the calling user (RLS applies). Rejects anon-key-only calls so nobody burns the AI quota without logging in. */
export async function requireUser(req: Request): Promise<SupabaseClient> {
  const auth = req.headers.get('Authorization');
  if (!auth) throw new HttpError(401, 'Harus login');
  const key = Deno.env.get('SUPABASE_ANON_KEY') ?? req.headers.get('apikey') ?? '';
  const db = createClient(Deno.env.get('SUPABASE_URL')!, key, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data, error } = await db.auth.getUser(auth.replace(/^Bearer\s+/i, ''));
  if (error || !data.user) throw new HttpError(401, 'Sesi habis, silakan login lagi');
  return db;
}
