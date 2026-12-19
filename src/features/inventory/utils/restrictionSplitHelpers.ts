import type {
  RestrictionLayerView,
  RestrictionNightBreakdown,
  RestrictionScope,
} from "../services/inventoryService";
import type { InventoryCutoffType } from "../type";

export type RestrictionTarget =
  | { scope: "HOTEL" }
  | { scope: "ROOM"; roomId: number }
  | { scope: "ROOM_RATE_PLAN"; roomId: number; ratePlanId: number };

export interface RestrictionCellValues {
  sellStatus: "OPEN" | "CLOSED" | "STOP_SELL" | null;
  minStay: number | null;
  maxStay: number | null;
  cta: boolean | null;
  ctd: boolean | null;
  cutoffType: InventoryCutoffType | null;
  cutoffHours: number | null;
  bookingCutoffTime: string | null;
}

export const EMPTY_RESTRICTION_CELL: RestrictionCellValues = {
  sellStatus: null,
  minStay: null,
  maxStay: null,
  cta: null,
  ctd: null,
  cutoffType: null,
  cutoffHours: null,
  bookingCutoffTime: null,
};

export function layerToCell(layer?: RestrictionLayerView | null): RestrictionCellValues {
  if (!layer) return { ...EMPTY_RESTRICTION_CELL };
  return {
    sellStatus: layer.sellStatus ?? null,
    minStay: layer.minStay ?? null,
    maxStay: layer.maxStay ?? null,
    cta: typeof layer.closeToArrival === "boolean" ? layer.closeToArrival : null,
    ctd:
      typeof layer.closeToDeparture === "boolean"
        ? layer.closeToDeparture
        : null,
    cutoffType: layer.cutoffType ?? null,
    cutoffHours: layer.cutoffHours ?? null,
    bookingCutoffTime: layer.bookingCutoffTime ?? null,
  };
}

export function findLayer(
  night: RestrictionNightBreakdown | undefined,
  target: RestrictionTarget,
): RestrictionLayerView | undefined {
  if (!night) return undefined;
  return (night.layers ?? []).find((layer) => {
    if (layer.scope !== target.scope) return false;
    if (target.scope === "HOTEL") return true;
    if (target.scope === "ROOM") return layer.roomId === target.roomId;
    return (
      layer.roomId === target.roomId && layer.ratePlanId === target.ratePlanId
    );
  });
}

export function getCellForDate(
  nights: RestrictionNightBreakdown[],
  date: string,
  target: RestrictionTarget,
): RestrictionCellValues {
  const night = nights.find((item) => item.date === date);
  return layerToCell(findLayer(night, target));
}

export function countConfiguredRules(cell: RestrictionCellValues): number {
  let count = 0;
  if (cell.sellStatus) count += 1;
  if (cell.minStay != null) count += 1;
  if (cell.maxStay != null) count += 1;
  if (cell.cutoffType) count += 1;
  if (typeof cell.cta === "boolean") count += 1;
  if (typeof cell.ctd === "boolean") count += 1;
  return count;
}

export function formatScopeSummary(cell: RestrictionCellValues): string {
  const min = cell.minStay != null ? String(cell.minStay) : "—";
  const max = cell.maxStay != null ? String(cell.maxStay) : "—";
  const cta =
    cell.cta === true ? "Yes" : cell.cta === false ? "No" : "—";
  const ctd =
    cell.ctd === true ? "Yes" : cell.ctd === false ? "No" : "—";
  return `Min ${min} · Max ${max} · CTA: ${cta} · CTD: ${ctd}`;
}

export function isSellOpen(status: RestrictionCellValues["sellStatus"]): boolean {
  return status !== "CLOSED" && status !== "STOP_SELL";
}

export function scopeLabel(scope: RestrictionScope): string {
  if (scope === "HOTEL") return "Hotel Default";
  if (scope === "ROOM") return "Room Default";
  return "Rate Plan";
}
