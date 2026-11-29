export type SubscriptionPlanId =
  | "pilot"
  | "desk"
  | "growth"
  | "autopilot"
  | "trial"
  | "pro";

export interface Hotel {
  id: string;
  owner_id?: string | null;
  name: string;
  slug: string;
  city: string;
  address: string;
  ai_phone_number: string | null;
  razorpay_account_id?: string | null;
  voice_languages: string[];
  negotiation_strictness: "firm" | "balanced" | "flexible";
  subscription_plan: SubscriptionPlanId;
  subscription_status?: string;
  trial_ends_at?: string | null;
  included_minutes: number;
  used_minutes: number;
  is_active: boolean;
  gmb_url?: string | null;
  google_rating?: number | null;
  google_review_count?: number | null;
  show_google_rating?: boolean;
  hourly_stays_enabled?: boolean;
  last_minute_deals_enabled?: boolean;
  last_minute_start_hour?: number;
  cover_image_url?: string | null;
  created_at: string;
}

export interface RoomType {
  id: string;
  hotel_id: string;
  name: string;
  description: string | null;
  rack_rate: number;
  target_rate: number;
  floor_rate: number;
  hourly_3hr_rate: number | null;
  hourly_6hr_rate: number | null;
  hourly_12hr_rate?: number | null;
  max_guests: number;
  amenities: string[];
  image_url: string | null;
  created_at: string;
}

export interface Room {
  id: string;
  hotel_id: string;
  room_type_id: string;
  room_number: string;
  floor_label: string;
  status: "available" | "reserved" | "occupied" | "dirty" | "maintenance";
}

export interface Guest {
  id: string;
  phone: string;
  full_name: string | null;
  email: string | null;
  id_type: "aadhaar" | "passport" | "driving_license" | "voter_id" | null;
  id_number_masked: string | null;
  id_document_url: string | null;
  kyc_verified?: boolean;
  total_stays: number;
  created_at: string;
}

export type StayType = "overnight" | "hourly_3hr" | "hourly_6hr" | "hourly_12hr";

export interface Booking {
  id: string;
  booking_code: string;
  hotel_id: string;
  room_type_id: string;
  assigned_room_id: string | null;
  guest_id: string;
  channel: "ai_voice" | "qr_desk" | "ezo_rooms_app" | "staff_assisted";
  stay_type: StayType;
  booked_for?: "self" | "other";
  occupant_name?: string | null;
  occupant_phone?: string | null;
  is_last_minute_deal?: boolean;
  check_in: string;
  check_out: string;
  rack_rate_snapshot: number;
  final_rate: number;
  payment_status: "pending" | "partial_paid" | "paid" | "refunded";
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  booking_status: "hold" | "confirmed" | "checked_in" | "checked_out" | "cancelled";
  key_handed_over: boolean;
  created_at: string;
  guests?: Guest | null;
  rooms?: Room | null;
  room_types?: RoomType | null;
  hotels?: Hotel | null;
}

export interface CallLog {
  id: string;
  hotel_id: string;
  caller_phone: string;
  duration_seconds: number;
  outcome: "booked" | "payment_link_sent" | "price_rejected" | "sold_out" | "inquiry" | null;
  lowest_quoted_rate: number | null;
  booking_id: string | null;
  transcript: string | null;
  recording_url: string | null;
  created_at: string;
}

export interface PayoutAccount {
  id: string;
  hotel_id: string;
  account_holder_name: string;
  account_number_masked: string;
  ifsc_code: string;
  bank_name: string | null;
  upi_id: string | null;
  verified: boolean;
}
