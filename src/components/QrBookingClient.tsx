"use client";

import { useState } from "react";
import Link from "next/link";
import {
  PhoneCall,
  CheckCircle2,
  Users,
  Sparkles,
  X,
  ArrowRight,
  KeyRound,
  MapPin,
  Clock,
  Loader2,
} from "lucide-react";
import { formatINR } from "@/lib/supabase";
import type { Hotel, RoomType } from "@/lib/types";

export interface RoomTypeWithAvailability extends RoomType {
  available_count: number;
}

interface BookingResult {
  booking_id: string;
  booking_code: string;
  room_number: string;
  floor_label?: string;
  final_rate: number;
  room_type_name: string;
}

export default function QrBookingClient({
  hotel,
  roomTypes,
}: {
  hotel: Hotel;
  roomTypes: RoomTypeWithAvailability[];
}) {
  const [selectedRoom, setSelectedRoom] =
    useState<RoomTypeWithAvailability | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRoom) return;

    const cleanDigits = phone.replace(/\D/g, "");
    if (!fullName.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (cleanDigits.length !== 10) {
      setError("Please enter a valid 10-digit WhatsApp mobile number.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/bookings/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotel_id: hotel.id,
          room_type_id: selectedRoom.id,
          full_name: fullName.trim(),
          phone: cleanDigits,
          agreed_rate: Number(selectedRoom.target_rate),
          channel: "qr_desk",
          stay_type: "overnight",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not lock room. Please try again.");
        setSubmitting(false);
        return;
      }

      setBookingResult({
        booking_id: data.booking_id,
        booking_code: data.booking_code,
        room_number: data.room_number,
        floor_label: data.floor_label,
        final_rate: data.final_rate,
        room_type_name: selectedRoom.name,
      });
      setSelectedRoom(null);
    } catch {
      setError("Network error while creating booking. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white pb-20">
      {/* Top Sticky Hotel Header */}
      <header className="sticky top-0 z-20 backdrop-blur-xl bg-[#0A0A0A]/90 border-b border-[#262626]">
        <div className="max-w-xl mx-auto px-4 py-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Link
                href="/"
                className="text-[11px] font-bold uppercase tracking-widest text-[#FFC107]"
              >
                EZO Rooms · QR Desk
              </Link>
              <h1 className="text-2xl font-black tracking-tight leading-tight mt-0.5">
                {hotel.name}
              </h1>
              <p className="text-xs text-[#A3A3A3] flex items-center gap-1 mt-1">
                <MapPin className="w-3.5 h-3.5 text-[#FFC107] shrink-0" />
                {hotel.city} · {hotel.address}
              </p>
            </div>
          </div>

          {hotel.ai_phone_number && (
            <a
              href={`tel:${hotel.ai_phone_number}`}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#FFC107] text-[#0A0A0A] font-extrabold py-3.5 px-4 text-sm shadow-ezo-glow hover:bg-[#FFB300] active:scale-[0.99] transition"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Call AI Desk to Negotiate</span>
              <span className="text-xs font-bold opacity-80">
                ({hotel.ai_phone_number})
              </span>
            </a>
          )}
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 pt-6 space-y-5">
        {/* Digital Room Pass Confirmation State */}
        {bookingResult ? (
          <div className="rounded-4xl bg-[#FFC107] text-[#0A0A0A] p-6 sm:p-8 space-y-6 shadow-ezo-glow">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] text-[#FFC107] px-3 py-1 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                ROOM LOCKED
              </span>
              <span className="text-xs font-bold uppercase tracking-wider opacity-80">
                Digital Room Pass
              </span>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-widest opacity-70">
                Booking Code
              </p>
              <p className="text-4xl sm:text-5xl font-black tracking-tight mt-1">
                {bookingResult.booking_code}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#0A0A0A] text-white p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#A3A3A3]">
                  Assigned Room
                </p>
                <p className="text-2xl font-black text-[#FFC107] mt-1 flex items-center gap-1.5">
                  <KeyRound className="w-5 h-5" />
                  {bookingResult.room_number}
                </p>
                {bookingResult.floor_label && (
                  <p className="text-[11px] text-[#A3A3A3] mt-0.5">
                    {bookingResult.floor_label}
                  </p>
                )}
              </div>

              <div className="rounded-2xl bg-[#0A0A0A] text-white p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#A3A3A3]">
                  Locked Rate
                </p>
                <p className="text-2xl font-black text-white mt-1">
                  {formatINR(bookingResult.final_rate)}
                </p>
                <p className="text-[11px] text-[#FFC107] mt-0.5">
                  {bookingResult.room_type_name}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#0A0A0A]/10 p-4 text-xs font-semibold leading-relaxed">
              Show code <span className="font-black">{bookingResult.booking_code}</span>{" "}
              at the front desk to collect your room key. Upload your Aadhaar/ID
              below for instant express check-in.
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href={`/booking/${bookingResult.booking_code}`}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0A0A0A] text-[#FFC107] font-extrabold py-3.5 px-5 text-sm hover:bg-neutral-900 transition"
              >
                Open Pass & Upload KYC ID
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => setBookingResult(null)}
                className="rounded-2xl bg-[#0A0A0A]/15 text-[#0A0A0A] font-bold py-3.5 px-4 text-sm hover:bg-[#0A0A0A]/25 transition"
              >
                Book Another
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Live Inventory Banner */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold">Available Rooms Now</h2>
                <p className="text-xs text-[#A3A3A3]">
                  Tap any category to lock in under 45 seconds
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-full">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Live Desk Sync
              </span>
            </div>

            {/* Room Categories List */}
            {roomTypes.length === 0 ? (
              <div className="rounded-3xl bg-[#141414] border border-[#262626] p-8 text-center text-sm text-[#A3A3A3]">
                No room categories configured for this hotel yet.
              </div>
            ) : (
              <div className="space-y-4">
                {roomTypes.map((rt) => {
                  const isAvailable = rt.available_count > 0;
                  const savings = Math.max(
                    0,
                    Number(rt.rack_rate) - Number(rt.target_rate)
                  );

                  return (
                    <div
                      key={rt.id}
                      className={`rounded-3xl bg-[#141414] border p-5 space-y-4 transition ${
                        isAvailable
                          ? "border-[#262626] hover:border-[#FFC107]/70"
                          : "border-[#262626] opacity-60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-lg font-extrabold text-white">
                              {rt.name}
                            </h3>
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                isAvailable
                                  ? "bg-emerald-500/15 text-emerald-400"
                                  : "bg-red-500/15 text-red-400"
                              }`}
                            >
                              {isAvailable
                                ? `${rt.available_count} available`
                                : "Sold out"}
                            </span>
                          </div>
                          {rt.description && (
                            <p className="text-xs text-[#A3A3A3]">
                              {rt.description}
                            </p>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          {Number(rt.rack_rate) > Number(rt.target_rate) && (
                            <p className="text-xs text-[#737373] line-through">
                              {formatINR(rt.rack_rate)}
                            </p>
                          )}
                          <p className="text-2xl font-black text-[#FFC107] leading-none mt-0.5">
                            {formatINR(rt.target_rate)}
                          </p>
                          <p className="text-[10px] text-[#A3A3A3] mt-1">
                            walk-in / night
                          </p>
                        </div>
                      </div>

                      {/* Amenities & Hourly Info */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] bg-[#0A0A0A] border border-[#262626] text-[#D4D4D4] px-2.5 py-1 rounded-full">
                          <Users className="w-3 h-3 text-[#FFC107]" />
                          Up to {rt.max_guests} guests
                        </span>
                        {(rt.amenities || []).slice(0, 4).map((amenity) => (
                          <span
                            key={amenity}
                            className="text-[11px] bg-[#0A0A0A] border border-[#262626] text-[#D4D4D4] px-2.5 py-1 rounded-full"
                          >
                            {amenity}
                          </span>
                        ))}
                        {rt.hourly_3hr_rate && (
                          <span className="inline-flex items-center gap-1 text-[11px] bg-[#FFC107]/10 text-[#FFC107] px-2.5 py-1 rounded-full font-semibold">
                            <Clock className="w-3 h-3" />
                            3hr {formatINR(rt.hourly_3hr_rate)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[#262626]">
                        {savings > 0 ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#FFC107]">
                            <Sparkles className="w-3.5 h-3.5" />
                            Save {formatINR(savings)} Direct
                          </span>
                        ) : (
                          <span className="text-xs text-[#A3A3A3]">
                            Best direct desk rate
                          </span>
                        )}

                        <button
                          type="button"
                          disabled={!isAvailable}
                          onClick={() => {
                            setError(null);
                            setSelectedRoom(rt);
                          }}
                          className={`rounded-2xl px-5 py-2.5 text-sm font-extrabold transition ${
                            isAvailable
                              ? "bg-[#FFC107] text-[#0A0A0A] hover:bg-[#FFB300] active:scale-[0.98]"
                              : "bg-[#262626] text-[#737373] cursor-not-allowed"
                          }`}
                        >
                          {isAvailable ? "Lock Room" : "Unavailable"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      {/* 2-Field Instant Booking Bottom Sheet Modal */}
      {selectedRoom && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-4xl sm:rounded-4xl bg-[#141414] border border-[#262626] p-6 space-y-5 animate-in fade-in slide-in-from-bottom-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#FFC107]">
                  Instant Desk Lock
                </p>
                <h3 className="text-xl font-black text-white mt-0.5">
                  {selectedRoom.name}
                </h3>
                <p className="text-xs text-[#A3A3A3] mt-0.5">
                  Walk-in Rate:{" "}
                  <span className="text-[#FFC107] font-bold">
                    {formatINR(selectedRoom.target_rate)}
                  </span>{" "}
                  <span className="line-through text-[#737373] ml-1">
                    {formatINR(selectedRoom.rack_rate)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoom(null)}
                className="p-2 rounded-full bg-[#0A0A0A] border border-[#262626] text-[#A3A3A3] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleBook} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#A3A3A3] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full rounded-2xl bg-[#0A0A0A] border border-[#262626] px-4 py-3.5 text-sm text-white placeholder:text-[#737373] focus:outline-none focus:border-[#FFC107]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#A3A3A3] mb-1.5">
                  10-Digit WhatsApp Mobile Number
                </label>
                <div className="flex items-center rounded-2xl bg-[#0A0A0A] border border-[#262626] focus-within:border-[#FFC107] overflow-hidden">
                  <span className="px-3.5 py-3.5 text-sm font-bold text-[#FFC107] border-r border-[#262626]">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={phone}
                    onChange={(e) =>
                      setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    placeholder="9876543210"
                    className="w-full bg-transparent px-4 py-3.5 text-sm text-white placeholder:text-[#737373] focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-2xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-xs text-red-400 font-semibold">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFC107] text-[#0A0A0A] font-extrabold py-4 px-5 text-sm hover:bg-[#FFB300] disabled:opacity-60 transition"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Locking Your Room...
                  </>
                ) : (
                  <>
                    Confirm & Get Room Pass ({formatINR(selectedRoom.target_rate)})
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
