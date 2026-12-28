import { RoomPlaceholder } from "@/rooms/components/RoomPlaceholder";
import type { RoomComponentProps } from "@/rooms/types";

export default function MarketRoom({ room }: RoomComponentProps) {
  return <RoomPlaceholder room={room} />;
}
