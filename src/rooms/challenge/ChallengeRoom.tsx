import { IntelligenceWorkspace } from "@/components/intelligence/IntelligenceWorkspace";
import type { RoomComponentProps } from "@/rooms/types";

export default function ChallengeRoom({ room }: RoomComponentProps) {
  return <IntelligenceWorkspace room={room} />;
}
