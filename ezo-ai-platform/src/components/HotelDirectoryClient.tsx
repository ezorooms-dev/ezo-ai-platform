"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  Phone,
  Search,
  Sparkles,
  ArrowRight,
  Star,
  Clock,
  Flame,
  Zap,
} from "lucide-react";
import { formatINR } from "@/lib/supabase";
import { computeLastMinuteDealPrice } from "@/lib/pricing";

export interface DirectoryHotel {
  id: string;
  name: string;
  slug: string;
  city: string;
  address: string;
  ai_phone_number: string | null;
  starting_target_rate: number | null;
  starting_rack_rate: number | null;
  starting_floor_rate: number | null;
  available_rooms: number;
  total_rooms: number;
  room_type_count: number;
  google_rating: number | null;
  google_review_count: number;
  show_google_rating: boolean;
  hourly_stays_enabled: boolean;
  last_minute_deals_enabled: boolean;
  last_minute_start_hour: number;
}

export default function HotelDirectoryClient({
  hotels,
}: {
  hotels: DirectoryHotel[];
}) {
  const [selectedCity, setSelectedCity] = useState<string>("All");
  const [query, setQuery] = useState<string>("");
  const [previewDeals, setPreviewDeals] = useState<boolean>(true);

  const cities = useMemo(() => {
    const unique = Array.from(new Set(hotels.map((h) => h.city).filter(Boolean)));
    return ["All", ...unique.sort()];
  }, [hotels]);

  const dealHotels = useMemo(() => {
    return hotels
      .filter((h) => h.last_minute_deals_enabled && h.available_rooms > 0 && h.starting_target_rate !== null)
      .map((h) => {
        const deal = computeLastMinuteDealPrice({
          enabled: true,
          startHour: h.last_minute_start_hour || 20,
          targetRate: h.starting_target_rate || 0,
          floorRate: h.starting_floor_rate || h.starting_target_rate || 0,
          availableRooms: h.available_rooms,
          totalRooms: Math.max(1, h.total_rooms),
          recentViews: 2,
          previewMode: previewDeals,
        });
        return { hotel: h, deal };
      })
      .filter((item) => item.deal.active);
  }, [hotels, previewDeals]);

  const filtered = useMemo(() => {
    return hotels.filter((hotel) => {
      const matchesCity =
        selectedCity === "All" ||
        hotel.city.toLowerCase() === selectedCity.toLowerCase();
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        hotel.name.toLowerCase().includes(q) ||
        hotel.city.toLowerCase().includes(q) ||
        hotel.address.toLowerCase().includes(q);
      return matchesCity && matchesQuery;
    });
  }, [hotels, selectedCity, query]);

  return (
    <div className="space-y-10">
      {/* After-8 PM Last-Minute Deals Rail */}
      {dealHotels.length > 0 && (
        <section className="rounded-4xl bg-[#111111] text-white p-6 sm:p-7 space-y-5 shadow-crew-float">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC107] text-[#111111] px-3 py-1 text-[11px] font-black uppercase tracking-wider">
                <Flame className="w-3.5 h-3.5 fill-current" />
                After-8 PM Last-Minute Deals
              </span>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                Prices Drop Every Hour Tonight
              </h2>
              <p className="text-xs text-[#BDB7AC]">
                Live occupancy-based drops with surge protection when rooms fill
                fast.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPreviewDeals((v) => !v)}
              className="self-start sm:self-center rounded-full bg-white/10 hover:bg-white/15 border border-white/15 px-3.5 py-1.5 text-[11px] font-bold text-[#FFC107] transition"
            >
              {previewDeals ? "8 PM+ Deal Preview: ON" : "Live Clock Mode"}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {dealHotels.map(({ hotel, deal }) => (
              <Link
                key={hotel.id}
                href={`/h/${hotel.slug}`}
                className="group rounded-3xl bg-white text-[#111111] p-5 flex flex-col justify-between space-y-4 hover:-translate-y-0.5 transition shadow-crew-card"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#9A6B00] bg-[#FFF6D6] px-2.5 py-1 rounded-full">
                      -{deal.dropPercent}% Tonight
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                      {hotel.available_rooms} left
                    </span>
                  </div>
                  <h3 className="text-lg font-black leading-tight">
                    {hotel.name}
                  </h3>
                  <p className="text-xs text-[#5E5A52] flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#D99B00]" />
                    {hotel.city}
                  </p>
                </div>

                <div className="flex items-end justify-between pt-3 border-t border-[#F2ECE0]">
                  <div>
                    <p className="text-[11px] text-[#8A8478] line-through">
                      {formatINR(deal.basePrice)}
                    </p>
                    <p className="text-2xl font-black text-[#111111] leading-none">
                      {formatINR(deal.dealPrice)}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFC107] text-[#111111] font-extrabold px-3.5 py-2 text-xs group-hover:bg-[#F5B400] transition">
                    Claim Deal
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Search + City Filter Bar */}
      <section className="space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#8A8478] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search hotels, cities, or landmarks..."
              className="w-full rounded-full bg-white border border-[#E8E0D0] pl-11 pr-4 py-3 text-sm text-[#111111] placeholder:text-[#8A8478] focus:outline-none focus:border-[#FFC107] shadow-crew-card transition"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {cities.map((city) => {
              const active = selectedCity === city;
              return (
                <button
                  key={city}
                  type="button"
                  onClick={() => setSelectedCity(city)}
                  className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
                    active
                      ? "bg-[#111111] text-white"
                      : "bg-white text-[#5E5A52] border border-[#E8E0D0] hover:border-[#111111]"
                  }`}
                >
                  {city}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hotel Cards Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-4xl bg-white border border-[#E8E0D0] p-10 text-center space-y-3 shadow-crew-card">
            <Sparkles className="w-8 h-8 text-[#D99B00] mx-auto" />
            <h3 className="text-lg font-black text-[#111111]">
              No matching stays found
            </h3>
            <p className="text-sm text-[#5E5A52] max-w-md mx-auto">
              Try another city or onboard your hotel with your Google My Business
              link in under 2 minutes.
            </p>
            <div className="pt-2">
              <Link
                href="/onboard"
                className="inline-flex items-center gap-2 rounded-full bg-[#FFC107] text-[#111111] font-extrabold px-6 py-3 text-sm hover:bg-[#F5B400] shadow-ezo-glow transition"
              >
                Onboard Your Hotel
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((hotel) => (
              <div
                key={hotel.id}
                className="group rounded-4xl bg-white border border-[#E8E0D0] hover:border-[#FFC107] p-6 flex flex-col justify-between transition shadow-crew-card hover:shadow-crew-float"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#5E5A52] bg-[#FAF7F0] border border-[#E8E0D0] px-2.5 py-0.5 rounded-full">
                          <MapPin className="w-3 h-3 text-[#D99B00]" />
                          {hotel.city}
                        </span>
                        {hotel.show_google_rating && hotel.google_rating && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#111111] bg-[#FFF6D6] px-2.5 py-0.5 rounded-full">
                            <Star className="w-3 h-3 fill-[#FFC107] text-[#FFC107]" />
                            {Number(hotel.google_rating).toFixed(1)}
                            {hotel.google_review_count > 0 && (
                              <span className="text-[#5E5A52] font-semibold">
                                ({hotel.google_review_count})
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                      <h3 className="text-xl font-black text-[#111111] leading-tight">
                        {hotel.name}
                      </h3>
                    </div>

                    <span
                      className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full whitespace-nowrap ${
                        hotel.available_rooms > 0
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-red-50 text-red-600 border border-red-200"
                      }`}
                    >
                      {hotel.available_rooms > 0
                        ? `${hotel.available_rooms} Live`
                        : "Sold Out"}
                    </span>
                  </div>

                  <p className="text-xs text-[#5E5A52] line-clamp-2">
                    {hotel.address}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {hotel.hourly_stays_enabled && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5E5A52] bg-[#FAF7F0] px-2.5 py-1 rounded-full">
                        <Clock className="w-3 h-3 text-[#D99B00]" />
                        3h · 6h · 12h · 24h
                      </span>
                    )}
                    {hotel.last_minute_deals_enabled && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9A6B00] bg-[#FFF6D6] px-2.5 py-1 rounded-full">
                        <Flame className="w-3 h-3" />
                        8 PM+ Deals
                      </span>
                    )}
                  </div>

                  <div className="flex items-end justify-between pt-3 border-t border-[#F2ECE0]">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8478]">
                        Direct Rate
                      </p>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        <span className="text-2xl font-black text-[#111111]">
                          {hotel.starting_target_rate !== null
                            ? formatINR(hotel.starting_target_rate)
                            : "—"}
                        </span>
                        {hotel.starting_rack_rate !== null &&
                          hotel.starting_target_rate !== null &&
                          hotel.starting_rack_rate > hotel.starting_target_rate && (
                            <span className="text-xs text-[#8A8478] line-through">
                              {formatINR(hotel.starting_rack_rate)}
                            </span>
                          )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-2.5">
                  <Link
                    href={`/h/${hotel.slug}`}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFC107] text-[#111111] font-extrabold py-3 px-4 text-sm hover:bg-[#F5B400] active:scale-[0.99] transition shadow-ezo-glow"
                  >
                    <Zap className="w-4 h-4 fill-current" />
                    Book Instant
                  </Link>
                  {hotel.ai_phone_number && (
                    <a
                      href={`tel:${hotel.ai_phone_number}`}
                      title="Call AI Receptionist"
                      className="inline-flex items-center justify-center rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] hover:border-[#111111] text-[#111111] p-3 transition"
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
