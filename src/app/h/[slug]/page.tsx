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
  params: { slug: string };
}) {
  const supabase = getSupabaseAdmin();

  const { data: hotel, error } = await supabase
    .from("hotels")
    .select("*")
    .eq("slug", params.slug)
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
      .eq("hotel_id", hotel.id)
      .eq("status", "available"),
  ]);

  const rawRoomTypes = (roomTypesRes.data ?? []) as RoomType[];
  const availableRooms = roomsRes.data ?? [];

  const roomTypesWithCounts: RoomTypeWithAvailability[] = rawRoomTypes.map(
    (rt) => ({
      ...rt,
      available_count: availableRooms.filter((r) => r.room_type_id === rt.id)
        .length,
    })
  );

  return (
    <QrBookingClient hotel={hotel as Hotel} roomTypes={roomTypesWithCounts} />
  );
}
