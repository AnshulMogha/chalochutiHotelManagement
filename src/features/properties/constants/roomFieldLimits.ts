export const ROOM_SIZE_MIN = 1;
export const ROOM_SIZE_MAX_SQFT = 10_000;
export const ROOM_SIZE_MAX_SQM = 1_000;
export const ROOM_INVENTORY_MIN = 1;
export const ROOM_INVENTORY_MAX = 500;
export const ROOM_DESCRIPTION_MAX = 1_000;
export const CUSTOM_POLICY_MAX = 3_000;

export function maxRoomSizeForUnit(unit: "SQFT" | "SQM"): number {
  return unit === "SQM" ? ROOM_SIZE_MAX_SQM : ROOM_SIZE_MAX_SQFT;
}

export function clampRoomSize(
  value: number,
  unit: "SQFT" | "SQM",
): number {
  const max = maxRoomSizeForUnit(unit);
  if (!Number.isFinite(value) || value < ROOM_SIZE_MIN) return value;
  return Math.min(value, max);
}

export function clampRoomInventory(value: number): number {
  if (!Number.isFinite(value)) return value;
  if (value < ROOM_INVENTORY_MIN) return value;
  return Math.min(value, ROOM_INVENTORY_MAX);
}