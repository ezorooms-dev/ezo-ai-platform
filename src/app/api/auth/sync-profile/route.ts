import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, SUPER_ADMIN_EMAILS, UserRole } from "@/lib/auth";
import { getSupabaseAdmin, normalizeIndianPhone } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await req.json().catch(() => ({}))) ?? {};
    const { full_name, phone, requested_role } = body;

    const emailLower = (auth.email || "").toLowerCase();
    let finalRole: UserRole = auth.profile.role;

    if (SUPER_ADMIN_EMAILS.has(emailLower)) {
      finalRole = "admin";
    } else if (
      (requested_role === "owner" || requested_role === "user") &&
      auth.profile.role !== "admin"
    ) {
      finalRole = requested_role;
    }

    const normalizedPhone = phone ? normalizeIndianPhone(String(phone)) : auth.profile.phone;

    const supabase = getSupabaseAdmin();
    const { data: updated, error } = await supabase
      .from("user_profiles")
      .upsert({
        id: auth.userId,
        email: auth.email,
        full_name: full_name ? String(full_name).trim() : auth.profile.full_name,
        phone: normalizedPhone,
        role: finalRole,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Also link/create guest record when phone is provided so One-Time KYC stays synced
    if (normalizedPhone) {
      const { data: existingGuest } = await supabase
        .from("guests")
        .select("id")
        .eq("phone", normalizedPhone)
        .maybeSingle();

      if (!existingGuest) {
        await supabase.from("guests").insert({
          phone: normalizedPhone,
          full_name: full_name ? String(full_name).trim() : auth.profile.full_name,
          email: auth.email,
          total_stays: 0,
        });
      }
    }

    return NextResponse.json({ ok: true, profile: updated });
  } catch (err) {
    console.error("POST /api/auth/sync-profile error:", err);
    return NextResponse.json({ error: "Failed to sync profile." }, { status: 500 });
  }
}
