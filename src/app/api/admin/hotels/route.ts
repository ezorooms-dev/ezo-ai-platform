import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (auth.profile.role !== "admin") {
    return NextResponse.json({ error: "Super-Admin access required." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { action } = body ?? {};
    const supabase = getSupabaseAdmin();

    if (action === "update_hotel") {
      const {
        hotel_id,
        is_active,
        ai_phone_number,
        subscription_plan,
        included_minutes,
      } = body;
      if (!hotel_id) {
        return NextResponse.json({ error: "hotel_id required" }, { status: 400 });
      }

      const patch: Record<string, unknown> = {};
      if (typeof is_active === "boolean") patch.is_active = is_active;
      if (ai_phone_number !== undefined)
        patch.ai_phone_number = ai_phone_number ? String(ai_phone_number).trim() : null;
      if (subscription_plan) patch.subscription_plan = subscription_plan;
      if (included_minutes !== undefined)
        patch.included_minutes = Number(included_minutes);

      const { data, error } = await supabase
        .from("hotels")
        .update(patch)
        .eq("id", hotel_id)
        .select("*")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, hotel: data });
    }

    if (action === "verify_payout") {
      const { payout_id, verified } = body;
      const { error } = await supabase
        .from("hotel_payout_accounts")
        .update({ verified: Boolean(verified) })
        .eq("id", payout_id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true });
    }

    if (action === "update_user_role") {
      const { target_user_id, role } = body;
      if (!target_user_id || !["user", "owner", "staff", "admin"].includes(role)) {
        return NextResponse.json({ error: "Invalid role update." }, { status: 400 });
      }
      const { error } = await supabase
        .from("user_profiles")
        .update({ role })
        .eq("id", target_user_id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported admin action." }, { status: 400 });
  } catch (err) {
    console.error("POST /api/admin/hotels error:", err);
    return NextResponse.json({ error: "Admin update failed." }, { status: 500 });
  }
}
