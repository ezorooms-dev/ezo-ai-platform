"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  Plus,
  Trash2,
  ArrowRight,
  Loader2,
  ArrowLeft,
  Sparkles,
} from "lucide-react";

interface RoomTypeDraft {
  name: string;
  description: string;
  rack_rate: string;
  target_rate: string;
  floor_rate: string;
  hourly_3hr_rate: string;
  hourly_6hr_rate: string;
  max_guests: string;
  floor_label: string;
  room_numbers_csv: string;
}

const emptyRoomType = (): RoomTypeDraft => ({
  name: "Deluxe AC Room",
  description: "Spacious AC room with king bed, Wi-Fi, and Smart TV",
  rack_rate: "3000",
  target_rate: "2200",
  floor_rate: "1800",
  hourly_3hr_rate: "999",
  hourly_6hr_rate: "1499",
  max_guests: "2",
  floor_label: "3rd Floor",
  room_numbers_csv: "301, 302, 303",
});

export default function OnboardHotelPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [aiPhone, setAiPhone] = useState("");
  const [strictness, setStrictness] = useState<"firm" | "balanced" | "flexible">(
    "balanced"
  );
  const [roomTypes, setRoomTypes] = useState<RoomTypeDraft[]>([emptyRoomType()]);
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

  function updateRoomType(index: number, field: keyof RoomTypeDraft, value: string) {
    setRoomTypes((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  }

  function addRoomType() {
    setRoomTypes((prev) => [
      ...prev,
      {
        name: "Executive Suite",
        description: "Premium suite with seating area and balcony",
        rack_rate: "4500",
        target_rate: "3400",
        floor_rate: "2800",
        hourly_3hr_rate: "",
        hourly_6hr_rate: "",
        max_guests: "3",
        floor_label: "4th Floor",
        room_numbers_csv: "401, 402",
      },
    ]);
  }

  function removeRoomType(index: number) {
    setRoomTypes((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
        room_types: roomTypes.map((rt) => ({
          name: rt.name,
          description: rt.description,
          rack_rate: Number(rt.rack_rate),
          target_rate: Number(rt.target_rate),
          floor_rate: Number(rt.floor_rate),
          hourly_3hr_rate: rt.hourly_3hr_rate ? Number(rt.hourly_3hr_rate) : null,
          hourly_6hr_rate: rt.hourly_6hr_rate ? Number(rt.hourly_6hr_rate) : null,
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
      setError("Network error while saving hotel.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white pb-20">
      <header className="sticky top-0 z-20 backdrop-blur-xl bg-[#0A0A0A]/90 border-b border-[#262626]">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A3A3A3] hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            EZO Rooms
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#FFC107]">
            <Building2 className="w-4 h-4" />
            EZO AI Onboarding
          </span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-8 space-y-6">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC107]/15 text-[#FFC107] px-3 py-1 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            Go Live in 2 Minutes
          </span>
          <h1 className="text-3xl font-black tracking-tight">
            Register Your Hotel on EZO AI
          </h1>
          <p className="text-sm text-[#A3A3A3]">
            Configure your property details, 3-tier AI pricing guardrails (Rack,
            Target, and Floor), and physical room inventory.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Step 1: Property Details */}
          <section className="rounded-3xl bg-[#141414] border border-[#262626] p-6 space-y-4">
            <h2 className="text-base font-extrabold text-[#FFC107]">
              1. Property Details & AI Desk Phone
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#A3A3A3] mb-1.5">
                  Hotel Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Hotel Blu"
                  className="w-full rounded-2xl bg-[#0A0A0A] border border-[#262626] px-4 py-3 text-sm text-white focus:outline-none focus:border-[#FFC107]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#A3A3A3] mb-1.5">
                  QR Booking URL Slug *
                </label>
                <div className="flex items-center rounded-2xl bg-[#0A0A0A] border border-[#262626] focus-within:border-[#FFC107] overflow-hidden">
                  <span className="px-3 py-3 text-xs text-[#737373] border-r border-[#262626]">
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
                    placeholder="hotel-blu"
                    className="w-full bg-transparent px-3 py-3 text-sm text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#A3A3A3] mb-1.5">
                  City *
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Warangal"
                  className="w-full rounded-2xl bg-[#0A0A0A] border border-[#262626] px-4 py-3 text-sm text-white focus:outline-none focus:border-[#FFC107]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#A3A3A3] mb-1.5">
                  Dedicated +91 AI Phone Number
                </label>
                <input
                  type="tel"
                  value={aiPhone}
                  onChange={(e) => setAiPhone(e.target.value)}
                  placeholder="+918045678900"
                  className="w-full rounded-2xl bg-[#0A0A0A] border border-[#262626] px-4 py-3 text-sm text-white focus:outline-none focus:border-[#FFC107]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#A3A3A3] mb-1.5">
                Full Address *
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Main Road, Hanamkonda, Warangal, Telangana 506001"
                className="w-full rounded-2xl bg-[#0A0A0A] border border-[#262626] px-4 py-3 text-sm text-white focus:outline-none focus:border-[#FFC107]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#A3A3A3] mb-1.5">
                AI Negotiation Strictness
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {(["firm", "balanced", "flexible"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setStrictness(mode)}
                    className={`rounded-2xl py-2.5 px-3 text-xs font-bold uppercase transition border ${
                      strictness === mode
                        ? "bg-[#FFC107] text-[#0A0A0A] border-[#FFC107]"
                        : "bg-[#0A0A0A] text-[#A3A3A3] border-[#262626] hover:border-[#FFC107]/50"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Step 2: Room Types & Physical Rooms */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#FFC107]">
                2. Room Categories, 3-Tier Pricing & Room Numbers
              </h2>
              <button
                type="button"
                onClick={addRoomType}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#141414] border border-[#262626] hover:border-[#FFC107] px-3 py-2 text-xs font-bold text-white transition"
              >
                <Plus className="w-3.5 h-3.5 text-[#FFC107]" />
                Add Room Type
              </button>
            </div>

            {roomTypes.map((rt, idx) => (
              <div
                key={idx}
                className="rounded-3xl bg-[#141414] border border-[#262626] p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-[#A3A3A3]">
                    Category #{idx + 1}
                  </span>
                  {roomTypes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRoomType(idx)}
                      className="text-xs font-bold text-red-400 hover:text-red-300 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#A3A3A3] mb-1">
                      Room Category Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={rt.name}
                      onChange={(e) => updateRoomType(idx, "name", e.target.value)}
                      className="w-full rounded-2xl bg-[#0A0A0A] border border-[#262626] px-4 py-3 text-sm text-white focus:outline-none focus:border-[#FFC107]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#A3A3A3] mb-1">
                      Floor Label
                    </label>
                    <input
                      type="text"
                      value={rt.floor_label}
                      onChange={(e) =>
                        updateRoomType(idx, "floor_label", e.target.value)
                      }
                      className="w-full rounded-2xl bg-[#0A0A0A] border border-[#262626] px-4 py-3 text-sm text-white focus:outline-none focus:border-[#FFC107]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#A3A3A3] mb-1">
                    Short Description
                  </label>
                  <input
                    type="text"
                    value={rt.description}
                    onChange={(e) =>
                      updateRoomType(idx, "description", e.target.value)
                    }
                    className="w-full rounded-2xl bg-[#0A0A0A] border border-[#262626] px-4 py-3 text-sm text-white focus:outline-none focus:border-[#FFC107]"
                  />
                </div>

                {/* 3-Tier Pricing */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#A3A3A3] mb-1">
                      Rack Rate (₹) *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={rt.rack_rate}
                      onChange={(e) =>
                        updateRoomType(idx, "rack_rate", e.target.value)
                      }
                      className="w-full rounded-2xl bg-[#0A0A0A] border border-[#262626] px-3.5 py-3 text-sm text-white focus:outline-none focus:border-[#FFC107]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#FFC107] mb-1">
                      Target Rate (₹) *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={rt.target_rate}
                      onChange={(e) =>
                        updateRoomType(idx, "target_rate", e.target.value)
                      }
                      className="w-full rounded-2xl bg-[#0A0A0A] border border-[#FFC107]/40 px-3.5 py-3 text-sm text-white focus:outline-none focus:border-[#FFC107]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-red-400 mb-1">
                      Floor Rate (₹) *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={rt.floor_rate}
                      onChange={(e) =>
                        updateRoomType(idx, "floor_rate", e.target.value)
                      }
                      className="w-full rounded-2xl bg-[#0A0A0A] border border-red-500/40 px-3.5 py-3 text-sm text-white focus:outline-none focus:border-[#FFC107]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#A3A3A3] mb-1">
                    Physical Room Numbers (comma-separated) *
                  </label>
                  <input
                    type="text"
                    required
                    value={rt.room_numbers_csv}
                    onChange={(e) =>
                      updateRoomType(idx, "room_numbers_csv", e.target.value)
                    }
                    placeholder="301, 302, 303, 304"
                    className="w-full rounded-2xl bg-[#0A0A0A] border border-[#262626] px-4 py-3 text-sm text-white focus:outline-none focus:border-[#FFC107]"
                  />
                </div>
              </div>
            ))}
          </section>

          {error && (
            <div className="rounded-2xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-xs text-red-400 font-semibold">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFC107] text-[#0A0A0A] font-black py-4 px-6 text-base hover:bg-[#FFB300] disabled:opacity-60 transition shadow-ezo-glow"
          >
            {submitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Provisioning Hotel & Rooms...
              </>
            ) : (
              <>
                Launch Hotel Command Center
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </form>
      </main>
    </div>
  );
}
