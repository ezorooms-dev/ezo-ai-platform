# EZO AI & EZO Rooms — Complete Full-Stack Platform

Complete B2B Hotel Operating System (**EZO AI**) + Consumer Direct Booking & QR Desk Hub (**EZO Rooms**) + Multilingual AI Voice Receptionist Worker (`/voice-agent`).

## Full Feature Set
- **`/` (EZO Rooms Consumer Hub):** Live hotel directory with city filters, search, live room availability badges, and `EZO-XXXX` Digital Room Pass lookup.
- **`/h/[slug]` (QR Desk Instant Booking):** Mobile-first 45-second booking flow with Overnight / 3-Hour / 6-Hour stay toggles, tap-to-call AI Desk negotiation button, 2-field form, and instant `EZO-XXXX` Digital Room Pass.
- **`/booking/[code]` (Digital Room Pass, Razorpay UPI & KYC):** Confirmed room pass, Google Maps directions, Razorpay UPI/Card checkout (with HMAC-SHA256 verification and safe demo fallback), and Aadhaar/ID upload to Supabase Storage (`guest-ids`).
- **`/onboard` (Hotel Onboarding Wizard):** Register properties, 3-tier dynamic pricing (`rack_rate`, `target_rate`, `floor_rate`), hourly rates, and physical room inventory.
- **`/dashboard/[hotelId]` (5-Tab EZO AI Command Center):**
  1. **Live Key Handover Queue** (Supabase Realtime on `bookings` + Verify ID & Hand Over Key, Check Out, Cancel, and Register Walk-In modal with floor-rate guardrail).
  2. **Rooms & Housekeeping Board** (1-tap `available`, `dirty`, `maintenance` room status toggles).
  3. **3-Tier Pricing & AI Rules Editor** with **Owner Mode vs. Locked-Down Front-Desk Staff Mode** toggle (prevents staff from seeing/editing floor rates).
  4. **Printable Reception QR Standee** (`qrcode.react`) + 1-tap WhatsApp booking share link.
  5. **AI Voice Call Logs & Analytics** (outcome filters, transcripts, minute metering, and Test Call simulator).
- **API Endpoints:** `GET /api/health`, `POST /api/bookings/create`, `POST /api/bookings/handover`, `POST /api/bookings/status`, `POST /api/bookings/kyc`, `POST /api/hotels/onboard`, `POST /api/hotels/pricing`, `POST /api/rooms/status`, `POST /api/payments/razorpay/order`, `POST /api/payments/razorpay/verify`, `POST /api/voice/webhook`, `GET /api/dashboard/[hotelId]`.
- **`/voice-agent` (Python LiveKit + Sarvam + Gemini Worker):** `docker-compose.yml`, `livekit.yaml`, `Dockerfile`, `requirements.txt`, and `agent.py` (`saaras:v4` STT + `gemini-2.5-flash` LLM + `bulbul:v3-beta` TTS) with `check_live_rooms`, `confirm_room_booking`, and `send_whatsapp_payment_link` tools.
