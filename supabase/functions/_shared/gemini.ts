// Minimal Gemini REST client. Key and model come from Edge Function secrets.
const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';

export type Part = Record<string, unknown>;
export type Content = { role: 'user' | 'model'; parts: Part[] };

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function generate(body: Record<string, unknown>): Promise<Content> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) throw new HttpError(500, 'GEMINI_API_KEY belum diset di Supabase secrets');

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(body),
  });
  if (res.status === 429) throw new HttpError(429, 'Kuota AI gratis sedang habis. Coba lagi beberapa menit lagi.');
  if (!res.ok) {
    console.error('gemini error', res.status, await res.text());
    throw new HttpError(502, `AI gagal merespons (${res.status})`);
  }
  const data = await res.json();
  const content = data?.candidates?.[0]?.content as Content | undefined;
  if (!content?.parts) throw new HttpError(502, 'AI tidak memberi jawaban');
  return content;
}

export function textOf(c: Content): string {
  return c.parts.map((p) => (typeof p.text === 'string' ? p.text : '')).join('');
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

export function errorResponse(e: unknown): Response {
  if (e instanceof HttpError) return json({ error: e.message }, e.status);
  console.error(e);
  return json({ error: 'Terjadi kesalahan di server' }, 500);
}

export function jakartaToday(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}
