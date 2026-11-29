"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  KeyRound,
  Printer,
  PhoneCall,
  IndianRupee,
  CalendarCheck2,
  Clock,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Loader2,
  Radio,
  BedDouble,
  SlidersHorizontal,
  Shield,
  Plus,
  X,
  LogOut,
  XCircle,
  Sparkles,
  Share2,
  Flame,
  Star,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { formatINR, getSupabaseClient } from "@/lib/supabase";
import type { Booking, CallLog, Hotel, Room, RoomType } from "@/lib/types";

type DashboardTab = "queue" | "rooms" | "pricing" | "qr" | "calls";

const ROOM_STATUS_BADGE: Record<Room["status"], string> = {
  available: "bg-emerald-50 text-emerald-700 border-emerald-200",
  reserved: "bg-[#FFF6D6] text-[#8A5F00] border-[#FFC107]",
  occupied: "bg-sky-50 text-sky-700 border-sky-200",
  dirty: "bg-amber-50 text-amber-800 border-amber-200",
  maintenance: "bg-red-50 text-red-700 border-red-200",
};

export default function DashboardClient({
  initialHotel,
  initialBookings,
  initialRooms,
  initialRoomTypes,
  initialCallLogs,
}: {
  initialHotel: Hotel;
  initialBookings: Booking[];
  initialRooms: Room[];
  initialRoomTypes: RoomType[];
  initialCallLogs: CallLog[];
}) {
  const [hotel, setHotel] = useState<Hotel>(initialHotel);
  const [bookings, setBookings] = useState<Booking[]>(initialBookings);
  const [rooms, setRooms] = useState<Room[]>(initialRooms);
  const [roomTypes, setRoomTypes] = useState<RoomType[]>(initialRoomTypes);
  const [callLogs, setCallLogs] = useState<CallLog[]>(initialCallLogs);

  const [activeTab, setActiveTab] = useState<DashboardTab>("queue");
  const [staffMode, setStaffMode] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [origin, setOrigin] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const [walkinOpen, setWalkinOpen] = useState(false);
  const [walkinName, setWalkinName] = useState("");
  const [walkinPhone, setWalkinPhone] = useState("");
  const [walkinRoomTypeId, setWalkinRoomTypeId] = useState(
    initialRoomTypes[0]?.id || ""
  );
  const [walkinRate, setWalkinRate] = useState(
    initialRoomTypes[0] ? String(initialRoomTypes[0].target_rate) : ""
  );
  const [walkinSubmitting, setWalkinSubmitting] = useState(false);
  const [walkinError, setWalkinError] = useState<string | null>(null);

  const [strictness, setStrictness] = useState<Hotel["negotiation_strictness"]>(
    initialHotel.negotiation_strictness
  );
  const [editableRates, setEditableRates] = useState<RoomType[]>(initialRoomTypes);
  const [savingPricing, setSavingPricing] = useState(false);
  const [pricingMsg, setPricingMsg] = useState<string | null>(null);

  const [outcomeFilter, setOutcomeFilter] = useState<string>("all");
  const [simulatingCall, setSimulatingCall] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function refreshDashboard() {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/dashboard/${hotel.id}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setHotel(data.hotel);
        setBookings(data.bookings ?? []);
        setRooms(data.rooms ?? []);
        setRoomTypes(data.room_types ?? []);
        setEditableRates(data.room_types ?? []);
        setStrictness(data.hotel.negotiation_strictness);
        setCallLogs(data.call_logs ?? []);
      }
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof getSupabaseClient>["channel"]> | null =
      null;
    try {
      const supabase = getSupabaseClient();
      channel = supabase
        .channel(`bookings-hotel-${hotel.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "bookings",
            filter: `hotel_id=eq.${hotel.id}`,
          },
          () => {
            refreshDashboard();
          }
        )
        .subscribe((status) => {
          setRealtimeConnected(status === "SUBSCRIBED");
        });
    } catch {
      // ignore
    }

    return () => {
      if (channel) {
        try {
          getSupabaseClient().removeChannel(channel);
        } catch {
          // ignore
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotel.id]);

  async function toggleHotelFlag(
    field: "last_minute_deals_enabled" | "show_google_rating" | "hourly_stays_enabled",
    nextVal: boolean
  ) {
    const res = await fetch("/api/hotels/deals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hotel_id: hotel.id, [field]: nextVal }),
    });
    if (res.ok) {
      setHotel((prev) => ({ ...prev, [field]: nextVal }));
      showToast("Hotel setting updated live.");
    }
  }

  async function handleKeyHandover(bookingId: string) {
    setBusyId(bookingId);
    try {
      const res = await fetch("/api/bookings/handover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking_id: bookingId }),
      });
      if (res.ok) {
        await refreshDashboard();
        showToast("Key handed over & guest checked in.");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleBookingAction(
    bookingId: string,
    action: "check_out" | "cancel"
  ) {
    setBusyId(bookingId);
    try {
      const res = await fetch("/api/bookings/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking_id: bookingId, action }),
      });
      if (res.ok) {
        await refreshDashboard();
        showToast(
          action === "check_out"
            ? "Checked out. Room marked dirty for housekeeping."
            : "Booking cancelled. Room returned to available inventory."
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleRoomStatusChange(roomId: string, status: Room["status"]) {
    setBusyId(roomId);
    try {
      const res = await fetch("/api/rooms/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room_id: roomId, status }),
      });
      if (res.ok) {
        await refreshDashboard();
        showToast(`Room marked ${status}.`);
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleStaffWalkin(e: React.FormEvent) {
    e.preventDefault();
    setWalkinSubmitting(true);
    setWalkinError(null);
    try {
      const res = await fetch("/api/bookings/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotel_id: hotel.id,
          room_type_id: walkinRoomTypeId,
          full_name: walkinName.trim(),
          phone: walkinPhone.replace(/\D/g, ""),
          agreed_rate: Number(walkinRate),
          channel: "staff_assisted",
          stay_type: "overnight",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWalkinError(data.error || "Could not register walk-in.");
        setWalkinSubmitting(false);
        return;
      }
      setWalkinOpen(false);
      setWalkinName("");
      setWalkinPhone("");
      await refreshDashboard();
      showToast(`Walk-in booked: ${data.booking_code} (Room ${data.room_number})`);
    } catch {
      setWalkinError("Network error creating walk-in booking.");
    } finally {
      setWalkinSubmitting(false);
    }
  }

  async function handleSavePricing(e: React.FormEvent) {
    e.preventDefault();
    setSavingPricing(true);
    setPricingMsg(null);
    try {
      const res = await fetch("/api/hotels/pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotel_id: hotel.id,
          negotiation_strictness: strictness,
          room_types: editableRates,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPricingMsg(data.error || "Failed to save pricing.");
      } else {
        await refreshDashboard();
        setPricingMsg("Pricing rules & AI strictness updated live.");
      }
    } catch {
      setPricingMsg("Network error saving pricing.");
    } finally {
      setSavingPricing(false);
    }
  }

  async function handleSimulateAiCall() {
    setSimulatingCall(true);
    try {
      const sampleRate = roomTypes[0]?.target_rate ?? 2299;
      await fetch("/api/voice/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotel_id: hotel.id,
          caller_phone: "+919848012345",
          duration_seconds: 94,
          outcome: "booked",
          lowest_quoted_rate: sampleRate,
          transcript: `Caller: Namaskaram, room unda ivvala night ki?\nEZO AI: Namaskaram! Welcome to ${hotel.name}. Yes, Deluxe AC room is available at ₹${sampleRate} direct walk-in rate. Shall I lock it?\nCaller: Ok book cheyandi.\nEZO AI: Confirmed! Your digital pass is ready.`,
        }),
      });
      await refreshDashboard();
      showToast("Simulated AI voice call logged & minutes metered.");
    } finally {
      setSimulatingCall(false);
    }
  }

  const metrics = useMemo(() => {
    const activeBookings = bookings.filter((b) => b.booking_status !== "cancelled");
    const revenue = activeBookings.reduce(
      (sum, b) => sum + Number(b.final_rate || 0),
      0
    );
    const availableRooms = rooms.filter((r) => r.status === "available").length;
    const minutesPct = Math.min(
      100,
      Math.round(
        (Number(hotel.used_minutes || 0) /
          Math.max(1, Number(hotel.included_minutes || 1000))) *
          100
      )
    );
    return {
      revenue,
      totalBookings: activeBookings.length,
      availableRooms,
      totalRooms: rooms.length,
      minutesPct,
    };
  }, [bookings, rooms, hotel]);

  const filteredCallLogs = useMemo(() => {
    if (outcomeFilter === "all") return callLogs;
    return callLogs.filter((l) => l.outcome === outcomeFilter);
  }, [callLogs, outcomeFilter]);

  const qrUrl = `${origin || "https://ezo-ai-platform.vercel.app"}/h/${hotel.slug}`;
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Book directly at ${hotel.name} (${hotel.city}) with zero commission: ${qrUrl}`
  )}`;

  const roomTypeMap = useMemo(() => {
    const m = new Map<string, RoomType>();
    roomTypes.forEach((rt) => m.set(rt.id, rt));
    return m;
  }, [roomTypes]);

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#111111] pb-20">
      <header className="no-print sticky top-0 z-20 backdrop-blur-xl bg-[#FAF7F0]/92 border-b border-[#E8E0D0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-9 h-9 rounded-2xl bg-[#FFC107] text-[#111111] font-black text-sm flex items-center justify-center shadow-ezo-glow"
            >
              EZ
            </Link>
            <div>
              <h1 className="text-base sm:text-lg font-black leading-tight">
                {hotel.name}
              </h1>
              <p className="text-[11px] font-semibold text-[#5E5A52]">
                EZO AI Command Center · {hotel.city} ·{" "}
                <span className="uppercase text-[#9A6B00]">
                  {hotel.subscription_plan}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !staffMode;
                setStaffMode(next);
                if (next && activeTab === "pricing") setActiveTab("queue");
                showToast(
                  next
                    ? "Front-Desk Staff Mode active (pricing locked)."
                    : "Owner Mode active (full access)."
                );
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold border transition ${
                staffMode
                  ? "bg-[#FFF6D6] text-[#8A5F00] border-[#FFC107]"
                  : "bg-white text-[#111111] border-[#E8E0D0] hover:border-[#111111]"
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-[#D99B00]" />
              <span className="hidden sm:inline">
                {staffMode ? "Staff Lock ON" : "Owner Mode"}
              </span>
            </button>

            <span
              className={`hidden md:inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border ${
                realtimeConnected
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-white text-[#5E5A52] border-[#E8E0D0]"
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              {realtimeConnected ? "Realtime Live" : "Syncing"}
            </span>

            <button
              type="button"
              onClick={refreshDashboard}
              disabled={refreshing}
              className="inline-flex items-center rounded-full bg-white border border-[#E8E0D0] p-2 text-[#111111]"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>

            <Link
              href={`/h/${hotel.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] text-white font-extrabold px-4 py-2 text-xs hover:bg-neutral-800 transition"
            >
              QR Page
              <ExternalLink className="w-3.5 h-3.5 text-[#FFC107]" />
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {toast && (
          <div className="no-print rounded-2xl bg-[#111111] text-white px-4 py-3 text-xs font-extrabold flex items-center justify-between shadow-crew-float">
            <span className="text-[#FFC107]">{toast}</span>
            <button type="button" onClick={() => setToast(null)}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <section className="no-print grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-3xl bg-white border border-[#E8E0D0] p-5 shadow-crew-card">
            <div className="flex items-center justify-between text-[#5E5A52] text-[11px] font-bold uppercase">
              <span>Direct Revenue</span>
              <IndianRupee className="w-4 h-4 text-[#D99B00]" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-[#111111] mt-2">
              {formatINR(metrics.revenue)}
            </p>
            <p className="text-[11px] text-emerald-700 font-semibold mt-1">
              0% OTA commission lost
            </p>
          </div>

          <div className="rounded-3xl bg-white border border-[#E8E0D0] p-5 shadow-crew-card">
            <div className="flex items-center justify-between text-[#5E5A52] text-[11px] font-bold uppercase">
              <span>Bookings</span>
              <CalendarCheck2 className="w-4 h-4 text-[#D99B00]" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-[#111111] mt-2">
              {metrics.totalBookings}
            </p>
            <p className="text-[11px] text-[#5E5A52] mt-1">
              QR + App + AI Voice
            </p>
          </div>

          <div className="rounded-3xl bg-white border border-[#E8E0D0] p-5 shadow-crew-card">
            <div className="flex items-center justify-between text-[#5E5A52] text-[11px] font-bold uppercase">
              <span>Live Rooms</span>
              <BedDouble className="w-4 h-4 text-[#D99B00]" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-[#111111] mt-2">
              {metrics.availableRooms}
              <span className="text-base text-[#8A8478] font-bold">
                /{metrics.totalRooms}
              </span>
            </p>
            <p className="text-[11px] text-[#5E5A52] mt-1">Available now</p>
          </div>

          <div className="rounded-3xl bg-white border border-[#E8E0D0] p-5 shadow-crew-card">
            <div className="flex items-center justify-between text-[#5E5A52] text-[11px] font-bold uppercase">
              <span>AI Minutes</span>
              <Clock className="w-4 h-4 text-[#D99B00]" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-[#111111] mt-2">
              {Number(hotel.used_minutes || 0).toFixed(1)}
              <span className="text-sm text-[#8A8478] font-bold">
                /{hotel.included_minutes}
              </span>
            </p>
            <div className="w-full h-1.5 rounded-full bg-[#F2ECE0] mt-2 overflow-hidden">
              <div
                className="h-full bg-[#FFC107] rounded-full"
                style={{ width: `${metrics.minutesPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Tabs */}
        <nav className="no-print flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              { id: "queue", label: "Key Handover Queue", icon: KeyRound },
              { id: "rooms", label: "Rooms & Housekeeping", icon: BedDouble },
              ...(!staffMode
                ? [
                    {
                      id: "pricing" as const,
                      label: "Pricing, Deals & Controls",
                      icon: SlidersHorizontal,
                    },
                  ]
                : []),
              { id: "qr", label: "QR Standee", icon: Printer },
              { id: "calls", label: "AI Call Logs", icon: PhoneCall },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-extrabold whitespace-nowrap transition border ${
                  active
                    ? "bg-[#111111] text-white border-[#111111]"
                    : "bg-white text-[#5E5A52] border-[#E8E0D0] hover:border-[#111111]"
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? "text-[#FFC107]" : ""}`} />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* TAB 1: Live Key Handover Queue */}
        {activeTab === "queue" && (
          <section className="no-print rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-4 shadow-crew-card">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black">
                  Live Front-Desk Key Handover Queue
                </h2>
                <p className="text-xs text-[#5E5A52]">
                  Incoming QR, App, AI Voice, and Walk-In bookings stream here in
                  real time.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setWalkinError(null);
                  setWalkinOpen(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#FFC107] text-[#111111] font-extrabold px-4 py-2.5 text-xs hover:bg-[#F5B400] shadow-ezo-glow transition"
              >
                <Plus className="w-4 h-4" />
                Register Walk-In
              </button>
            </div>

            {bookings.length === 0 ? (
              <div className="rounded-3xl bg-[#FAF7F0] border border-[#E8E0D0] p-8 text-center text-sm text-[#5E5A52]">
                No bookings yet. Open{" "}
                <Link
                  href={`/h/${hotel.slug}`}
                  className="text-[#111111] font-extrabold underline"
                >
                  /h/{hotel.slug}
                </Link>{" "}
                to create a test booking.
              </div>
            ) : (
              <div className="space-y-3">
                {bookings.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-3xl bg-[#FAF7F0] border border-[#E8E0D0] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/booking/${b.booking_code}`}
                          target="_blank"
                          className="text-sm font-black text-[#111111] hover:underline"
                        >
                          {b.booking_code}
                        </Link>
                        <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-white border border-[#E8E0D0] text-[#5E5A52]">
                          {b.channel.replace("_", " ")}
                        </span>
                        {b.is_last_minute_deal && (
                          <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#FFF6D6] text-[#8A5F00]">
                            8 PM+ Deal
                          </span>
                        )}
                        <span
                          className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                            b.payment_status === "paid"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {b.payment_status}
                        </span>
                        {b.rooms?.room_number && (
                          <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#FFC107] text-[#111111]">
                            Room {b.rooms.room_number}
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-bold text-[#111111]">
                        {b.guests?.full_name || "Guest"}{" "}
                        <span className="text-xs font-normal text-[#5E5A52]">
                          · {b.guests?.phone}
                        </span>
                      </p>

                      {b.booked_for === "other" && b.occupant_name && (
                        <p className="inline-flex items-center gap-1 text-xs font-bold text-[#8A5F00] bg-[#FFF6D6] px-2.5 py-1 rounded-full">
                          <UserPlus className="w-3.5 h-3.5" />
                          Staying Guest: {b.occupant_name} ({b.occupant_phone})
                        </p>
                      )}

                      <p className="text-xs text-[#5E5A52] flex items-center gap-2 flex-wrap">
                        <span>
                          {b.room_types?.name || "Room"} ({b.stay_type}) ·{" "}
                          <strong className="text-[#111111]">
                            {formatINR(b.final_rate)}
                          </strong>
                        </span>
                        {b.guests?.kyc_verified || b.guests?.id_document_url ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            One-Time KYC Verified
                          </span>
                        ) : (
                          <span className="text-amber-700 font-semibold">
                            · Verify Physical ID
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      {b.booking_status === "cancelled" ? (
                        <span className="rounded-full bg-red-50 border border-red-200 text-red-700 font-bold px-3.5 py-2 text-xs">
                          Cancelled
                        </span>
                      ) : b.booking_status === "checked_out" ? (
                        <span className="rounded-full bg-white border border-[#E8E0D0] text-[#5E5A52] font-bold px-3.5 py-2 text-xs">
                          Checked Out
                        </span>
                      ) : b.key_handed_over ? (
                        <>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold px-3.5 py-2 text-xs">
                            <CheckCircle2 className="w-4 h-4" />
                            Checked In
                          </span>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => handleBookingAction(b.id, "check_out")}
                            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E8E0D0] hover:border-[#111111] text-[#111111] font-bold px-3.5 py-2 text-xs"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            Check Out
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => handleKeyHandover(b.id)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC107] text-[#111111] font-extrabold px-4 py-2.5 text-xs hover:bg-[#F5B400] shadow-ezo-glow transition"
                          >
                            {busyId === b.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <KeyRound className="w-4 h-4" />
                            )}
                            Verify ID & Hand Over Key
                          </button>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => handleBookingAction(b.id, "cancel")}
                            className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E8E0D0] hover:border-red-400 text-red-600 font-bold px-3 py-2.5 text-xs"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: Live Room Grid & Housekeeping */}
        {activeTab === "rooms" && (
          <section className="no-print rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-5 shadow-crew-card">
            <div>
              <h2 className="text-lg font-black">
                Live Room Grid & Housekeeping Board
              </h2>
              <p className="text-xs text-[#5E5A52]">
                1-tap housekeeping updates sync live with EZO Rooms & AI Voice.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {rooms.map((room) => {
                const rt = roomTypeMap.get(room.room_type_id);
                return (
                  <div
                    key={room.id}
                    className="rounded-3xl bg-[#FAF7F0] border border-[#E8E0D0] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xl font-black">Room {room.room_number}</p>
                        <p className="text-xs text-[#5E5A52]">
                          {rt?.name || "Room"} · {room.floor_label}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-extrabold uppercase px-2.5 py-1 rounded-full border ${
                          ROOM_STATUS_BADGE[room.status]
                        }`}
                      >
                        {room.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#E8E0D0]">
                      {(
                        ["available", "dirty", "maintenance"] as Room["status"][]
                      ).map((targetStatus) => (
                        <button
                          key={targetStatus}
                          type="button"
                          disabled={busyId === room.id || room.status === targetStatus}
                          onClick={() =>
                            handleRoomStatusChange(room.id, targetStatus)
                          }
                          className={`rounded-full px-3 py-1.5 text-[11px] font-bold capitalize border transition ${
                            room.status === targetStatus
                              ? "bg-[#111111] text-white border-[#111111]"
                              : "bg-white text-[#5E5A52] border-[#E8E0D0] hover:border-[#111111]"
                          }`}
                        >
                          {targetStatus === "available"
                            ? "Clean & Ready"
                            : targetStatus}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 3: Owner Pricing, After-8 PM Deals & Visibility Controls */}
        {activeTab === "pricing" && !staffMode && (
          <section className="no-print space-y-5">
            {/* Live Feature Toggles */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() =>
                  toggleHotelFlag(
                    "last_minute_deals_enabled",
                    !(hotel.last_minute_deals_enabled ?? false)
                  )
                }
                className={`rounded-3xl p-5 border-2 text-left transition ${
                  hotel.last_minute_deals_enabled
                    ? "bg-[#111111] text-white border-[#111111]"
                    : "bg-white text-[#111111] border-[#E8E0D0]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Flame className="w-5 h-5 text-[#FFC107]" />
                  <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#FFC107] text-[#111111]">
                    {hotel.last_minute_deals_enabled ? "ACTIVE" : "OFF"}
                  </span>
                </div>
                <p className="text-sm font-black mt-3">
                  After-8 PM Last-Minute Deals
                </p>
                <p className="text-[11px] opacity-75 mt-1">
                  Drops price every hour by vacancy; surges slightly when traffic
                  spikes.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  toggleHotelFlag(
                    "show_google_rating",
                    !(hotel.show_google_rating ?? true)
                  )
                }
                className="rounded-3xl bg-white border border-[#E8E0D0] p-5 text-left shadow-crew-card"
              >
                <div className="flex items-center justify-between">
                  <Star className="w-5 h-5 fill-[#FFC107] text-[#FFC107]" />
                  <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#FAF7F0] border border-[#E8E0D0]">
                    {hotel.show_google_rating ?? true ? "VISIBLE" : "HIDDEN"}
                  </span>
                </div>
                <p className="text-sm font-black mt-3">Google Rating Badge</p>
                <p className="text-[11px] text-[#5E5A52] mt-1">
                  Hide or show your Google rating on EZO Rooms.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  toggleHotelFlag(
                    "hourly_stays_enabled",
                    !(hotel.hourly_stays_enabled ?? true)
                  )
                }
                className="rounded-3xl bg-white border border-[#E8E0D0] p-5 text-left shadow-crew-card"
              >
                <div className="flex items-center justify-between">
                  <Clock className="w-5 h-5 text-[#D99B00]" />
                  <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#FAF7F0] border border-[#E8E0D0]">
                    {hotel.hourly_stays_enabled ?? true ? "ENABLED" : "24H ONLY"}
                  </span>
                </div>
                <p className="text-sm font-black mt-3">
                  Hourly Stays (3 / 6 / 12 hr)
                </p>
                <p className="text-[11px] text-[#5E5A52] mt-1">
                  Let guests book short-stay slots alongside 24-hr stays.
                </p>
              </button>
            </div>

            <form
              onSubmit={handleSavePricing}
              className="rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-5 shadow-crew-card"
            >
              <div>
                <h2 className="text-lg font-black">
                  3-Tier Dynamic Pricing & AI Strictness
                </h2>
                <p className="text-xs text-[#5E5A52]">
                  Floor rate acts as an unbreakable minimum for both AI Voice
                  negotiation and After-8 PM Deals.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 max-w-md">
                {(["firm", "balanced", "flexible"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setStrictness(mode)}
                    className={`rounded-full py-2 px-3 text-xs font-extrabold uppercase border transition ${
                      strictness === mode
                        ? "bg-[#111111] text-white border-[#111111]"
                        : "bg-[#FAF7F0] text-[#5E5A52] border-[#E8E0D0]"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <div className="space-y-4">
                {editableRates.map((rt, idx) => (
                  <div
                    key={rt.id}
                    className="rounded-3xl bg-[#FAF7F0] border border-[#E8E0D0] p-4 space-y-3"
                  >
                    <p className="text-sm font-black">{rt.name}</p>
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                      {(
                        [
                          { key: "rack_rate", label: "24h Rack" },
                          { key: "target_rate", label: "24h Target" },
                          { key: "floor_rate", label: "Floor Min" },
                          { key: "hourly_3hr_rate", label: "3-Hr" },
                          { key: "hourly_6hr_rate", label: "6-Hr" },
                          { key: "hourly_12hr_rate", label: "12-Hr" },
                        ] as const
                      ).map((field) => (
                        <div key={field.key}>
                          <label className="block text-[10px] font-bold uppercase text-[#5E5A52] mb-1">
                            {field.label}
                          </label>
                          <input
                            type="number"
                            value={rt[field.key] ?? ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditableRates((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        [field.key]: val === "" ? null : Number(val),
                                      }
                                    : item
                                )
                              );
                            }}
                            className="w-full rounded-xl bg-white border border-[#E8E0D0] px-3 py-2 text-sm font-bold text-[#111111]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {pricingMsg && (
                <div className="rounded-2xl bg-[#FFF6D6] border border-[#FFC107] px-4 py-3 text-xs font-extrabold text-[#8A5F00]">
                  {pricingMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={savingPricing}
                className="inline-flex items-center gap-2 rounded-full bg-[#FFC107] hover:bg-[#F5B400] text-[#111111] font-extrabold px-6 py-3 text-sm shadow-ezo-glow"
              >
                {savingPricing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                Save Pricing Rules
              </button>
            </form>
          </section>
        )}

        {/* TAB 4: Printable QR Standee */}
        {activeTab === "qr" && (
          <section className="max-w-md mx-auto">
            <div className="print-only-standee rounded-4xl bg-[#FFC107] text-[#111111] p-7 flex flex-col items-center text-center space-y-5 shadow-crew-float">
              <div className="space-y-1.5">
                <span className="inline-block rounded-full bg-[#111111] text-[#FFC107] px-3.5 py-1 text-[11px] font-black uppercase tracking-widest">
                  EZO Rooms · Direct Desk
                </span>
                <h2 className="text-3xl font-black tracking-tight">{hotel.name}</h2>
                <p className="text-xs font-bold opacity-85">
                  Scan to Lock Live Rooms in 45 Seconds · Zero Commission
                </p>
              </div>

              <div className="bg-white rounded-3xl p-5 shadow-lg border-4 border-[#111111]">
                <QRCodeSVG
                  value={qrUrl}
                  size={210}
                  bgColor="#FFFFFF"
                  fgColor="#111111"
                  level="H"
                />
              </div>

              {hotel.ai_phone_number && (
                <div className="w-full rounded-2xl bg-[#111111] text-white py-3.5 px-4">
                  <p className="text-[10px] uppercase tracking-widest text-[#FFC107] font-bold">
                    24×7 AI Reception & Negotiation Desk
                  </p>
                  <p className="text-xl font-black mt-0.5 flex items-center justify-center gap-1.5">
                    <PhoneCall className="w-4 h-4 text-[#FFC107]" />
                    {hotel.ai_phone_number}
                  </p>
                </div>
              )}

              <div className="no-print w-full flex gap-2.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#111111] text-[#FFC107] font-extrabold py-3.5 px-4 text-xs"
                >
                  <Printer className="w-4 h-4" />
                  Print Standee
                </button>
                <a
                  href={whatsappShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white text-[#111111] font-extrabold py-3.5 px-4 text-xs"
                >
                  <Share2 className="w-4 h-4" />
                  WhatsApp
                </a>
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: AI Call Logs */}
        {activeTab === "calls" && (
          <section className="no-print rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-4 shadow-crew-card">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black">
                  AI Receptionist Call Logs & Transcripts
                </h2>
                <p className="text-xs text-[#5E5A52]">
                  Telugu, Hindi, and English inbound calls handled by EZO AI.
                </p>
              </div>
              <button
                type="button"
                disabled={simulatingCall}
                onClick={handleSimulateAiCall}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F0] border border-[#E8E0D0] hover:border-[#111111] text-[#111111] font-extrabold px-4 py-2 text-xs"
              >
                {simulatingCall ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#D99B00]" />
                )}
                Simulate Test AI Call
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {[
                "all",
                "booked",
                "payment_link_sent",
                "price_rejected",
                "sold_out",
                "inquiry",
              ].map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => setOutcomeFilter(o)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase whitespace-nowrap border ${
                    outcomeFilter === o
                      ? "bg-[#111111] text-white border-[#111111]"
                      : "bg-[#FAF7F0] text-[#5E5A52] border-[#E8E0D0]"
                  }`}
                >
                  {o.replace("_", " ")}
                </button>
              ))}
            </div>

            {filteredCallLogs.length === 0 ? (
              <div className="rounded-3xl bg-[#FAF7F0] border border-[#E8E0D0] p-6 text-center text-xs text-[#5E5A52]">
                No AI voice calls logged for this filter yet.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredCallLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-3xl bg-[#FAF7F0] border border-[#E8E0D0] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black">{log.caller_phone}</span>
                        <span className="text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-[#FFF6D6] text-[#8A5F00]">
                          {log.outcome || "inquiry"}
                        </span>
                      </div>
                      <div className="text-xs text-[#5E5A52] flex items-center gap-3">
                        <span>{log.duration_seconds}s</span>
                        {log.lowest_quoted_rate && (
                          <strong className="text-[#111111]">
                            Lowest: {formatINR(log.lowest_quoted_rate)}
                          </strong>
                        )}
                      </div>
                    </div>
                    {log.transcript && (
                      <p className="text-xs text-[#111111] bg-white border border-[#E8E0D0] rounded-2xl p-3 whitespace-pre-line">
                        {log.transcript}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Walk-In Modal */}
      {walkinOpen && (
        <div className="fixed inset-0 z-50 bg-[#111111]/45 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-4 shadow-crew-float">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black">Register Walk-In Guest</h3>
              <button
                type="button"
                onClick={() => setWalkinOpen(false)}
                className="p-2 rounded-full bg-[#FAF7F0] border border-[#E8E0D0]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleStaffWalkin} className="space-y-3.5">
              <select
                value={walkinRoomTypeId}
                onChange={(e) => {
                  const id = e.target.value;
                  setWalkinRoomTypeId(id);
                  const rt = roomTypeMap.get(id);
                  if (rt) setWalkinRate(String(rt.target_rate));
                }}
                className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-3.5 py-3 text-sm font-bold"
              >
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.name} (Target {formatINR(rt.target_rate)})
                  </option>
                ))}
              </select>

              <input
                type="text"
                required
                value={walkinName}
                onChange={(e) => setWalkinName(e.target.value)}
                placeholder="Guest Full Name"
                className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-3.5 py-3 text-sm"
              />

              <input
                type="tel"
                required
                maxLength={10}
                value={walkinPhone}
                onChange={(e) =>
                  setWalkinPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                }
                placeholder="10-Digit Mobile Number"
                className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-3.5 py-3 text-sm"
              />

              <input
                type="number"
                required
                value={walkinRate}
                onChange={(e) => setWalkinRate(e.target.value)}
                placeholder="Agreed Rate (₹)"
                className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-3.5 py-3 text-sm font-bold"
              />

              {walkinError && (
                <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {walkinError}
                </p>
              )}

              <button
                type="submit"
                disabled={walkinSubmitting}
                className="w-full rounded-2xl bg-[#FFC107] hover:bg-[#F5B400] text-[#111111] font-extrabold py-3.5 text-sm shadow-ezo-glow"
              >
                {walkinSubmitting ? "Booking..." : "Confirm Walk-In Booking"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
