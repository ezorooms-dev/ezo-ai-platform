import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const { hotel_id } = (await req.json()) ?? {};
    if (!hotel_id) {
      return NextResponse.json({ recent_views: 1 });
    }

    const supabase = getSupabaseAdmin();
    await supabase.from("room_views").insert({ hotel_id });

    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { count } = await supabase
      .from("room_views")
      .select("id", { count: "exact", head: true })
      .eq("hotel_id", hotel_id)
      .gte("viewed_at", fifteenMinsAgo);

    return NextResponse.json({ recent_views: count ?? 1 });
  } catch {
    return NextResponse.json({ recent_views: 1 });
  }
}
