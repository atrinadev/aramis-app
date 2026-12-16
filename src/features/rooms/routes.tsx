import type { RouteDefinition } from "@/lib/route-types";
import { RoomForm } from "./room-form";
import { RoomsList } from "./rooms-list";

export const roomRoutes: RouteDefinition[] = [
  { pattern: "rooms", render: () => <RoomsList /> },
  { pattern: "rooms/new", render: () => <RoomForm /> },
  { pattern: "rooms/:id/edit", render: ({ id }) => <RoomForm editId={id} /> },
];
