import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CheckCircle2,
  KeyRound,
  MapPin,
  Navigation,
  PhoneCall,
  Calendar,
  ArrowLeft,
} from "lucide-react";
import { formatINR, getSupabaseAdmin } from "@/lib/supabase";
import KycUploadWidget from "@/components/KycUploadWidget";
import type { Booking } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function BookingPassPage({
  params,
}: {
  params: { code: string };
}) {
  const supabase = getSupabaseAdmin();
  const decodedCode = decodeURIComponent(params.code).toUpperCase();

  const { data: booking, error } = await supabase
    .from("bookings")
    .select("*, hotels(*), room_types(*), rooms(*), guests(*)")
    .eq("booking_code", decodedCode)
    .single();

  if (error || !booking) {
    notFound();
  }

  const typed = booking as Booking;
  const hotel = typed.hotels;
  const room = typed.rooms;
  const roomType = typed.room_types;
  const guest = typed.guests;

  const mapsQuery = encodeURIComponent(
    `${hotel?.name || ""}, ${hotel?.address || ""}, ${hotel?.city || ""}`
  );
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white pb-16">
      <header className="border-b border-[#262626] bg-[#0A0A0A]/90 backdrop-blur-xl sticky top-0 z-20">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            href={hotel?.slug ? `/h/${hotel.slug}` : "/"}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A3A3A3] hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Hotel
          </Link>
          <span className="text-xs font-black uppercase tracking-widest text-[#FFC107]">
            EZO Digital Room Pass
          </span>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 pt-6 space-y-5">
        {/* Main Room Pass Card */}
        <section className="rounded-4xl bg-[#FFC107] text-[#0A0A0A] p-6 sm:p-7 space-y-6 shadow-ezo-glow">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] text-[#FFC107] px-3 py-1 text-xs font-extrabold uppercase">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {typed.key_handed_over
                ? "Checked In · Key Issued"
                : typed.booking_status}
            </span>
            <span className="text-xs font-extrabold uppercase tracking-wider opacity-80">
              {typed.channel.replace("_", " ")}
            </span>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-widest opacity-75">
              Booking Code
            </p>
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight mt-1">
              {typed.booking_code}
            </h1>
            <p className="text-sm font-bold mt-2">
              Guest: {guest?.full_name || "Guest"} · {guest?.phone}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#0A0A0A] text-white p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#A3A3A3]">
                Room Number
              </p>
              <p className="text-2xl font-black text-[#FFC107] mt-1 flex items-center gap-1.5">
                <KeyRound className="w-5 h-5" />
                {room?.room_number || "Assigned at Desk"}
              </p>
              <p className="text-[11px] text-[#A3A3A3] mt-0.5">
                {room?.floor_label || roomType?.name}
              </p>
            </div>

            <div className="rounded-2xl bg-[#0A0A0A] text-white p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#A3A3A3]">
                Final Rate
              </p>
              <p className="text-2xl font-black text-white mt-1">
                {formatINR(typed.final_rate)}
              </p>
              <p className="text-[11px] text-[#FFC107] mt-0.5">
                {roomType?.name || "Standard"} · {typed.stay_type}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#0A0A0A]/10 p-4 space-y-2 text-xs font-semibold">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 shrink-0" />
              <span>
                Check-in:{" "}
                {new Date(typed.check_in).toLocaleString("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 shrink-0" />
              <span>
                {hotel?.name} — {hotel?.address}, {hotel?.city}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0A0A0A] text-[#FFC107] font-extrabold py-3.5 px-4 text-sm hover:bg-neutral-900 transition"
            >
              <Navigation className="w-4 h-4" />
              Google Maps Directions
            </a>
            {hotel?.ai_phone_number && (
              <a
                href={`tel:${hotel.ai_phone_number}`}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0A0A0A]/15 text-[#0A0A0A] font-extrabold py-3.5 px-4 text-sm hover:bg-[#0A0A0A]/25 transition"
              >
                <PhoneCall className="w-4 h-4" />
                Call Desk
              </a>
            )}
          </div>
        </section>

        {/* KYC Upload Widget */}
        <KycUploadWidget
          bookingCode={typed.booking_code}
          existingIdType={guest?.id_type}
          existingIdMasked={guest?.id_number_masked}
          existingDocumentUrl={guest?.id_document_url}
        />
      </main>
    </div>
  );
}
