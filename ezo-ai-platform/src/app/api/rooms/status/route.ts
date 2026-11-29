import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

const ALLOWED_STATUSES = new Set([
  "available",
  "reserved",
  "occupied",
  "dirty",
  "maintenance",
]);

export async function POST(req: NextRequest) {
  try {
    const { room_id, status } = (await req.json()) ?? {};
    if (!room_id || !status || !ALLOWED_STATUSES.has(status)) {
      return NextResponse.json(
        { error: "Valid room_id and status are required." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("rooms")
      .update({ status })
      .eq("id", room_id)
      .select("id, room_number, status")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Failed to update room status." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, room: data });
  } catch (err) {
    console.error("POST /api/rooms/status error:", err);
    return NextResponse.json(
      { error: "Unexpected error updating room status." },
      { status: 500 }
    );
  }
}
