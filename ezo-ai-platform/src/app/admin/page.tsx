"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  IndianRupee,
  PhoneCall,
  ShieldCheck,
  Landmark,
  Users,
  LogOut,
  Loader2,
  ShieldAlert,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";
import { formatINR, getSupabaseClient } from "@/lib/supabase";
import type { Booking, CallLog, Hotel, PayoutAccount } from "@/lib/types";
import type { UserProfile } from "@/lib/auth";

interface AdminKpis {
  total_hotels: number;
  active_hotels: number;
  total_bookings: number;
  gbv: number;
  mrr: number;
  total_ai_minutes: number;
  kyc_verified_guests: number;
}

export default function AdminPortalPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [token, setToken] = useState("");
  const [tab, setTab] = useState<"hotels" | "payouts" | "feed" | "users">("hotels");

  const [kpis, setKpis] = useState<AdminKpis | null>(null);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [callLogs, setCallLogs] = useState<(CallLog & { hotels?: { name: string } })[]>([]);
  const [payouts, setPayouts] = useState<PayoutAccount[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [phoneDrafts, setPhoneDrafts] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function loadAdmin(accessToken: string) {
    const res = await fetch("/api/admin/overview", {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (res.status === 401) {
      router.replace("/login");
      return;
    }
    if (res.status === 403) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    const data = await res.json();
    setKpis(data.kpis);
    setHotels(data.hotels ?? []);
    setBookings(data.bookings ?? []);
    setCallLogs(data.call_logs ?? []);
    setPayouts(data.payout_accounts ?? []);
    setUsers(data.users ?? []);
    const drafts: Record<string, string> = {};
    (data.hotels ?? []).forEach((h: Hotel) => {
      drafts[h.id] = h.ai_phone_number || "";
    });
    setPhoneDrafts(drafts);
    setLoading(false);
  }

  useEffect(() => {
    getSupabaseClient()
      .auth.getSession()
      .then(({ data }) => {
        if (!data.session) {
          router.replace("/login");
          return;
        }
        setToken(data.session.access_token);
        loadAdmin(data.session.access_token);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function adminAction(payload: Record<string, unknown>, msg: string) {
    const res = await fetch("/api/admin/hotels", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      showToast(msg);
      await loadAdmin(token);
    }
  }

  async function handleLogout() {
    await getSupabaseClient().auth.signOut();
    router.replace("/login");
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#D99B00]" />
      </div>
    );
  }

  if (forbidden) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center p-4">
        <div className="max-w-md rounded-4xl bg-white border border-[#E8E0D0] p-8 text-center space-y-4 shadow-crew-float">
          <ShieldAlert className="w-10 h-10 text-red-600 mx-auto" />
          <h1 className="text-xl font-black">Super-Admin Only</h1>
          <p className="text-xs text-[#5E5A52]">
            Sign in with <strong>ezoroomsindia@gmail.com</strong> to access the
            EZO Platform Super-Admin Control Center.
          </p>
          <div className="flex gap-2 justify-center">
            <Link
              href="/login"
              className="rounded-full bg-[#111111] text-white font-extrabold px-5 py-2.5 text-xs"
            >
              Switch Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#111111] pb-20">
      <header className="sticky top-0 z-20 backdrop-blur-xl bg-[#111111] text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-[#FFC107] text-[#111111] font-black text-base flex items-center justify-center">
              EZ
            </span>
            <div>
              <span className="font-black text-base block leading-tight">
                EZO Super-Admin
              </span>
              <span className="text-[11px] text-[#FFC107] font-bold">
                Founder Platform Control Plane
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/owner"
              className="rounded-full bg-white/10 px-3.5 py-2 text-xs font-bold text-white"
            >
              Owner View
            </Link>
            <Link
              href="/"
              className="rounded-full bg-white/10 px-3.5 py-2 text-xs font-bold text-white"
            >
              Consumer App
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
        {toast && (
          <div className="rounded-2xl bg-[#111111] text-[#FFC107] px-4 py-3 text-xs font-extrabold">
            {toast}
          </div>
        )}

        {/* Platform KPIs */}
        {kpis && (
          <section className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div className="rounded-3xl bg-white border border-[#E8E0D0] p-4 shadow-crew-card">
              <p className="text-[10px] font-bold uppercase text-[#5E5A52]">
                Active Hotels
              </p>
              <p className="text-2xl font-black mt-1">
                {kpis.active_hotels}/{kpis.total_hotels}
              </p>
            </div>
            <div className="rounded-3xl bg-white border border-[#E8E0D0] p-4 shadow-crew-card">
              <p className="text-[10px] font-bold uppercase text-[#5E5A52]">
                Est. Sub MRR
              </p>
              <p className="text-2xl font-black text-[#111111] mt-1">
                {formatINR(kpis.mrr)}
              </p>
            </div>
            <div className="rounded-3xl bg-white border border-[#E8E0D0] p-4 shadow-crew-card">
              <p className="text-[10px] font-bold uppercase text-[#5E5A52]">
                Booking GBV
              </p>
              <p className="text-2xl font-black mt-1">{formatINR(kpis.gbv)}</p>
            </div>
            <div className="rounded-3xl bg-white border border-[#E8E0D0] p-4 shadow-crew-card">
              <p className="text-[10px] font-bold uppercase text-[#5E5A52]">
                AI Voice Mins
              </p>
              <p className="text-2xl font-black mt-1">{kpis.total_ai_minutes}</p>
            </div>
            <div className="rounded-3xl bg-white border border-[#E8E0D0] p-4 shadow-crew-card">
              <p className="text-[10px] font-bold uppercase text-[#5E5A52]">
                KYC Guests
              </p>
              <p className="text-2xl font-black mt-1">
                {kpis.kyc_verified_guests}
              </p>
            </div>
          </section>
        )}

        {/* Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: "hotels" as const, label: "Hotels & AI Numbers", icon: Building2 },
            { id: "payouts" as const, label: "Bank Payouts", icon: Landmark },
            { id: "feed" as const, label: "Global Bookings & Calls", icon: PhoneCall },
            { id: "users" as const, label: "Users & Roles", icon: Users },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-extrabold whitespace-nowrap border transition ${
                  tab === t.id
                    ? "bg-[#111111] text-white border-[#111111]"
                    : "bg-white text-[#5E5A52] border-[#E8E0D0]"
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${tab === t.id ? "text-[#FFC107]" : ""}`}
                />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Hotels & AI Phone Provisioning */}
        {tab === "hotels" && (
          <section className="space-y-3">
            {hotels.map((h) => (
              <div
                key={h.id}
                className="rounded-3xl bg-white border border-[#E8E0D0] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-crew-card"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-black">{h.name}</h3>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FAF7F0] border border-[#E8E0D0]">
                      {h.city}
                    </span>
                    <span
                      className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                        h.is_active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-600"
                      }`}
                    >
                      {h.is_active ? "Active" : "Suspended"}
                    </span>
                  </div>
                  <p className="text-xs text-[#5E5A52]">
                    Slug: <strong>/h/{h.slug}</strong> · AI Mins:{" "}
                    {Number(h.used_minutes || 0).toFixed(1)}/{h.included_minutes}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="tel"
                    value={phoneDrafts[h.id] ?? ""}
                    onChange={(e) =>
                      setPhoneDrafts((prev) => ({ ...prev, [h.id]: e.target.value }))
                    }
                    placeholder="+91 AI Number"
                    className="rounded-xl bg-[#FAF7F0] border border-[#E8E0D0] px-3 py-2 text-xs font-bold w-36"
                  />
                  <select
                    value={h.subscription_plan}
                    onChange={(e) =>
                      adminAction(
                        {
                          action: "update_hotel",
                          hotel_id: h.id,
                          subscription_plan: e.target.value,
                        },
                        `Updated ${h.name} plan to ${e.target.value}.`
                      )
                    }
                    className="rounded-xl bg-[#FAF7F0] border border-[#E8E0D0] px-2.5 py-2 text-xs font-bold uppercase"
                  >
                    <option value="pilot">Pilot</option>
                    <option value="desk">Desk</option>
                    <option value="growth">Growth</option>
                    <option value="autopilot">Autopilot</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      adminAction(
                        {
                          action: "update_hotel",
                          hotel_id: h.id,
                          ai_phone_number: phoneDrafts[h.id],
                        },
                        `Saved AI phone for ${h.name}.`
                      )
                    }
                    className="rounded-xl bg-[#FFC107] text-[#111111] font-extrabold px-3 py-2 text-xs"
                  >
                    Save Phone
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      adminAction(
                        {
                          action: "update_hotel",
                          hotel_id: h.id,
                          is_active: !h.is_active,
                        },
                        `${h.name} is now ${!h.is_active ? "Active" : "Suspended"}.`
                      )
                    }
                    className="rounded-xl bg-[#FAF7F0] border border-[#E8E0D0] font-bold px-3 py-2 text-xs"
                  >
                    {h.is_active ? "Suspend" : "Approve"}
                  </button>
                  <Link
                    href={`/dashboard/${h.id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-xl bg-[#111111] text-white font-bold px-3 py-2 text-xs"
                  >
                    OS
                    <ExternalLink className="w-3 h-3 text-[#FFC107]" />
                  </Link>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Bank Payout Verification */}
        {tab === "payouts" && (
          <section className="rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-3 shadow-crew-card">
            <h2 className="text-lg font-black">Hotel Bank Payout Accounts</h2>
            {payouts.length === 0 ? (
              <p className="text-xs text-[#5E5A52]">No bank accounts submitted yet.</p>
            ) : (
              payouts.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-4 flex items-center justify-between gap-4 text-xs"
                >
                  <div>
                    <p className="font-black text-sm">{p.account_holder_name}</p>
                    <p className="text-[#5E5A52]">
                      {p.bank_name || "Bank"} · {p.account_number_masked} · IFSC{" "}
                      <strong>{p.ifsc_code}</strong>{" "}
                      {p.upi_id ? `· UPI: ${p.upi_id}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      adminAction(
                        {
                          action: "verify_payout",
                          payout_id: p.id,
                          verified: !p.verified,
                        },
                        `Payout account marked ${!p.verified ? "Verified" : "Unverified"}.`
                      )
                    }
                    className={`inline-flex items-center gap-1 rounded-full px-3.5 py-2 font-extrabold ${
                      p.verified
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-[#FFC107] text-[#111111]"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {p.verified ? "Verified" : "Mark Verified"}
                  </button>
                </div>
              ))
            )}
          </section>
        )}

        {/* Global Live Bookings & AI Calls */}
        {tab === "feed" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-3 shadow-crew-card">
              <h2 className="text-base font-black flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-[#D99B00]" />
                Latest Platform Bookings ({bookings.length})
              </h2>
              {bookings.slice(0, 15).map((b) => (
                <div
                  key={b.id}
                  className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-3 text-xs flex items-center justify-between"
                >
                  <div>
                    <p className="font-black">
                      {b.booking_code} · {b.hotels?.name}
                    </p>
                    <p className="text-[#5E5A52]">
                      {b.guests?.full_name} ({b.channel})
                    </p>
                  </div>
                  <span className="font-black">{formatINR(b.final_rate)}</span>
                </div>
              ))}
            </section>

            <section className="rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-3 shadow-crew-card">
              <h2 className="text-base font-black flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-[#D99B00]" />
                Recent AI Voice Calls ({callLogs.length})
              </h2>
              {callLogs.length === 0 ? (
                <p className="text-xs text-[#5E5A52]">No AI calls logged yet.</p>
              ) : (
                callLogs.slice(0, 15).map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-3 text-xs flex items-center justify-between"
                  >
                    <div>
                      <p className="font-black">
                        {c.caller_phone} · {c.hotels?.name || "Hotel"}
                      </p>
                      <p className="text-[#5E5A52]">
                        {c.duration_seconds}s · {c.outcome}
                      </p>
                    </div>
                    {c.lowest_quoted_rate && (
                      <span className="font-bold">
                        {formatINR(c.lowest_quoted_rate)}
                      </span>
                    )}
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {/* Users & Roles */}
        {tab === "users" && (
          <section className="rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-3 shadow-crew-card">
            <h2 className="text-lg font-black flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#D99B00]" />
              Registered Users & Roles ({users.length})
            </h2>
            {users.map((u) => (
              <div
                key={u.id}
                className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-3.5 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-black">{u.full_name || "Unnamed User"}</p>
                  <p className="text-[#5E5A52]">
                    {u.email} {u.phone ? `· ${u.phone}` : ""}
                  </p>
                </div>
                <select
                  value={u.role}
                  onChange={(e) =>
                    adminAction(
                      {
                        action: "update_user_role",
                        target_user_id: u.id,
                        role: e.target.value,
                      },
                      `Updated ${u.email} role to ${e.target.value}.`
                    )
                  }
                  className="rounded-xl bg-white border border-[#E8E0D0] px-3 py-1.5 font-bold uppercase"
                >
                  <option value="user">user</option>
                  <option value="owner">owner</option>
                  <option value="staff">staff</option>
                  <option value="admin">admin</option>
                </select>
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
