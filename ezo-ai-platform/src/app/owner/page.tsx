"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  Plus,
  ExternalLink,
  Landmark,
  IndianRupee,
  Clock,
  LogOut,
  Loader2,
  CheckCircle2,
  ShieldAlert,
} from "lucide-react";
import { formatINR, getSupabaseClient } from "@/lib/supabase";
import type { Hotel, PayoutAccount } from "@/lib/types";
import type { UserProfile } from "@/lib/auth";

interface BookingSummary {
  id: string;
  hotel_id: string;
  final_rate: number;
  payment_status: string;
  booking_status: string;
}

export default function OwnerPortalPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [payouts, setPayouts] = useState<PayoutAccount[]>([]);
  const [bookings, setBookings] = useState<BookingSummary[]>([]);

  useEffect(() => {
    const supabase = getSupabaseClient();
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        router.replace("/login");
        return;
      }
      const res = await fetch("/api/owner/overview", {
        headers: { Authorization: `Bearer ${data.session.access_token}` },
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
      const json = await res.json();
      setProfile(json.profile);
      setHotels(json.hotels ?? []);
      setPayouts(json.payout_accounts ?? []);
      setBookings(json.bookings ?? []);
      setLoading(false);
    });
  }, [router]);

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
          <ShieldAlert className="w-10 h-10 text-[#D99B00] mx-auto" />
          <h1 className="text-xl font-black">Hotel Owner Access Required</h1>
          <p className="text-xs text-[#5E5A52]">
            Your account is currently registered as a Guest. Sign in with a Hotel
            Owner account or go to your Guest Portal.
          </p>
          <div className="flex gap-2 justify-center">
            <Link
              href="/user"
              className="rounded-full bg-[#FFC107] text-[#111111] font-extrabold px-5 py-2.5 text-xs"
            >
              Go to /user
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-full bg-[#FAF7F0] border border-[#E8E0D0] px-5 py-2.5 text-xs font-bold"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalRevenue = bookings
    .filter((b) => b.booking_status !== "cancelled")
    .reduce((sum, b) => sum + Number(b.final_rate || 0), 0);

  const paidOnline = bookings
    .filter((b) => b.payment_status === "paid")
    .reduce((sum, b) => sum + Number(b.final_rate || 0), 0);

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#111111] pb-20">
      <header className="sticky top-0 z-20 backdrop-blur-xl bg-[#FAF7F0]/90 border-b border-[#E8E0D0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-[#FFC107] text-[#111111] font-black text-base flex items-center justify-center shadow-ezo-glow">
              EZ
            </span>
            <div>
              <span className="font-black text-base block leading-tight">
                EZO AI Owner Portal
              </span>
              <span className="text-[11px] font-bold text-[#5E5A52]">
                {profile?.full_name || profile?.email}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {profile?.role === "admin" && (
              <Link
                href="/admin"
                className="rounded-full bg-[#111111] text-[#FFC107] font-extrabold px-3.5 py-2 text-xs"
              >
                Admin Center
              </Link>
            )}
            <Link
              href="/onboard"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC107] text-[#111111] font-extrabold px-4 py-2 text-xs shadow-ezo-glow"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Hotel
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E8E0D0] px-3.5 py-2 text-xs font-bold text-[#5E5A52]"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        {/* Owner Portfolio KPIs */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-3xl bg-white border border-[#E8E0D0] p-5 shadow-crew-card">
            <p className="text-[11px] font-bold uppercase text-[#5E5A52] flex items-center justify-between">
              <span>Properties</span>
              <Building2 className="w-4 h-4 text-[#D99B00]" />
            </p>
            <p className="text-3xl font-black mt-2">{hotels.length}</p>
          </div>
          <div className="rounded-3xl bg-white border border-[#E8E0D0] p-5 shadow-crew-card">
            <p className="text-[11px] font-bold uppercase text-[#5E5A52] flex items-center justify-between">
              <span>Direct Revenue</span>
              <IndianRupee className="w-4 h-4 text-[#D99B00]" />
            </p>
            <p className="text-3xl font-black mt-2">{formatINR(totalRevenue)}</p>
          </div>
          <div className="rounded-3xl bg-white border border-[#E8E0D0] p-5 shadow-crew-card">
            <p className="text-[11px] font-bold uppercase text-[#5E5A52] flex items-center justify-between">
              <span>UPI Settled</span>
              <Landmark className="w-4 h-4 text-[#D99B00]" />
            </p>
            <p className="text-3xl font-black mt-2">{formatINR(paidOnline)}</p>
          </div>
        </section>

        {/* Properties Grid */}
        <section className="space-y-4">
          <h2 className="text-xl font-black">Your Properties</h2>

          {hotels.length === 0 ? (
            <div className="rounded-4xl bg-white border border-[#E8E0D0] p-10 text-center space-y-4 shadow-crew-card">
              <Building2 className="w-9 h-9 text-[#D99B00] mx-auto" />
              <h3 className="text-lg font-black">Onboard Your First Hotel</h3>
              <p className="text-xs text-[#5E5A52] max-w-md mx-auto">
                Add your property details, 3/6/12/24-hr rooms, bank account, and
                start your 15-day EZO Pilot in under 2 minutes.
              </p>
              <Link
                href="/onboard"
                className="inline-flex items-center gap-2 rounded-full bg-[#FFC107] text-[#111111] font-extrabold px-6 py-3 text-sm shadow-ezo-glow"
              >
                <Plus className="w-4 h-4" />
                Onboard Hotel Now
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {hotels.map((hotel) => {
                const payout = payouts.find((p) => p.hotel_id === hotel.id);
                const hBookings = bookings.filter((b) => b.hotel_id === hotel.id);
                const hRev = hBookings
                  .filter((b) => b.booking_status !== "cancelled")
                  .reduce((s, b) => s + Number(b.final_rate || 0), 0);

                return (
                  <div
                    key={hotel.id}
                    className="rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-4 shadow-crew-card"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#FFF6D6] text-[#8A5F00]">
                          Plan: {hotel.subscription_plan}
                        </span>
                        <h3 className="text-xl font-black mt-2">{hotel.name}</h3>
                        <p className="text-xs text-[#5E5A52]">
                          {hotel.city} · {hotel.ai_phone_number || "No AI number yet"}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                          hotel.is_active
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-red-50 text-red-600"
                        }`}
                      >
                        {hotel.is_active ? "Live" : "Paused"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#F2ECE0] text-xs">
                      <div className="rounded-2xl bg-[#FAF7F0] p-3">
                        <p className="text-[#5E5A52]">Revenue</p>
                        <p className="text-lg font-black mt-0.5">{formatINR(hRev)}</p>
                      </div>
                      <div className="rounded-2xl bg-[#FAF7F0] p-3">
                        <p className="text-[#5E5A52] flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#D99B00]" />
                          AI Minutes
                        </p>
                        <p className="text-lg font-black mt-0.5">
                          {Number(hotel.used_minutes || 0).toFixed(1)}/
                          {hotel.included_minutes}
                        </p>
                      </div>
                    </div>

                    {payout && (
                      <div className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-3.5 py-2.5 text-xs flex items-center justify-between">
                        <span>
                          Bank: <strong>{payout.bank_name || payout.ifsc_code}</strong>{" "}
                          ({payout.account_number_masked})
                        </span>
                        {payout.verified ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Verified
                          </span>
                        ) : (
                          <span className="text-amber-700 font-bold">Pending</span>
                        )}
                      </div>
                    )}

                    <div className="flex items-center gap-2.5 pt-2">
                      <Link
                        href={`/dashboard/${hotel.id}`}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#FFC107] hover:bg-[#F5B400] text-[#111111] font-extrabold py-3 text-xs shadow-ezo-glow"
                      >
                        Open Command Center
                      </Link>
                      <Link
                        href={`/h/${hotel.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 rounded-2xl bg-[#111111] text-white font-bold px-4 py-3 text-xs"
                      >
                        QR Page
                        <ExternalLink className="w-3.5 h-3.5 text-[#FFC107]" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
