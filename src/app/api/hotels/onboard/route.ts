import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { EZO_PLANS } from "@/lib/pricing";

interface OnboardRoomTypeInput {
  name: string;
  description?: string;
  rack_rate: number;
  target_rate: number;
  floor_rate: number;
  hourly_3hr_rate?: number | null;
  hourly_6hr_rate?: number | null;
  hourly_12hr_rate?: number | null;
  max_guests?: number;
  floor_label?: string;
  room_numbers: string[];
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      name,
      slug,
      city,
      address,
      ai_phone_number,
      negotiation_strictness = "balanced",
      voice_languages = ["English", "Telugu", "Hindi"],
      gmb_url = null,
      google_rating = null,
      google_review_count = 0,
      show_google_rating = true,
      cover_image_url = null,
      hourly_stays_enabled = true,
      last_minute_deals_enabled = false,
      subscription_plan = "pilot",
      payout_account = null,
      room_types = [],
    } = body ?? {};

    if (!name || !slug || !city || !address) {
      return NextResponse.json(
        { error: "Hotel name, slug, city, and address are required." },
        { status: 400 }
      );
    }

    if (!Array.isArray(room_types) || room_types.length === 0) {
      return NextResponse.json(
        { error: "Add at least one room type with pricing and room numbers." },
        { status: 400 }
      );
    }

    const cleanSlug = String(slug)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const matchedPlan = EZO_PLANS.find((p) => p.id === subscription_plan) || EZO_PLANS[0];
    const trialEndsAt =
      matchedPlan.id === "pilot"
        ? new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString()
        : null;

    const supabase = getSupabaseAdmin();

    const { data: hotel, error: hotelError } = await supabase
      .from("hotels")
      .insert({
        name: String(name).trim(),
        slug: cleanSlug,
        city: String(city).trim(),
        address: String(address).trim(),
        ai_phone_number: ai_phone_number ? String(ai_phone_number).trim() : null,
        negotiation_strictness,
        voice_languages,
        subscription_plan: matchedPlan.id,
        included_minutes: matchedPlan.includedMinutes,
        gmb_url,
        google_rating: google_rating ? Number(google_rating) : null,
        google_review_count: Number(google_review_count || 0),
        show_google_rating: Boolean(show_google_rating),
        cover_image_url,
        hourly_stays_enabled: Boolean(hourly_stays_enabled),
        last_minute_deals_enabled: Boolean(last_minute_deals_enabled),
        trial_ends_at: trialEndsAt,
        is_active: true,
      })
      .select("id, slug")
      .single();

    if (hotelError || !hotel) {
      return NextResponse.json(
        { error: hotelError?.message || "Could not register hotel (slug or phone may already exist)." },
        { status: 400 }
      );
    }

    if (payout_account && payout_account.account_holder_name && payout_account.account_number && payout_account.ifsc_code) {
      const rawAcc = String(payout_account.account_number).replace(/\s+/g, "");
      const maskedAcc =
        rawAcc.length > 4
          ? `${"X".repeat(rawAcc.length - 4)}${rawAcc.slice(-4)}`
          : rawAcc;

      await supabase.from("hotel_payout_accounts").insert({
        hotel_id: hotel.id,
        account_holder_name: String(payout_account.account_holder_name).trim(),
        account_number_masked: maskedAcc,
        ifsc_code: String(payout_account.ifsc_code).trim().toUpperCase(),
        bank_name: payout_account.bank_name ? String(payout_account.bank_name).trim() : null,
        upi_id: payout_account.upi_id ? String(payout_account.upi_id).trim() : null,
      });
    }

    for (const rt of room_types as OnboardRoomTypeInput[]) {
      const rack = Number(rt.rack_rate);
      const target = Number(rt.target_rate);
      const floor = Number(rt.floor_rate);

      if (floor > target || target > rack) {
        await supabase.from("hotels").delete().eq("id", hotel.id);
        return NextResponse.json(
          {
            error: `Pricing for "${rt.name}" must satisfy Floor Rate ≤ Target Rate ≤ Rack Rate.`,
          },
          { status: 400 }
        );
      }

      const { data: createdRt, error: rtError } = await supabase
        .from("room_types")
        .insert({
          hotel_id: hotel.id,
          name: String(rt.name).trim(),
          description: rt.description?.trim() || null,
          rack_rate: rack,
          target_rate: target,
          floor_rate: floor,
          hourly_3hr_rate: hourly_stays_enabled && rt.hourly_3hr_rate ? Number(rt.hourly_3hr_rate) : null,
          hourly_6hr_rate: hourly_stays_enabled && rt.hourly_6hr_rate ? Number(rt.hourly_6hr_rate) : null,
          hourly_12hr_rate: hourly_stays_enabled && rt.hourly_12hr_rate ? Number(rt.hourly_12hr_rate) : null,
          max_guests: Number(rt.max_guests || 2),
        })
        .select("id")
        .single();

      if (rtError || !createdRt) {
        await supabase.from("hotels").delete().eq("id", hotel.id);
        return NextResponse.json(
          { error: rtError?.message || `Failed to create room type "${rt.name}".` },
          { status: 500 }
        );
      }

      const numbers = (rt.room_numbers || [])
        .map((n) => String(n).trim())
        .filter(Boolean);

      if (numbers.length > 0) {
        const roomRows = numbers.map((num) => ({
          hotel_id: hotel.id,
          room_type_id: createdRt.id,
          room_number: num,
          floor_label: rt.floor_label?.trim() || "3rd Floor",
          status: "available",
        }));

        const { error: roomsError } = await supabase.from("rooms").insert(roomRows);
        if (roomsError) {
          await supabase.from("hotels").delete().eq("id", hotel.id);
          return NextResponse.json(
            { error: roomsError.message || "Failed to add physical rooms." },
            { status: 400 }
          );
        }
      }
    }

    return NextResponse.json({ hotel_id: hotel.id, slug: hotel.slug }, { status: 201 });
  } catch (err) {
    console.error("POST /api/hotels/onboard error:", err);
    return NextResponse.json(
      { error: "Unexpected error onboarding hotel." },
      { status: 500 }
    );
  }
}
