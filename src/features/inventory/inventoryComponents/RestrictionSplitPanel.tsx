import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  format,
  isBefore,
  isSameDay,
  isWeekend,
  startOfToday,
} from "date-fns";
import {
  Bed,
  Calendar,
  ChevronDown,
  ChevronRight,
  Clock,
  PlaneLanding,
  PlaneTakeoff,
  type LucideIcon,
} from "lucide-react";
import type { InventoryRoom, RatesRoom } from "../type";
import type { RestrictionNightBreakdown } from "../services/inventoryService";
import {
  CUTOFF_PRESET_OPTIONS,
  formatBookingCutoffTimeForApi,
  formatInventoryCutoffDisplay,
  formatTimeForInput,
  type CutoffPreset,
} from "../utils/rateHelpers";
import {
  countConfiguredRules,
  getCellForDate,
  isSellOpen,
  type RestrictionCellValues,
  type RestrictionTarget,
} from "../utils/restrictionSplitHelpers";

interface RestrictionSplitPanelProps {
  rooms: InventoryRoom[];
  rateRooms: RatesRoom[];
  nights: RestrictionNightBreakdown[];
  dates: Date[];
  selected: RestrictionTarget;
  onSelect: (target: RestrictionTarget) => void;
  canEdit: boolean;
  savingKey: string | null;
  onPatchDay: (
    date: string,
    patch: Partial<RestrictionCellValues>,
  ) => void | Promise<void>;
}

const STAY_OPTIONS = Array.from({ length: 30 }, (_, i) => i + 1);

const getDateHeaderClasses = (
  date: Date,
  isSelected: boolean,
  isPastDate: boolean,
) => {
  if (isPastDate) return "bg-slate-50 text-slate-300 cursor-not-allowed";
  if (isWeekend(date)) {
    return isSelected
      ? "bg-[#2f3d95] text-white shadow-sm"
      : "bg-green-50/80 text-green-700 hover:bg-green-100/80 cursor-pointer";
  }
  return isSelected
    ? "bg-[#2f3d95] text-white shadow-sm"
    : "bg-white text-slate-600 hover:bg-slate-50 cursor-pointer";
};

const getSelectedColumnBg = (date: Date) =>
  isWeekend(date) ? "bg-green-50/30" : "bg-slate-50/50";

type RestrictionEditField =
  | "sellStatus"
  | "minStay"
  | "maxStay"
  | "cutoff"
  | "cta"
  | "ctd";

interface PendingRestrictionEdit {
  date: string;
  field: RestrictionEditField;
  patch: Partial<RestrictionCellValues>;
}

function patchField(patch: Partial<RestrictionCellValues>): RestrictionEditField {
  if ("sellStatus" in patch) return "sellStatus";
  if ("minStay" in patch) return "minStay";
  if ("maxStay" in patch) return "maxStay";
  if ("cta" in patch) return "cta";
  if ("ctd" in patch) return "ctd";
  return "cutoff";
}

function patchesEqual(
  left: Partial<RestrictionCellValues>,
  right: Partial<RestrictionCellValues>,
): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function originalPatch(
  cell: RestrictionCellValues,
  field: RestrictionEditField,
): Partial<RestrictionCellValues> {
  if (field === "sellStatus") return { sellStatus: cell.sellStatus };
  if (field === "minStay") return { minStay: cell.minStay };
  if (field === "maxStay") return { maxStay: cell.maxStay };
  if (field === "cta") return { cta: cell.cta };
  if (field === "ctd") return { ctd: cell.ctd };
  return {
    cutoffType: cell.cutoffType,
    cutoffHours: cell.cutoffHours,
    bookingCutoffTime: cell.bookingCutoffTime,
  };
}

const ROOM_ICON_THEMES = [
  { wrap: "bg-sky-100", icon: "text-sky-700" },
  { wrap: "bg-amber-100", icon: "text-amber-700" },
  { wrap: "bg-emerald-100", icon: "text-emerald-700" },
  { wrap: "bg-violet-100", icon: "text-violet-700" },
  { wrap: "bg-rose-100", icon: "text-rose-700" },
  { wrap: "bg-cyan-100", icon: "text-cyan-700" },
] as const;

