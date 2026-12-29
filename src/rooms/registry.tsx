import { SYSTEMS } from "@/lib/systems";
import ChallengeRoom from "./challenge/ChallengeRoom";
import DevelopmentRoom from "./development/DevelopmentRoom";
import FinancialRoom from "./financial/FinancialRoom";
import InvestmentRoom from "./investment/InvestmentRoom";
import LegalRoom from "./legal/LegalRoom";
import MarketRoom from "./market/MarketRoom";
import MarketingRoom from "./marketing/MarketingRoom";
import type { RoomDefinition, RoomId } from "./types";

const ROOM_COMPONENTS: Record<RoomId, RoomDefinition["component"]> = {
  market: MarketRoom,
  financial: FinancialRoom,
  legal: LegalRoom,
  development: DevelopmentRoom,
  marketing: MarketingRoom,
  investment: InvestmentRoom,
  challenge: ChallengeRoom,
};

export const ROOMS: RoomDefinition[] = SYSTEMS.map((system) => ({
  id: system.id,
  numeral: system.numeral,
  name: system.name,
  domain: system.domain,
  purpose: system.description,
  signals: system.signals,
  icon: system.icon,
  status: "active",
  component: ROOM_COMPONENTS[system.id],
}));

const ROOM_IDS = new Set<string>(ROOMS.map((room) => room.id));

export function isRoomId(value: string): value is RoomId {
  return ROOM_IDS.has(value);
}

export function getRoom(id: string): RoomDefinition | null {
  return isRoomId(id) ? (ROOMS.find((room) => room.id === id) ?? null) : null;
}
