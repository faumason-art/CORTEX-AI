import type { ComponentType } from "react";
import type { LucideIcon } from "lucide-react";
import type { SystemId } from "@/lib/systems";

export type RoomId = SystemId;

export type RoomComponentProps = {
  room: RoomDefinition;
};

export type RoomDefinition = {
  id: RoomId;
  numeral: string;
  name: string;
  domain: string;
  purpose: string;
  signals: string[];
  icon: LucideIcon;
  status: "active";
  component: ComponentType<RoomComponentProps>;
};
