import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { EZO_PLANS } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (auth.profile.role !== "admin") {
    return NextResponse.json({ error: "Super-Admin access required." }, { status: 403 });
  }

  const supabase = getSupabaseAdmin();

  const [hotelsRes, bookingsRes, callLogsRes, payoutsRes, usersRes, guestsRes] =
    await Promise.all([
      supabase.from("hotels").select("*").order("created_at", { ascending: false }),
      supabase
        .from("bookings")
        .select("*, hotels(name, slug), guests(full_name, phone)")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("call_logs")
        .select("*, hotels(name)")
        .order("created_at", { ascending: false })
        .limit(30),
      supabase.from("hotel_payout_accounts").select("*"),
      supabase
        .from("user_profiles")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.from("guests").select("id, kyc_verified, id_document_url"),
    ]);

  const hotels = hotelsRes.data ?? [];
  const bookings = bookingsRes.data ?? [];
  const guests = guestsRes.data ?? [];

  const planPriceMap = new Map<string, number>();
  EZO_PLANS.forEach((p) => planPriceMap.set(p.id, p.price));

  const mrr = hotels
    .filter((h) => h.is_active)
    .reduce((sum, h) => sum + (planPriceMap.get(h.subscription_plan) || 0), 0);

  const gbv = bookings
    .filter((b) => b.booking_status !== "cancelled")
    .reduce((sum, b) => sum + Number(b.final_rate || 0), 0);

  const totalAiMinutes = hotels.reduce(
    (sum, h) => sum + Number(h.used_minutes || 0),
    0
  );

  const kycVerifiedGuests = guests.filter(
    (g) => g.kyc_verified || g.id_document_url
  ).length;

  return NextResponse.json({
    profile: auth.profile,
    kpis: {
      total_hotels: hotels.length,
      active_hotels: hotels.filter((h) => h.is_active).length,
      total_bookings: bookings.length,
      gbv,
      mrr,
      total_ai_minutes: Number(totalAiMinutes.toFixed(1)),
      kyc_verified_guests: kycVerifiedGuests,
    },
    hotels,
    bookings,
    call_logs: callLogsRes.data ?? [],
    payout_accounts: payoutsRes.data ?? [],
    users: usersRes.data ?? [],
  });
}
