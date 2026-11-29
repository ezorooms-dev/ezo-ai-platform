-- Enable Supabase Realtime on bookings and rooms
ALTER PUBLICATION supabase_realtime ADD TABLE bookings;
ALTER PUBLICATION supabase_realtime ADD TABLE rooms;

-- Create public Storage bucket for Guest KYC IDs
INSERT INTO storage.buckets (id, name, public)
VALUES ('guest-ids', 'guest-ids', true)
ON CONFLICT (id) DO NOTHING;

-- Seed demo hotel: Hotel Blu (/h/hotel-blu)
WITH inserted_hotel AS (
  INSERT INTO hotels (
    name,
    slug,
    city,
    address,
    ai_phone_number,
    voice_languages,
    negotiation_strictness,
    subscription_plan,
    included_minutes,
    used_minutes,
    is_active
  )
  VALUES (
    'Hotel Blu',
    'hotel-blu',
    'Warangal',
    'Hunter Road, Hanamkonda, Warangal, Telangana 506001',
    '+918045678900',
    ARRAY['English', 'Telugu', 'Hindi'],
    'balanced',
    'growth',
    1000,
    42.5,
    TRUE
  )
  ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id
),
rt_deluxe AS (
  INSERT INTO room_types (
    hotel_id, name, description, rack_rate, target_rate, floor_rate,
    hourly_3hr_rate, hourly_6hr_rate, max_guests, amenities
  )
  SELECT
    id,
    'Deluxe AC King',
    'Modern AC room with king bed, high-speed Wi-Fi, Smart TV, and 24x7 power backup.',
    3200,
    2299,
    1850,
    999,
    1499,
    2,
    ARRAY['AC', 'Wi-Fi', 'Smart TV', '24x7 Power Backup']
  FROM inserted_hotel
  RETURNING id, hotel_id
),
rt_suite AS (
  INSERT INTO room_types (
    hotel_id, name, description, rack_rate, target_rate, floor_rate,
    hourly_3hr_rate, hourly_6hr_rate, max_guests, amenities
  )
  SELECT
    id,
    'Executive Suite',
    'Spacious suite with lounge seating, work desk, complimentary breakfast, and city view.',
    4800,
    3499,
    2800,
    1499,
    2199,
    3,
    ARRAY['AC', 'Wi-Fi', 'Smart TV', 'Breakfast', 'Work Desk']
  FROM inserted_hotel
  RETURNING id, hotel_id
)
INSERT INTO rooms (hotel_id, room_type_id, room_number, floor_label, status)
SELECT hotel_id, id, num, '3rd Floor', 'available'
FROM rt_deluxe, unnest(ARRAY['301', '302', '303', '304']) AS num
UNION ALL
SELECT hotel_id, id, num, '4th Floor', 'available'
FROM rt_suite, unnest(ARRAY['401', '402']) AS num
ON CONFLICT (hotel_id, room_number) DO NOTHING;
