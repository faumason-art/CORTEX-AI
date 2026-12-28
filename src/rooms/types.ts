import type { ComponentType } from "react";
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
  status: "shell";
  component: ComponentType<RoomComponentProps>;
};
