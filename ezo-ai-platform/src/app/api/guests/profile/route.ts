import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, normalizeIndianPhone } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const rawPhone = req.nextUrl.searchParams.get("phone") || "";
    const digits = rawPhone.replace(/\D/g, "");
    if (digits.length < 10) {
      return NextResponse.json({ found: false });
    }

    const phone = normalizeIndianPhone(digits);
    const supabase = getSupabaseAdmin();
    const { data: guest } = await supabase
      .from("guests")
      .select("id, phone, full_name, id_type, id_number_masked, id_document_url, kyc_verified, total_stays")
      .eq("phone", phone)
      .maybeSingle();

    if (!guest) {
      return NextResponse.json({ found: false });
    }

    const isVerified = Boolean(guest.kyc_verified || guest.id_document_url);
    return NextResponse.json({
      found: true,
      guest: {
        ...guest,
        kyc_verified: isVerified,
      },
    });
  } catch (err) {
    console.error("GET /api/guests/profile error:", err);
    return NextResponse.json({ found: false });
  }
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const fullName = String(formData.get("full_name") || "").trim();
    const rawPhone = String(formData.get("phone") || "").trim();
    const idType = String(formData.get("id_type") || "aadhaar").trim();
    const idLast4 = String(formData.get("id_last4") || "").trim();
    const file = formData.get("file") as File | null;

    const digits = rawPhone.replace(/\D/g, "");
    if (!fullName || digits.length < 10) {
      return NextResponse.json(
        { error: "Full name and valid 10-digit mobile number are required." },
        { status: 400 }
      );
    }

    const phone = normalizeIndianPhone(digits);
    const supabase = getSupabaseAdmin();
    let docUrl: string | null = null;

    if (file && file.size > 0) {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const storagePath = `profiles/${digits}/${Date.now()}-${idType}.${ext}`;
      const buffer = Buffer.from(await file.arrayBuffer());

      const { error: uploadErr } = await supabase.storage
        .from("guest-ids")
        .upload(storagePath, buffer, {
          contentType: file.type || "image/jpeg",
          upsert: true,
        });

      if (!uploadErr) {
        const { data: publicUrlData } = supabase.storage
          .from("guest-ids")
          .getPublicUrl(storagePath);
        docUrl = publicUrlData.publicUrl;
      }
    }

    const masked = idLast4 ? `XXXX-XXXX-${idLast4.slice(-4)}` : null;

    const { data: existing } = await supabase
      .from("guests")
      .select("id")
      .eq("phone", phone)
      .maybeSingle();

    if (existing) {
      const { data: updated, error } = await supabase
        .from("guests")
        .update({
          full_name: fullName,
          id_type: idType,
          id_number_masked: masked,
          ...(docUrl ? { id_document_url: docUrl } : {}),
          kyc_verified: true,
        })
        .eq("id", existing.id)
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true, guest: updated });
    }

    const { data: created, error } = await supabase
      .from("guests")
      .insert({
        phone,
        full_name: fullName,
        id_type: idType,
        id_number_masked: masked,
        id_document_url: docUrl,
        kyc_verified: true,
        total_stays: 0,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, guest: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/guests/profile error:", err);
    return NextResponse.json(
      { error: "Failed to save One-Time KYC profile." },
      { status: 500 }
    );
  }
}
