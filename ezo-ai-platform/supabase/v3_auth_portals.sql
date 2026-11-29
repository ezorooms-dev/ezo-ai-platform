-- EZO AI & EZO Rooms v3 Migration: Auth Profiles, Roles, Saved Travelers & Super-Admin Allowlist
-- Run once in Supabase SQL Editor (ezo-ai-prod)

CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'owner', 'staff', 'admin')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS saved_travelers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_travelers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own profile" ON user_profiles;
CREATE POLICY "Users read own profile" ON user_profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users update own profile" ON user_profiles;
CREATE POLICY "Users update own profile" ON user_profiles
  FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users manage own saved travelers" ON saved_travelers;
CREATE POLICY "Users manage own saved travelers" ON saved_travelers
  FOR ALL USING (auth.uid() = user_id);

-- Backfill any existing auth user for ezoroomsindia@gmail.com as Super-Admin
INSERT INTO user_profiles (id, email, full_name, role)
SELECT id, email, COALESCE(raw_user_meta_data->>'full_name', 'EZO Super Admin'), 'admin'
FROM auth.users
WHERE LOWER(email) = 'ezoroomsindia@gmail.com'
ON CONFLICT (id) DO UPDATE SET role = 'admin';
