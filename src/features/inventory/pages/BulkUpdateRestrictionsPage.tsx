import { useState, useMemo, useRef, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  format,
  addDays,
  startOfToday,
  isBefore,
  isSameDay,
  differenceInDays,
} from "date-fns";
import { ArrowLeft, Calendar } from "lucide-react";
import {
  inventoryService,
  type RestrictionScope,
} from "../services/inventoryService";
import { mapHotelRoomUuidsToNumericRoomIds } from "../utils/mapHotelRoomUuidsToNumericRoomIds";
import {
  buildBulkRestrictionsCutoff,
  resolveRestrictionTriState,
  type CutoffPreset,
} from "../utils/rateHelpers";
import { CutoffFormSection } from "../inventoryComponents/CutoffFormSection";
import { Toast, useToast } from "@/components/ui/Toast";
import { useAuth } from "@/hooks";
import { canEditModule } from "@/lib/permissions";
import {
  adminService,
  type HotelRoom,
  type RatePlan as AdminRatePlan,
} from "@/features/admin/services/adminService";

const SCOPE_OPTIONS: Array<{
  value: RestrictionScope;
  label: string;
  hint: string;
}> = [
  {
    value: "HOTEL",
    label: "Entire hotel",
    hint: "Applies hotel-wide. Dual-writes existing inventory rows for calendar readers.",
  },
  {
    value: "ROOM",
    label: "Room type",
    hint: "Applies only to the selected room type (all rate plans under that room).",
  },
  {
    value: "ROOM_RATE_PLAN",
    label: "Room + rate plan",
    hint: "Applies only to the selected room type and rate plan combination.",
  },
];

