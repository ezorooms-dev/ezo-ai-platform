"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Sparkles,
  Link2,
  Star,
  Landmark,
  CheckCircle2,
  Clock,
  Flame,
  Navigation,
  Image as ImageIcon,
} from "lucide-react";
import { EZO_PLANS } from "@/lib/pricing";
import { formatINR } from "@/lib/supabase";

interface RoomTypeDraft {
  name: string;
  description: string;
  rack_rate: string;
  target_rate: string;
  floor_rate: string;
  hourly_3hr_rate: string;
  hourly_6hr_rate: string;
  hourly_12hr_rate: string;
  max_guests: string;
  floor_label: string;
  room_numbers_csv: string;
}

const emptyRoomType = (): RoomTypeDraft => ({
  name: "Deluxe AC King",
  description: "Spacious AC room with king bed, high-speed Wi-Fi, and Smart TV",
  rack_rate: "3200",
  target_rate: "2299",
  floor_rate: "1750",
  hourly_3hr_rate: "899",
  hourly_6hr_rate: "1299",
  hourly_12hr_rate: "1699",
  max_guests: "2",
  floor_label: "3rd Floor",
  room_numbers_csv: "301, 302, 303",
});

export default function OnboardHotelPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  const [gmbUrl, setGmbUrl] = useState("");
  const [navUrl, setNavUrl] = useState("");
  const [importingGmb, setImportingGmb] = useState(false);
  const [gmbMessage, setGmbMessage] = useState<string | null>(null);
  const [googleRating, setGoogleRating] = useState<string>("");
  const [googleReviewCount, setGoogleReviewCount] = useState<string>("0");
  const [showGoogleRating, setShowGoogleRating] = useState(true);
  const [importedPhotos, setImportedPhotos] = useState<string[]>([]);
  const [coverImageUrl, setCoverImageUrl] = useState<string>("");

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [aiPhone, setAiPhone] = useState("");

  const [hourlyEnabled, setHourlyEnabled] = useState(true);
  const [dealsEnabled, setDealsEnabled] = useState(true);
  const [strictness] = useState<"firm" | "balanced" | "flexible">("balanced");
  const [roomTypes, setRoomTypes] = useState<RoomTypeDraft[]>([emptyRoomType()]);

  const [holderName, setHolderName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [bankName, setBankName] = useState("");
  const [upiId, setUpiId] = useState("");

  const [selectedPlan, setSelectedPlan] = useState<
    "pilot" | "desk" | "growth" | "autopilot"
  >("pilot");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleNameChange(value: string) {
    setName(value);
    if (!slugEdited) {
      setSlug(
        value
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
      );
    }
  }

  async function handleGmbImport() {
    if (!gmbUrl.trim()) return;
    setImportingGmb(true);
    setGmbMessage(null);
    try {
      const res = await fetch("/api/hotels/gmb-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gmb_url: gmbUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGmbMessage(data.error || "Could not parse GMB link.");
      } else {
        if (data.name) handleNameChange(data.name);
        if (data.city) setCity(data.city);
        if (data.address) setAddress(data.address);
        if (data.google_rating) setGoogleRating(String(data.google_rating));
        if (data.google_review_count)
          setGoogleReviewCount(String(data.google_review_count));
        if (data.phone) setAiPhone(data.phone);
        if (data.google_maps_url || data.gmb_url) {
          setNavUrl(data.google_maps_url || data.gmb_url);
        }
        if (Array.isArray(data.photos) && data.photos.length > 0) {
          setImportedPhotos(data.photos);
          setCoverImageUrl(data.cover_image_url || data.photos[0]);
        }
        setGmbMessage(
          data.note ||
            `Imported "${data.name}" (${data.google_rating ?? "—"}★) with ${
              data.photos?.length || 0
            } photo(s), phone & Maps navigation link.`
        );
      }
    } catch {
      setGmbMessage("Network error reading Google link.");
    } finally {
      setImportingGmb(false);
    }
  }

  function updateRoomType(
    index: number,
    field: keyof RoomTypeDraft,
    value: string
  ) {
    setRoomTypes((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  }

  function addRoomType() {
    setRoomTypes((prev) => [
      ...prev,
      {
        name: "Executive Suite",
        description: "Premium suite with lounge seating and breakfast",
        rack_rate: "4800",
        target_rate: "3499",
        floor_rate: "2700",
        hourly_3hr_rate: "1399",
        hourly_6hr_rate: "1999",
        hourly_12hr_rate: "2599",
        max_guests: "3",
        floor_label: "4th Floor",
        room_numbers_csv: "401, 402",
      },
    ]);
  }

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        name,
        slug,
        city,
        address,
        ai_phone_number: aiPhone || null,
        negotiation_strictness: strictness,
        gmb_url: navUrl || gmbUrl || null,
        google_rating: googleRating ? Number(googleRating) : null,
        google_review_count: Number(googleReviewCount || 0),
        show_google_rating: showGoogleRating,
        cover_image_url: coverImageUrl || null,
        hourly_stays_enabled: hourlyEnabled,
        last_minute_deals_enabled: dealsEnabled,
        subscription_plan: selectedPlan,
        payout_account:
          holderName && accountNumber && ifscCode
            ? {
                account_holder_name: holderName,
                account_number: accountNumber,
                ifsc_code: ifscCode,
                bank_name: bankName,
                upi_id: upiId,
              }
            : null,
        room_types: roomTypes.map((rt) => ({
          name: rt.name,
          description: rt.description,
          rack_rate: Number(rt.rack_rate),
          target_rate: Number(rt.target_rate),
          floor_rate: Number(rt.floor_rate),
          hourly_3hr_rate:
            hourlyEnabled && rt.hourly_3hr_rate ? Number(rt.hourly_3hr_rate) : null,
          hourly_6hr_rate:
            hourlyEnabled && rt.hourly_6hr_rate ? Number(rt.hourly_6hr_rate) : null,
          hourly_12hr_rate:
            hourlyEnabled && rt.hourly_12hr_rate
              ? Number(rt.hourly_12hr_rate)
              : null,
          max_guests: Number(rt.max_guests || 2),
          floor_label: rt.floor_label || "3rd Floor",
          room_numbers: rt.room_numbers_csv
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        })),
      };

      const res = await fetch("/api/hotels/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not onboard hotel.");
        setSubmitting(false);
        return;
      }

      router.push(`/dashboard/${data.hotel_id}`);
    } catch {
      setError("Network error while launching hotel.");
      setSubmitting(false);
    }
  }

  const activePlan =
    EZO_PLANS.find((p) => p.id === selectedPlan) || EZO_PLANS[0];

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#111111] pb-20">
      <header className="sticky top-0 z-20 backdrop-blur-xl bg-[#FAF7F0]/90 border-b border-[#E8E0D0]">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5E5A52] hover:text-[#111111]"
          >
            <ArrowLeft className="w-4 h-4" />
            EZO Rooms
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#9A6B00]">
            <Building2 className="w-4 h-4 text-[#D99B00]" />
            EZO AI Partner Onboarding
          </span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-8 space-y-6">
        <div className="grid grid-cols-4 gap-2">
          {[
            { num: 1 as const, label: "1. Property" },
            { num: 2 as const, label: "2. Rooms & Stays" },
            { num: 3 as const, label: "3. Bank Payouts" },
            { num: 4 as const, label: "4. Plan & Launch" },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`rounded-2xl py-2.5 px-2 text-xs font-extrabold transition border ${
                step === s.num
                  ? "bg-[#111111] text-white border-[#111111]"
                  : step > s.num
                  ? "bg-[#FFF6D6] text-[#8A5F00] border-[#FFC107]/50"
                  : "bg-white text-[#8A8478] border-[#E8E0D0]"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* STEP 1: GMB Link Import or Manual */}
        {step === 1 && (
          <section className="rounded-4xl bg-white border border-[#E8E0D0] p-6 sm:p-8 space-y-6 shadow-crew-card">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF6D6] text-[#8A5F00] px-3 py-1 text-[11px] font-extrabold">
                <Sparkles className="w-3.5 h-3.5 text-[#D99B00]" />
                1-Click Google My Business Import
              </span>
              <h1 className="text-2xl font-black tracking-tight">
                Import Your Hotel Details
              </h1>
              <p className="text-xs text-[#5E5A52]">
                Paste your Google Maps / GMB link to auto-fill photos, exact
                address, contact number, Google rating, and navigation link.
              </p>
            </div>

            <div className="rounded-3xl bg-[#FAF7F0] border border-[#E8E0D0] p-4 space-y-3">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#5E5A52]">
                Google My Business / Google Maps Link
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Link2 className="w-4 h-4 text-[#8A8478] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={gmbUrl}
                    onChange={(e) => setGmbUrl(e.target.value)}
                    placeholder="https://maps.app.goo.gl/..."
                    className="w-full rounded-2xl bg-white border border-[#E8E0D0] pl-10 pr-4 py-3 text-sm text-[#111111] focus:outline-none focus:border-[#FFC107]"
                  />
                </div>
                <button
                  type="button"
                  disabled={importingGmb || !gmbUrl.trim()}
                  onClick={handleGmbImport}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#FFC107] text-[#111111] font-extrabold px-5 py-3 text-xs hover:bg-[#F5B400] disabled:opacity-50 transition whitespace-nowrap"
                >
                  {importingGmb ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  Fetch Details
                </button>
              </div>
              {gmbMessage && (
                <p className="text-xs font-semibold text-[#8A5F00]">
                  {gmbMessage}
                </p>
              )}

              {navUrl && (
                <a
                  href={navUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#111111] bg-white border border-[#E8E0D0] px-3 py-1.5 rounded-full hover:border-[#FFC107]"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#D99B00]" />
                  Verified Google Maps Navigation Link Attached
                </a>
              )}
            </div>

            {/* Imported Hotel Photos Strip */}
            {importedPhotos.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5E5A52] flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-[#D99B00]" />
                  Imported Hotel Photos (Tap to set cover photo)
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                  {importedPhotos.map((src, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setCoverImageUrl(src)}
                      className={`relative aspect-square rounded-2xl overflow-hidden border-2 transition ${
                        coverImageUrl === src
                          ? "border-[#FFC107] ring-2 ring-[#FFC107]/40"
                          : "border-[#E8E0D0]"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Hotel photo ${i + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5A52] mb-1">
                  Hotel Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Hotel Moonlight Grand"
                  className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm text-[#111111] focus:outline-none focus:border-[#FFC107]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5A52] mb-1">
                  Booking URL Slug *
                </label>
                <div className="flex items-center rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] overflow-hidden focus-within:border-[#FFC107]">
                  <span className="px-3 py-3 text-xs font-bold text-[#8A8478] border-r border-[#E8E0D0]">
                    /h/
                  </span>
                  <input
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlug(e.target.value);
                    }}
                    placeholder="hotel-moonlight-grand"
                    className="w-full bg-transparent px-3 py-3 text-sm text-[#111111] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5A52] mb-1">
                  City *
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Hanamkonda"
                  className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm text-[#111111] focus:outline-none focus:border-[#FFC107]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5A52] mb-1">
                  Hotel Contact / AI Desk Number
                </label>
                <input
                  type="tel"
                  value={aiPhone}
                  onChange={(e) => setAiPhone(e.target.value)}
                  placeholder="+91 98480 00000"
                  className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm text-[#111111] focus:outline-none focus:border-[#FFC107]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5E5A52] mb-1">
                Full Address *
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="3rd floor, besides forest office, Subedari, Hanamkonda, Telangana 506001"
                className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm text-[#111111] focus:outline-none focus:border-[#FFC107]"
              />
            </div>

            <div className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Star className="w-5 h-5 fill-[#FFC107] text-[#FFC107] shrink-0" />
                <div>
                  <p className="text-xs font-extrabold text-[#111111]">
                    Google Rating Display
                  </p>
                  <p className="text-[11px] text-[#5E5A52]">
                    Toggle off if you prefer not to show Google ratings to guests.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="5"
                  value={googleRating}
                  onChange={(e) => setGoogleRating(e.target.value)}
                  placeholder="4.5"
                  className="w-20 rounded-xl bg-white border border-[#E8E0D0] px-3 py-2 text-xs font-bold text-[#111111]"
                />
                <button
                  type="button"
                  onClick={() => setShowGoogleRating((v) => !v)}
                  className={`rounded-full px-3.5 py-2 text-xs font-extrabold transition ${
                    showGoogleRating
                      ? "bg-[#111111] text-white"
                      : "bg-white border border-[#E8E0D0] text-[#5E5A52]"
                  }`}
                >
                  {showGoogleRating ? "Showing Rating" : "Rating Hidden"}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={!name || !slug || !city || !address}
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#111111] text-white font-extrabold px-6 py-3.5 text-sm hover:bg-neutral-800 disabled:opacity-40 transition"
              >
                Next: Rooms & Pricing
                <ArrowRight className="w-4 h-4 text-[#FFC107]" />
              </button>
            </div>
          </section>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <section className="space-y-4">
            <div className="rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-4 shadow-crew-card">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black">Rooms & Stay Durations</h2>
                  <p className="text-xs text-[#5E5A52]">
                    Configure 24-hr pricing, optional 3/6/12-hr stays, and
                    After-8 PM Last-Minute Deals.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addRoomType}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F0] border border-[#E8E0D0] hover:border-[#111111] px-4 py-2 text-xs font-extrabold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Room Type
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setHourlyEnabled((v) => !v)}
                  className={`rounded-2xl p-3.5 border text-left flex items-center justify-between transition ${
                    hourlyEnabled
                      ? "bg-[#FFF6D6] border-[#FFC107]"
                      : "bg-[#FAF7F0] border-[#E8E0D0]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-[#D99B00]" />
                    <div className="text-xs">
                      <p className="font-extrabold">Hourly Stays (3 / 6 / 12 hr)</p>
                      <p className="text-[#5E5A52]">
                        {hourlyEnabled ? "Enabled for guests" : "24-hr stays only"}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-black uppercase">
                    {hourlyEnabled ? "ON" : "OFF"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDealsEnabled((v) => !v)}
                  className={`rounded-2xl p-3.5 border text-left flex items-center justify-between transition ${
                    dealsEnabled
                      ? "bg-[#FFF6D6] border-[#FFC107]"
                      : "bg-[#FAF7F0] border-[#E8E0D0]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Flame className="w-4 h-4 text-[#D99B00]" />
                    <div className="text-xs">
                      <p className="font-extrabold">After-8 PM Last-Minute Deals</p>
                      <p className="text-[#5E5A52]">
                        {dealsEnabled ? "Auto hourly price drop" : "Disabled"}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-black uppercase">
                    {dealsEnabled ? "ON" : "OFF"}
                  </span>
                </button>
              </div>
            </div>

            {roomTypes.map((rt, idx) => (
              <div
                key={idx}
                className="rounded-4xl bg-white border border-[#E8E0D0] p-6 space-y-4 shadow-crew-card"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-[#9A6B00]">
                    Category #{idx + 1}
                  </span>
                  {roomTypes.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRoomTypes((p) => p.filter((_, i) => i !== idx))
                      }
                      className="text-xs font-bold text-red-600 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={rt.name}
                    onChange={(e) => updateRoomType(idx, "name", e.target.value)}
                    placeholder="Room Category Name"
                    className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm font-bold text-[#111111]"
                  />
                  <input
                    type="text"
                    required
                    value={rt.room_numbers_csv}
                    onChange={(e) =>
                      updateRoomType(idx, "room_numbers_csv", e.target.value)
                    }
                    placeholder="Room Numbers: 301, 302, 303"
                    className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm text-[#111111]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#5E5A52] mb-1">
                      24h Rack (₹)
                    </label>
                    <input
                      type="number"
                      value={rt.rack_rate}
                      onChange={(e) =>
                        updateRoomType(idx, "rack_rate", e.target.value)
                      }
                      className="w-full rounded-xl bg-[#FAF7F0] border border-[#E8E0D0] px-3 py-2.5 text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#9A6B00] mb-1">
                      24h Target (₹)
                    </label>
                    <input
                      type="number"
                      value={rt.target_rate}
                      onChange={(e) =>
                        updateRoomType(idx, "target_rate", e.target.value)
                      }
                      className="w-full rounded-xl bg-[#FFF6D6] border border-[#FFC107] px-3 py-2.5 text-sm font-black"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-red-600 mb-1">
                      Floor Min (₹)
                    </label>
                    <input
                      type="number"
                      value={rt.floor_rate}
                      onChange={(e) =>
                        updateRoomType(idx, "floor_rate", e.target.value)
                      }
                      className="w-full rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-sm font-bold"
                    />
                  </div>
                </div>

                {hourlyEnabled && (
                  <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#F2ECE0]">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-[#5E5A52] mb-1">
                        3 Hours (₹)
                      </label>
                      <input
                        type="number"
                        value={rt.hourly_3hr_rate}
                        onChange={(e) =>
                          updateRoomType(idx, "hourly_3hr_rate", e.target.value)
                        }
                        className="w-full rounded-xl bg-[#FAF7F0] border border-[#E8E0D0] px-3 py-2 text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-[#5E5A52] mb-1">
                        6 Hours (₹)
                      </label>
                      <input
                        type="number"
                        value={rt.hourly_6hr_rate}
                        onChange={(e) =>
                          updateRoomType(idx, "hourly_6hr_rate", e.target.value)
                        }
                        className="w-full rounded-xl bg-[#FAF7F0] border border-[#E8E0D0] px-3 py-2 text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-[#5E5A52] mb-1">
                        12 Hours (₹)
                      </label>
                      <input
                        type="number"
                        value={rt.hourly_12hr_rate}
                        onChange={(e) =>
                          updateRoomType(idx, "hourly_12hr_rate", e.target.value)
                        }
                        className="w-full rounded-xl bg-[#FAF7F0] border border-[#E8E0D0] px-3 py-2 text-sm font-bold"
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-2xl bg-white border border-[#E8E0D0] px-5 py-3 text-xs font-extrabold"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#111111] text-white font-extrabold px-6 py-3.5 text-sm"
              >
                Next: Bank Account
                <ArrowRight className="w-4 h-4 text-[#FFC107]" />
              </button>
            </div>
          </section>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <section className="rounded-4xl bg-white border border-[#E8E0D0] p-6 sm:p-8 space-y-5 shadow-crew-card">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-2xl bg-[#FFF6D6] flex items-center justify-center">
                <Landmark className="w-5 h-5 text-[#D99B00]" />
              </span>
              <div>
                <h2 className="text-xl font-black">Bank Account for Payouts</h2>
                <p className="text-xs text-[#5E5A52]">
                  Direct UPI & card bookings settle straight to your hotel bank
                  account with 0% OTA commission.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5A52] mb-1">
                  Account Holder / Business Name
                </label>
                <input
                  type="text"
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  placeholder="Hotel Moonlight Grand"
                  className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5A52] mb-1">
                  Bank Name
                </label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="HDFC Bank"
                  className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5A52] mb-1">
                  Account Number
                </label>
                <input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="50200012345678"
                  className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5A52] mb-1">
                  IFSC Code
                </label>
                <input
                  type="text"
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                  placeholder="HDFC0001234"
                  className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm uppercase"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5E5A52] mb-1">
                Business UPI ID (Optional)
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="hotel@hdfcbank"
                className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm"
              />
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-5 py-3 text-xs font-extrabold"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#111111] text-white font-extrabold px-6 py-3.5 text-sm"
              >
                Next: Choose Plan
                <ArrowRight className="w-4 h-4 text-[#FFC107]" />
              </button>
            </div>
          </section>
        )}

        {/* STEP 4 */}
        {step === 4 && (
          <section className="space-y-5">
            <div className="space-y-1">
              <h2 className="text-2xl font-black tracking-tight">
                Select Your EZO Plan
              </h2>
              <p className="text-xs text-[#5E5A52]">
                Start with the 15-day all-access EZO Pilot or pick a monthly plan.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {EZO_PLANS.map((plan) => {
                const active = selectedPlan === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlan(plan.id)}
                    className={`rounded-3xl p-5 text-left border-2 transition flex flex-col justify-between space-y-4 ${
                      active
                        ? "bg-white border-[#FFC107] shadow-ezo-glow"
                        : "bg-white border-[#E8E0D0] hover:border-[#111111]"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-lg font-black text-[#111111]">
                          {plan.name}
                        </span>
                        {plan.badge && (
                          <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-[#FFF6D6] text-[#8A5F00]">
                            {plan.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#5E5A52]">{plan.tagline}</p>
                      <div className="flex items-baseline gap-1.5 pt-1">
                        <span className="text-3xl font-black text-[#111111]">
                          {formatINR(plan.price)}
                        </span>
                        <span className="text-xs font-bold text-[#8A8478]">
                          {plan.billingLabel}
                        </span>
                      </div>
                    </div>

                    <ul className="space-y-1.5 pt-3 border-t border-[#F2ECE0]">
                      {plan.benefits.map((b) => (
                        <li
                          key={b}
                          className="text-xs text-[#111111] flex items-start gap-2"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#D99B00] shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>

            {error && (
              <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 font-semibold">
                {error}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="rounded-2xl bg-white border border-[#E8E0D0] px-5 py-3.5 text-xs font-extrabold"
              >
                Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFC107] hover:bg-[#F5B400] text-[#111111] font-black py-4 px-6 text-sm shadow-ezo-glow disabled:opacity-60 transition"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Activating {activePlan.name}...
                  </>
                ) : (
                  <>
                    Activate {activePlan.name} ({formatINR(activePlan.price)}) &
                    Launch
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
