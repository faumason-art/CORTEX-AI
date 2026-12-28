import { RoomPlaceholder } from "@/rooms/components/RoomPlaceholder";
import type { RoomComponentProps } from "@/rooms/types";

export default function DevelopmentRoom({ room }: RoomComponentProps) {
  return <RoomPlaceholder room={room} />;
}
