import type { MediaTag } from "./types";

/** Maximum photos/videos per upload (onboarding and property Photos & Videos). */
export const MAX_FILES_PER_UPLOAD = 50;

export const MEDIA_TAGS: { value: MediaTag; label: string }[] = [
  { value: "EXTERIOR", label: "Exterior" },
  { value: "LOBBY", label: "Lobby" },
  { value: "RECEPTION", label: "Reception" },
  { value: "ROOM", label: "Room" },
  { value: "BEDROOM", label: "Bedroom" },
  { value: "BATHROOM", label: "Bathroom" },
  { value: "KITCHEN", label: "Kitchen" },
  { value: "BALCONY", label: "Balcony" },
  { value: "RESTAURANT", label: "Restaurant" },
  { value: "POOL", label: "Pool" },
  { value: "GYM", label: "Gym" },
  { value: "SPA", label: "Spa" },
  { value: "CONFERENCE", label: "Conference" },
  { value: "VIEW", label: "View" },
  { value: "OTHER", label: "Other" },
];

