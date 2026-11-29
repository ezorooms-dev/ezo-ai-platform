-- Seed Demo Hotel Blu with v2 features (Google Rating, 3/6/12/24hr rates, Last-Minute Deals)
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
    is_active,
    google_rating,
    google_review_count,
    show_google_rating,
    hourly_stays_enabled,
    last_minute_deals_enabled,
    last_minute_start_hour
  )
  VALUES (
    'Hotel Blu',
    'hotel-blu',
    'Warangal',
    'Hunter Road, Hanamkonda, Warangal, Telangana 506001',
    '+918045678900',
    ARRAY['English', 'Telugu', 'Hindi'],
    'balanced',
    'autopilot',
    1000,
    42.5,
    TRUE,
    4.6,
    318,
    TRUE,
    TRUE,
    TRUE,
    20
  )
  ON CONFLICT (slug) DO UPDATE SET
    google_rating = EXCLUDED.google_rating,
    google_review_count = EXCLUDED.google_review_count,
    show_google_rating = EXCLUDED.show_google_rating,
    hourly_stays_enabled = EXCLUDED.hourly_stays_enabled,
    last_minute_deals_enabled = EXCLUDED.last_minute_deals_enabled
  RETURNING id
),
rt_deluxe AS (
  INSERT INTO room_types (
    hotel_id, name, description, rack_rate, target_rate, floor_rate,
    hourly_3hr_rate, hourly_6hr_rate, hourly_12hr_rate, max_guests, amenities
  )
  SELECT
    id,
    'Deluxe AC King',
    'Warm modern AC room with king bed, high-speed Wi-Fi, Smart TV, and 24x7 power backup.',
    3200, 2299, 1750, 899, 1299, 1699, 2,
    ARRAY['AC', 'Wi-Fi', 'Smart TV', '24x7 Power Backup']
  FROM inserted_hotel
  RETURNING id, hotel_id
),
rt_suite AS (
  INSERT INTO room_types (
    hotel_id, name, description, rack_rate, target_rate, floor_rate,
    hourly_3hr_rate, hourly_6hr_rate, hourly_12hr_rate, max_guests, amenities
  )
  SELECT
    id,
    'Executive Suite',
    'Spacious suite with lounge seating, work desk, complimentary breakfast, and city view.',
    4800, 3499, 2700, 1399, 1999, 2599, 3,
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
