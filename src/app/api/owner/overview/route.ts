import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!["owner", "staff", "admin"].includes(auth.profile.role)) {
    return NextResponse.json({ error: "Owner or staff access required." }, { status: 403 });
  }

  const supabase = getSupabaseAdmin();

  // Fetch hotels owned by this user or where they are staff (admins see all)
  let hotelsQuery = supabase.from("hotels").select("*").order("created_at", { ascending: false });

  if (auth.profile.role !== "admin") {
    const { data: staffRows } = await supabase
      .from("hotel_staff")
      .select("hotel_id")
      .eq("user_id", auth.userId);

    const staffHotelIds = (staffRows ?? []).map((r) => r.hotel_id);
    if (staffHotelIds.length > 0) {
      hotelsQuery = hotelsQuery.or(
        `owner_id.eq.${auth.userId},id.in.(${staffHotelIds.join(",")})`
      );
    } else {
      hotelsQuery = hotelsQuery.eq("owner_id", auth.userId);
    }
  }

  const { data: hotels } = await hotelsQuery;
  const hotelList = hotels ?? [];
  const hotelIds = hotelList.map((h) => h.id);

  let payoutAccounts: unknown[] = [];
  let bookings: unknown[] = [];
  let staffList: unknown[] = [];

  if (hotelIds.length > 0) {
    const [payoutRes, bookingsRes, staffRes] = await Promise.all([
      supabase.from("hotel_payout_accounts").select("*").in("hotel_id", hotelIds),
      supabase
        .from("bookings")
        .select("id, hotel_id, final_rate, payment_status, booking_status, channel, created_at")
        .in("hotel_id", hotelIds)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.from("hotel_staff").select("*").in("hotel_id", hotelIds),
    ]);

    payoutAccounts = payoutRes.data ?? [];
    bookings = bookingsRes.data ?? [];
    staffList = staffRes.data ?? [];
  }

  return NextResponse.json({
    profile: auth.profile,
    hotels: hotelList,
    payout_accounts: payoutAccounts,
    bookings,
    staff: staffList,
  });
}
