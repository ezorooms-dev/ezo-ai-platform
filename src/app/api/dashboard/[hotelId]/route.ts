import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function GET(
  _req: NextRequest,
  { params }: { params: { hotelId: string } }
) {
  try {
    const { hotelId } = params;
    const supabase = getSupabaseAdmin();

    const [hotelRes, bookingsRes, roomsRes, callLogsRes] = await Promise.all([
      supabase.from("hotels").select("*").eq("id", hotelId).single(),
      supabase
        .from("bookings")
        .select("*, guests(*), rooms(*), room_types(*)")
        .eq("hotel_id", hotelId)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase.from("rooms").select("*").eq("hotel_id", hotelId),
      supabase
        .from("call_logs")
        .select("*")
        .eq("hotel_id", hotelId)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    if (hotelRes.error || !hotelRes.data) {
      return NextResponse.json({ error: "Hotel not found." }, { status: 404 });
    }

    return NextResponse.json({
      hotel: hotelRes.data,
      bookings: bookingsRes.data ?? [],
      rooms: roomsRes.data ?? [],
      call_logs: callLogsRes.data ?? [],
    });
  } catch (err) {
    console.error("GET /api/dashboard/[hotelId] error:", err);
    return NextResponse.json(
      { error: "Failed to load dashboard data." },
      { status: 500 }
    );
  }
}
