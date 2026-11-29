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
} from "lucide-react";
import { formatINR, getSupabaseClient } from "@/lib/supabase";
import type { Booking, CallLog, Hotel, Room } from "@/lib/types";

export default function DashboardClient({
  initialHotel,
  initialBookings,
  initialRooms,
  initialCallLogs,
}: {
  initialHotel: Hotel;
  initialBookings: Booking[];
  initialRooms: Room[];
  initialCallLogs: CallLog[];
}) {
  const [hotel, setHotel] = useState<Hotel>(initialHotel);
  const [bookings, setBookings] = useState<Booking[]>(initialBookings);
  const [rooms, setRooms] = useState<Room[]>(initialRooms);
  const [callLogs, setCallLogs] = useState<CallLog[]>(initialCallLogs);
  const [handingOverId, setHandingOverId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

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
        setCallLogs(data.call_logs ?? []);
      }
    } finally {
      setRefreshing(false);
    }
  }

  // Subscribe to Supabase Realtime on bookings for this hotel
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
      // Env vars unavailable in static preview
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

  async function handleKeyHandover(bookingId: string) {
    setHandingOverId(bookingId);
    try {
      const res = await fetch("/api/bookings/handover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking_id: bookingId }),
      });

      if (res.ok) {
        await refreshDashboard();
      }
    } finally {
      setHandingOverId(null);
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

  const qrUrl = `${origin || "https://ezo-rooms.vercel.app"}/h/${hotel.slug}`;

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white pb-20">
      {/* Header */}
      <header className="no-print sticky top-0 z-20 backdrop-blur-xl bg-[#0A0A0A]/90 border-b border-[#262626]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-9 h-9 rounded-2xl bg-[#FFC107] text-[#0A0A0A] font-black text-sm flex items-center justify-center"
            >
              EZ
            </Link>
            <div>
              <h1 className="text-base sm:text-lg font-black leading-tight">
                {hotel.name}
              </h1>
              <p className="text-[11px] text-[#A3A3A3]">
                EZO AI Command Center · {hotel.city}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border ${
                realtimeConnected
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-[#141414] text-[#A3A3A3] border-[#262626]"
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              {realtimeConnected ? "Realtime Live" : "Syncing"}
            </span>

            <button
              type="button"
              onClick={refreshDashboard}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141414] border border-[#262626] hover:border-[#FFC107] px-3 py-2 text-xs font-bold text-white transition"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#FFC107] ${
                  refreshing ? "animate-spin" : ""
                }`}
              />
              Refresh
            </button>

            <Link
              href={`/h/${hotel.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFC107] text-[#0A0A0A] font-extrabold px-3.5 py-2 text-xs hover:bg-[#FFB300] transition"
            >
              QR Page
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-8">
        {/* Top KPI Cards */}
        <section className="no-print grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-3xl bg-[#141414] border border-[#262626] p-5">
            <div className="flex items-center justify-between text-[#A3A3A3] text-xs font-bold uppercase">
              <span>Captured Revenue</span>
              <IndianRupee className="w-4 h-4 text-[#FFC107]" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-[#FFC107] mt-2">
              {formatINR(metrics.revenue)}
            </p>
            <p className="text-[11px] text-[#737373] mt-1">
              0% OTA commission lost
            </p>
          </div>

          <div className="rounded-3xl bg-[#141414] border border-[#262626] p-5">
            <div className="flex items-center justify-between text-[#A3A3A3] text-xs font-bold uppercase">
              <span>Direct Bookings</span>
              <CalendarCheck2 className="w-4 h-4 text-[#FFC107]" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-white mt-2">
              {metrics.totalBookings}
            </p>
            <p className="text-[11px] text-[#737373] mt-1">
              QR Desk + AI Voice
            </p>
          </div>

          <div className="rounded-3xl bg-[#141414] border border-[#262626] p-5">
            <div className="flex items-center justify-between text-[#A3A3A3] text-xs font-bold uppercase">
              <span>Live Inventory</span>
              <BedDouble className="w-4 h-4 text-[#FFC107]" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-white mt-2">
              {metrics.availableRooms}
              <span className="text-base text-[#737373] font-bold">
                /{metrics.totalRooms}
              </span>
            </p>
            <p className="text-[11px] text-[#737373] mt-1">Rooms available</p>
          </div>

          <div className="rounded-3xl bg-[#141414] border border-[#262626] p-5">
            <div className="flex items-center justify-between text-[#A3A3A3] text-xs font-bold uppercase">
              <span>AI Minutes Used</span>
              <Clock className="w-4 h-4 text-[#FFC107]" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-white mt-2">
              {Number(hotel.used_minutes || 0).toFixed(1)}
              <span className="text-sm text-[#737373] font-bold">
                /{hotel.included_minutes}
              </span>
            </p>
            <div className="w-full h-1.5 rounded-full bg-[#262626] mt-2 overflow-hidden">
              <div
                className="h-full bg-[#FFC107] rounded-full"
                style={{ width: `${metrics.minutesPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Main 2-Column Workspace: Key Handover Queue + Printable QR Standee */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Live Front-Desk Key Handover Queue */}
          <section className="no-print lg:col-span-2 rounded-3xl bg-[#141414] border border-[#262626] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-[#FFC107]" />
                  Live Front-Desk Key Handover Queue
                </h2>
                <p className="text-xs text-[#A3A3A3]">
                  New AI Voice and QR Desk bookings stream here automatically.
                </p>
              </div>
              <span className="text-xs font-bold text-[#FFC107] bg-[#FFC107]/10 px-3 py-1 rounded-full">
                {bookings.filter((b) => !b.key_handed_over).length} Pending Keys
              </span>
            </div>

            {bookings.length === 0 ? (
              <div className="rounded-2xl bg-[#0A0A0A] border border-[#262626] p-8 text-center text-sm text-[#A3A3A3]">
                No bookings yet. Scan the QR Standee or open{" "}
                <Link
                  href={`/h/${hotel.slug}`}
                  className="text-[#FFC107] font-bold underline"
                >
                  /h/{hotel.slug}
                </Link>{" "}
                to test an instant walk-in booking.
              </div>
            ) : (
              <div className="space-y-3">
                {bookings.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-2xl bg-[#0A0A0A] border border-[#262626] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black text-[#FFC107]">
                          {b.booking_code}
                        </span>
                        <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#141414] border border-[#262626] text-[#D4D4D4]">
                          {b.channel.replace("_", " ")}
                        </span>
                        {b.rooms?.room_number && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FFC107]/15 text-[#FFC107]">
                            Room {b.rooms.room_number}
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-bold text-white">
                        {b.guests?.full_name || "Guest"}{" "}
                        <span className="text-xs font-normal text-[#A3A3A3]">
                          · {b.guests?.phone}
                        </span>
                      </p>

                      <p className="text-xs text-[#A3A3A3]">
                        {b.room_types?.name || "Room"} ·{" "}
                        <span className="text-white font-bold">
                          {formatINR(b.final_rate)}
                        </span>
                        {b.guests?.id_document_url ? (
                          <span className="text-emerald-400 font-semibold ml-2">
                            · KYC Uploaded
                          </span>
                        ) : (
                          <span className="text-amber-400 ml-2">
                            · Verify Physical ID
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {b.key_handed_over ? (
                        <span className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold px-4 py-2.5 text-xs">
                          <CheckCircle2 className="w-4 h-4" />
                          Checked In
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={handingOverId === b.id}
                          onClick={() => handleKeyHandover(b.id)}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFC107] text-[#0A0A0A] font-extrabold px-4 py-2.5 text-xs hover:bg-[#FFB300] disabled:opacity-60 transition"
                        >
                          {handingOverId === b.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <KeyRound className="w-4 h-4" />
                          )}
                          Verify ID & Hand Over Key
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Printable QR Standee Generator */}
          <section className="print-only-standee rounded-3xl bg-[#FFC107] text-[#0A0A0A] p-6 flex flex-col justify-between space-y-5 shadow-ezo-glow">
            <div className="space-y-2 text-center">
              <span className="inline-block rounded-full bg-[#0A0A0A] text-[#FFC107] px-3 py-1 text-[11px] font-black uppercase tracking-widest">
                EZO Rooms · Direct Desk
              </span>
              <h2 className="text-2xl font-black tracking-tight">
                {hotel.name}
              </h2>
              <p className="text-xs font-bold opacity-80">
                Scan to View Live Rooms & Lock Your Key in 45 Seconds
              </p>
            </div>

            <div className="bg-white rounded-3xl p-5 mx-auto shadow-lg border-4 border-[#0A0A0A]">
              <QRCodeSVG
                value={qrUrl}
                size={190}
                bgColor="#FFFFFF"
                fgColor="#0A0A0A"
                level="H"
              />
            </div>

            <div className="space-y-2 text-center">
              {hotel.ai_phone_number && (
                <div className="rounded-2xl bg-[#0A0A0A] text-white py-3 px-4">
                  <p className="text-[10px] uppercase tracking-widest text-[#FFC107] font-bold">
                    24×7 AI Reception & Negotiation Desk
                  </p>
                  <p className="text-lg font-black mt-0.5 flex items-center justify-center gap-1.5">
                    <PhoneCall className="w-4 h-4 text-[#FFC107]" />
                    {hotel.ai_phone_number}
                  </p>
                </div>
              )}

              <p className="text-[11px] font-bold break-all opacity-75">
                {qrUrl}
              </p>

              <button
                type="button"
                onClick={() => window.print()}
                className="no-print w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0A0A0A] text-[#FFC107] font-extrabold py-3 px-4 text-xs hover:bg-neutral-900 transition"
              >
                <Printer className="w-4 h-4" />
                Print Reception QR Standee
              </button>
            </div>
          </section>
        </div>

        {/* AI Call Logs & Analytics */}
        <section className="no-print rounded-3xl bg-[#141414] border border-[#262626] p-6 space-y-4">
          <div>
            <h2 className="text-lg font-black flex items-center gap-2">
              <PhoneCall className="w-5 h-5 text-[#FFC107]" />
              AI Receptionist Call Logs & Transcripts
            </h2>
            <p className="text-xs text-[#A3A3A3]">
              Every inbound call handled by your Telugu / Hindi / English AI
              receptionist.
            </p>
          </div>

          {callLogs.length === 0 ? (
            <div className="rounded-2xl bg-[#0A0A0A] border border-[#262626] p-6 text-center text-xs text-[#A3A3A3]">
              No AI voice calls logged yet. Completed calls posted to{" "}
              <code className="text-[#FFC107]">POST /api/voice/webhook</code>{" "}
              will appear here automatically.
            </div>
          ) : (
            <div className="space-y-3">
              {callLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-2xl bg-[#0A0A0A] border border-[#262626] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-bold text-white">
                        {log.caller_phone}
                      </span>
                      <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#FFC107]/15 text-[#FFC107]">
                        {log.outcome || "inquiry"}
                      </span>
                    </div>
                    <div className="text-xs text-[#A3A3A3] flex items-center gap-3">
                      <span>{log.duration_seconds}s</span>
                      {log.lowest_quoted_rate && (
                        <span className="text-white font-bold">
                          Lowest quote: {formatINR(log.lowest_quoted_rate)}
                        </span>
                      )}
                      <span>
                        {new Date(log.created_at).toLocaleString("en-IN", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>
                  </div>
                  {log.transcript && (
                    <p className="text-xs text-[#D4D4D4] bg-[#141414] rounded-xl p-3 whitespace-pre-line">
                      {log.transcript}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