function RulesChip({ count }: { count: number }) {
  const empty = count === 0;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        empty
          ? "bg-slate-100 text-slate-500"
          : "bg-emerald-50 text-emerald-700"
      }`}
    >
      {count} {count === 1 ? "Rule" : "Rules"}
    </span>
  );
}

function ScopeSummaryLine({ cell }: { cell: RestrictionCellValues }) {
  const min = cell.minStay != null ? String(cell.minStay) : "—";
  const max = cell.maxStay != null ? String(cell.maxStay) : "—";
  const cta = cell.cta === true ? "Yes" : cell.cta === false ? "No" : "—";
  const ctd = cell.ctd === true ? "Yes" : cell.ctd === false ? "No" : "—";
  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-500">
      <Bed className="h-3 w-3 shrink-0" />
      <span>Min {min}</span>
      <span className="text-slate-300">|</span>
      <span>Max {max}</span>
      <span className="text-slate-300">|</span>
      <span>CTA: {cta}</span>
      <span className="text-slate-300">|</span>
      <span>CTD: {ctd}</span>
    </p>
  );
}

export function RestrictionSplitPanel({
  rooms,
  rateRooms,
  nights,
  dates,
  selected,
  onSelect,
  canEdit,
  savingKey,
  onPatchDay,
}: RestrictionSplitPanelProps) {
  const [expandedRoomId, setExpandedRoomId] = useState<number | null>(
    selected.scope === "HOTEL" ? null : selected.roomId,
  );
  const today = startOfToday();
  const [activeDate, setActiveDate] = useState<Date>(dates[0] ?? today);
  const [pendingEdit, setPendingEdit] = useState<PendingRestrictionEdit | null>(
    null,
  );
  const [saveBarLeft, setSaveBarLeft] = useState(0);
  const panelScrollRef = useRef<HTMLDivElement>(null);
  const [panelThumb, setPanelThumb] = useState({
    top: 0,
    height: 0,
    visible: false,
  });

  useEffect(() => {
    if (dates[0]) setActiveDate(dates[0]);
  }, [dates]);

  useEffect(() => {
    setPendingEdit(null);
  }, [selected, dates]);

  useLayoutEffect(() => {
    if (!pendingEdit) return;

    let frame = 0;
    const updateSaveBarLeft = () => {
      const sidebar = document.querySelector("aside.fixed.inset-y-0.left-0");
      const nextLeft = sidebar
        ? Math.max(0, sidebar.getBoundingClientRect().right)
        : 0;
      setSaveBarLeft((current) => (current === nextLeft ? current : nextLeft));
      frame = window.requestAnimationFrame(updateSaveBarLeft);
    };

    updateSaveBarLeft();

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [pendingEdit]);

  const updatePanelThumb = () => {
    const el = panelScrollRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    if (scrollHeight <= clientHeight + 1) {
      setPanelThumb((current) =>
        current.visible ? { top: 0, height: 0, visible: false } : current,
      );
      return;
    }
    const inset = 8;
    const track = Math.max(0, clientHeight - inset * 2);
    const height = Math.max(28, (clientHeight / scrollHeight) * track);
    const maxTop = Math.max(0, track - height);
    const top =
      inset +
      (scrollTop / Math.max(1, scrollHeight - clientHeight)) * maxTop;
    setPanelThumb((current) =>
      current.visible &&
      current.top === top &&
      current.height === height
        ? current
        : { top, height, visible: true },
    );
  };

  useLayoutEffect(() => {
    updatePanelThumb();
    const el = panelScrollRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => updatePanelThumb());
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [rooms, expandedRoomId, selected]);

  const summaryDate = dates[0] ? format(dates[0], "yyyy-MM-dd") : "";
  const hotelSummary = getCellForDate(nights, summaryDate, { scope: "HOTEL" });

  const getDisplayCell = (dateStr: string) => {
    const cell = getCellForDate(nights, dateStr, selected);
    if (pendingEdit?.date === dateStr) {
      return { ...cell, ...pendingEdit.patch };
    }
    return cell;
  };

  const canEditField = (dateStr: string, field: RestrictionEditField) => {
    if (!canEdit || savingKey) return false;
    if (!pendingEdit) return true;
    return pendingEdit.date === dateStr && pendingEdit.field === field;
  };

  const stagePatch = (
    dateStr: string,
    patch: Partial<RestrictionCellValues>,
  ) => {
    if (!canEditField(dateStr, patchField(patch))) return;
    const field = patchField(patch);
    const current = getCellForDate(nights, dateStr, selected);
    if (patchesEqual(originalPatch(current, field), patch)) {
      setPendingEdit(null);
      return;
    }
    setPendingEdit({ date: dateStr, field, patch });
  };

  const handleClearPending = () => {
    if (savingKey) return;
    setPendingEdit(null);
  };

  const handleSavePending = async () => {
    if (!pendingEdit || savingKey) return;
    try {
      await onPatchDay(pendingEdit.date, pendingEdit.patch);
      setPendingEdit(null);
    } catch {
      // Keep the draft so the user can retry or clear.
    }
  };

  return (
    <div
      className={`grid h-full min-h-0 overflow-hidden grid-cols-1 items-stretch gap-3 lg:grid-cols-[320px_minmax(0,1fr)] ${
        pendingEdit ? "pb-24" : ""
      }`}
    >
      <aside className="relative h-full min-h-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 shadow-sm">
      <div
        ref={panelScrollRef}
        onScroll={updatePanelThumb}
        className="restriction-panel-scroll h-full overflow-y-auto overscroll-contain py-2 pl-2 pr-2.5"
      >
        <button
          type="button"
          disabled={Boolean(pendingEdit)}
          onClick={() => {
            if (pendingEdit) return;
            setExpandedRoomId(null);
            onSelect({ scope: "HOTEL" });
          }}
          className={`w-full rounded-xl px-3 py-3 text-left transition-colors ${
            selected.scope === "HOTEL"
              ? "border-2 border-blue-400 bg-white shadow-sm"
              : "border border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2f3d95] text-white">
              <Bed className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="text-[15px] font-semibold text-slate-900">
                    Hotel Default
                  </span>
                  <RulesChip count={countConfiguredRules(hotelSummary)} />
                </div>
                <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Hotel scope · Applies to all inventory
              </p>
              <ScopeSummaryLine cell={hotelSummary} />
            </div>
          </div>
        </button>

        <div className="mt-2.5 flex flex-col gap-2.5">
          {rooms.map((room, roomIndex) => {
            const roomSummary = getCellForDate(nights, summaryDate, {
              scope: "ROOM",
              roomId: room.roomId,
            });
            const units = room.days[0]?.total ?? 0;
            const isExpanded = expandedRoomId === room.roomId;
            const isRoomActive =
              (selected.scope === "ROOM" || selected.scope === "ROOM_RATE_PLAN") &&
              selected.roomId === room.roomId;
            const plans =
              rateRooms.find((item) => item.roomId === room.roomId)?.ratePlans ??
              [];
            const iconTheme = ROOM_ICON_THEMES[roomIndex % ROOM_ICON_THEMES.length];

            return (
              <div
                key={room.roomId}
                className={`rounded-xl bg-white ${
                  isRoomActive
                    ? "border-2 border-blue-400 shadow-sm"
                    : "border border-slate-200"
                }`}
              >
                <button
                  type="button"
                  disabled={Boolean(pendingEdit)}
                  onClick={() => {
                    if (pendingEdit) return;
                    setExpandedRoomId(room.roomId);
                    onSelect({ scope: "ROOM", roomId: room.roomId });
                  }}
                  className="w-full px-3 py-3 text-left disabled:cursor-not-allowed"
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconTheme.wrap}`}
                    >
                      <Bed className={`h-4 w-4 ${iconTheme.icon}`} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span className="text-[15px] font-semibold leading-snug text-slate-900">
                            {room.roomName}
                          </span>
                          <RulesChip count={countConfiguredRules(roomSummary)} />
                        </div>
                        {isExpanded ? (
                          <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        ) : (
                          <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        )}
                      </div>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <Bed className="h-3 w-3" />
                        Room · {units} units
                      </p>
                      <ScopeSummaryLine cell={roomSummary} />
                    </div>
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-3 pb-3">
                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Restriction target
                    </label>
                    <select
                      disabled={Boolean(pendingEdit)}
                      value={
                        selected.scope === "ROOM_RATE_PLAN" &&
                        selected.roomId === room.roomId
                          ? String(selected.ratePlanId)
                          : "ROOM"
                      }
                      onChange={(e) => {
                        if (pendingEdit) return;
                        const value = e.target.value;
                        if (value === "ROOM") {
                          onSelect({ scope: "ROOM", roomId: room.roomId });
                          return;
                        }
                        onSelect({
                          scope: "ROOM_RATE_PLAN",
                          roomId: room.roomId,
                          ratePlanId: Number(value),
                        });
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800 disabled:bg-slate-50"
                    >
                      <option value="ROOM">Room Default</option>
                      {plans.map((plan) => (
                        <option
                          key={plan.ratePlanId}
                          value={plan.ratePlanId}
                        >
                          {plan.plan_code
                            ? `${plan.ratePlanName} (${plan.plan_code})`
                            : plan.ratePlanName}
                        </option>
                      ))}
                    </select>

                    {selected.scope === "ROOM_RATE_PLAN" &&
                      selected.roomId === room.roomId && (
                        <div className="mt-2 rounded-lg border border-[#2f3d95]/30 bg-slate-50 px-2.5 py-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-800">
                              {plans.find(
                                (plan) =>
                                  plan.ratePlanId === selected.ratePlanId,
                              )?.ratePlanName ?? "Rate Plan"}
                            </p>
                            <ScopeSummaryLine
                              cell={getCellForDate(nights, summaryDate, selected)}
                            />
                          </div>
                        </div>
                      )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {panelThumb.visible ? (
        <div
          className="absolute right-0.5 z-10 w-1 cursor-pointer rounded-full bg-slate-300 hover:bg-slate-400"
          style={{ top: panelThumb.top, height: panelThumb.height }}
          onPointerDown={(event) => {
            event.preventDefault();
            const el = panelScrollRef.current;
            if (!el) return;
            const startY = event.clientY;
            const startScroll = el.scrollTop;
            const track = Math.max(1, el.clientHeight - 16 - panelThumb.height);
            const scrollRange = el.scrollHeight - el.clientHeight;
            const onMove = (moveEvent: PointerEvent) => {
              const delta = moveEvent.clientY - startY;
              el.scrollTop = startScroll + (delta / track) * scrollRange;
            };
            const onUp = () => {
              window.removeEventListener("pointermove", onMove);
              window.removeEventListener("pointerup", onUp);
            };
            window.addEventListener("pointermove", onMove);
            window.addEventListener("pointerup", onUp);
          }}
        />
      ) : null}
      </aside>

      <section className="h-full min-h-0 min-w-0 overflow-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <div
            className="w-full"
            style={{
              display: "grid",
              gridTemplateColumns: `minmax(188px, 220px) repeat(${dates.length}, minmax(0, 1fr))`,
            }}
          >
            <div className="flex items-center px-3 py-2.5 font-bold text-sm text-slate-700 border-b border-r border-slate-200 uppercase tracking-wider bg-slate-100/80">
              Restriction
            </div>
            {dates.map((date) => {
              const isSelected = isSameDay(date, activeDate);
              const isPastDate = isBefore(date, today) && !isSameDay(date, today);
              return (
                <button
                  key={`head-${format(date, "yyyy-MM-dd")}`}
                  type="button"
                  disabled={isPastDate}
                  onClick={() => !isPastDate && setActiveDate(date)}
                  className={`
                    flex flex-col items-center justify-center py-2 border-b border-l border-slate-200
                    transition-all duration-150 outline-none
                    ${getDateHeaderClasses(date, isSelected, isPastDate)}
                  `}
                >
                  <span className="text-[10px] font-semibold uppercase mb-0.5 tracking-wider opacity-75">
                    {format(date, "EEE")}
                  </span>
                  <span className="text-sm font-bold tabular-nums">
                    {format(date, "dd/MM/yyyy")}
                  </span>
                </button>
              );
            })}

            <RestrictionRowLabel
              icon={Bed}
              title="Booking Status"
              hint="Allow or block booking"
            />
            {dates.map((date) => {
              const dateStr = format(date, "yyyy-MM-dd");
              const cell = getDisplayCell(dateStr);
              const open = isSellOpen(cell.sellStatus);
              const key = `${dateStr}-status`;
              return (
                <div
                  key={key}
                  className={`border-b border-l border-slate-200 px-1.5 py-3 flex flex-col items-center justify-center gap-0.5 ${
                    isSameDay(date, activeDate) ? getSelectedColumnBg(date) : ""
                  }`}
                >
                  <button
                    type="button"
                    disabled={!canEditField(dateStr, "sellStatus")}
                    onClick={() =>
                      stagePatch(dateStr, {
                        sellStatus: open ? "CLOSED" : "OPEN",
                      })
                    }
                    className={`relative h-6 w-11 rounded-full transition-colors ${
                      open ? "bg-[#2f3d95]" : "bg-slate-300"
                    } disabled:opacity-50`}
                    aria-label={open ? "Open" : "Closed"}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow ${
                        open ? "left-5" : "left-0.5"
                      }`}
                    />
                  </button>
                  <span className="text-xs font-medium text-slate-600">
                    {open ? "Open" : "Closed"}
                  </span>
                </div>
              );
            })}

            <RestrictionRowLabel
              icon={Calendar}
              title="Minimum Stay"
              hint="Minimum length of stay (nights)"
            />
            {dates.map((date) => {
              const dateStr = format(date, "yyyy-MM-dd");
              const cell = getDisplayCell(dateStr);
              const key = `${dateStr}-minStay`;
              return (
                <StaySelect
                  key={key}
                  value={cell.minStay}
                  disabled={!canEditField(dateStr, "minStay")}
                  selectedBg={
                    isSameDay(date, activeDate) ? getSelectedColumnBg(date) : ""
                  }
                  onChange={(value) => stagePatch(dateStr, { minStay: value })}
                />
              );
            })}

            <RestrictionRowLabel
              icon={Calendar}
              title="Maximum Stay"
              hint="Maximum length of stay (nights)"
            />
            {dates.map((date) => {
              const dateStr = format(date, "yyyy-MM-dd");
              const cell = getDisplayCell(dateStr);
              const key = `${dateStr}-maxStay`;
              return (
                <StaySelect
                  key={key}
                  value={cell.maxStay}
                  disabled={!canEditField(dateStr, "maxStay")}
                  selectedBg={
                    isSameDay(date, activeDate) ? getSelectedColumnBg(date) : ""
                  }
                  onChange={(value) => stagePatch(dateStr, { maxStay: value })}
                />
              );
            })}

            <RestrictionRowLabel
              icon={Clock}
              title="Booking Cutoff"
              hint="Stop taking bookings before arrival"
            />
            {dates.map((date) => {
              const dateStr = format(date, "yyyy-MM-dd");
              const cell = getDisplayCell(dateStr);
              const key = `${dateStr}-cutoff`;
              return (
                <div
                  key={key}
                  className={`border-b border-l border-slate-200 px-1 py-3 flex flex-col items-center justify-center gap-1 ${
                    isSameDay(date, activeDate) ? getSelectedColumnBg(date) : ""
                  }`}
                >
                  <select
                    disabled={!canEditField(dateStr, "cutoff")}
                    value={cell.cutoffType ?? ""}
                    title={formatInventoryCutoffDisplay(
                      cell.cutoffType,
                      cell.cutoffHours,
                      cell.bookingCutoffTime,
                    )}
                    onChange={(e) => {
                      const next = e.target.value as CutoffPreset;
                      if (!next) {
                        stagePatch(dateStr, {
                          cutoffType: null,
                          cutoffHours: null,
                          bookingCutoffTime: null,
                        });
                        return;
                      }
                      stagePatch(dateStr, {
                        cutoffType: next,
                        cutoffHours:
                          next === "BEFORE_MIDNIGHT" || next === "AFTER_MIDNIGHT"
                            ? cell.cutoffHours ?? 1
                            : null,
                        bookingCutoffTime:
                          next === "FIXED_TIME"
                            ? cell.bookingCutoffTime ?? "18:00:00"
                            : null,
                      });
                    }}
                    className="w-full max-w-[96px] rounded-md border border-slate-300 bg-white px-1 py-1 text-xs text-slate-700 disabled:bg-slate-50"
                  >
                    <option value="">—</option>
                    {CUTOFF_PRESET_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.value === "MIDNIGHT"
                          ? "Midnight"
                          : option.value === "BEFORE_MIDNIGHT"
                            ? "Before"
                            : option.value === "AFTER_MIDNIGHT"
                              ? "After"
                              : "Fixed"}
                      </option>
                    ))}
                  </select>
                  {cell.cutoffType === "FIXED_TIME" ? (
                    <input
                      type="time"
                      disabled={!canEditField(dateStr, "cutoff")}
                      value={
                        formatTimeForInput(cell.bookingCutoffTime) || "18:00"
                      }
                      onChange={(e) => {
                        const bookingCutoffTime = formatBookingCutoffTimeForApi(
                          e.target.value,
                        );
                        if (!bookingCutoffTime) return;
                        stagePatch(dateStr, {
                          cutoffType: "FIXED_TIME",
                          cutoffHours: null,
                          bookingCutoffTime,
                        });
                      }}
                      className="w-full max-w-[96px] rounded-md border border-slate-300 bg-white px-1 py-1 text-xs text-slate-700 disabled:bg-slate-50"
                      aria-label="Booking closes at"
                    />
                  ) : null}
                </div>
              );
            })}

            <RestrictionRowLabel
              icon={PlaneLanding}
              title="CTA"
              subtitle="(Closed to Arrival)"
              hint="Block check-in on this date"
            />
            {dates.map((date) => {
              const dateStr = format(date, "yyyy-MM-dd");
              const cell = getDisplayCell(dateStr);
              const key = `${dateStr}-cta`;
              return (
                <YesNoSelect
                  key={key}
                  value={cell.cta}
                  disabled={!canEditField(dateStr, "cta")}
                  selectedBg={
                    isSameDay(date, activeDate) ? getSelectedColumnBg(date) : ""
                  }
                  onChange={(value) => stagePatch(dateStr, { cta: value })}
                />
              );
            })}

            <RestrictionRowLabel
              icon={PlaneTakeoff}
              title="CTD"
              subtitle="(Closed to Departure)"
              hint="Block check-out on this date"
            />
            {dates.map((date) => {
              const dateStr = format(date, "yyyy-MM-dd");
              const cell = getDisplayCell(dateStr);
              const key = `${dateStr}-ctd`;
              return (
                <YesNoSelect
                  key={key}
                  value={cell.ctd}
                  disabled={!canEditField(dateStr, "ctd")}
                  selectedBg={
                    isSameDay(date, activeDate) ? getSelectedColumnBg(date) : ""
                  }
                  onChange={(value) => stagePatch(dateStr, { ctd: value })}
                />
              );
            })}
          </div>
        </div>
      </section>

      {pendingEdit ? (
        <div
          className="fixed bottom-0 right-0 z-40 border-t border-slate-200 bg-white shadow-[0_-4px_10px_rgba(0,0,0,0.05)]"
          style={{ left: saveBarLeft }}
        >
          <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-6 py-4">
            <p className="text-sm text-slate-600">
              One field changed. Save to apply, or Clear to undo. Other fields stay locked until then.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleClearPending}
                disabled={Boolean(savingKey)}
                className="px-5 py-2 text-sm font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-50"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => void handleSavePending()}
                disabled={Boolean(savingKey)}
                className="rounded-lg bg-[#2f3d95] px-5 py-2 text-sm font-semibold text-white hover:bg-[#263578] disabled:opacity-50"
              >
                {savingKey ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function RestrictionRowLabel({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  hint: string;
}) {
  return (
    <div className="flex items-center gap-2.5 px-3 py-3.5 border-b border-slate-200">
      <Icon className="h-4 w-4 shrink-0 text-[#2f3d95]" strokeWidth={1.75} />
      <div className="min-w-0">
        <div className="text-[15px] font-semibold text-slate-900 leading-tight">{title}</div>
        {subtitle ? (
          <div className="text-[11px] text-slate-500 leading-tight mt-0.5">{subtitle}</div>
        ) : null}
      </div>
      {/* Hint hidden for now. Re-enable by rendering hint under the title. */}
    </div>
  );
}

function StaySelect({
  value,
  disabled,
  selectedBg = "",
  onChange,
}: {
  value: number | null;
  disabled: boolean;
  selectedBg?: string;
  onChange: (value: number | null) => void;
}) {
  return (
    <div className={`border-b border-l border-slate-200 px-1 py-3 flex items-center justify-center ${selectedBg}`}>
      <select
        disabled={disabled}
        value={value ?? ""}
        onChange={(e) =>
          onChange(e.target.value === "" ? null : Number(e.target.value))
        }
        className="w-full max-w-[64px] rounded-md border border-slate-300 bg-white px-1 py-1 text-sm text-center text-slate-800 disabled:bg-slate-50"
      >
        <option value="">—</option>
        {STAY_OPTIONS.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </div>
  );
}

function YesNoSelect({
  value,
  disabled,
  selectedBg = "",
  onChange,
}: {
  value: boolean | null;
  disabled: boolean;
  selectedBg?: string;
  onChange: (value: boolean | null) => void;
}) {
  return (
    <div
      className={`border-b border-l border-slate-200 px-1 py-3 flex items-center justify-center ${selectedBg}`}
    >
      <select
        disabled={disabled}
        value={value === true ? "yes" : value === false ? "no" : ""}
        onChange={(e) => {
          if (e.target.value === "") onChange(null);
          else onChange(e.target.value === "yes");
        }}
        className="w-full max-w-[64px] rounded-md border border-slate-300 bg-white px-1 py-1 text-sm text-slate-800 disabled:bg-slate-50"
      >
        <option value="">—</option>
        <option value="no">No</option>
        <option value="yes">Yes</option>
      </select>
    </div>
  );
}
