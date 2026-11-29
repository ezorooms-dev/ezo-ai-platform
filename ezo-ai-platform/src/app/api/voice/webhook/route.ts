import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      hotel_id,
      caller_phone,
      duration_seconds = 0,
      outcome = "inquiry",
      lowest_quoted_rate = null,
      booking_id = null,
      transcript = null,
      recording_url = null,
    } = body ?? {};

    if (!hotel_id || !caller_phone) {
      return NextResponse.json(
        { error: "hotel_id and caller_phone are required." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const safeDuration = Math.max(0, Math.round(Number(duration_seconds) || 0));

    // 1. Insert call log
    const { data: callLog, error: logError } = await supabase
      .from("call_logs")
      .insert({
        hotel_id,
        caller_phone: String(caller_phone),
        duration_seconds: safeDuration,
        outcome,
        lowest_quoted_rate:
          lowest_quoted_rate !== null && lowest_quoted_rate !== undefined
            ? Number(lowest_quoted_rate)
            : null,
        booking_id,
        transcript,
        recording_url,
      })
      .select("id")
      .single();

    if (logError || !callLog) {
      return NextResponse.json(
        { error: logError?.message || "Failed to save call log." },
        { status: 500 }
      );
    }

    // 2. Increment hotels.used_minutes
    const addedMinutes = Number((safeDuration / 60).toFixed(2));
    const { data: hotel } = await supabase
      .from("hotels")
      .select("used_minutes")
      .eq("id", hotel_id)
      .single();

    const currentMinutes = Number(hotel?.used_minutes ?? 0);
    const updatedMinutes = Number((currentMinutes + addedMinutes).toFixed(2));

    await supabase
      .from("hotels")
      .update({ used_minutes: updatedMinutes })
      .eq("id", hotel_id);

    return NextResponse.json({
      ok: true,
      call_log_id: callLog.id,
      used_minutes: updatedMinutes,
    });
  } catch (err) {
    console.error("POST /api/voice/webhook error:", err);
    return NextResponse.json(
      { error: "Unexpected error logging voice call." },
      { status: 500 }
    );
  }
}
