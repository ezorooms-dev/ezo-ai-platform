import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const { booking_id } = (await req.json()) ?? {};
    if (!booking_id) {
      return NextResponse.json({ error: "booking_id is required." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();

    const { data: booking, error: fetchErr } = await supabase
      .from("bookings")
      .select("id, assigned_room_id")
      .eq("id", booking_id)
      .single();

    if (fetchErr || !booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    const { error: updateBookingErr } = await supabase
      .from("bookings")
      .update({
        key_handed_over: true,
        booking_status: "checked_in",
      })
      .eq("id", booking_id);

    if (updateBookingErr) {
      return NextResponse.json({ error: updateBookingErr.message }, { status: 500 });
    }

    if (booking.assigned_room_id) {
      await supabase
        .from("rooms")
        .update({ status: "occupied" })
        .eq("id", booking.assigned_room_id);
    }

    return NextResponse.json({
      ok: true,
      booking_id,
      booking_status: "checked_in",
      key_handed_over: true,
    });
  } catch (err) {
    console.error("POST /api/bookings/handover error:", err);
    return NextResponse.json(
      { error: "Unexpected error completing key handover." },
      { status: 500 }
    );
  }
}
