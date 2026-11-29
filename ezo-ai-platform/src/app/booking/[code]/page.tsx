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
  UserPlus,
} from "lucide-react";
import { formatINR, getSupabaseAdmin } from "@/lib/supabase";
import KycUploadWidget from "@/components/KycUploadWidget";
import RazorpayPayButton from "@/components/RazorpayPayButton";
import type { Booking } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function BookingPassPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const supabase = getSupabaseAdmin();
  const decodedCode = decodeURIComponent(code).toUpperCase();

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
  const mapsUrl =
    hotel?.gmb_url || `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#111111] pb-16">
      <header className="border-b border-[#E8E0D0] bg-[#FAF7F0]/90 backdrop-blur-xl sticky top-0 z-20">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            href={hotel?.slug ? `/h/${hotel.slug}` : "/"}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5E5A52] hover:text-[#111111]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Hotel
          </Link>
          <span className="text-xs font-black uppercase tracking-widest text-[#9A6B00]">
            EZO Digital Room Pass
          </span>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 pt-6 space-y-5">
        <section className="rounded-4xl bg-white border-2 border-[#FFC107] p-6 sm:p-7 space-y-5 shadow-crew-float">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC107] text-[#111111] px-3 py-1 text-xs font-black uppercase">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {typed.key_handed_over
                ? "Checked In · Key Issued"
                : typed.booking_status}
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-[#5E5A52]">
              {typed.channel.replace("_", " ")}
            </span>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#8A8478]">
              Booking Code
            </p>
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight mt-1">
              {typed.booking_code}
            </h1>
            <p className="text-sm font-bold text-[#5E5A52] mt-2">
              Booked by: {guest?.full_name || "Guest"} · {guest?.phone}
            </p>
            {typed.booked_for === "other" && typed.occupant_name && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#FFF6D6] text-[#8A5F00] px-3 py-1 text-xs font-extrabold">
                <UserPlus className="w-3.5 h-3.5" />
                Staying Guest: {typed.occupant_name} ({typed.occupant_phone})
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8478]">
                Room Number
              </p>
              <p className="text-2xl font-black mt-1 flex items-center gap-1.5">
                <KeyRound className="w-5 h-5 text-[#D99B00]" />
                {room?.room_number || "At Desk"}
              </p>
              <p className="text-[11px] text-[#5E5A52] mt-0.5">
                {room?.floor_label || roomType?.name}
              </p>
            </div>

            <div className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8478]">
                Final Rate
              </p>
              <p className="text-2xl font-black mt-1">
                {formatINR(typed.final_rate)}
              </p>
              <p className="text-[11px] text-[#9A6B00] font-bold mt-0.5">
                {roomType?.name || "Standard"} · {typed.stay_type}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-4 space-y-2 text-xs font-semibold text-[#5E5A52]">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#D99B00] shrink-0" />
              <span>
                Check-in:{" "}
                {new Date(typed.check_in).toLocaleString("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#D99B00] shrink-0" />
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
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#111111] text-white font-extrabold py-3.5 px-4 text-sm hover:bg-neutral-800 transition"
            >
              <Navigation className="w-4 h-4 text-[#FFC107]" />
              Google Maps Directions
            </a>
            {hotel?.ai_phone_number && (
              <a
                href={`tel:${hotel.ai_phone_number}`}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] text-[#111111] font-extrabold py-3.5 px-4 text-sm"
              >
                <PhoneCall className="w-4 h-4" />
                Call Desk
              </a>
            )}
          </div>
        </section>

        <RazorpayPayButton
          bookingCode={typed.booking_code}
          amount={Number(typed.final_rate)}
          hotelName={hotel?.name || "EZO Rooms"}
          guestName={guest?.full_name}
          guestPhone={guest?.phone}
          initialPaymentStatus={typed.payment_status}
        />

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
