import { notFound } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/supabase";
import QrBookingClient, {
  RoomTypeWithAvailability,
} from "@/components/QrBookingClient";
import type { Hotel, RoomType } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HotelQrDeskPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = getSupabaseAdmin();

  const { data: hotel, error } = await supabase
    .from("hotels")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .single();

  if (error || !hotel) {
    notFound();
  }

  const [roomTypesRes, roomsRes] = await Promise.all([
    supabase
      .from("room_types")
      .select("*")
      .eq("hotel_id", hotel.id)
      .order("target_rate", { ascending: true }),
    supabase
      .from("rooms")
      .select("id, room_type_id, status")
      .eq("hotel_id", hotel.id),
  ]);

  const rawRoomTypes = (roomTypesRes.data ?? []) as RoomType[];
  const allRooms = roomsRes.data ?? [];
  const availableRooms = allRooms.filter((r) => r.status === "available");

  const roomTypesWithCounts: RoomTypeWithAvailability[] = rawRoomTypes.map(
    (rt) => ({
      ...rt,
      available_count: availableRooms.filter((r) => r.room_type_id === rt.id)
        .length,
      total_count: allRooms.filter((r) => r.room_type_id === rt.id).length,
    })
  );

  return (
    <QrBookingClient
      hotel={hotel as Hotel}
      roomTypes={roomTypesWithCounts}
      totalHotelRooms={allRooms.length}
      availableHotelRooms={availableRooms.length}
    />
  );
}
