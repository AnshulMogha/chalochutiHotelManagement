import { useState, useMemo, useRef, useEffect, useLayoutEffect } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  format,
  addDays,
  startOfToday,
  isBefore,
  isSameDay,
  differenceInDays,
} from "date-fns";
import {
  ArrowLeft,
  Bed,
  Building2,
  Calendar,
  CalendarDays,
  Check,
  Layers,
  Lock,
  PlaneLanding,
  PlaneTakeoff,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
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
  icon: LucideIcon;
  iconWrap: string;
}> = [
  {
    value: "HOTEL",
    label: "Entire hotel",
    hint: "Applies hotel-wide. Dual-writes existing inventory rows for calendar readers.",
    icon: Building2,
    iconWrap: "bg-indigo-100 text-indigo-700",
  },
  {
    value: "ROOM",
    label: "Room type",
    hint: "Applies only to the selected room type (all rate plans under that room).",
    icon: Bed,
    iconWrap: "bg-sky-100 text-sky-700",
  },
  {
    value: "ROOM_RATE_PLAN",
    label: "Room + rate plan",
    hint: "Applies only to the selected room type and rate plan combination.",
    icon: Layers,
    iconWrap: "bg-violet-100 text-violet-700",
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
  const [footerLeft, setFooterLeft] = useState(0);

  useLayoutEffect(() => {
    let frame = 0;
    const updateFooterLeft = () => {
      const sidebar = document.querySelector("aside.fixed.inset-y-0.left-0");
      const nextLeft = sidebar
        ? Math.max(0, sidebar.getBoundingClientRect().right)
        : 0;
      setFooterLeft((current) => (current === nextLeft ? current : nextLeft));
      frame = window.requestAnimationFrame(updateFooterLeft);
    };
    updateFooterLeft();
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, []);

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

  const inventoryChoice = blockInventory
    ? "closed"
    : unblockInventory
      ? "open"
      : "none";
  const ctaChoice = cta ? "close" : inactivateCta ? "inactivate" : "none";
  const ctdChoice = ctd ? "close" : inactivateCtd ? "inactivate" : "none";
  const hasFormChanges =
    !isSameDay(startDate, today) ||
    !isSameDay(endDate, defaultEndDate) ||
    scope !== "HOTEL" ||
    selectedRoomUuid !== "" ||
    selectedRatePlanId !== "" ||
    blockInventory ||
    unblockInventory ||
    cta ||
    inactivateCta ||
    ctd ||
    inactivateCtd ||
    minStay.trim() !== "" ||
    maxStay.trim() !== "" ||
    cutoffPreset !== "" ||
    cutoffHours.trim() !== "" ||
    fixedCutoffTime.trim() !== "";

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
  const selectedScopeLabel =
    SCOPE_OPTIONS.find((option) => option.value === scope)?.label ?? "Entire hotel";
  const stayDatesLabel = `${format(startDate, "dd/MM/yyyy")} – ${format(
    endDate,
    "dd/MM/yyyy",
  )}`;

  const handleScopeChange = (next: RestrictionScope) => {
    setScope(next);
    if (next === "HOTEL") {
      setSelectedRoomUuid("");
      setSelectedRatePlanId("");
    }
    if (next === "ROOM") {
      setSelectedRatePlanId("");
    }
  };

  return (
    <div
      className={`h-full w-full overflow-x-auto bg-[linear-gradient(180deg,#f4f7ff_0%,#f8fafc_42%,#f8fafc_100%)] ${
        hasFormChanges ? "pb-20" : "pb-6"
      }`}
    >
      <div className="mx-auto max-w-7xl px-5 pt-4">
        {isReadOnly && (
          <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            You have view-only access for Rate & Inventory.
          </div>
        )}
        <div className="mb-4 grid items-center gap-3 lg:grid-cols-[320px_minmax(0,1fr)]">
          <button
            onClick={handleCancel}
            className="inline-flex w-fit items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 shadow-sm hover:border-indigo-200 hover:bg-indigo-50 hover:text-[#2f3d95]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2f3d95] text-white shadow-sm">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Bulk Restrictions</h1>
              <p className="text-sm text-slate-500">
                Apply commercial sell restrictions by hotel, room, or room + rate plan.
              </p>
            </div>
          </div>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="rounded-2xl border border-indigo-100 bg-white p-3 shadow-sm">
            <h2 className="text-sm font-semibold text-[#2f3d95]">Selection</h2>
            <div className="mt-2 space-y-1.5">
              <SelectionRow
                icon={Building2}
                label="Hotel"
                value="Hotel Default"
                iconClass="text-indigo-600"
              />
              <SelectionRow
                icon={CalendarDays}
                label="Stay dates"
                value={stayDatesLabel}
                iconClass="text-sky-600"
              />
              <SelectionRow
                icon={Layers}
                label="Scope"
                value={selectedScopeLabel}
                iconClass="text-violet-600"
              />
            </div>

            <div className="my-3 border-t border-slate-100" />

            <h2 className="text-sm font-semibold text-slate-900">
              Restriction scope
            </h2>
            <div className="mt-2 flex flex-col gap-2">
              {SCOPE_OPTIONS.map((option) => {
                const selected = scope === option.value;
                const Icon = option.icon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={isSubmitting || isReadOnly}
                    onClick={() => handleScopeChange(option.value)}
                    className={`rounded-xl px-2.5 py-2 text-left transition-colors disabled:opacity-60 ${
                      selected
                        ? "border-2 border-blue-400 bg-blue-50"
                        : "border border-slate-200 bg-white hover:border-indigo-200 hover:bg-indigo-50/40"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${option.iconWrap}`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span>
                        <span className="block text-sm font-semibold text-slate-900">
                          {option.label}
                        </span>
                        <span className="mt-0.5 block text-xs leading-snug text-slate-500">
                          {option.hint}
                        </span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-sm">
            <fieldset
              disabled={isSubmitting || isReadOnly}
              className="space-y-4"
            >
              {needsRoom && (
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="space-y-1.5">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      <Bed className="h-4 w-4 text-sky-700" />
                      Room type
                    </span>
                    <select
                      value={selectedRoomUuid}
                      onChange={(e) => setSelectedRoomUuid(e.target.value)}
                      disabled={loadingRooms}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-medium text-slate-900 focus:border-[#2f3d95] focus:outline-none focus:ring-2 focus:ring-blue-600"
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
                  </label>

                  {needsRatePlan && (
                    <label className="space-y-1.5">
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                        <Layers className="h-4 w-4 text-violet-700" />
                        Rate plan
                      </span>
                      <select
                        value={selectedRatePlanId}
                        onChange={(e) => setSelectedRatePlanId(e.target.value)}
                        disabled={!selectedRoomUuid || loadingRatePlans}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-medium text-slate-900 focus:border-[#2f3d95] focus:outline-none focus:ring-2 focus:ring-blue-600"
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
                    </label>
                  )}
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <CalendarDays className="h-4 w-4 text-sky-700" />
                  Stay Dates
                </div>
                <div className="flex items-center gap-3">
                  <div
                    className="relative flex-1 cursor-pointer"
                    onClick={() => openDatePicker(startDateInputRef.current)}
                  >
                    <Calendar className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#2f3d95]" />
                    <span className="block w-full rounded-lg border border-slate-300 bg-white py-2 pl-10 pr-3 text-sm font-medium tabular-nums text-slate-700">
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
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </div>
                  <span className="text-sm font-medium text-slate-500">to</span>
                  <div
                    className="relative flex-1 cursor-pointer"
                    onClick={() => openDatePicker(endDateInputRef.current)}
                  >
                    <Calendar className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#2f3d95]" />
                    <span className="block w-full rounded-lg border border-slate-300 bg-white py-2 pl-10 pr-3 text-sm font-medium tabular-nums text-slate-700">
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
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </div>
                </div>
                <p className="mt-1.5 text-xs font-medium text-slate-500">
                  {dateRangeText}
                </p>
              </div>

              <div className="grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-3">
                <RestrictionRadioGroup
                  name="inventory-restriction"
                  icon={Lock}
                  iconClass="text-rose-600"
                  title="Inventory Restrictions"
                  value={inventoryChoice}
                  options={[
                    { value: "none", label: "No change" },
                    { value: "closed", label: "Block (CLOSED)" },
                    { value: "open", label: "Unblock (OPEN)" },
                  ]}
                  onChange={(value) => {
                    setBlockInventory(value === "closed");
                    setUnblockInventory(value === "open");
                  }}
                />
                <RestrictionRadioGroup
                  name="arrival-restriction"
                  icon={PlaneLanding}
                  iconClass="text-amber-600"
                  title="Arrival Restrictions"
                  value={ctaChoice}
                  options={[
                    { value: "none", label: "No change" },
                    { value: "close", label: "Close to Arrival" },
                    { value: "inactivate", label: "Inactivate CTA" },
                  ]}
                  onChange={(value) => {
                    setCta(value === "close");
                    setInactivateCta(value === "inactivate");
                  }}
                />
                <RestrictionRadioGroup
                  name="departure-restriction"
                  icon={PlaneTakeoff}
                  iconClass="text-teal-600"
                  title="Departure Restrictions"
                  value={ctdChoice}
                  options={[
                    { value: "none", label: "No change" },
                    { value: "close", label: "Close to Departure" },
                    { value: "inactivate", label: "Inactivate CTD" },
                  ]}
                  onChange={(value) => {
                    setCtd(value === "close");
                    setInactivateCtd(value === "inactivate");
                  }}
                />
              </div>

              <div className="grid gap-3 border-t border-slate-100 pt-4 md:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="text-sm font-semibold text-slate-900">
                    Minimum length of stay
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={minStay}
                    onChange={(e) => setMinStay(e.target.value)}
                    placeholder="e.g. 2"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#2f3d95] focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-sm font-semibold text-slate-900">
                    Maximum length of stay
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={maxStay}
                    onChange={(e) => setMaxStay(e.target.value)}
                    placeholder="e.g. 7"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#2f3d95] focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </label>
              </div>

              <div className="border-t border-slate-100 pt-4">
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
              </div>
            </fieldset>
          </section>
        </div>
      </div>

      {hasFormChanges ? (
        <div
          className="fixed bottom-0 right-0 z-20 border-t border-indigo-100 bg-white/95 px-6 py-3 shadow-[0_-8px_24px_rgba(47,61,149,0.08)] backdrop-blur"
          style={{ left: footerLeft }}
        >
          <div className="mx-auto flex max-w-7xl justify-end gap-3">
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting || isReadOnly}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2f3d95] px-6 py-2 text-sm font-semibold text-white hover:bg-[#263578] disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              {isSubmitting ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      ) : null}

      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
    </div>
  );
}

function SelectionRow({
  icon: Icon,
  label,
  value,
  iconClass,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  iconClass: string;
}) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <Icon className={`h-3.5 w-3.5 shrink-0 ${iconClass}`} />
      <span className="w-[4.5rem] shrink-0 text-slate-500">{label}</span>
      <span className="min-w-0 font-semibold leading-snug text-slate-800">{value}</span>
    </div>
  );
}

function RestrictionRadioGroup({
  name,
  icon: Icon,
  iconClass,
  title,
  value,
  options,
  onChange,
}: {
  name: string;
  icon: LucideIcon;
  iconClass: string;
  title: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
        <Icon className={`h-4 w-4 ${iconClass}`} />
        {title}
      </legend>
      <div className="space-y-1.5">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-center gap-2 text-sm text-slate-700"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="h-4 w-4 border-slate-300 text-[#2f3d95] focus:ring-[#2f3d95]"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
