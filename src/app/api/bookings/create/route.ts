import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, normalizeIndianPhone } from "@/lib/supabase";

function generateBookingCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `EZO-${suffix}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      hotel_id,
      room_type_id,
      full_name,
      phone,
      agreed_rate,
      channel = "qr_desk",
      stay_type = "overnight",
      check_in,
      check_out,
    } = body ?? {};

    if (!hotel_id || !room_type_id || !full_name || !phone) {
      return NextResponse.json(
        { error: "hotel_id, room_type_id, full_name, and phone are required." },
        { status: 400 }
      );
    }

    const digits = String(phone).replace(/\D/g, "");
    if (digits.length < 10) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit WhatsApp mobile number." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    // 1. Validate room_type and floor_rate guardrail
    const { data: roomType, error: rtError } = await supabase
      .from("room_types")
      .select("id, hotel_id, name, rack_rate, target_rate, floor_rate, hourly_3hr_rate, hourly_6hr_rate")
      .eq("id", room_type_id)
      .eq("hotel_id", hotel_id)
      .single();

    if (rtError || !roomType) {
      return NextResponse.json(
        { error: "Selected room type not found for this hotel." },
        { status: 404 }
      );
    }

    const finalRate =
      agreed_rate !== undefined && agreed_rate !== null
        ? Number(agreed_rate)
        : Number(roomType.target_rate);

    if (!Number.isFinite(finalRate) || finalRate < Number(roomType.floor_rate)) {
      return NextResponse.json(
        {
          error: `Agreed rate (₹${finalRate}) cannot be below the hotel floor rate (₹${roomType.floor_rate}).`,
          floor_rate: Number(roomType.floor_rate),
        },
        { status: 400 }
      );
    }

    // 2. Find an available room and atomically reserve it
    const { data: availableRooms, error: availError } = await supabase
      .from("rooms")
      .select("id, room_number, floor_label")
      .eq("hotel_id", hotel_id)
      .eq("room_type_id", room_type_id)
      .eq("status", "available")
      .order("room_number", { ascending: true })
      .limit(5);

    if (availError || !availableRooms || availableRooms.length === 0) {
      return NextResponse.json(
        { error: "No rooms currently available for this category." },
        { status: 409 }
      );
    }

    let reservedRoom: { id: string; room_number: string; floor_label: string } | null = null;
    for (const candidate of availableRooms) {
      const { data: updated, error: lockErr } = await supabase
        .from("rooms")
        .update({ status: "reserved" })
        .eq("id", candidate.id)
        .eq("status", "available")
        .select("id, room_number, floor_label")
        .maybeSingle();

      if (!lockErr && updated) {
        reservedRoom = updated;
        break;
      }
    }

    if (!reservedRoom) {
      return NextResponse.json(
        { error: "Room was just booked by another guest. Please try again." },
        { status: 409 }
      );
    }

    // 3. Upsert guest by normalized phone
    const normalizedPhone = normalizeIndianPhone(String(phone));
    const { data: existingGuest } = await supabase
      .from("guests")
      .select("id, total_stays")
      .eq("phone", normalizedPhone)
      .maybeSingle();

    let guestId: string;
    if (existingGuest) {
      const { data: updatedGuest, error: guestUpdateErr } = await supabase
        .from("guests")
        .update({
          full_name: String(full_name).trim(),
          total_stays: (existingGuest.total_stays ?? 0) + 1,
        })
        .eq("id", existingGuest.id)
        .select("id")
        .single();

      if (guestUpdateErr || !updatedGuest) {
        await supabase.from("rooms").update({ status: "available" }).eq("id", reservedRoom.id);
        return NextResponse.json({ error: "Failed to update guest profile." }, { status: 500 });
      }
      guestId = updatedGuest.id;
    } else {
      const { data: createdGuest, error: guestInsertErr } = await supabase
        .from("guests")
        .insert({
          phone: normalizedPhone,
          full_name: String(full_name).trim(),
          total_stays: 1,
        })
        .select("id")
        .single();

      if (guestInsertErr || !createdGuest) {
        await supabase.from("rooms").update({ status: "available" }).eq("id", reservedRoom.id);
        return NextResponse.json({ error: "Failed to create guest profile." }, { status: 500 });
      }
      guestId = createdGuest.id;
    }

    // 4. Generate unique EZO-XXXX booking code and insert booking
    const now = new Date();
    const checkInIso = check_in ? new Date(check_in).toISOString() : now.toISOString();
    let checkOutDate = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    if (stay_type === "hourly_3hr") {
      checkOutDate = new Date(now.getTime() + 3 * 60 * 60 * 1000);
    } else if (stay_type === "hourly_6hr") {
      checkOutDate = new Date(now.getTime() + 6 * 60 * 60 * 1000);
    }
    const checkOutIso = check_out ? new Date(check_out).toISOString() : checkOutDate.toISOString();

    let bookingRecord: { id: string; booking_code: string } | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const bookingCode = generateBookingCode();
      const { data: inserted, error: insertErr } = await supabase
        .from("bookings")
        .insert({
          booking_code: bookingCode,
          hotel_id,
          room_type_id,
          assigned_room_id: reservedRoom.id,
          guest_id: guestId,
          channel,
          stay_type,
          check_in: checkInIso,
          check_out: checkOutIso,
          rack_rate_snapshot: Number(roomType.rack_rate),
          final_rate: finalRate,
          payment_status: "pending",
          booking_status: "confirmed",
          key_handed_over: false,
        })
        .select("id, booking_code")
        .single();

      if (!insertErr && inserted) {
        bookingRecord = inserted;
        break;
      }
    }

    if (!bookingRecord) {
      await supabase.from("rooms").update({ status: "available" }).eq("id", reservedRoom.id);
      return NextResponse.json(
        { error: "Could not generate a unique booking code. Please retry." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        booking_id: bookingRecord.id,
        booking_code: bookingRecord.booking_code,
        room_number: reservedRoom.room_number,
        floor_label: reservedRoom.floor_label,
        final_rate: finalRate,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/bookings/create error:", err);
    return NextResponse.json(
      { error: "Unexpected error creating booking." },
      { status: 500 }
    );
  }
}
