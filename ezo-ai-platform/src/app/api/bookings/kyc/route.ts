import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const bookingCode = String(formData.get("booking_code") || "").trim();
    const idType = String(formData.get("id_type") || "aadhaar").trim();
    const idLast4 = String(formData.get("id_last4") || "").trim();
    const file = formData.get("file") as File | null;

    if (!bookingCode || !file) {
      return NextResponse.json(
        { error: "booking_code and ID document file are required." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    const { data: booking, error: bookingErr } = await supabase
      .from("bookings")
      .select("id, guest_id, booking_code")
      .eq("booking_code", bookingCode)
      .single();

    if (bookingErr || !booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const storagePath = `${booking.booking_code}/${Date.now()}-${idType}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadErr } = await supabase.storage
      .from("guest-ids")
      .upload(storagePath, buffer, {
        contentType: file.type || "image/jpeg",
        upsert: true,
      });

    if (uploadErr) {
      return NextResponse.json(
        { error: `Storage upload failed: ${uploadErr.message}` },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from("guest-ids")
      .getPublicUrl(storagePath);

    const masked = idLast4 ? `XXXX-XXXX-${idLast4.slice(-4)}` : null;

    const { error: guestErr } = await supabase
      .from("guests")
      .update({
        id_type: idType,
        id_number_masked: masked,
        id_document_url: publicUrlData.publicUrl,
        kyc_verified: true,
      })
      .eq("id", booking.guest_id);

    if (guestErr) {
      return NextResponse.json({ error: guestErr.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      id_type: idType,
      id_number_masked: masked,
      id_document_url: publicUrlData.publicUrl,
      kyc_verified: true,
    });
  } catch (err) {
    console.error("POST /api/bookings/kyc error:", err);
    return NextResponse.json(
      { error: "Unexpected error uploading KYC document." },
      { status: 500 }
    );
  }
}
