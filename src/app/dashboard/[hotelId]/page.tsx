import { notFound } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/supabase";
import DashboardClient from "@/components/DashboardClient";
import type { Booking, CallLog, Hotel, Room } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HotelDashboardPage({
  params,
}: {
  params: { hotelId: string };
}) {
  const supabase = getSupabaseAdmin();

  const [hotelRes, bookingsRes, roomsRes, callLogsRes] = await Promise.all([
    supabase.from("hotels").select("*").eq("id", params.hotelId).single(),
    supabase
      .from("bookings")
      .select("*, guests(*), rooms(*), room_types(*)")
      .eq("hotel_id", params.hotelId)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("rooms").select("*").eq("hotel_id", params.hotelId),
    supabase
      .from("call_logs")
      .select("*")
      .eq("hotel_id", params.hotelId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (hotelRes.error || !hotelRes.data) {
    notFound();
  }

  return (
    <DashboardClient
      initialHotel={hotelRes.data as Hotel}
      initialBookings={(bookingsRes.data ?? []) as Booking[]}
      initialRooms={(roomsRes.data ?? []) as Room[]}
      initialCallLogs={(callLogsRes.data ?? []) as CallLog[]}
    />
  );
}
