import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ROOMS, getRoom } from "@/rooms/registry";
import { RoomWorkspace } from "@/rooms/RoomWorkspace";

type RoomPageProps = {
  params: Promise<{ roomId: string }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return ROOMS.map((room) => ({ roomId: room.id }));
}

export async function generateMetadata({
  params,
}: RoomPageProps): Promise<Metadata> {
  const { roomId } = await params;
  const room = getRoom(roomId);
  return {
    title: room ? `${room.name} · CORTEX AI` : "CORTEX AI",
  };
}

export default async function RoomPage({ params }: RoomPageProps) {
  const { roomId } = await params;
  const room = getRoom(roomId);
  if (!room) notFound();
  return <RoomWorkspace roomId={room.id} />;
}
