import { useCallback, useEffect, useState } from "react";
import { RestrictionSplitPanel } from "./RestrictionSplitPanel";
import { inventoryService } from "../services/inventoryService";
import { rateService } from "../services/rateService";
import type { InventoryRoom, RatesRoom } from "../type";
import type { RestrictionNightBreakdown } from "../services/inventoryService";
import {
  getCellForDate,
  type RestrictionCellValues,
  type RestrictionTarget,
} from "../utils/restrictionSplitHelpers";

interface RestrictionsSplitViewProps {
  hotelId: string;
  fromDate: string;
  toDate: string;
  dates: Date[];
  customerType: string;
  canEdit: boolean;
  showToast: (message: string, type: "success" | "error") => void;
}

export function RestrictionsSplitView({
  hotelId,
  fromDate,
  toDate,
  dates,
  customerType,
  canEdit,
  showToast,
}: RestrictionsSplitViewProps) {
  const [rooms, setRooms] = useState<InventoryRoom[]>([]);
  const [rateRooms, setRateRooms] = useState<RatesRoom[]>([]);
  const [nights, setNights] = useState<RestrictionNightBreakdown[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<RestrictionTarget>({ scope: "HOTEL" });
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [inventoryRooms, rates, breakdown] = await Promise.all([
        inventoryService.getCalendar(hotelId, fromDate, toDate),
        rateService.getCalendar(hotelId, fromDate, toDate, customerType),
        inventoryService.getRestrictionsBreakdown(hotelId, fromDate, toDate),
      ]);
      setRooms(inventoryRooms);
      setRateRooms(rates.rooms);
      setNights(breakdown.nights ?? []);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Failed to load restrictions";
      showToast(message, "error");
      setRooms([]);
      setRateRooms([]);
      setNights([]);
    } finally {
      setLoading(false);
    }
  }, [hotelId, fromDate, toDate, customerType, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setSelected({ scope: "HOTEL" });
  }, [hotelId]);

  const handlePatchDay = async (
    date: string,
    patch: Partial<RestrictionCellValues>,
  ) => {
    if (!canEdit) return;
    const current = getCellForDate(nights, date, selected);
    const next = { ...current, ...patch };
    const field = Object.keys(patch)[0] ?? "cell";
    const key =
      field === "sellStatus"
        ? `${date}-status`
        : field.startsWith("cutoff") || field === "bookingCutoffTime"
          ? `${date}-cutoff`
          : `${date}-${field}`;
    setSavingKey(key);

    const payload = {
      from: date,
      to: date,
      ...(next.sellStatus ? { status: next.sellStatus } : {}),
      cta: next.cta,
      ctd: next.ctd,
      minStay: next.minStay,
      maxStay: next.maxStay,
      ...(next.cutoffType
        ? {
            cutoffType: next.cutoffType,
            ...(next.cutoffHours != null ? { cutoffHours: next.cutoffHours } : {}),
            ...(next.bookingCutoffTime
              ? { bookingCutoffTime: next.bookingCutoffTime }
              : {}),
          }
        : {}),
    };

    try {
      await inventoryService.bulkUpdateRestrictions(hotelId, payload, {
        scope: selected.scope,
        roomId: selected.scope === "HOTEL" ? undefined : selected.roomId,
        ratePlanId:
          selected.scope === "ROOM_RATE_PLAN" ? selected.ratePlanId : undefined,
      });
      const breakdown = await inventoryService.getRestrictionsBreakdown(
        hotelId,
        fromDate,
        toDate,
      );
      setNights(breakdown.nights ?? []);
      showToast("Restriction updated.", "success");
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Failed to update restriction";
      showToast(message, "error");
      throw error;
    } finally {
      setSavingKey(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center py-12">
        <span className="text-sm text-slate-500">Loading restrictions...</span>
      </div>
    );
  }

  return (
    <div className="h-full min-h-0 overflow-hidden">
    <RestrictionSplitPanel
      rooms={rooms}
      rateRooms={rateRooms}
      nights={nights}
      dates={dates}
      selected={selected}
      onSelect={setSelected}
      canEdit={canEdit}
      savingKey={savingKey}
      onPatchDay={handlePatchDay}
    />
    </div>
  );
}
