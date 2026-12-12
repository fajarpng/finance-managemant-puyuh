# Puyuh Finance

Mobile app (Expo / React Native) to record income and expenses for a burung puyuh farm.
Record by typing, voice or receipt photo; Gemini AI turns it into transactions you confirm before saving.
Ask questions in chat, export Excel by month or date range.

Everything runs on free tiers: Supabase (database, login, photo storage, Edge Functions) and the Gemini API.

## One-time setup

1. **Supabase project** — create a free project at https://supabase.com/dashboard.
   Copy *Project URL* and the *publishable (anon) key* from Project Settings > API.
2. **Gemini key** — create a free key at https://aistudio.google.com/apikey.
3. **App env** — `cp .env.example .env` and fill in the two Supabase values.
4. **Backend** (run from this folder):
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push --remote                         # tables, RLS, receipts bucket (no Docker needed)
   npx supabase secrets set GEMINI_API_KEY=<your-gemini-key>
   npx supabase functions deploy parse chat
   ```
   Optional: `npx supabase secrets set GEMINI_MODEL=<model-id>` to change model (default `gemini-3.5-flash-lite`).
5. **Login email** — Supabase sends a confirmation email on sign-up. To skip it, turn off
   Authentication > Sign In / Providers > Email > *Confirm email*.

## Run on your phone

```bash
npm start
```
Install **Expo Go** on the phone and scan the QR code.

Android APK (free EAS tier): `npx eas-cli@latest build -p android --profile preview`
(first run `npx eas-cli@latest build:configure`; set the two `EXPO_PUBLIC_*` values as EAS environment variables).

## Checks

```bash
npm test                 # app helpers + Excel output (Jest)
npm run test:functions   # AI result validation + summaries (Deno)
npx tsc --noEmit && npx expo lint
```

## Layout

- `src/app/` — screens: Beranda `(tabs)/index`, Catat `(tabs)/add`, Tanya AI `(tabs)/chat`, Ekspor `(tabs)/export`, `review`, `tx/[id]`, `login`
- `src/lib/` — Supabase client, data access, Excel builder, money/date helpers
- `supabase/migrations/` — schema, RLS, `tx_summary()` and receipts bucket
- `supabase/functions/parse` — text / voice / photo -> transactions (saves nothing)
- `supabase/functions/chat` — Q&A plus add/edit/delete proposals; runs as the logged-in user and never writes (the app saves after *Terapkan*)
- `supabase/functions/_shared/` — categories and logic shared by the app and the functions

## Privacy note

On the Gemini free tier, Google may use what you send (text, voice, photos) to improve its products.
Do not photograph ID cards or bank details. The paid tier does not use your data this way.