export default function BulkUpdateRestrictionsPage() {
  const { user } = useAuth();
  const isReadOnly = !canEditModule(user, "RATES_INVENTORY");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast, showToast, hideToast } = useToast();

  const hotelId = searchParams.get("hotelId");

  const today = useMemo(() => startOfToday(), []);
  const defaultEndDate = useMemo(() => addDays(today, 6), [today]);

  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(defaultEndDate);

  const [scope, setScope] = useState<RestrictionScope>("HOTEL");
  const [rooms, setRooms] = useState<HotelRoom[]>([]);
  const [roomIdMapping, setRoomIdMapping] = useState<Record<string, number>>(
    {},
  );
  const [selectedRoomUuid, setSelectedRoomUuid] = useState<string>("");
  const [ratePlans, setRatePlans] = useState<AdminRatePlan[]>([]);
  const [selectedRatePlanId, setSelectedRatePlanId] = useState<string>("");
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [loadingRatePlans, setLoadingRatePlans] = useState(false);

  const [blockInventory, setBlockInventory] = useState(false);
  const [unblockInventory, setUnblockInventory] = useState(false);

  const [cta, setCta] = useState(false);
  const [inactivateCta, setInactivateCta] = useState(false);

  const [ctd, setCtd] = useState(false);
  const [inactivateCtd, setInactivateCtd] = useState(false);

  const [minStay, setMinStay] = useState<string>("");
  const [maxStay, setMaxStay] = useState<string>("");
  const [cutoffPreset, setCutoffPreset] = useState<CutoffPreset>("");
  const [cutoffHours, setCutoffHours] = useState<string>("");
  const [fixedCutoffTime, setFixedCutoffTime] = useState<string>("");
  const [cutoffError, setCutoffError] = useState<string | null>(null);
  const startDateInputRef = useRef<HTMLInputElement | null>(null);
  const endDateInputRef = useRef<HTMLInputElement | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const openDatePicker = (input: HTMLInputElement | null) => {
    if (!input) return;
    input.focus();
    if ("showPicker" in input && typeof input.showPicker === "function") {
      input.showPicker();
      return;
    }
    input.click();
  };

  useEffect(() => {
    if (!hotelId) return;
    let cancelled = false;
    const load = async () => {
      setLoadingRooms(true);
      try {
        const data = await adminService.getHotelAdminRooms(hotelId);
        if (cancelled) return;
        const activeRooms = (data.rooms || []).filter(
          (room) => room.active !== false,
        );
        setRooms(activeRooms);

        const fromStr = format(today, "yyyy-MM-dd");
        const toStr = format(addDays(today, 6), "yyyy-MM-dd");
        const mapping = await mapHotelRoomUuidsToNumericRoomIds(
          hotelId,
          activeRooms,
          "RETAIL",
          { from: fromStr, to: toStr },
        );
        if (cancelled) return;
        setRoomIdMapping(mapping);
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Failed to load rooms";
        showToast(message, "error");
        setRooms([]);
        setRoomIdMapping({});
      } finally {
        if (!cancelled) setLoadingRooms(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotelId]);

  useEffect(() => {
    if (!hotelId || !selectedRoomUuid || scope !== "ROOM_RATE_PLAN") {
      setRatePlans([]);
      setSelectedRatePlanId("");
      return;
    }
    let cancelled = false;
    const load = async () => {
      setLoadingRatePlans(true);
      try {
        const data = await adminService.getRoomRatePlans(
          hotelId,
          selectedRoomUuid,
        );
        if (cancelled) return;
        const active = (data.ratePlans || []).filter(
          (rp) => rp.active !== false && rp.ratePlanActive !== false,
        );
        setRatePlans(active);
        setSelectedRatePlanId("");
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Failed to load rate plans";
        showToast(message, "error");
        setRatePlans([]);
      } finally {
        if (!cancelled) setLoadingRatePlans(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotelId, selectedRoomUuid, scope]);

  if (!hotelId) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <span className="text-sm text-gray-600">Missing hotel ID</span>
      </div>
    );
  }

  const handleStartDateChange = (date: Date) => {
    if (!isBefore(date, today) || isSameDay(date, today)) {
      setStartDate(date);
      if (isBefore(endDate, date)) {
        setEndDate(date);
      }
    }
  };

  const handleEndDateChange = (date: Date) => {
    if (!isBefore(date, today) || isSameDay(date, today)) {
      if (!isBefore(date, startDate) || isSameDay(date, startDate)) {
        setEndDate(date);
      }
    }
  };

  const daysCount = differenceInDays(endDate, startDate) + 1;
  const dateRangeText = `${format(startDate, "dd/MM/yyyy")} - ${format(
    endDate,
    "dd/MM/yyyy",
  )}, ${daysCount} ${daysCount === 1 ? "Day" : "Days"}`;

  const scopeHint =
    SCOPE_OPTIONS.find((option) => option.value === scope)?.hint ?? "";

  const handleBlockInventoryChange = (checked: boolean) => {
    setBlockInventory(checked);
    if (checked) {
      setUnblockInventory(false);
    }
  };

  const handleUnblockInventoryChange = (checked: boolean) => {
    setUnblockInventory(checked);
    if (checked) {
      setBlockInventory(false);
    }
  };

  const handleCtaChange = (checked: boolean) => {
    setCta(checked);
    if (checked) {
      setInactivateCta(false);
    }
  };

  const handleInactivateCtaChange = (checked: boolean) => {
    setInactivateCta(checked);
    if (checked) {
      setCta(false);
    }
  };

  const handleCtdChange = (checked: boolean) => {
    setCtd(checked);
    if (checked) {
      setInactivateCtd(false);
    }
  };

  const handleInactivateCtdChange = (checked: boolean) => {
    setInactivateCtd(checked);
    if (checked) {
      setCtd(false);
    }
  };

  const handleSubmit = async () => {
    const numericRoomId = selectedRoomUuid
      ? roomIdMapping[selectedRoomUuid]
      : undefined;

    if (scope === "ROOM" || scope === "ROOM_RATE_PLAN") {
      if (!selectedRoomUuid) {
        showToast("Select a room type.", "error");
        return;
      }
      if (numericRoomId == null) {
        showToast(
          "Could not resolve room id for inventory. Try again later.",
          "error",
        );
        return;
      }
    }
    if (scope === "ROOM_RATE_PLAN" && !selectedRatePlanId) {
      showToast("Select a rate plan.", "error");
      return;
    }

    if (
      minStay &&
      maxStay &&
      parseInt(minStay, 10) > parseInt(maxStay, 10)
    ) {
      showToast("Minimum stay cannot be greater than maximum stay.", "error");
      return;
    }

    let status: "OPEN" | "CLOSED" | undefined;
    if (blockInventory) status = "CLOSED";
    else if (unblockInventory) status = "OPEN";

    const cutoffResult = buildBulkRestrictionsCutoff(
      cutoffPreset,
      cutoffHours,
      fixedCutoffTime,
    );
    if (!cutoffResult.success) {
      setCutoffError(cutoffResult.message);
      showToast(cutoffResult.message, "error");
      return;
    }
    setCutoffError(null);

    const payload = {
      from: format(startDate, "yyyy-MM-dd"),
      to: format(endDate, "yyyy-MM-dd"),
      ...(status ? { status } : {}),
      cta: resolveRestrictionTriState(cta, inactivateCta),
      ctd: resolveRestrictionTriState(ctd, inactivateCtd),
      minStay: minStay ? parseInt(minStay, 10) : null,
      maxStay: maxStay ? parseInt(maxStay, 10) : null,
      ...(cutoffResult.cutoff ?? {}),
    };

    try {
      setIsSubmitting(true);
      await inventoryService.bulkUpdateRestrictions(hotelId, payload, {
        scope,
        roomId: numericRoomId,
        ratePlanId: selectedRatePlanId
          ? Number(selectedRatePlanId)
          : undefined,
      });
      showToast("Inventory restrictions bulk updated successfully.", "success");
      navigate(`/inventory/room-types?hotelId=${hotelId}`);
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to update restrictions";
      showToast(errorMessage, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    navigate(-1);
  };

  const needsRoom = scope === "ROOM" || scope === "ROOM_RATE_PLAN";
  const needsRatePlan = scope === "ROOM_RATE_PLAN";

  return (
    <div className="w-full h-full bg-gray-50 pb-24 overflow-x-auto">
      <div className="max-w-5xl mx-auto px-6 pt-6">
        {isReadOnly && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            You have view-only access for Rate & Inventory.
          </div>
        )}
        <button
          onClick={handleCancel}
          className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <div>
              <h1 className="text-lg font-semibold text-gray-900">
                Bulk Restrictions
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Apply commercial sell restrictions by hotel, room, or room + rate
                plan
              </p>
            </div>
          </div>

          <div className="p-6 space-y-6">
            <fieldset
              disabled={isSubmitting || isReadOnly}
              className="space-y-6"
            >
              {/* Scope */}
              <div className="space-y-3">
                <label className="text-sm font-semibold text-gray-900">
                  Restriction scope
                </label>
                <div className="grid gap-3 md:grid-cols-3">
                  {SCOPE_OPTIONS.map((option) => {
                    const selected = scope === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => {
                          setScope(option.value);
                          if (option.value === "HOTEL") {
                            setSelectedRoomUuid("");
                            setSelectedRatePlanId("");
                          }
                          if (option.value === "ROOM") {
                            setSelectedRatePlanId("");
                          }
                        }}
                        className={`text-left rounded-lg border px-4 py-3 transition-colors ${
                          selected
                            ? "border-[#2f3d95] bg-[#2f3d95]/5 ring-1 ring-[#2f3d95]/40"
                            : "border-gray-200 bg-white hover:border-gray-300"
                        }`}
                      >
                        <div className="text-sm font-semibold text-gray-900">
                          {option.label}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          {option.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-gray-500">{scopeHint}</p>
              </div>

              {needsRoom && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-900">
                      Room type
                    </label>
                    <select
                      value={selectedRoomUuid}
                      onChange={(e) => setSelectedRoomUuid(e.target.value)}
                      disabled={loadingRooms}
                      className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-lg text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-[#2f3d95]"
                    >
                      <option value="">
                        {loadingRooms ? "Loading rooms…" : "Select room type"}
                      </option>
                      {rooms.map((room) => (
                        <option key={room.roomId} value={room.roomId}>
                          {room.roomName}
                          {roomIdMapping[room.roomId] == null
                            ? " (unavailable)"
                            : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  {needsRatePlan && (
                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-gray-900">
                        Rate plan
                      </label>
                      <select
                        value={selectedRatePlanId}
                        onChange={(e) => setSelectedRatePlanId(e.target.value)}
                        disabled={!selectedRoomUuid || loadingRatePlans}
                        className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-lg text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-[#2f3d95]"
                      >
                        <option value="">
                          {loadingRatePlans
                            ? "Loading rate plans…"
                            : "Select rate plan"}
                        </option>
                        {ratePlans.map((rp) => (
                          <option
                            key={rp.ratePlanId}
                            value={String(rp.ratePlanId)}
                          >
                            {rp.ratePlanName}
                            {rp.mealPlan ? ` (${rp.mealPlan})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* Stay Dates */}
              <div className="space-y-3">
                <label className="text-sm font-semibold text-gray-900">
                  Stay Dates
                </label>
                <div className="flex items-center gap-3">
                  <div
                    className="relative flex-1 cursor-pointer"
                    onClick={() => openDatePicker(startDateInputRef.current)}
                  >
                    <Calendar className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                    <span className="block w-full pl-10 pr-3 py-2.5 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 tabular-nums">
                      {format(startDate, "dd/MM/yyyy")}
                    </span>
                    <input
                      ref={startDateInputRef}
                      type="date"
                      value={format(startDate, "yyyy-MM-dd")}
                      min={format(today, "yyyy-MM-dd")}
                      aria-label="Start date"
                      onChange={(e) =>
                        handleStartDateChange(
                          new Date(e.target.value + "T00:00:00"),
                        )
                      }
                      className="absolute inset-0 w-full h-full cursor-pointer opacity-0"
                    />
                  </div>
                  <span className="text-gray-500 font-medium">to</span>
                  <div
                    className="relative flex-1 cursor-pointer"
                    onClick={() => openDatePicker(endDateInputRef.current)}
                  >
                    <Calendar className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                    <span className="block w-full pl-10 pr-3 py-2.5 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 tabular-nums">
                      {format(endDate, "dd/MM/yyyy")}
                    </span>
                    <input
                      ref={endDateInputRef}
                      type="date"
                      value={format(endDate, "yyyy-MM-dd")}
                      min={format(startDate, "yyyy-MM-dd")}
                      aria-label="End date"
                      onChange={(e) =>
                        handleEndDateChange(
                          new Date(e.target.value + "T00:00:00"),
                        )
                      }
                      className="absolute inset-0 w-full h-full cursor-pointer opacity-0"
                    />
                  </div>
                </div>
                <div className="text-sm text-gray-600 font-medium">
                  {dateRangeText}
                </div>
              </div>

              <div className="pt-4 border-t border-gray-200">
                <h2 className="text-sm font-semibold text-gray-900 mb-1">
                  UPDATE RESTRICTIONS
                </h2>
                <p className="text-xs text-gray-500">
                  {scope === "HOTEL"
                    ? "Hotel-scope rules apply across rooms. OPEN at a narrower scope cannot override a broader STOP_SELL / CLOSED."
                    : scope === "ROOM"
                      ? "Room-scope rules stack with hotel rules using most-restrictive merge."
                      : "Room + rate plan rules stack with hotel and room rules using most-restrictive merge."}
                </p>
              </div>

              <div className="flex flex-col gap-8 md:flex-row md:gap-12">
                <div className="flex-1 space-y-3">
                  <label className="text-sm font-semibold text-gray-900">
                    Inventory Restrictions
                  </label>
                  <div className="space-y-2">
                    <label className="flex items-center gap-3 cursor-pointer group">
                      <input
                        type="checkbox"
                        checked={blockInventory}
                        onChange={(e) =>
                          handleBlockInventoryChange(e.target.checked)
                        }
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-[#2f3d95] focus:ring-2"
                      />
                      <span className="text-sm text-gray-700 group-hover:text-gray-900">
                        Block Inventory (CLOSED)
                      </span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer group">
                      <input
                        type="checkbox"
                        checked={unblockInventory}
                        onChange={(e) =>
                          handleUnblockInventoryChange(e.target.checked)
                        }
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-[#2f3d95] focus:ring-2"
                      />
                      <span className="text-sm text-gray-700 group-hover:text-gray-900">
                        Unblock Inventory (OPEN)
                      </span>
                    </label>
                  </div>
                </div>

                <div className="flex-1 space-y-3">
                  <label className="text-sm font-semibold text-gray-900">
                    Arrival Restrictions
                  </label>
                  <div className="space-y-2">
                    <label className="flex items-center gap-3 cursor-pointer group">
                      <input
                        type="checkbox"
                        checked={cta}
                        onChange={(e) => handleCtaChange(e.target.checked)}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-[#2f3d95] focus:ring-2"
                      />
                      <span className="text-sm text-gray-700 group-hover:text-gray-900">
                        Close to Arrival (CTA)
                      </span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer group">
                      <input
                        type="checkbox"
                        checked={inactivateCta}
                        onChange={(e) =>
                          handleInactivateCtaChange(e.target.checked)
                        }
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-[#2f3d95] focus:ring-2"
                      />
                      <span className="text-sm text-gray-700 group-hover:text-gray-900">
                        Inactivate CTA
                      </span>
                    </label>
                  </div>
                </div>

                <div className="flex-1 space-y-3">
                  <label className="text-sm font-semibold text-gray-900">
                    Departure Restrictions
                  </label>
                  <div className="space-y-2">
                    <label className="flex items-center gap-3 cursor-pointer group">
                      <input
                        type="checkbox"
                        checked={ctd}
                        onChange={(e) => handleCtdChange(e.target.checked)}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-[#2f3d95] focus:ring-2"
                      />
                      <span className="text-sm text-gray-700 group-hover:text-gray-900">
                        Close to Departure (CTD)
                      </span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer group">
                      <input
                        type="checkbox"
                        checked={inactivateCtd}
                        onChange={(e) =>
                          handleInactivateCtdChange(e.target.checked)
                        }
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-[#2f3d95] focus:ring-2"
                      />
                      <span className="text-sm text-gray-700 group-hover:text-gray-900">
                        Inactivate CTD
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-gray-900">
                    Set Minimum length of stay.
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={minStay}
                    onChange={(e) => setMinStay(e.target.value)}
                    placeholder="e.g. 2"
                    className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-lg text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-[#2f3d95] placeholder:text-gray-400"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-gray-900">
                    Set Maximum length of stay.
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={maxStay}
                    onChange={(e) => setMaxStay(e.target.value)}
                    placeholder="e.g. 7"
                    className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-lg text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-[#2f3d95] placeholder:text-gray-400"
                  />
                </div>
              </div>

              <CutoffFormSection
                cutoffPreset={cutoffPreset}
                cutoffHours={cutoffHours}
                fixedCutoffTime={fixedCutoffTime}
                onPresetChange={(value) => {
                  setCutoffPreset(value);
                  setCutoffError(null);
                }}
                onHoursChange={(value) => {
                  setCutoffHours(value);
                  setCutoffError(null);
                }}
                onFixedTimeChange={(value) => {
                  setFixedCutoffTime(value);
                  setCutoffError(null);
                }}
                disabled={isSubmitting || isReadOnly}
                errorMessage={cutoffError}
              />
            </fieldset>
          </div>

          <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3 bg-gray-50">
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 text-sm font-semibold text-gray-600 hover:text-gray-900"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting || isReadOnly}
              className="px-6 py-2 text-sm font-semibold text-white bg-[#2f3d95] rounded-lg hover:bg-[#263578] disabled:opacity-60"
            >
              {isSubmitting ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </div>

      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
    </div>
  );
}
