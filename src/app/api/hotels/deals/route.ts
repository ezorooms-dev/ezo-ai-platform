import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      hotel_id,
      last_minute_deals_enabled,
      show_google_rating,
      hourly_stays_enabled,
      last_minute_start_hour,
    } = body ?? {};

    if (!hotel_id) {
      return NextResponse.json({ error: "hotel_id is required." }, { status: 400 });
    }

    const patch: Record<string, unknown> = {};
    if (typeof last_minute_deals_enabled === "boolean") {
      patch.last_minute_deals_enabled = last_minute_deals_enabled;
    }
    if (typeof show_google_rating === "boolean") {
      patch.show_google_rating = show_google_rating;
    }
    if (typeof hourly_stays_enabled === "boolean") {
      patch.hourly_stays_enabled = hourly_stays_enabled;
    }
    if (typeof last_minute_start_hour === "number") {
      patch.last_minute_start_hour = Math.min(23, Math.max(17, last_minute_start_hour));
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("hotels")
      .update(patch)
      .eq("id", hotel_id)
      .select("id, last_minute_deals_enabled, show_google_rating, hourly_stays_enabled, last_minute_start_hour")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, hotel: data });
  } catch (err) {
    console.error("POST /api/hotels/deals error:", err);
    return NextResponse.json(
      { error: "Unexpected error updating hotel preferences." },
      { status: 500 }
    );
  }
}
