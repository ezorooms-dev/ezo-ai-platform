# EZO AI & EZO Rooms Platform

Complete full-stack **EZO Rooms** (Consumer Direct Booking & QR Desk Hub) + **EZO AI** (B2B Hotel Operating System & Multilingual AI Voice Receptionist).

## Architecture
- **Next.js 14+ (App Router, TypeScript, Tailwind CSS)**:
  - `/` — EZO Rooms Consumer Hub & live hotel directory with city filters
  - `/h/[slug]` — Zero-friction mobile QR Desk Instant Booking (<45s room lock + tap-to-call AI desk)
  - `/booking/[code]` — Guest Digital Room Pass, Google Maps directions, and Aadhaar/ID KYC upload (`guest-ids` bucket)
  - `/onboard` — Hotel Onboarding Wizard (property, 3-tier pricing, physical room numbers)
  - `/dashboard/[hotelId]` — Owner & Front-Desk Command Center (Supabase Realtime key handover queue, printable QR standee, AI call logs & analytics)
  - `POST /api/bookings/create` — Atomic booking endpoint with `floor_rate` guardrail and room locking
  - `POST /api/voice/webhook` — Post-call logging and `hotels.used_minutes` metering
- **Python AI Voice Worker (`/voice-agent`)**:
  - Self-hosted LiveKit + Redis + LiveKit SIP (`docker-compose.yml` & `livekit.yaml`) on port `5060`
  - `agent.py` powered by Sarvam `saaras:v4` (Telugu/Hindi/English code-mix STT), `gemini-2.5-flash` LLM, and Sarvam `bulbul:v3-beta` (`anushka` TTS) with `check_live_rooms` & `confirm_room_booking` tools

## Quick Start

### 1. Next.js Web App
```bash
cp .env.local.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
npm install
npm run dev
```

### 2. Python Voice Receptionist Worker
```bash
cd voice-agent
cp .env.example .env
# Fill in LiveKit, Sarvam, Google Gemini, and Supabase keys
docker compose up -d
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python agent.py start
```

### 3. Vercel Deployment
1. Push this repo to GitHub (`ezo-ai-platform`).
2. Import into Vercel and add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
3. Open `/h/hotel-blu` to test an instant booking and watch it stream live into `/dashboard/[hotelId]`.
