# ScanDesk

The phone scans an invoice → AI reads the fields → someone checks them and taps **Save to Desk** → the office PC opens **Desk** in split screen and clicks each field to copy it (copied fields turn green).

## Setup (one time)

1. **Supabase**: open SQL Editor and run `supabase/schema.sql` (creates the `scans` table and a private `scans` photo bucket).
2. **Env vars**: fill in `.env.local` for local use, and add the same four in Vercel → Project → Settings → Environment Variables:
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (Supabase → Project Settings → API)
   - `OPENAI_API_KEY` (platform.openai.com → API keys)
   - `APP_PASSCODE` (the team passcode)
3. **Deploy**: push to GitHub and import into Vercel (or run `npx vercel`).

## Daily use

- **Phone**: open the Vercel link → browser menu → *Add to Home screen*. Tap **Open camera**, check the fields (amber warnings mean the totals don't add up), then **Save to Desk**.
- **Office PC**: open the link → **Desk** → click a document → click each field → paste into your system. Click **Mark as done** when finished.

## Dev

```
npm run dev
node --test lib/checks.test.ts
```
