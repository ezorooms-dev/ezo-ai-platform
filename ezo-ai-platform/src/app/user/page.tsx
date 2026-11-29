"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  KeyRound,
  ShieldCheck,
  UserPlus,
  Flame,
  LogOut,
  Loader2,
  Trash2,
  ArrowRight,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { formatINR, getSupabaseClient } from "@/lib/supabase";
import type { Booking, Guest } from "@/lib/types";
import type { UserProfile } from "@/lib/auth";

interface SavedTraveler {
  id: string;
  full_name: string;
  phone: string;
}

interface DealHotel {
  id: string;
  name: string;
  slug: string;
  city: string;
}

export default function UserPortalPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string>("");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [guest, setGuest] = useState<Guest | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [travelers, setTravelers] = useState<SavedTraveler[]>([]);
  const [dealHotels, setDealHotels] = useState<DealHotel[]>([]);

  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [savingTraveler, setSavingTraveler] = useState(false);

  async function loadPortal(accessToken: string) {
    const res = await fetch("/api/user/overview", {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (res.status === 401) {
      router.replace("/login");
      return;
    }
    const data = await res.json();
    setProfile(data.profile);
    setGuest(data.guest);
    setBookings(data.bookings ?? []);
    setTravelers(data.saved_travelers ?? []);
    setDealHotels(data.deal_hotels ?? []);
    setLoading(false);
  }

  useEffect(() => {
    const supabase = getSupabaseClient();
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        router.replace("/login");
        return;
      }
      setToken(data.session.access_token);
      loadPortal(data.session.access_token);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAddTraveler(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || newPhone.replace(/\D/g, "").length < 10) return;
    setSavingTraveler(true);
    await fetch("/api/user/overview", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        action: "add_traveler",
        full_name: newName.trim(),
        phone: newPhone.replace(/\D/g, ""),
      }),
    });
    setNewName("");
    setNewPhone("");
    setSavingTraveler(false);
    await loadPortal(token);
  }

  async function handleRemoveTraveler(id: string) {
    await fetch("/api/user/overview", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: "remove_traveler", traveler_id: id }),
    });
    await loadPortal(token);
  }

  async function handleCancelBooking(bookingId: string) {
    await fetch("/api/bookings/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ booking_id: bookingId, action: "cancel" }),
    });
    await loadPortal(token);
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

  const isKycVerified = Boolean(guest?.kyc_verified || guest?.id_document_url);

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#111111] pb-20">
      <header className="sticky top-0 z-20 backdrop-blur-xl bg-[#FAF7F0]/90 border-b border-[#E8E0D0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-[#FFC107] text-[#111111] font-black text-base flex items-center justify-center shadow-ezo-glow">
              EZ
            </span>
            <div>
              <span className="font-black text-base block leading-tight">
                {profile?.full_name || "Guest Portal"}
              </span>
              <span className="text-[11px] font-bold text-[#5E5A52]">
                EZO Rooms Member · {profile?.phone || profile?.email}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {profile?.role === "admin" && (
              <Link
                href="/admin"
                className="rounded-full bg-[#111111] text-[#FFC107] font-extrabold px-3.5 py-2 text-xs"
              >
                Admin
              </Link>
            )}
            {(profile?.role === "owner" || profile?.role === "admin") && (
              <Link
                href="/owner"
                className="rounded-full bg-white border border-[#E8E0D0] text-[#111111] font-extrabold px-3.5 py-2 text-xs"
              >
                Owner Portal
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E8E0D0] hover:border-red-300 px-3.5 py-2 text-xs font-bold text-[#5E5A52]"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
        {/* One-Time KYC Vault Status Card */}
        <section className="rounded-4xl bg-white border border-[#E8E0D0] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-crew-card">
          <div className="flex items-start gap-3.5">
            <span
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                isKycVerified
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-[#FFF6D6] text-[#9A6B00]"
              }`}
            >
              <ShieldCheck className="w-6 h-6" />
            </span>
            <div>
              <h1 className="text-lg font-black">
                {isKycVerified
                  ? "One-Time KYC Verified ✓"
                  : "Complete One-Time KYC Once"}
              </h1>
              <p className="text-xs text-[#5E5A52] mt-0.5">
                {isKycVerified
                  ? `Verified ${guest?.id_type?.toUpperCase() || "ID"} (${
                      guest?.id_number_masked || "On File"
                    }) auto-attaches to every future stay.`
                  : "Upload your Aadhaar or ID once on your first booking pass or from the home page to skip front-desk paperwork forever."}
              </p>
            </div>
          </div>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#FFC107] text-[#111111] font-extrabold px-5 py-2.5 text-xs shadow-ezo-glow whitespace-nowrap"
          >
            Explore Stays
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* My Stays */}
          <section className="lg:col-span-2 rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-4 shadow-crew-card">
            <h2 className="text-lg font-black flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-[#D99B00]" />
              My Stays & Digital Passes ({bookings.length})
            </h2>

            {bookings.length === 0 ? (
              <div className="rounded-3xl bg-[#FAF7F0] border border-[#E8E0D0] p-8 text-center text-sm text-[#5E5A52]">
                You haven&apos;t booked a stay with {profile?.phone || "this account"} yet.
              </div>
            ) : (
              <div className="space-y-3">
                {bookings.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-3xl bg-[#FAF7F0] border border-[#E8E0D0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black">{b.booking_code}</span>
                        <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-white border border-[#E8E0D0]">
                          {b.booking_status}
                        </span>
                        <span
                          className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                            b.payment_status === "paid"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-[#FFF6D6] text-[#8A5F00]"
                          }`}
                        >
                          {b.payment_status}
                        </span>
                      </div>
                      <p className="text-sm font-extrabold">
                        {b.hotels?.name || "EZO Hotel"} · {b.room_types?.name}
                      </p>
                      <p className="text-xs text-[#5E5A52]">
                        Room {b.rooms?.room_number || "Assigned"} ·{" "}
                        <strong className="text-[#111111]">
                          {formatINR(b.final_rate)}
                        </strong>{" "}
                        · {new Date(b.check_in).toLocaleDateString("en-IN")}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        href={`/booking/${b.booking_code}`}
                        className="rounded-full bg-[#111111] text-white font-extrabold px-4 py-2 text-xs"
                      >
                        Open Pass
                      </Link>
                      {b.booking_status === "confirmed" && !b.key_handed_over && (
                        <button
                          type="button"
                          onClick={() => handleCancelBooking(b.id)}
                          className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E8E0D0] hover:border-red-400 text-red-600 font-bold px-3 py-2 text-xs"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Right Column: Saved Co-Travelers + After-8 PM Deals */}
          <div className="space-y-6">
            <section className="rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-4 shadow-crew-card">
              <h2 className="text-base font-black flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#D99B00]" />
                Saved Guests (Book for Others)
              </h2>

              <form onSubmit={handleAddTraveler} className="space-y-2.5">
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Guest Full Name"
                  className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-3.5 py-2.5 text-xs"
                />
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={newPhone}
                  onChange={(e) =>
                    setNewPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  placeholder="10-Digit Mobile"
                  className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-3.5 py-2.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={savingTraveler}
                  className="w-full rounded-2xl bg-[#111111] text-white font-bold py-2.5 text-xs"
                >
                  {savingTraveler ? "Saving..." : "+ Save Co-Traveler"}
                </button>
              </form>

              <div className="space-y-2">
                {travelers.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-3.5 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-extrabold">{t.full_name}</p>
                      <p className="text-[#5E5A52]">{t.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveTraveler(t.id)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {dealHotels.length > 0 && (
              <section className="rounded-4xl bg-[#111111] text-white p-6 space-y-3">
                <h2 className="text-base font-black flex items-center gap-2 text-[#FFC107]">
                  <Flame className="w-4 h-4 fill-current" />
                  After-8 PM Deals
                </h2>
                <div className="space-y-2">
                  {dealHotels.map((h) => (
                    <Link
                      key={h.id}
                      href={`/h/${h.slug}`}
                      className="block rounded-2xl bg-white/10 hover:bg-white/15 px-3.5 py-2.5 text-xs transition"
                    >
                      <p className="font-extrabold text-white">{h.name}</p>
                      <p className="text-[#BDB7AC]">{h.city} · Tap to view live drop</p>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
