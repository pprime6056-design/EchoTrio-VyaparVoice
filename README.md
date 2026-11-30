# VyaparVoice — Voice-First Accounting for Small Shops

VyaparVoice lets a kirana / small-shop owner record sales, credit (udhar), payments and expenses
by **speaking naturally** in English, Hindi or Hinglish. Speech is turned into a structured
transaction draft, shown for confirmation, and saved to the shop ledger.

Built by **Team EchoTrio** for the hackathon.

## Quick start (Docker — one command)

```bash
docker compose up --build
```

Then open **http://localhost:3000** and click **Explore Demo Workspace**.

- No `.env` file and no API keys are needed. Without keys the app runs in **demo mode** with sample
  data, and the sign-in page shows a "Supabase key not set" notice.
- To enable real accounts and the live database, copy `.env.example` to `.env`, fill in your
  Supabase URL and publishable key, and run `docker compose up --build` again.

## Run locally without Docker

Requires Node.js 22+.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests (voice parser, services, voice-AI layer)
npm run lint
npm run build
```

## Features

| Screen | What it does |
| --- | --- |
| **Dashboard** | Sales, collections, pending dues and a business performance chart by period |
| **Voice Counter** | Record by voice (browser Speech Recognition) or demo presets; edit transcript; confirm the parsed draft |
| **Customers** | Customer directory, ledger with running balance, add / edit customers |
| **Transactions** | Full history with search, period and type filters, KPI totals |
| **Settings** | Voice language (English / Hindi / Hinglish / Kannada), privacy and demo preferences |

## Project structure

```
src/
  pages/            Route screens (Dashboard, VoiceCounter, Customers, Transactions, Settings, auth)
  components/       UI building blocks per feature
  services/         Demo + Supabase data services, voice transcript parser
  voice-ai/         Voice & AI layer: intent/language detection, transaction extraction,
                    confidence, confirmation/correction, duplicates, offline handling
  lib/supabase.ts   Optional Supabase client (app works without it)
supabase/migrations SQL schema for shops, customers, transactions + RPCs
tests/              node:test unit tests
Dockerfile          Multi-stage build -> nginx on port 3000
docker-compose.yml  One-command start, maps port 3000:3000
```

## Environment variables

See [`.env.example`](.env.example). All are optional.

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable (anon) key |
