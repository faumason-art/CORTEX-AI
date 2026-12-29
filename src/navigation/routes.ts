import type { RoomId } from "@/rooms/types";

export const CORTEX_ROUTES = {
  brain: "/",
  welcome: "/welcome",
  environment: "/cortex",
  settings: "/settings",
} as const;

export function roomRoute(id: RoomId): string {
  return `/cortex/${id}`;
}
