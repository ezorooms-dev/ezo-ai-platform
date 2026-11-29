"use client";

import { useState } from "react";
import { CheckCircle2, CreditCard, Loader2 } from "lucide-react";
import { formatINR } from "@/lib/supabase";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function RazorpayPayButton({
  bookingCode,
  amount,
  hotelName,
  guestName,
  guestPhone,
  initialPaymentStatus,
}: {
  bookingCode: string;
  amount: number;
  hotelName: string;
  guestName?: string | null;
  guestPhone?: string | null;
  initialPaymentStatus: string;
}) {
  const [paid, setPaid] = useState(initialPaymentStatus === "paid");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePay() {
    setLoading(true);
    setError(null);

    try {
      const orderRes = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking_code: bookingCode }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        setError(orderData.error || "Could not initiate payment.");
        setLoading(false);
        return;
      }

      if (orderData.already_paid) {
        setPaid(true);
        setLoading(false);
        return;
      }

      if (orderData.mode === "live" && orderData.key_id) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          setError("Could not load Razorpay checkout. Please pay at the desk.");
          setLoading(false);
          return;
        }

        const rzp = new window.Razorpay({
          key: orderData.key_id,
          amount: orderData.amount,
          currency: orderData.currency,
          name: hotelName,
          description: `EZO Rooms Booking ${bookingCode}`,
          order_id: orderData.order_id,
          prefill: { name: guestName || "", contact: guestPhone || "" },
          theme: { color: "#FFC107" },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            const verifyRes = await fetch("/api/payments/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                booking_code: bookingCode,
                ...response,
                mode: "live",
              }),
            });
            if (verifyRes.ok) setPaid(true);
            else setError("Payment verification failed.");
            setLoading(false);
          },
        });
        rzp.open();
        return;
      }

      const verifyRes = await fetch("/api/payments/razorpay/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_code: bookingCode,
          razorpay_order_id: orderData.order_id,
          mode: "demo",
        }),
      });

      if (verifyRes.ok) setPaid(true);
      else setError("Could not confirm payment.");
    } catch {
      setError("Network error initiating payment.");
    } finally {
      setLoading(false);
    }
  }

  if (paid) {
    return (
      <div className="rounded-3xl bg-emerald-50 border border-emerald-200 p-5 flex items-center gap-3">
        <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
        <div>
          <p className="text-sm font-black text-emerald-950">
            Paid {formatINR(amount)} via UPI / Razorpay
          </p>
          <p className="text-xs text-emerald-800">
            Show your booking code at reception for instant key handover.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-white border border-[#E8E0D0] p-5 space-y-3 shadow-crew-card">
      <div>
        <h3 className="text-base font-black text-[#111111] flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-[#D99B00]" />
          Instant UPI / Razorpay Checkout
        </h3>
        <p className="text-xs text-[#5E5A52] mt-0.5">
          Pay {formatINR(amount)} now to skip billing at reception, or pay at the
          front desk.
        </p>
      </div>

      {error && (
        <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      <button
        type="button"
        disabled={loading}
        onClick={handlePay}
        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFC107] hover:bg-[#F5B400] text-[#111111] font-extrabold py-3.5 px-5 text-sm shadow-ezo-glow disabled:opacity-60 transition"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Processing UPI Payment...
          </>
        ) : (
          <>
            <CreditCard className="w-4 h-4" />
            Pay {formatINR(amount)} Now (UPI / Card)
          </>
        )}
      </button>
    </div>
  );
}
