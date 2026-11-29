import Link from "next/link";
import { Building2, Clock, Flame, LogIn, ShieldCheck, Sparkles } from "lucide-react";
import { getSupabaseAdmin } from "@/lib/supabase";
import HotelDirectoryClient, {
  DirectoryHotel,
} from "@/components/HotelDirectoryClient";
import BookingCodeLookup from "@/components/BookingCodeLookup";
import OneTimeKycModal from "@/components/OneTimeKycModal";

export const dynamic = "force-dynamic";

async function loadActiveHotels(): Promise<DirectoryHotel[]> {
  try {
    const supabase = getSupabaseAdmin();
    const { data: hotels, error } = await supabase
      .from("hotels")
      .select(
        "id, name, slug, city, address, ai_phone_number, google_rating, google_review_count, show_google_rating, hourly_stays_enabled, last_minute_deals_enabled, last_minute_start_hour"
      )
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error || !hotels) return [];

    const hotelIds = hotels.map((h) => h.id);
    if (hotelIds.length === 0) return [];

    const [roomTypesRes, roomsRes] = await Promise.all([
      supabase
        .from("room_types")
        .select("hotel_id, rack_rate, target_rate, floor_rate")
        .in("hotel_id", hotelIds),
      supabase
        .from("rooms")
        .select("hotel_id, status")
        .in("hotel_id", hotelIds),
    ]);

    const roomTypes = roomTypesRes.data ?? [];
    const allRooms = roomsRes.data ?? [];

    return hotels.map((h) => {
      const hTypes = roomTypes.filter((rt) => rt.hotel_id === h.id);
      const hRooms = allRooms.filter((r) => r.hotel_id === h.id);
      const availCount = hRooms.filter((r) => r.status === "available").length;

      const minTarget =
        hTypes.length > 0
          ? Math.min(...hTypes.map((rt) => Number(rt.target_rate)))
          : null;
      const minRack =
        hTypes.length > 0
          ? Math.min(...hTypes.map((rt) => Number(rt.rack_rate)))
          : null;
      const minFloor =
        hTypes.length > 0
          ? Math.min(...hTypes.map((rt) => Number(rt.floor_rate)))
          : null;

      return {
        id: h.id,
        name: h.name,
        slug: h.slug,
        city: h.city,
        address: h.address,
        ai_phone_number: h.ai_phone_number,
        starting_target_rate: minTarget,
        starting_rack_rate: minRack,
        starting_floor_rate: minFloor,
        available_rooms: availCount,
        total_rooms: hRooms.length,
        room_type_count: hTypes.length,
        google_rating: h.google_rating ?? null,
        google_review_count: h.google_review_count ?? 0,
        show_google_rating: h.show_google_rating ?? true,
        hourly_stays_enabled: h.hourly_stays_enabled ?? true,
        last_minute_deals_enabled: h.last_minute_deals_enabled ?? false,
        last_minute_start_hour: h.last_minute_start_hour ?? 20,
      };
    });
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const hotels = await loadActiveHotels();

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#111111]">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-[#FAF7F0]/90 border-b border-[#E8E0D0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-[#FFC107] text-[#111111] font-black text-base flex items-center justify-center shadow-ezo-glow">
              EZ
            </span>
            <div className="leading-tight">
              <span className="font-black tracking-tight text-lg block">
                EZO <span className="text-[#D99B00]">Rooms</span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#5E5A52] block -mt-0.5">
                Direct Stay Concierge
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <OneTimeKycModal />
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E8E0D0] hover:border-[#111111] text-[#111111] text-xs font-extrabold px-3.5 py-2 transition"
            >
              <LogIn className="w-3.5 h-3.5 text-[#D99B00]" />
              <span>Sign In</span>
            </Link>
            <Link
              href="/onboard"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] hover:bg-neutral-800 text-white text-xs font-extrabold px-4 py-2.5 transition"
            >
              <Building2 className="w-3.5 h-3.5 text-[#FFC107]" />
              <span className="hidden sm:inline">List Your Hotel</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
        <section className="rounded-4xl bg-white border border-[#E8E0D0] p-7 sm:p-10 shadow-crew-card relative overflow-hidden">
          <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-[#FFC107]/15 blur-3xl pointer-events-none" />
          <div className="relative z-10 max-w-2xl space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF6D6] border border-[#FFC107]/40 px-3.5 py-1.5 text-xs font-extrabold text-[#8A5F00]">
              <Sparkles className="w-3.5 h-3.5 text-[#D99B00]" />
              Zero Commission · Verify Once, Stay Anywhere
            </span>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.06] text-[#111111]">
              Effortless Direct Stays.
              <span className="block text-[#D99B00]">
                Hourly, Overnight & After-8 PM Deals.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-[#5E5A52] max-w-xl leading-relaxed">
              Book verified hotels directly at walk-in rates. Register your ID
              once, book for yourself or someone else in seconds, or unlock
              dropping last-minute deals after 8 PM.
            </p>

            <BookingCodeLookup />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-3.5 flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-[#D99B00] shrink-0" />
                <div className="text-xs">
                  <p className="font-extrabold text-[#111111]">One-Time KYC</p>
                  <p className="text-[#5E5A52]">Never re-upload ID</p>
                </div>
              </div>
              <div className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-3.5 flex items-center gap-3">
                <Clock className="w-5 h-5 text-[#D99B00] shrink-0" />
                <div className="text-xs">
                  <p className="font-extrabold text-[#111111]">3 · 6 · 12 · 24 Hrs</p>
                  <p className="text-[#5E5A52]">Pay only for hours needed</p>
                </div>
              </div>
              <div className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-3.5 flex items-center gap-3">
                <Flame className="w-5 h-5 text-[#D99B00] shrink-0" />
                <div className="text-xs">
                  <p className="font-extrabold text-[#111111]">After-8 PM Deals</p>
                  <p className="text-[#5E5A52]">Hourly dropping rates</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <HotelDirectoryClient hotels={hotels} />
      </main>
    </div>
  );
}
