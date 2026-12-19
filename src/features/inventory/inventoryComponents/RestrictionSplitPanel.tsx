import { useEffect, useState } from "react";
import {
  format,
  isBefore,
  isSameDay,
  isWeekend,
  startOfToday,
} from "date-fns";
import { ChevronDown, ChevronRight } from "lucide-react";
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
  formatScopeSummary,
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
  ) => void;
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

function RulesChip({ count }: { count: number }) {
  return (
    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
      {count} {count === 1 ? "rule" : "rules"}
    </span>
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

  useEffect(() => {
    if (dates[0]) setActiveDate(dates[0]);
  }, [dates]);

  const summaryDate = dates[0] ? format(dates[0], "yyyy-MM-dd") : "";
  const hotelSummary = getCellForDate(nights, summaryDate, { scope: "HOTEL" });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-3 items-start">
      <aside className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => {
            setExpandedRoomId(null);
            onSelect({ scope: "HOTEL" });
          }}
          className={`w-full text-left px-3 py-2.5 border-l-4 ${
            selected.scope === "HOTEL"
              ? "border-l-[#2f3d95] bg-slate-100"
              : "border-l-transparent bg-white hover:bg-slate-50"
          }`}
        >
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[15px] font-semibold text-slate-900">
                Hotel Default
              </span>
              <RulesChip count={countConfiguredRules(hotelSummary)} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Hotel scope · applies to all inventory
            </p>
            <p className="text-xs text-slate-600 mt-1">
              {formatScopeSummary(hotelSummary)}
            </p>
          </div>
        </button>

        <div className="border-t border-slate-100">
          {rooms.map((room) => {
            const roomSummary = getCellForDate(nights, summaryDate, {
              scope: "ROOM",
              roomId: room.roomId,
            });
            const units = room.days[0]?.total ?? 0;
            const isExpanded = expandedRoomId === room.roomId;
            const isRoomSelected =
              selected.scope === "ROOM" && selected.roomId === room.roomId;
            const plans =
              rateRooms.find((item) => item.roomId === room.roomId)?.ratePlans ??
              [];

            return (
              <div key={room.roomId} className="border-b border-slate-100 last:border-b-0">
                <button
                  type="button"
                  onClick={() => {
                    setExpandedRoomId(room.roomId);
                    onSelect({ scope: "ROOM", roomId: room.roomId });
                  }}
                  className={`w-full text-left px-3 py-2.5 border-l-4 ${
                    isRoomSelected
                      ? "border-l-[#2f3d95] bg-slate-100"
                      : "border-l-transparent bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[15px] font-semibold text-slate-900 truncate">
                        {room.roomName}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <RulesChip count={countConfiguredRules(roomSummary)} />
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Room · {units} units
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      {formatScopeSummary(roomSummary)}
                    </p>
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-3 pb-3">
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                      Restriction target
                    </label>
                    <select
                      value={
                        selected.scope === "ROOM_RATE_PLAN" &&
                        selected.roomId === room.roomId
                          ? String(selected.ratePlanId)
                          : "ROOM"
                      }
                      onChange={(e) => {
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
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800"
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
                        <div className="mt-2 rounded-lg border border-[#2f3d95]/30 bg-slate-100 px-2.5 py-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-800 truncate">
                              {plans.find(
                                (plan) =>
                                  plan.ratePlanId === selected.ratePlanId,
                              )?.ratePlanName ?? "Rate Plan"}
                            </p>
                            <p className="text-xs text-slate-500">
                              {formatScopeSummary(
                                getCellForDate(nights, summaryDate, selected),
                              )}
                            </p>
                          </div>
                        </div>
                      )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>

      <section className="min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <div
            className="w-full"
            style={{
              display: "grid",
              gridTemplateColumns: `minmax(150px, 184px) repeat(${dates.length}, minmax(0, 1fr))`,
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
              title="Booking Status"
              hint="Allow or block booking"
            />
            {dates.map((date) => {
              const dateStr = format(date, "yyyy-MM-dd");
              const cell = getCellForDate(nights, dateStr, selected);
              const open = isSellOpen(cell.sellStatus);
              const key = `${dateStr}-status`;
              return (
                <div
                  key={key}
                  className={`border-b border-l border-slate-200 px-1.5 py-2 flex flex-col items-center justify-center gap-0.5 ${
                    isSameDay(date, activeDate) ? getSelectedColumnBg(date) : ""
                  }`}
                >
                  <button
                    type="button"
                    disabled={!canEdit || savingKey === key}
                    onClick={() =>
                      onPatchDay(dateStr, {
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
              title="Minimum Stay"
              hint="Minimum length of stay (nights)"
            />
            {dates.map((date) => {
              const dateStr = format(date, "yyyy-MM-dd");
              const cell = getCellForDate(nights, dateStr, selected);
              const key = `${dateStr}-minStay`;
              return (
                <StaySelect
                  key={key}
                  value={cell.minStay}
                  disabled={!canEdit || savingKey === key}
                  selectedBg={
                    isSameDay(date, activeDate) ? getSelectedColumnBg(date) : ""
                  }
                  onChange={(value) => onPatchDay(dateStr, { minStay: value })}
                />
              );
            })}

            <RestrictionRowLabel
              title="Maximum Stay"
              hint="Maximum length of stay (nights)"
            />
            {dates.map((date) => {
              const dateStr = format(date, "yyyy-MM-dd");
              const cell = getCellForDate(nights, dateStr, selected);
              const key = `${dateStr}-maxStay`;
              return (
                <StaySelect
                  key={key}
                  value={cell.maxStay}
                  disabled={!canEdit || savingKey === key}
                  selectedBg={
                    isSameDay(date, activeDate) ? getSelectedColumnBg(date) : ""
                  }
                  onChange={(value) => onPatchDay(dateStr, { maxStay: value })}
                />
              );
            })}

            <RestrictionRowLabel
              title="Booking Cutoff"
              hint="Stop taking bookings before arrival"
            />
            {dates.map((date) => {
              const dateStr = format(date, "yyyy-MM-dd");
              const cell = getCellForDate(nights, dateStr, selected);
              const key = `${dateStr}-cutoff`;
              return (
                <div
                  key={key}
                  className={`border-b border-l border-slate-200 px-1 py-1.5 flex flex-col items-center justify-center gap-1 ${
                    isSameDay(date, activeDate) ? getSelectedColumnBg(date) : ""
                  }`}
                >
                  <select
                    disabled={!canEdit || savingKey === key}
                    value={cell.cutoffType ?? ""}
                    title={formatInventoryCutoffDisplay(
                      cell.cutoffType,
                      cell.cutoffHours,
                      cell.bookingCutoffTime,
                    )}
                    onChange={(e) => {
                      const next = e.target.value as CutoffPreset;
                      if (!next) {
                        onPatchDay(dateStr, {
                          cutoffType: null,
                          cutoffHours: null,
                          bookingCutoffTime: null,
                        });
                        return;
                      }
                      onPatchDay(dateStr, {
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
                      disabled={!canEdit || savingKey === key}
                      value={
                        formatTimeForInput(cell.bookingCutoffTime) || "18:00"
                      }
                      onChange={(e) => {
                        const bookingCutoffTime = formatBookingCutoffTimeForApi(
                          e.target.value,
                        );
                        if (!bookingCutoffTime) return;
                        onPatchDay(dateStr, {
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
              title="CTA (Closed to Arrival)"
              hint="Block check-in on this date"
            />
            {dates.map((date) => {
              const dateStr = format(date, "yyyy-MM-dd");
              const cell = getCellForDate(nights, dateStr, selected);
              const key = `${dateStr}-cta`;
              return (
                <YesNoSelect
                  key={key}
                  value={cell.cta}
                  disabled={!canEdit || savingKey === key}
                  selectedBg={
                    isSameDay(date, activeDate) ? getSelectedColumnBg(date) : ""
                  }
                  onChange={(value) => onPatchDay(dateStr, { cta: value })}
                />
              );
            })}

            <RestrictionRowLabel
              title="CTD (Closed to Departure)"
              hint="Block check-out on this date"
            />
            {dates.map((date) => {
              const dateStr = format(date, "yyyy-MM-dd");
              const cell = getCellForDate(nights, dateStr, selected);
              const key = `${dateStr}-ctd`;
              return (
                <YesNoSelect
                  key={key}
                  value={cell.ctd}
                  disabled={!canEdit || savingKey === key}
                  selectedBg={
                    isSameDay(date, activeDate) ? getSelectedColumnBg(date) : ""
                  }
                  onChange={(value) => onPatchDay(dateStr, { ctd: value })}
                  last
                />
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

function RestrictionRowLabel({
  title,
  hint,
}: {
  title: string;
  hint: string;
}) {
  return (
    <div className="px-3 py-2 border-b border-slate-200">
      <div className="text-[15px] font-semibold text-slate-900 leading-tight">{title}</div>
      <div className="text-xs text-slate-500 leading-tight mt-0.5">{hint}</div>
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
    <div className={`border-b border-l border-slate-200 px-1 py-1.5 flex items-center justify-center ${selectedBg}`}>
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
  last = false,
}: {
  value: boolean | null;
  disabled: boolean;
  selectedBg?: string;
  onChange: (value: boolean | null) => void;
  last?: boolean;
}) {
  return (
    <div
      className={`${last ? "" : "border-b"} border-l border-slate-200 px-1 py-1.5 flex items-center justify-center ${selectedBg}`}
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
