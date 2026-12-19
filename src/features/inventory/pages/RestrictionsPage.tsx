import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  addDays,
  format,
  isBefore,
  isSameDay,
  startOfToday,
} from "date-fns";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { RestrictionSplitPanel } from "../inventoryComponents/RestrictionSplitPanel";
import { inventoryService } from "../services/inventoryService";
import { rateService } from "../services/rateService";
import type { InventoryRoom, RatesRoom } from "../type";
import type { RestrictionNightBreakdown } from "../services/inventoryService";
import type {
  RestrictionCellValues,
  RestrictionTarget,
} from "../utils/restrictionSplitHelpers";
import {
  getCellForDate,
} from "../utils/restrictionSplitHelpers";
import { Toast, useToast } from "@/components/ui/Toast";
import { useAuth } from "@/hooks";
import { canEditModule } from "@/lib/permissions";
import { ROUTES } from "@/constants";

export default function RestrictionsPage() {
  const { user } = useAuth();
  const isReadOnly = !canEditModule(user, "RATES_INVENTORY");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const hotelId = searchParams.get("hotelId");
  const { toast, showToast, hideToast } = useToast();

  const today = useMemo(() => startOfToday(), []);
  const [baseDate, setBaseDate] = useState(today);
  const fromDate = format(baseDate, "yyyy-MM-dd");
  const toDate = format(addDays(baseDate, 6), "yyyy-MM-dd");
  const dates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(baseDate, i)),
    [baseDate],
  );

  const [rooms, setRooms] = useState<InventoryRoom[]>([]);
  const [rateRooms, setRateRooms] = useState<RatesRoom[]>([]);
  const [nights, setNights] = useState<RestrictionNightBreakdown[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<RestrictionTarget>({ scope: "HOTEL" });
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!hotelId) return;
    setLoading(true);
    try {
      const [inventoryRooms, rates, breakdown] = await Promise.all([
        inventoryService.getCalendar(hotelId, fromDate, toDate),
        rateService.getCalendar(hotelId, fromDate, toDate, "RETAIL"),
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
  }, [hotelId, fromDate, toDate, showToast]);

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
    if (!hotelId || isReadOnly) return;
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

  const prevWeek = addDays(baseDate, -7);
  const canGoPrev = !isBefore(prevWeek, today) || isSameDay(prevWeek, today);

  if (!hotelId) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <span className="text-sm text-gray-600">Missing hotel ID</span>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-slate-100 px-6 py-5">
      <div className="mx-auto flex h-full min-h-0 w-full max-w-[1400px] flex-col">
        <div className="mb-4 flex shrink-0 items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                navigate(
                  `${ROUTES.ROOM_INVENTORY.LIST}?hotelId=${encodeURIComponent(hotelId)}`,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="w-4 h-4" />
              Inventory
            </button>
            <div>
              <h1 className="text-lg font-semibold text-slate-900">
                Restrictions
              </h1>
              <p className="text-xs text-slate-500">
                Hotel, room, and rate-plan rules for the selected week
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center border border-slate-300 rounded-lg bg-white overflow-hidden">
              <button
                type="button"
                disabled={!canGoPrev}
                onClick={() => setBaseDate(prevWeek)}
                className="p-2 border-r border-slate-300 disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 text-sm font-semibold text-slate-700 tabular-nums">
                {format(baseDate, "dd MMM")} – {format(addDays(baseDate, 6), "dd MMM yyyy")}
              </span>
              <button
                type="button"
                onClick={() => setBaseDate(addDays(baseDate, 7))}
                className="p-2 border-l border-slate-300 hover:bg-slate-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              disabled={isReadOnly}
              onClick={() =>
                navigate(
                  `/restrictions/bulk-update?hotelId=${encodeURIComponent(hotelId)}`,
                )
              }
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:pointer-events-none"
            >
              Bulk Update
            </button>
          </div>
        </div>

        {isReadOnly && (
          <div className="mb-4 shrink-0 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            You have view-only access for Rate & Inventory.
          </div>
        )}

        {loading ? (
          <div className="flex flex-1 items-center justify-center py-16 text-sm text-slate-500">
            Loading restrictions...
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-hidden">
            <RestrictionSplitPanel
              rooms={rooms}
              rateRooms={rateRooms}
              nights={nights}
              dates={dates}
              selected={selected}
              onSelect={setSelected}
              canEdit={!isReadOnly}
              savingKey={savingKey}
              onPatchDay={handlePatchDay}
            />
          </div>
        )}
      </div>

      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
        duration={toast.type === "error" ? 9000 : 3000}
      />
    </div>
  );
}
