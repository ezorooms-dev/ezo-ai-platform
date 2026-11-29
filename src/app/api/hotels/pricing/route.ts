import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { hotel_id, negotiation_strictness, room_types } = body ?? {};

    if (!hotel_id) {
      return NextResponse.json({ error: "hotel_id is required." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();

    if (
      negotiation_strictness &&
      ["firm", "balanced", "flexible"].includes(negotiation_strictness)
    ) {
      const { error: hotelErr } = await supabase
        .from("hotels")
        .update({ negotiation_strictness })
        .eq("id", hotel_id);

      if (hotelErr) {
        return NextResponse.json({ error: hotelErr.message }, { status: 500 });
      }
    }

    if (Array.isArray(room_types)) {
      for (const rt of room_types) {
        const rack = Number(rt.rack_rate);
        const target = Number(rt.target_rate);
        const floor = Number(rt.floor_rate);

        if (floor > target || target > rack) {
          return NextResponse.json(
            {
              error: `Pricing for "${rt.name || rt.id}" must satisfy Floor ≤ Target ≤ Rack.`,
            },
            { status: 400 }
          );
        }

        const { error: rtErr } = await supabase
          .from("room_types")
          .update({
            rack_rate: rack,
            target_rate: target,
            floor_rate: floor,
            hourly_3hr_rate: rt.hourly_3hr_rate ? Number(rt.hourly_3hr_rate) : null,
            hourly_6hr_rate: rt.hourly_6hr_rate ? Number(rt.hourly_6hr_rate) : null,
            hourly_12hr_rate: rt.hourly_12hr_rate ? Number(rt.hourly_12hr_rate) : null,
          })
          .eq("id", rt.id)
          .eq("hotel_id", hotel_id);

        if (rtErr) {
          return NextResponse.json({ error: rtErr.message }, { status: 500 });
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/hotels/pricing error:", err);
    return NextResponse.json(
      { error: "Unexpected error updating pricing rules." },
      { status: 500 }
    );
  }
}
