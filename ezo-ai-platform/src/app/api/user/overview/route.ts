import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { getSupabaseAdmin, normalizeIndianPhone } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  const phone = auth.profile.phone ? normalizeIndianPhone(auth.profile.phone) : null;

  let guest = null;
  let bookings: unknown[] = [];

  if (phone) {
    const { data: guestRow } = await supabase
      .from("guests")
      .select("*")
      .eq("phone", phone)
      .maybeSingle();

    guest = guestRow;

    if (guestRow) {
      const { data: bookingRows } = await supabase
        .from("bookings")
        .select("*, hotels(*), rooms(*), room_types(*)")
        .eq("guest_id", guestRow.id)
        .order("created_at", { ascending: false })
        .limit(30);
      bookings = bookingRows ?? [];
    }
  }

  const [travelersRes, dealsRes] = await Promise.all([
    supabase
      .from("saved_travelers")
      .select("*")
      .eq("user_id", auth.userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("hotels")
      .select("id, name, slug, city, google_rating, show_google_rating, last_minute_deals_enabled")
      .eq("is_active", true)
      .eq("last_minute_deals_enabled", true)
      .limit(6),
  ]);

  return NextResponse.json({
    profile: auth.profile,
    guest,
    bookings,
    saved_travelers: travelersRes.data ?? [],
    deal_hotels: dealsRes.data ?? [],
  });
}

export async function POST(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { action, full_name, phone, traveler_id } = body ?? {};
  const supabase = getSupabaseAdmin();

  if (action === "add_traveler" && full_name && phone) {
    const { data, error } = await supabase
      .from("saved_travelers")
      .insert({
        user_id: auth.userId,
        full_name: String(full_name).trim(),
        phone: normalizeIndianPhone(String(phone)),
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, traveler: data });
  }

  if (action === "remove_traveler" && traveler_id) {
    await supabase
      .from("saved_travelers")
      .delete()
      .eq("id", traveler_id)
      .eq("user_id", auth.userId);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}
