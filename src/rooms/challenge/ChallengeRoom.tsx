import { RoomPlaceholder } from "@/rooms/components/RoomPlaceholder";
import type { RoomComponentProps } from "@/rooms/types";

export default function ChallengeRoom({ room }: RoomComponentProps) {
  return <RoomPlaceholder room={room} />;
}
