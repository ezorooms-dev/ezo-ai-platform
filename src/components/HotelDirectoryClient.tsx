"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  Phone,
  Search,
  Sparkles,
  ArrowRight,
  BedDouble,
  Zap,
} from "lucide-react";
import { formatINR } from "@/lib/supabase";

export interface DirectoryHotel {
  id: string;
  name: string;
  slug: string;
  city: string;
  address: string;
  ai_phone_number: string | null;
  starting_target_rate: number | null;
  starting_rack_rate: number | null;
  available_rooms: number;
  room_type_count: number;
}

export default function HotelDirectoryClient({
  hotels,
}: {
  hotels: DirectoryHotel[];
}) {
  const [selectedCity, setSelectedCity] = useState<string>("All");
  const [query, setQuery] = useState<string>("");

  const cities = useMemo(() => {
    const unique = Array.from(new Set(hotels.map((h) => h.city).filter(Boolean)));
    return ["All", ...unique.sort()];
  }, [hotels]);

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
    <section className="space-y-6">
      {/* Search + City Filter Bar */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#A3A3A3] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search hotels, cities, or areas..."
            className="w-full rounded-2xl bg-[#141414] border border-[#262626] pl-11 pr-4 py-3 text-sm text-white placeholder:text-[#737373] focus:outline-none focus:border-[#FFC107] transition"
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
                className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  active
                    ? "bg-[#FFC107] text-[#0A0A0A]"
                    : "bg-[#141414] text-[#D4D4D4] border border-[#262626] hover:border-[#FFC107]/60"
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
        <div className="rounded-3xl bg-[#141414] border border-[#262626] p-10 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-[#FFC107] mx-auto" />
          <h3 className="text-lg font-bold">No matching hotels found</h3>
          <p className="text-sm text-[#A3A3A3] max-w-md mx-auto">
            Try another city filter or onboard your first property in under 2
            minutes.
          </p>
          <div className="pt-2">
            <Link
              href="/onboard"
              className="inline-flex items-center gap-2 rounded-2xl bg-[#FFC107] text-[#0A0A0A] font-bold px-5 py-3 text-sm hover:bg-[#FFB300] transition"
            >
              Onboard a Hotel
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((hotel) => (
            <div
              key={hotel.id}
              className="group rounded-3xl bg-[#141414] border border-[#262626] hover:border-[#FFC107]/70 p-6 flex flex-col justify-between transition shadow-ezo-card"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#FFC107] bg-[#FFC107]/10 px-2.5 py-1 rounded-full">
                      <MapPin className="w-3 h-3" />
                      {hotel.city}
                    </span>
                    <h3 className="text-xl font-extrabold text-white mt-2.5 leading-tight">
                      {hotel.name}
                    </h3>
                  </div>

                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${
                      hotel.available_rooms > 0
                        ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                        : "bg-red-500/15 text-red-400 border border-red-500/30"
                    }`}
                  >
                    {hotel.available_rooms > 0
                      ? `${hotel.available_rooms} Live`
                      : "Sold Out"}
                  </span>
                </div>

                <p className="text-xs text-[#A3A3A3] line-clamp-2">
                  {hotel.address}
                </p>

                <div className="flex items-center justify-between pt-2 border-t border-[#262626]">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#A3A3A3]">
                      Direct Walk-in Rate
                    </p>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="text-2xl font-black text-[#FFC107]">
                        {hotel.starting_target_rate !== null
                          ? formatINR(hotel.starting_target_rate)
                          : "—"}
                      </span>
                      {hotel.starting_rack_rate !== null &&
                        hotel.starting_target_rate !== null &&
                        hotel.starting_rack_rate > hotel.starting_target_rate && (
                          <span className="text-xs text-[#737373] line-through">
                            {formatINR(hotel.starting_rack_rate)}
                          </span>
                        )}
                    </div>
                  </div>
                  <div className="text-right text-xs text-[#A3A3A3] flex items-center gap-1">
                    <BedDouble className="w-4 h-4 text-[#FFC107]" />
                    <span>{hotel.room_type_count} types</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-2.5">
                <Link
                  href={`/h/${hotel.slug}`}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFC107] text-[#0A0A0A] font-extrabold py-3 px-4 text-sm hover:bg-[#FFB300] active:scale-[0.99] transition"
                >
                  <Zap className="w-4 h-4 fill-current" />
                  Book Instant
                </Link>
                {hotel.ai_phone_number && (
                  <a
                    href={`tel:${hotel.ai_phone_number}`}
                    title="Call AI Receptionist"
                    className="inline-flex items-center justify-center rounded-2xl bg-[#0A0A0A] border border-[#262626] hover:border-[#FFC107] text-white p-3 transition"
                  >
                    <Phone className="w-4 h-4 text-[#FFC107]" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
