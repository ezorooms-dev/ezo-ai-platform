import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const { booking_code } = (await req.json()) ?? {};
    if (!booking_code) {
      return NextResponse.json(
        { error: "booking_code is required." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: booking, error } = await supabase
      .from("bookings")
      .select("id, booking_code, final_rate, payment_status, hotels(name), guests(full_name, phone)")
      .eq("booking_code", String(booking_code).toUpperCase())
      .single();

    if (error || !booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (booking.payment_status === "paid") {
      return NextResponse.json({
        already_paid: true,
        booking_code: booking.booking_code,
      });
    }

    const amountPaise = Math.round(Number(booking.final_rate) * 100);
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    // Real Razorpay Orders API when keys are configured
    if (keyId && keySecret) {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: "INR",
          receipt: booking.booking_code,
          notes: { booking_id: booking.id, booking_code: booking.booking_code },
        }),
      });

      const rzpData = await rzpRes.json();
      if (!rzpRes.ok || !rzpData.id) {
        return NextResponse.json(
          { error: rzpData?.error?.description || "Razorpay order creation failed." },
          { status: 502 }
        );
      }

      await supabase
        .from("bookings")
        .update({ razorpay_order_id: rzpData.id })
        .eq("id", booking.id);

      return NextResponse.json({
        mode: "live",
        key_id: keyId,
        order_id: rzpData.id,
        amount: amountPaise,
        currency: "INR",
        booking_code: booking.booking_code,
      });
    }

    // Safe demo/UPI fallback when Razorpay keys are not yet configured
    const demoOrderId = `order_demo_${booking.booking_code}_${Date.now()}`;
    await supabase
      .from("bookings")
      .update({ razorpay_order_id: demoOrderId })
      .eq("id", booking.id);

    return NextResponse.json({
      mode: "demo",
      order_id: demoOrderId,
      amount: amountPaise,
      currency: "INR",
      booking_code: booking.booking_code,
    });
  } catch (err) {
    console.error("POST /api/payments/razorpay/order error:", err);
    return NextResponse.json(
      { error: "Unexpected error creating payment order." },
      { status: 500 }
    );
  }
}
