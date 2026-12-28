import { RoomPlaceholder } from "@/rooms/components/RoomPlaceholder";
import type { RoomComponentProps } from "@/rooms/types";

export default function FinancialRoom({ room }: RoomComponentProps) {
  return <RoomPlaceholder room={room} />;
}
