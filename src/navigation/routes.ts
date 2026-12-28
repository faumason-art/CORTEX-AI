import type { RoomId } from "@/rooms/types";

export const CORTEX_ROUTES = {
  brain: "/",
  welcome: "/welcome",
  environment: "/cortex",
} as const;

export function roomRoute(id: RoomId): string {
  return `/cortex/${id}`;
}
