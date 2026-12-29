import { IntelligenceWorkspace } from "@/components/intelligence/IntelligenceWorkspace";
import type { RoomComponentProps } from "@/rooms/types";

export default function LegalRoom({ room }: RoomComponentProps) {
  return <IntelligenceWorkspace room={room} />;
}
