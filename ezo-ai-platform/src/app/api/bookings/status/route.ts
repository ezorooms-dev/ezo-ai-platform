import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const { booking_id, action } = (await req.json()) ?? {};
    if (!booking_id || !["check_out", "cancel"].includes(action)) {
      return NextResponse.json(
        { error: "booking_id and action ('check_out' | 'cancel') are required." },
        { status: 400 }
      );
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

    const nextBookingStatus = action === "check_out" ? "checked_out" : "cancelled";
    const nextRoomStatus = action === "check_out" ? "dirty" : "available";

    const { error: updateErr } = await supabase
      .from("bookings")
      .update({ booking_status: nextBookingStatus })
      .eq("id", booking_id);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    if (booking.assigned_room_id) {
      await supabase
        .from("rooms")
        .update({ status: nextRoomStatus })
        .eq("id", booking.assigned_room_id);
    }

    return NextResponse.json({
      ok: true,
      booking_id,
      booking_status: nextBookingStatus,
      room_status: nextRoomStatus,
    });
  } catch (err) {
    console.error("POST /api/bookings/status error:", err);
    return NextResponse.json(
      { error: "Unexpected error updating booking status." },
      { status: 500 }
    );
  }
}
