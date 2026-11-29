import Link from "next/link";
import { Building2, PhoneCall, QrCode, ShieldCheck, Zap } from "lucide-react";
import { getSupabaseAdmin } from "@/lib/supabase";
import HotelDirectoryClient, {
  DirectoryHotel,
} from "@/components/HotelDirectoryClient";

export const dynamic = "force-dynamic";

async function loadActiveHotels(): Promise<DirectoryHotel[]> {
  try {
    const supabase = getSupabaseAdmin();
    const { data: hotels, error } = await supabase
      .from("hotels")
      .select("id, name, slug, city, address, ai_phone_number")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error || !hotels) return [];

    const hotelIds = hotels.map((h) => h.id);
    if (hotelIds.length === 0) return [];

    const [roomTypesRes, roomsRes] = await Promise.all([
      supabase
        .from("room_types")
        .select("hotel_id, rack_rate, target_rate")
        .in("hotel_id", hotelIds),
      supabase
        .from("rooms")
        .select("hotel_id, status")
        .in("hotel_id", hotelIds)
        .eq("status", "available"),
    ]);

    const roomTypes = roomTypesRes.data ?? [];
    const availableRooms = roomsRes.data ?? [];

    return hotels.map((h) => {
      const hTypes = roomTypes.filter((rt) => rt.hotel_id === h.id);
      const minTarget =
        hTypes.length > 0
          ? Math.min(...hTypes.map((rt) => Number(rt.target_rate)))
          : null;
      const matchingRack =
        hTypes.length > 0
          ? Math.min(...hTypes.map((rt) => Number(rt.rack_rate)))
          : null;
      const availCount = availableRooms.filter((r) => r.hotel_id === h.id).length;

      return {
        ...h,
        starting_target_rate: minTarget,
        starting_rack_rate: matchingRack,
        available_rooms: availCount,
        room_type_count: hTypes.length,
      };
    });
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const hotels = await loadActiveHotels();

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-[#0A0A0A]/85 border-b border-[#262626]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-[#FFC107] text-[#0A0A0A] font-black text-base flex items-center justify-center">
              EZ
            </span>
            <div className="leading-tight">
              <span className="font-black tracking-tight text-lg block">
                EZO <span className="text-[#FFC107]">Rooms</span>
              </span>
              <span className="text-[10px] uppercase tracking-widest text-[#A3A3A3] block -mt-0.5">
                Direct Booking Hub
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/onboard"
              className="inline-flex items-center gap-2 rounded-2xl bg-[#141414] border border-[#262626] hover:border-[#FFC107] text-white text-xs sm:text-sm font-bold px-4 py-2.5 transition"
            >
              <Building2 className="w-4 h-4 text-[#FFC107]" />
              <span>EZO AI for Hotels</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-12">
        {/* Hero Card */}
        <section className="rounded-4xl bg-gradient-to-br from-[#141414] via-[#121212] to-[#0A0A0A] border border-[#262626] p-7 sm:p-10 relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#FFC107]/10 blur-3xl pointer-events-none" />
          <div className="relative z-10 max-w-2xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FFC107]/15 border border-[#FFC107]/30 px-3.5 py-1.5 text-xs font-bold text-[#FFC107]">
              <Zap className="w-3.5 h-3.5 fill-current" />
              Zero Commission · Instant Room Lock in 45 Seconds
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.08]">
              Scan. Lock. Check In.
              <span className="block text-[#FFC107]">Direct Hotel Rates.</span>
            </h1>
            <p className="text-sm sm:text-base text-[#A3A3A3] max-w-xl">
              Skip OTA markups and app downloads. View live room inventory, call
              the hotel&apos;s 24×7 AI Voice Receptionist to negotiate, or lock
              your room key instantly.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="rounded-2xl bg-[#0A0A0A] border border-[#262626] p-3.5 flex items-center gap-3">
                <QrCode className="w-5 h-5 text-[#FFC107] shrink-0" />
                <div className="text-xs">
                  <p className="font-bold text-white">QR Desk Check-In</p>
                  <p className="text-[#A3A3A3]">No app required</p>
                </div>
              </div>
              <div className="rounded-2xl bg-[#0A0A0A] border border-[#262626] p-3.5 flex items-center gap-3">
                <PhoneCall className="w-5 h-5 text-[#FFC107] shrink-0" />
                <div className="text-xs">
                  <p className="font-bold text-white">AI Voice Desk</p>
                  <p className="text-[#A3A3A3]">Telugu, Hindi, English</p>
                </div>
              </div>
              <div className="rounded-2xl bg-[#0A0A0A] border border-[#262626] p-3.5 flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-[#FFC107] shrink-0" />
                <div className="text-xs">
                  <p className="font-bold text-white">Verified Direct</p>
                  <p className="text-[#A3A3A3]">Instant EZO Room Pass</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Live Directory */}
        <div className="space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-black tracking-tight">
                Live Hotels on EZO Rooms
              </h2>
              <p className="text-sm text-[#A3A3A3]">
                Real-time inventory synced directly with each hotel&apos;s front
                desk
              </p>
            </div>
          </div>

          <HotelDirectoryClient hotels={hotels} />
        </div>
      </main>
    </div>
  );
}
