import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const {
      booking_code,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      mode,
    } = (await req.json()) ?? {};

    if (!booking_code || !razorpay_order_id) {
      return NextResponse.json(
        { error: "booking_code and razorpay_order_id are required." },
        { status: 400 }
      );
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    let verifiedPaymentId = razorpay_payment_id || `pay_demo_${Date.now()}`;

    if (mode !== "demo" && keySecret) {
      if (!razorpay_payment_id || !razorpay_signature) {
        return NextResponse.json(
          { error: "Missing Razorpay payment signature." },
          { status: 400 }
        );
      }

      const expected = crypto
        .createHmac("sha256", keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");

      if (expected !== razorpay_signature) {
        return NextResponse.json(
          { error: "Invalid Razorpay payment signature." },
          { status: 400 }
        );
      }
      verifiedPaymentId = razorpay_payment_id;
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("bookings")
      .update({
        payment_status: "paid",
        razorpay_order_id,
        razorpay_payment_id: verifiedPaymentId,
      })
      .eq("booking_code", String(booking_code).toUpperCase());

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      payment_status: "paid",
      razorpay_payment_id: verifiedPaymentId,
    });
  } catch (err) {
    console.error("POST /api/payments/razorpay/verify error:", err);
    return NextResponse.json(
      { error: "Unexpected error verifying payment." },
      { status: 500 }
    );
  }
}
