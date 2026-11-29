import { notFound } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/supabase";
import DashboardClient from "@/components/DashboardClient";
import type { Booking, CallLog, Hotel, Room, RoomType } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HotelDashboardPage({
  params,
}: {
  params: Promise<{ hotelId: string }>;
}) {
  const { hotelId } = await params;
  const supabase = getSupabaseAdmin();

  const [hotelRes, bookingsRes, roomsRes, roomTypesRes, callLogsRes] =
    await Promise.all([
      supabase.from("hotels").select("*").eq("id", hotelId).single(),
      supabase
        .from("bookings")
        .select("*, guests(*), rooms(*), room_types(*)")
        .eq("hotel_id", hotelId)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("rooms")
        .select("*")
        .eq("hotel_id", hotelId)
        .order("room_number", { ascending: true }),
      supabase
        .from("room_types")
        .select("*")
        .eq("hotel_id", hotelId)
        .order("target_rate", { ascending: true }),
      supabase
        .from("call_logs")
        .select("*")
        .eq("hotel_id", hotelId)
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
      initialRoomTypes={(roomTypesRes.data ?? []) as RoomType[]}
      initialCallLogs={(callLogsRes.data ?? []) as CallLog[]}
    />
  );
}
