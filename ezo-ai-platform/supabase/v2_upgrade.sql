-- EZO AI & EZO Rooms v2 Upgrade Migration
-- Run once in Supabase SQL Editor (ezo-ai-prod)

-- 1. Extend hotels table for GMB import, ratings toggle, hourly stays, last-minute deals, and plans
ALTER TABLE hotels
  ADD COLUMN IF NOT EXISTS gmb_url TEXT,
  ADD COLUMN IF NOT EXISTS google_rating NUMERIC(2,1),
  ADD COLUMN IF NOT EXISTS google_review_count INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS show_google_rating BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS hourly_stays_enabled BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS last_minute_deals_enabled BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS last_minute_start_hour INT DEFAULT 20,
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT,
  ADD COLUMN IF NOT EXISTS subscription_status TEXT DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ;

ALTER TABLE hotels DROP CONSTRAINT IF EXISTS hotels_subscription_plan_check;
ALTER TABLE hotels
  ADD CONSTRAINT hotels_subscription_plan_check
  CHECK (subscription_plan IN ('pilot', 'desk', 'growth', 'autopilot', 'trial', 'pro'));

-- 2. Extend room_types table for 12-hour stays
ALTER TABLE room_types
  ADD COLUMN IF NOT EXISTS hourly_12hr_rate NUMERIC(10,2);

-- 3. Extend guests table for One-Time KYC Vault
ALTER TABLE guests
  ADD COLUMN IF NOT EXISTS kyc_verified BOOLEAN DEFAULT FALSE;

-- 4. Extend bookings table for 12-hour stays, Book for Me / Others, and Last-Minute Deals
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_stay_type_check;
ALTER TABLE bookings
  ADD CONSTRAINT bookings_stay_type_check
  CHECK (stay_type IN ('overnight', 'hourly_3hr', 'hourly_6hr', 'hourly_12hr'));

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS booked_for TEXT DEFAULT 'self' CHECK (booked_for IN ('self', 'other')),
  ADD COLUMN IF NOT EXISTS occupant_name TEXT,
  ADD COLUMN IF NOT EXISTS occupant_phone TEXT,
  ADD COLUMN IF NOT EXISTS is_last_minute_deal BOOLEAN DEFAULT FALSE;

-- 5. Bank Payout Accounts table (for Razorpay Route / Direct Settlements)
CREATE TABLE IF NOT EXISTS hotel_payout_accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hotel_id UUID REFERENCES hotels(id) ON DELETE CASCADE UNIQUE NOT NULL,
  account_holder_name TEXT NOT NULL,
  account_number_masked TEXT NOT NULL,
  ifsc_code TEXT NOT NULL,
  bank_name TEXT,
  upi_id TEXT,
  verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Lightweight traffic tracker for After-8 PM Last-Minute Deal surge pricing
CREATE TABLE IF NOT EXISTS room_views (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hotel_id UUID REFERENCES hotels(id) ON DELETE CASCADE NOT NULL,
  viewed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_room_views_hotel_time ON room_views (hotel_id, viewed_at DESC);

-- 7. Realtime + Storage bucket (idempotent)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE bookings;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE rooms;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

INSERT INTO storage.buckets (id, name, public)
VALUES ('guest-ids', 'guest-ids', true)
ON CONFLICT (id) DO NOTHING;
