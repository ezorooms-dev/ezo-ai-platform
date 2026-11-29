"use client";

import { useEffect, useState } from "react";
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
  Moon,
  Star,
  Flame,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { formatINR } from "@/lib/supabase";
import { computeLastMinuteDealPrice } from "@/lib/pricing";
import type { Hotel, RoomType, StayType } from "@/lib/types";

export interface RoomTypeWithAvailability extends RoomType {
  available_count: number;
  total_count: number;
}

interface BookingResult {
  booking_id: string;
  booking_code: string;
  room_number: string;
  floor_label?: string;
  final_rate: number;
  room_type_name: string;
  stay_type: StayType;
  kyc_verified?: boolean;
}

export default function QrBookingClient({
  hotel,
  roomTypes,
  totalHotelRooms,
  availableHotelRooms,
}: {
  hotel: Hotel;
  roomTypes: RoomTypeWithAvailability[];
  totalHotelRooms: number;
  availableHotelRooms: number;
}) {
  const [stayType, setStayType] = useState<StayType>("overnight");
  const [previewAfter8Pm, setPreviewAfter8Pm] = useState(false);
  const [recentViews, setRecentViews] = useState(1);

  const [selectedRoom, setSelectedRoom] =
    useState<RoomTypeWithAvailability | null>(null);
  const [bookedFor, setBookedFor] = useState<"self" | "other">("self");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [occupantName, setOccupantName] = useState("");
  const [occupantPhone, setOccupantPhone] = useState("");
  const [kycRecognized, setKycRecognized] = useState<{
    verified: boolean;
    fullName?: string;
  }>({ verified: false });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);

  // Track view for live Last-Minute Deal traffic surge engine
  useEffect(() => {
    fetch("/api/views/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hotel_id: hotel.id }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d?.recent_views) setRecentViews(Number(d.recent_views));
      })
      .catch(() => {});
  }, [hotel.id]);

  // One-Time KYC Auto-Detect when 10 digits are entered
  useEffect(() => {
    const digits = phone.replace(/\D/g, "");
    if (digits.length !== 10) {
      setKycRecognized({ verified: false });
      return;
    }
    let active = true;
    fetch(`/api/guests/profile?phone=${digits}`)
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        if (d?.found && d?.guest?.kyc_verified) {
          setKycRecognized({
            verified: true,
            fullName: d.guest.full_name || undefined,
          });
          if (!fullName && d.guest.full_name) {
            setFullName(d.guest.full_name);
          }
        } else {
          setKycRecognized({ verified: false });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [phone, fullName]);

  const hourlyEnabled = hotel.hourly_stays_enabled ?? true;
  const has3 = hourlyEnabled && roomTypes.some((rt) => Boolean(rt.hourly_3hr_rate));
  const has6 = hourlyEnabled && roomTypes.some((rt) => Boolean(rt.hourly_6hr_rate));
  const has12 = hourlyEnabled && roomTypes.some((rt) => Boolean(rt.hourly_12hr_rate));

  function getRoomDeal(rt: RoomTypeWithAvailability) {
    return computeLastMinuteDealPrice({
      enabled: Boolean(hotel.last_minute_deals_enabled) && stayType === "overnight",
      startHour: hotel.last_minute_start_hour ?? 20,
      targetRate: Number(rt.target_rate),
      floorRate: Number(rt.floor_rate),
      availableRooms: availableHotelRooms,
      totalRooms: Math.max(1, totalHotelRooms),
      recentViews,
      previewMode: previewAfter8Pm,
    });
  }

  function getActiveRate(rt: RoomTypeWithAvailability): number {
    if (stayType === "hourly_3hr" && rt.hourly_3hr_rate) return Number(rt.hourly_3hr_rate);
    if (stayType === "hourly_6hr" && rt.hourly_6hr_rate) return Number(rt.hourly_6hr_rate);
    if (stayType === "hourly_12hr" && rt.hourly_12hr_rate) return Number(rt.hourly_12hr_rate);
    const deal = getRoomDeal(rt);
    return deal.active ? deal.dealPrice : Number(rt.target_rate);
  }

  function getStayLabel(): string {
    if (stayType === "hourly_3hr") return "3-hour stay";
    if (stayType === "hourly_6hr") return "6-hour stay";
    if (stayType === "hourly_12hr") return "12-hour stay";
    return "24-hour stay";
  }

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRoom) return;

    const cleanDigits = phone.replace(/\D/g, "");
    if (!fullName.trim() || cleanDigits.length !== 10) {
      setError("Please enter your full name and 10-digit WhatsApp number.");
      return;
    }

    if (bookedFor === "other") {
      const occDigits = occupantPhone.replace(/\D/g, "");
      if (!occupantName.trim() || occDigits.length !== 10) {
        setError("Please enter the staying guest's full name and 10-digit mobile.");
        return;
      }
    }

    setSubmitting(true);
    setError(null);

    const deal = getRoomDeal(selectedRoom);

    try {
      const res = await fetch("/api/bookings/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotel_id: hotel.id,
          room_type_id: selectedRoom.id,
          full_name: fullName.trim(),
          phone: cleanDigits,
          agreed_rate: getActiveRate(selectedRoom),
          channel: "qr_desk",
          stay_type: stayType,
          booked_for: bookedFor,
          occupant_name: bookedFor === "other" ? occupantName.trim() : null,
          occupant_phone: bookedFor === "other" ? occupantPhone.replace(/\D/g, "") : null,
          is_last_minute_deal: deal.active,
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
        stay_type: stayType,
        kyc_verified: data.kyc_verified,
      });
      setSelectedRoom(null);
    } catch {
      setError("Network error while creating booking. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#111111] pb-20">
      {/* Top Sticky Concierge Header */}
      <header className="sticky top-0 z-20 backdrop-blur-xl bg-[#FAF7F0]/92 border-b border-[#E8E0D0]">
        <div className="max-w-xl mx-auto px-4 py-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Link
                href="/"
                className="text-[11px] font-extrabold uppercase tracking-widest text-[#9A6B00]"
              >
                EZO Rooms · Direct Desk
              </Link>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                <h1 className="text-2xl font-black tracking-tight leading-tight">
                  {hotel.name}
                </h1>
                {(hotel.show_google_rating ?? true) && hotel.google_rating && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF6D6] px-2.5 py-0.5 text-xs font-extrabold text-[#111111]">
                    <Star className="w-3.5 h-3.5 fill-[#FFC107] text-[#FFC107]" />
                    {Number(hotel.google_rating).toFixed(1)}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5E5A52] flex items-center gap-1 mt-1">
                <MapPin className="w-3.5 h-3.5 text-[#D99B00] shrink-0" />
                {hotel.city} · {hotel.address}
              </p>
            </div>
          </div>

          {hotel.ai_phone_number && (
            <a
              href={`tel:${hotel.ai_phone_number}`}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#111111] text-white font-bold py-3 px-4 text-xs sm:text-sm hover:bg-neutral-800 transition"
            >
              <PhoneCall className="w-4 h-4 text-[#FFC107]" />
              <span>Call AI Desk to Negotiate</span>
              <span className="text-[#FFC107] font-extrabold">
                {hotel.ai_phone_number}
              </span>
            </a>
          )}
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 pt-6 space-y-5">
        {bookingResult ? (
          <div className="rounded-4xl bg-white border-2 border-[#FFC107] p-6 sm:p-8 space-y-6 shadow-crew-float">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC107] text-[#111111] px-3 py-1 text-xs font-black">
                <CheckCircle2 className="w-3.5 h-3.5" />
                ROOM LOCKED
              </span>
              {bookingResult.kyc_verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-1 text-[11px] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  One-Time KYC Attached
                </span>
              )}
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#8A8478]">
                Booking Code
              </p>
              <p className="text-4xl sm:text-5xl font-black tracking-tight text-[#111111] mt-1">
                {bookingResult.booking_code}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8478]">
                  Assigned Room
                </p>
                <p className="text-2xl font-black text-[#111111] mt-1 flex items-center gap-1.5">
                  <KeyRound className="w-5 h-5 text-[#D99B00]" />
                  {bookingResult.room_number}
                </p>
                {bookingResult.floor_label && (
                  <p className="text-[11px] text-[#5E5A52] mt-0.5">
                    {bookingResult.floor_label}
                  </p>
                )}
              </div>

              <div className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8478]">
                  Locked Rate
                </p>
                <p className="text-2xl font-black text-[#111111] mt-1">
                  {formatINR(bookingResult.final_rate)}
                </p>
                <p className="text-[11px] text-[#9A6B00] font-bold mt-0.5">
                  {bookingResult.room_type_name}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href={`/booking/${bookingResult.booking_code}`}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFC107] text-[#111111] font-extrabold py-3.5 px-5 text-sm hover:bg-[#F5B400] shadow-ezo-glow transition"
              >
                {bookingResult.kyc_verified
                  ? "Open Pass & Pay UPI"
                  : "Pay UPI & Verify ID Once"}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => setBookingResult(null)}
                className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] text-[#111111] font-bold py-3.5 px-4 text-sm"
              >
                Book Another
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* After-8 PM Last-Minute Deal Banner */}
            {hotel.last_minute_deals_enabled && stayType === "overnight" && (
              <div className="rounded-3xl bg-[#111111] text-white p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-2xl bg-[#FFC107] text-[#111111] flex items-center justify-center shrink-0">
                    <Flame className="w-5 h-5 fill-current" />
                  </span>
                  <div className="text-xs">
                    <p className="font-extrabold text-[#FFC107]">
                      After-8 PM Last-Minute Deals Active
                    </p>
                    <p className="text-[#BDB7AC]">
                      Prices step down hourly based on occupancy · {recentViews}{" "}
                      viewing now
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewAfter8Pm((v) => !v)}
                  className="rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[10px] font-bold text-[#FFC107] whitespace-nowrap"
                >
                  {previewAfter8Pm ? "Preview ON" : "Preview 8 PM+"}
                </button>
              </div>
            )}

            {/* 3h / 6h / 12h / 24h Stay Selector */}
            {(has3 || has6 || has12) && (
              <div className="rounded-2xl bg-white border border-[#E8E0D0] p-1.5 grid grid-cols-4 gap-1 shadow-crew-card">
                {(
                  [
                    { id: "overnight" as const, label: "24 Hrs", enabled: true, icon: Moon },
                    { id: "hourly_12hr" as const, label: "12 Hrs", enabled: has12, icon: Clock },
                    { id: "hourly_6hr" as const, label: "6 Hrs", enabled: has6, icon: Clock },
                    { id: "hourly_3hr" as const, label: "3 Hrs", enabled: has3, icon: Clock },
                  ]
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = stayType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!opt.enabled}
                      onClick={() => setStayType(opt.id)}
                      className={`rounded-xl py-2.5 px-2 text-xs font-extrabold inline-flex items-center justify-center gap-1 transition disabled:opacity-35 ${
                        active
                          ? "bg-[#FFC107] text-[#111111] shadow-sm"
                          : "text-[#5E5A52] hover:text-[#111111]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Room Cards */}
            <div className="space-y-4">
              {roomTypes.map((rt) => {
                const isAvailable = rt.available_count > 0;
                const deal = getRoomDeal(rt);
                const activeRate = getActiveRate(rt);

                return (
                  <div
                    key={rt.id}
                    className={`rounded-3xl bg-white border p-5 space-y-4 transition shadow-crew-card ${
                      isAvailable
                        ? "border-[#E8E0D0] hover:border-[#FFC107]"
                        : "border-[#E8E0D0] opacity-60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-lg font-black text-[#111111]">
                            {rt.name}
                          </h3>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                              isAvailable
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-red-50 text-red-600"
                            }`}
                          >
                            {isAvailable ? `${rt.available_count} available` : "Sold out"}
                          </span>
                        </div>
                        {rt.description && (
                          <p className="text-xs text-[#5E5A52]">{rt.description}</p>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        {stayType === "overnight" && Number(rt.rack_rate) > activeRate && (
                          <p className="text-xs text-[#8A8478] line-through">
                            {formatINR(rt.rack_rate)}
                          </p>
                        )}
                        <p className="text-2xl font-black text-[#111111] leading-none mt-0.5">
                          {formatINR(activeRate)}
                        </p>
                        <p className="text-[10px] font-bold text-[#5E5A52] mt-1">
                          {getStayLabel()}
                        </p>
                      </div>
                    </div>

                    {deal.active && (
                      <div className="rounded-2xl bg-[#FFF6D6] border border-[#FFC107]/50 px-3.5 py-2 flex items-center justify-between text-[11px] font-bold text-[#8A5F00]">
                        <span className="inline-flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-[#D99B00]" />
                          {deal.demandLabel}
                        </span>
                        <span>
                          {deal.surgePercent > 0
                            ? `Surge +${deal.surgePercent}%`
                            : `-${deal.dropPercent}% Tonight`}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-[#FAF7F0] border border-[#E8E0D0] text-[#5E5A52] px-2.5 py-1 rounded-full">
                        <Users className="w-3 h-3 text-[#D99B00]" />
                        Up to {rt.max_guests} guests
                      </span>
                      {(rt.amenities || []).slice(0, 4).map((amenity) => (
                        <span
                          key={amenity}
                          className="text-[11px] font-semibold bg-[#FAF7F0] border border-[#E8E0D0] text-[#5E5A52] px-2.5 py-1 rounded-full"
                        >
                          {amenity}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[#F2ECE0]">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#9A6B00]">
                        <Sparkles className="w-3.5 h-3.5" />
                        Direct · Zero OTA Fee
                      </span>
                      <button
                        type="button"
                        disabled={!isAvailable}
                        onClick={() => {
                          setError(null);
                          setSelectedRoom(rt);
                        }}
                        className={`rounded-2xl px-5 py-2.5 text-sm font-extrabold transition ${
                          isAvailable
                            ? "bg-[#FFC107] text-[#111111] hover:bg-[#F5B400] shadow-ezo-glow"
                            : "bg-[#F2ECE0] text-[#8A8478] cursor-not-allowed"
                        }`}
                      >
                        {isAvailable ? "Lock Room" : "Unavailable"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>

      {/* Concierge Booking Bottom Sheet (Book for Me / Others + One-Time KYC) */}
      {selectedRoom && (
        <div className="fixed inset-0 z-50 bg-[#111111]/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-4xl sm:rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-4 shadow-crew-float">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#9A6B00]">
                  Instant Lock · {getStayLabel()}
                </p>
                <h3 className="text-xl font-black text-[#111111] mt-0.5">
                  {selectedRoom.name}
                </h3>
                <p className="text-xs text-[#5E5A52] mt-0.5">
                  Total:{" "}
                  <strong className="text-[#111111]">
                    {formatINR(getActiveRate(selectedRoom))}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoom(null)}
                className="p-2 rounded-full bg-[#FAF7F0] border border-[#E8E0D0] text-[#5E5A52]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Book for Me vs Book for Others */}
            <div className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-1 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setBookedFor("self")}
                className={`rounded-xl py-2 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                  bookedFor === "self"
                    ? "bg-[#111111] text-white"
                    : "text-[#5E5A52]"
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                Book for Me
              </button>
              <button
                type="button"
                onClick={() => setBookedFor("other")}
                className={`rounded-xl py-2 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                  bookedFor === "other"
                    ? "bg-[#111111] text-white"
                    : "text-[#5E5A52]"
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Book for Others
              </button>
            </div>

            <form onSubmit={handleBook} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5E5A52] mb-1">
                  Your 10-Digit WhatsApp Mobile
                </label>
                <div className="flex items-center rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] focus-within:border-[#FFC107] overflow-hidden">
                  <span className="px-3.5 py-3 text-sm font-extrabold text-[#111111] border-r border-[#E8E0D0]">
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
                    className="w-full bg-transparent px-3.5 py-3 text-sm text-[#111111] focus:outline-none"
                  />
                </div>
                {kycRecognized.verified && bookedFor === "self" && (
                  <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    One-Time KYC Verified — Zero ID Upload Needed
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5E5A52] mb-1">
                  Your Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm text-[#111111] focus:outline-none focus:border-[#FFC107]"
                />
              </div>

              {bookedFor === "other" && (
                <div className="rounded-2xl bg-[#FFF6D6]/60 border border-[#FFC107]/50 p-3.5 space-y-2.5">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#8A5F00]">
                    Staying Guest Details
                  </p>
                  <input
                    type="text"
                    required
                    value={occupantName}
                    onChange={(e) => setOccupantName(e.target.value)}
                    placeholder="Guest Full Name"
                    className="w-full rounded-xl bg-white border border-[#E8E0D0] px-3.5 py-2.5 text-sm text-[#111111] focus:outline-none focus:border-[#FFC107]"
                  />
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={occupantPhone}
                    onChange={(e) =>
                      setOccupantPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    placeholder="Guest 10-Digit Mobile"
                    className="w-full rounded-xl bg-white border border-[#E8E0D0] px-3.5 py-2.5 text-sm text-[#111111] focus:outline-none focus:border-[#FFC107]"
                  />
                </div>
              )}

              {error && (
                <div className="rounded-2xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 font-semibold">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFC107] text-[#111111] font-extrabold py-3.5 px-5 text-sm hover:bg-[#F5B400] disabled:opacity-60 shadow-ezo-glow transition"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Locking Room...
                  </>
                ) : (
                  <>
                    Confirm & Get Pass ({formatINR(getActiveRate(selectedRoom))})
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
