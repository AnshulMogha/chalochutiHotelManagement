/**
 * Rate Plans Grid Component
 *
 * Displays rooms with rate plans in accordion format.
 * New API structure: rooms → ratePlans → days
 *
 * UI Flow:
 * - Shows list of Rooms
 * - User clicks a Room to expand
 * - Expanded room shows Rate Plans
 * - Under each Rate Plan show day-wise rates data
 * - Only one room expanded at a time (accordion behavior)
 */

import { useEffect, useMemo, useState, useRef } from "react";
import { useNavigate } from "react-router";
import { ROUTES } from "@/constants";
import type { KeyboardEvent, MouseEvent } from "react";
import {
  parseISO,
  format,
  isSameDay,
  startOfToday,
  isBefore,
  isWeekend,
  eachDayOfInterval,
} from "date-fns";
import {
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  X,
  User,
  Users,
  Calendar,
  Clock,
  UserPlus,
  Baby,
  Link2,
  Plus,
  Eye,
} from "lucide-react";
import type {
  RatesRoom,
  RoomRatePlan,
  RoomRateDay,
  RatePlanLinkPeer,
  RatePlanLinkRole,
} from "../type";
import { RatePlanSlavesDialog } from "./RatePlanSlavesDialog";
import { ScopedRestrictionRows } from "./ScopedRestrictionRows";
import {
  getDayData,
  formatTimeForInput,
  formatRate,
  blockNegativeNumberKey,
  parsePositiveRateInput,
  getReadOnlyGridCellCursor,
} from "../utils/rateHelpers";
import {
  LINKED_SLAVE_RATE_TOOLTIP,
  formatLinkedMasterLabel,
  formatRatePlanLinkAdjustment,
  getLinkedMasterForCustomerType,
  isSlaveLinkedRatePlan,
} from "../utils/ratePlanLinkHelpers";
import type { ChildAgePolicyResponse } from "@/features/admin/services/adminService";

/* ----------------------------------
   Date Helpers
----------------------------------- */

const getDateType = (date: Date) => {
  if (isWeekend(date)) return "WEEKEND";
  return "NORMAL";
};

const getDateHeaderClasses = (
  date: Date,
  isSelected: boolean,
  isPastDate: boolean,
) => {
  if (isPastDate) return "bg-slate-50 text-slate-300 cursor-not-allowed";
  const type = getDateType(date);

  switch (type) {
    case "WEEKEND":
      return isSelected
        ? "bg-[#2f3d95] text-white shadow-sm"
        : "bg-green-50/80 text-green-700 hover:bg-green-100/80 cursor-pointer";
    default:
      return isSelected
        ? "bg-[#2f3d95] text-white shadow-sm"
        : "bg-white text-slate-600 hover:bg-slate-50 border-r border-slate-100 cursor-pointer";
  }
};

const getSelectedColumnBg = (date: Date) => {
  const type = getDateType(date);
  return type === "WEEKEND" ? "bg-green-50/30" : "bg-slate-50/50";
};

/**
 * Per-rate-plan colour themes, cycled by the rate plan's index within a room.
 * The same index yields the same colour across different rooms, and these hues
 * are intentionally kept separate from the room-type palette (indigo, emerald,
 * amber, rose, violet, cyan) so rate plans never look like rooms.
 * Full class strings are used so Tailwind can detect them at build time.
 */
const RATE_PLAN_THEMES = [
  {
    headerBg: "bg-orange-100",
    text: "text-orange-900",
    dot: "bg-orange-500",
    borderB: "border-b-orange-500",
  },
  {
    headerBg: "bg-teal-100",
    text: "text-teal-900",
    dot: "bg-teal-500",
    borderB: "border-b-teal-500",
  },
  {
    headerBg: "bg-fuchsia-100",
    text: "text-fuchsia-900",
    dot: "bg-fuchsia-500",
    borderB: "border-b-fuchsia-500",
  },
  {
    headerBg: "bg-lime-100",
    text: "text-lime-900",
    dot: "bg-lime-500",
    borderB: "border-b-lime-500",
  },
  {
    headerBg: "bg-sky-100",
    text: "text-sky-900",
    dot: "bg-sky-500",
    borderB: "border-b-sky-500",
  },
  {
    headerBg: "bg-pink-100",
    text: "text-pink-900",
    dot: "bg-pink-500",
    borderB: "border-b-pink-500",
  },
] as const;

/* ----------------------------------
   Component
----------------------------------- */

export type LinkRatePlanMode = "add" | "update";

export interface OpenLinkRatePlansContext {
  roomId: number;
  roomName: string;
  /** Plan row that opened the sheet; excluded from base-plan dropdown. */
  currentRatePlanId: number;
  currentRatePlanName: string;
  isSlave?: boolean;
  /** Whether the user opened add vs update link flow. */
  linkMode: LinkRatePlanMode;
}

/** Calendar + room must allow linking; rate-plan link role controls link actions. */
function isLinkAllowedForRoomAndCalendar(
  calendarIsLinkEnable: boolean | undefined,
  room: RatesRoom,
): boolean {
  if (calendarIsLinkEnable === false) return false;
  if (room.isLinkEnable === false) return false;
  return true;
}

function normalizeLinkRole(ratePlan: RoomRatePlan): RatePlanLinkRole | null {
  const role = ratePlan.ratePlanLink?.role;
  if (!role) return null;
  const normalized = role.toUpperCase();
  if (
    normalized === "MASTER" ||
    normalized === "SLAVE" ||
    normalized === "BOTH"
  ) {
    return normalized as RatePlanLinkRole;
  }
  return null;
}

function isMasterLinkPlan(ratePlan: RoomRatePlan): boolean {
  const role = normalizeLinkRole(ratePlan);
  return role === "MASTER" || role === "BOTH";
}

function canShowAddLinkRateButton(ratePlan: RoomRatePlan): boolean {
  if (isMasterLinkPlan(ratePlan)) return false;
  const role = normalizeLinkRole(ratePlan);
  if (role === "SLAVE") return false;
  return !ratePlan.isSlave;
}

function canShowUpdateLinkRateButton(ratePlan: RoomRatePlan): boolean {
  if (isMasterLinkPlan(ratePlan)) return false;
  const role = normalizeLinkRole(ratePlan);
  if (role === "SLAVE") return true;
  return ratePlan.isSlave === true;
}

function canShowViewSlavesButton(ratePlan: RoomRatePlan): boolean {
  return (
    isMasterLinkPlan(ratePlan) &&
    (ratePlan.ratePlanLink?.slaves?.length ?? 0) > 0
  );
}

function isRateCellEditable(
  ratePlan: RoomRatePlan,
  isSelected: boolean,
  isLocked: boolean,
  isThisCellEdited: boolean,
  customerType: string,
): boolean {
  if (isSlaveLinkedRatePlan(ratePlan, customerType)) return false;
  return isSelected && (!isLocked || isThisCellEdited);
}

interface RatePlansGridProps {
  rooms: RatesRoom[];
  fromDate: string; // YYYY-MM-DD from API
  toDate: string; // YYYY-MM-DD from API
  activeDate: Date;
  customerType: string;
  /**
   * Layout-only variant. Use "embedded" when rendering inside the unified
   * Room Inventory grid to avoid extra wrapper styles that can cause
   * 1-2px column misalignment.
   */
  variant?: "default" | "embedded";
  /**
   * When true, do not render the internal date header row.
   * Used when Rate Plans are embedded under Room Inventory with a shared header.
   */
  hideDateHeader?: boolean;
  /**
   * When true, do not render the internal room header/accordion row(s).
   * Used when Rate Plans are embedded under an already-rendered room row.
   */
  hideRoomHeader?: boolean;
  /**
   * Force which room is expanded (bypasses internal accordion state).
   * Useful in embedded/merged layouts.
   */
  forcedExpandedRoomId?: number | null;
  onUpdate: (
    ratePlanId: number,
    roomId: number,
    date: string, // YYYY-MM-DD
    baseRate: number,
    singleOccupancyRate?: number | null,
    extraAdultCharge?: number,
    paidChildCharge?: number,
    minStay?: number | null | undefined,
    maxStay?: number | null | undefined,
    cutoffTime?: string | null | undefined,
  ) => void;
  onActiveDateChange: (date: Date) => void;
  isLocked?: boolean;
  activeEdit?: {
    ratePlanId: number;
    roomId: number;
    date: string;
    baseRate?: number;
    singleOccupancyRate?: number | null;
    extraAdultCharge?: number;
    paidChildCharge?: number;
    minStay?: number | null;
    maxStay?: number | null;
    cutoffTime?: string | null;
  } | null;
  hidePaidChildCharge?: boolean;
  childPolicy?: ChildAgePolicyResponse | null;
  onOpenLinkRatePlans?: (ctx: OpenLinkRatePlansContext) => void;
  /** From rates calendar root `isLinkEnable`; when false, no link buttons are shown. */
  calendarIsLinkEnable?: boolean;
  /** Current hotel (URL); required for “Add LinkRate” navigation to add-single-derived. */
  hotelId?: string | null;
  /** Inventory section the grid is rendered in; used for back navigation from single-day rate. */
  inventorySection?: "room-types" | "rate-plans";
  hideRestrictions?: boolean;
  /** Rate-plan-scope restriction rows keyed by roomId → ratePlanId → date. */
  ratePlanRestrictionByRoomPlanDate?: Record<
    number,
    Record<number, Record<string, import("../type").ScopedRestrictionDay>>
  >;
  /** When true, show only rate-plan-scope restrictions (no rates). */
  restrictionsReadOnly?: boolean;
}

export const RatePlansGrid = ({
  rooms,
  fromDate,
  toDate,
  activeDate,
  customerType,
  variant = "default",
  hideDateHeader = false,
  hideRoomHeader = false,
  forcedExpandedRoomId = null,
  onUpdate,
  onActiveDateChange,
  isLocked = false,
  activeEdit = null,
  hidePaidChildCharge = false,
  childPolicy = null,
  onOpenLinkRatePlans,
  calendarIsLinkEnable,
  hotelId = null,
  inventorySection = "rate-plans",
  hideRestrictions = false,
  ratePlanRestrictionByRoomPlanDate = {},
  restrictionsReadOnly = false,
}: RatePlansGridProps) => {
  const navigate = useNavigate();
  const [slavesDialogState, setSlavesDialogState] = useState<{
    open: boolean;
    masterPlanLabel: string;
    slaves: RatePlanLinkPeer[];
  }>({
    open: false,
    masterPlanLabel: "",
    slaves: [],
  });

  // Helper function to generate paid child charge label.
  // Age range is appended only when a valid child policy exists.
  const getPaidChildChargeLabel = (): string => {
    const baseLabel = "Paid Child Charge";

    if (!childPolicy?.childrenAllowed) {
      return baseLabel;
    }
    const freeMaxAge = childPolicy.freeStayMaxAge;
    const paidMaxAge = childPolicy.paidStayMaxAge;

    // Validate age values before using them
    if (typeof freeMaxAge !== "number" || typeof paidMaxAge !== "number") {
      return baseLabel;
    }
    if (isNaN(freeMaxAge) || isNaN(paidMaxAge)) {
      return baseLabel;
    }

    const minAge = freeMaxAge + 1;
    return `${baseLabel} (${minAge} – ${paidMaxAge} years)`;
  };

  const [expandedRestrictionPlans, setExpandedRestrictionPlans] = useState<
    Set<string>
  >(new Set());

  useEffect(() => {
    if (!restrictionsReadOnly || hideRestrictions) {
      setExpandedRestrictionPlans(new Set());
    }
  }, [restrictionsReadOnly, hideRestrictions, rooms]);

  const toggleRestrictionPlan = (ratePlanId: number, roomId: number) => {
    const key = `${ratePlanId}-${roomId}`;
    setExpandedRestrictionPlans((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Accordion state: only one room expanded at a time
  const [expandedRoomId, setExpandedRoomId] = useState<number | null>(null);
  // Track local input values: key = `${ratePlanId}-${roomId}-${date}`
  const [localValues, setLocalValues] = useState<Map<string, string>>(
    new Map(),
  );
  // Track which room/rate plan has "Rate and Restrictions" expanded: key = `${ratePlanId}-${roomId}`
  const [expandedRateRestrictions, setExpandedRateRestrictions] = useState<
    Set<string>
  >(new Set());
  // Track selected option (Extra Rates or Restrictions): key = `${ratePlanId}-${roomId}`
  const [selectedOption, setSelectedOption] = useState<
    Map<string, "extra-rates" | "restrictions">
  >(new Map());

  // Generate dates array from API's from/to dates
  const dates = useMemo(() => {
    try {
      const start = parseISO(fromDate);
      const end = parseISO(toDate);
      return eachDayOfInterval({ start, end });
    } catch (error) {
      console.error("Error parsing dates:", error);
      return [];
    }
  }, [fromDate, toDate]);

  const today = startOfToday();

  // Toggle room expansion (accordion behavior)
  const toggleRoom = (roomId: number) => {
    setExpandedRoomId((prev) => {
      // If clicking the same room, close it
      if (prev === roomId) {
        return null;
      }
      // Otherwise, expand the new room (closes previous)
      return roomId;
    });
  };

  const toggleRateRestrictions = (ratePlanId: number, roomId: number) => {
    const key = `${ratePlanId}-${roomId}`;
    setExpandedRateRestrictions((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
        setSelectedOption((prevOpt) => {
          const nextOpt = new Map(prevOpt);
          nextOpt.delete(key);
          return nextOpt;
        });
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const selectOption = (
    ratePlanId: number,
    roomId: number,
    option: "extra-rates" | "restrictions",
  ) => {
    const key = `${ratePlanId}-${roomId}`;
    setSelectedOption((prev) => {
      const next = new Map(prev);
      next.set(key, option);
      return next;
    });
    setExpandedRateRestrictions((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  };

  const closeRateRestrictions = (ratePlanId: number, roomId: number) => {
    const key = `${ratePlanId}-${roomId}`;
    setSelectedOption((prev) => {
      const next = new Map(prev);
      next.delete(key);
      return next;
    });
  };

  const toggleExtraRatesOnly = (ratePlanId: number, roomId: number) => {
    const key = `${ratePlanId}-${roomId}`;
    setSelectedOption((prev) => {
      const next = new Map(prev);
      if (next.get(key) === "extra-rates") {
        next.delete(key);
      } else {
        next.set(key, "extra-rates");
      }
      return next;
    });
    setExpandedRateRestrictions((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  };

  // Get base rate value for display (treat 0 as empty)
  const getBaseRateValue = (
    baseRate: number | null | undefined,
  ): string | number => {
    if (baseRate === null || baseRate === undefined || baseRate === 0) {
      return "";
    }
    return baseRate;
  };

  // Helper to get current value from activeEdit if available, otherwise from dayData
  const getCurrentValue = (
    ratePlanId: number,
    roomId: number,
    dateStr: string,
    field:
      | "baseRate"
      | "singleOccupancyRate"
      | "extraAdultCharge"
      | "paidChildCharge"
      | "minStay"
      | "maxStay"
      | "cutoffTime",
    dayData: RoomRateDay | null,
  ): number | string | null => {
    if (
      activeEdit?.ratePlanId === ratePlanId &&
      activeEdit?.roomId === roomId &&
      activeEdit?.date === dateStr
    ) {
      if (field === "baseRate" && activeEdit.baseRate !== undefined)
        return activeEdit.baseRate;
      if (
        field === "singleOccupancyRate" &&
        activeEdit.singleOccupancyRate !== undefined
      )
        return activeEdit.singleOccupancyRate;
      if (
        field === "extraAdultCharge" &&
        activeEdit.extraAdultCharge !== undefined
      )
        return activeEdit.extraAdultCharge;
      if (
        field === "paidChildCharge" &&
        activeEdit.paidChildCharge !== undefined
      )
        return activeEdit.paidChildCharge;
      if (field === "minStay" && activeEdit.minStay !== undefined)
        return activeEdit.minStay;
      if (field === "maxStay" && activeEdit.maxStay !== undefined)
        return activeEdit.maxStay;
      if (field === "cutoffTime" && activeEdit.cutoffTime !== undefined)
        return activeEdit.cutoffTime;
    }
    if (field === "baseRate") return dayData?.baseRate ?? 0;
    if (field === "singleOccupancyRate")
      return dayData?.singleOccupancyRate ?? null;
    if (field === "extraAdultCharge") return dayData?.extraAdultCharge ?? 0;
    if (field === "paidChildCharge") return dayData?.paidChildCharge ?? 0;
    if (field === "minStay")
      return dayData?.minStay ?? null;
    if (field === "maxStay")
      return dayData?.maxStay ?? null;
    if (field === "cutoffTime") return dayData?.cutoffTime ?? null;
    return 0;
  };

  // Check if rate plan has any missing base rates
  const hasMissingBaseRates = (ratePlan: RoomRatePlan): boolean => {
    return ratePlan.days.some(
      (day) =>
        day.baseRate === 0 ||
        day.baseRate === null ||
        day.baseRate === undefined,
    );
  };

  const showSingleOccupancyRow = (ratePlan: RoomRatePlan): boolean => {
    if (variant === "embedded") return true;
    return ratePlan.days.some(
      (day) => day.singleOccupancyRate !== undefined || (day.baseRate ?? 0) > 0,
    );
  };

  const primeRateCellEdit = (
    ratePlanId: number,
    roomId: number,
    dateStr: string,
    dayData: RoomRateDay | null,
    isSelected: boolean,
    isSlaveLinked: boolean,
  ) => {
    if (!isSelected || !dayData || isSlaveLinked) return;
    const baseRate = getCurrentValue(
      ratePlanId,
      roomId,
      dateStr,
      "baseRate",
      dayData,
    ) as number;
    const singleOccupancyRate = getCurrentValue(
      ratePlanId,
      roomId,
      dateStr,
      "singleOccupancyRate",
      dayData,
    ) as number | null;
    const extraAdultCharge = getCurrentValue(
      ratePlanId,
      roomId,
      dateStr,
      "extraAdultCharge",
      dayData,
    ) as number;
    const paidChildCharge = getCurrentValue(
      ratePlanId,
      roomId,
      dateStr,
      "paidChildCharge",
      dayData,
    ) as number;
    const minStay = getCurrentValue(
      ratePlanId,
      roomId,
      dateStr,
      "minStay",
      dayData,
    ) as number | null;
    const maxStay = getCurrentValue(
      ratePlanId,
      roomId,
      dateStr,
      "maxStay",
      dayData,
    ) as number | null;
    const cutoffTime = getCurrentValue(
      ratePlanId,
      roomId,
      dateStr,
      "cutoffTime",
      dayData,
    ) as string | null;
    onUpdate(
      ratePlanId,
      roomId,
      dateStr,
      baseRate,
      singleOccupancyRate,
      extraAdultCharge,
      paidChildCharge,
      minStay ?? undefined,
      maxStay ?? undefined,
      cutoffTime ?? undefined,
    );
  };

  const isPastDateCell = (date: Date) =>
    isBefore(date, today) && !isSameDay(date, today);

  const handleRateCellMouseDown = (
    e: MouseEvent<HTMLInputElement>,
    date: Date,
  ) => {
    if (isPastDateCell(date) || isSameDay(date, activeDate)) return;
    e.preventDefault();
    onActiveDateChange(date);
    const el = e.currentTarget;
    window.setTimeout(() => el.focus(), 0);
  };

  const activateDateForCell = (date: Date) => {
    if (isPastDateCell(date)) return;
    if (!isSameDay(date, activeDate)) {
      onActiveDateChange(date);
    }
  };

  const handleGridCellMouseDown = (
    e: MouseEvent<HTMLInputElement>,
    date: Date,
  ) => {
    if (isPastDateCell(date) || isSameDay(date, activeDate)) return;
    e.preventDefault();
    onActiveDateChange(date);
    window.setTimeout(() => e.currentTarget.focus(), 0);
  };

  const handleGridCellFocus = (date: Date) => {
    activateDateForCell(date);
  };

  const handleRateCellFocus = (
    date: Date,
    ratePlanId: number,
    roomId: number,
    dateStr: string,
    dayData: RoomRateDay | null,
    isSlaveLinked: boolean,
  ) => {
    if (isPastDateCell(date)) return;
    activateDateForCell(date);
    primeRateCellEdit(ratePlanId, roomId, dateStr, dayData, true, isSlaveLinked);
  };

  const numColumns = dates.length;
  const effectiveExpandedRoomId = forcedExpandedRoomId ?? expandedRoomId;

  const containerClassName =
    variant === "embedded"
      ? "relative z-0 overflow-visible bg-transparent"
      : "border border-slate-200 rounded-xl overflow-visible shadow-md bg-white";

  return (
    <>
    <div className={containerClassName}>
      {/* Header Row */}
      {!hideDateHeader && (
        <div
          className={`grid bg-slate-100/80 border-b border-slate-200`}
          style={{ gridTemplateColumns: `280px repeat(${numColumns}, 1fr)` }}
        >
          <div className="flex items-center px-6 py-4 font-bold text-xs text-slate-700 border-r border-slate-200 uppercase tracking-wider">
            Rooms
          </div>

          {dates.map((date, index) => {
            const isSelected = isSameDay(date, activeDate);
            const isPastDate = isBefore(date, today) && !isSameDay(date, today);

            return (
              <button
                key={index}
                disabled={isPastDate}
                onClick={() => !isPastDate && onActiveDateChange(date)}
                className={`
                  flex flex-col items-center justify-center py-3.5 last:border-r-0
                  transition-all duration-150 outline-none
                  ${getDateHeaderClasses(date, isSelected, isPastDate)}
                `}
              >
                <span className="text-[9px] font-semibold uppercase mb-1 tracking-wider opacity-75">
                  {format(date, "EEE")}
                </span>
                <span className="text-sm font-bold tabular-nums">
                  {format(date, "dd/MM/yyyy")}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Rooms List */}
      {rooms.map((room, roomIndex) => {
        const isExpanded = effectiveExpandedRoomId === room.roomId;

        return (
          <div
            key={room.roomId}
            className={`${roomIndex > 0 ? "border-t border-slate-200" : ""}`}
            style={{ position: "relative", overflow: "visible" }}
          >
            {/* Room Header Row - Clickable */}
            {!hideRoomHeader && (
              <button
                onClick={() => {
                  if (forcedExpandedRoomId !== null) return;
                  toggleRoom(room.roomId);
                }}
                className={`w-full bg-gray-100 hover:bg-gray-200 transition-all duration-150 group`}
                style={{
                  gridTemplateColumns: `280px repeat(${numColumns}, 1fr)`,
                  display: "grid",
                }}
              >
                <div
                  className={`flex items-start px-6 py-4 font-bold text-sm text-slate-900 border-r border-slate-200 bg-slate-50/60`}
                >
                  {isExpanded ? (
                    <ChevronDown className="w-5 h-5 mr-3 mt-0.5 shrink-0 text-slate-600 transition-transform group-hover:translate-y-0.5" />
                  ) : (
                    <ChevronRight className="w-5 h-5 mr-3 mt-0.5 shrink-0 text-slate-600 transition-transform group-hover:translate-x-0.5" />
                  )}
                  <span className="min-w-0 flex-1 break-words text-left leading-snug group-hover:text-blue-600 transition-colors">
                    {room.roomName}
                  </span>
                </div>

                {dates.map((date, i) => (
                  <div
                    key={i}
                    className={`border-r border-slate-200 last:border-r-0 transition-colors duration-150 ${
                      isSameDay(date, activeDate)
                        ? getSelectedColumnBg(date)
                        : ""
                    }`}
                  />
                ))}
              </button>
            )}

            {/* Expanded Content - Rate Plans for this Room */}
            {isExpanded &&
              room.ratePlans.map((ratePlan, ratePlanIndex) => {
                const hasMissingRates = hasMissingBaseRates(ratePlan);
                const planTheme =
                  RATE_PLAN_THEMES[ratePlanIndex % RATE_PLAN_THEMES.length];

                const isLastRatePlan =
                  ratePlanIndex === room.ratePlans.length - 1;
                const isSlaveLinked = isSlaveLinkedRatePlan(
                  ratePlan,
                  customerType,
                );
                const linkedMaster = getLinkedMasterForCustomerType(
                  ratePlan,
                  customerType,
                );

                return (
                  <div
                    key={ratePlan.ratePlanId}
                    className={`border-t border-slate-200 ${
                      isLastRatePlan ? "" : `border-b-2 ${planTheme.borderB}`
                    }`}
                  >
                    {/* Rate Plan Header */}
                    <div
                      className={`${planTheme.headerBg} border-b border-slate-200 px-6 py-3 ${
                        restrictionsReadOnly ? "cursor-pointer" : ""
                      }`}
                      onClick={
                        restrictionsReadOnly
                          ? () =>
                              toggleRestrictionPlan(
                                ratePlan.ratePlanId,
                                room.roomId,
                              )
                          : undefined
                      }
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        {restrictionsReadOnly ? (
                          <button
                            type="button"
                            className="shrink-0 w-7 h-7 flex items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                            aria-label={
                              expandedRestrictionPlans.has(
                                `${ratePlan.ratePlanId}-${room.roomId}`,
                              )
                                ? "Collapse rate plan restrictions"
                                : "Expand rate plan restrictions"
                            }
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              toggleRestrictionPlan(
                                ratePlan.ratePlanId,
                                room.roomId,
                              );
                            }}
                          >
                            {expandedRestrictionPlans.has(
                              `${ratePlan.ratePlanId}-${room.roomId}`,
                            ) ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </button>
                        ) : null}
                        <span
                          className={`shrink-0 w-3 h-3 rounded-full ${planTheme.dot}`}
                          aria-hidden="true"
                        />
                        <span className={`font-bold text-base ${planTheme.text}`}>
                          {ratePlan.plan_code
                            ? `${ratePlan.ratePlanName} (${ratePlan.plan_code})`
                            : ratePlan.ratePlanName}
                        </span>
                        {!restrictionsReadOnly &&
                          onOpenLinkRatePlans &&
                          isLinkAllowedForRoomAndCalendar(
                            calendarIsLinkEnable,
                            room,
                          ) && (
                          <>
                            {canShowViewSlavesButton(ratePlan) && (
                              <button
                                type="button"
                                aria-label="View linked slave rate plans"
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-violet-200 bg-white px-2.5 py-1 text-sm font-semibold text-violet-700 shadow-sm transition-colors hover:bg-violet-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-1"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const masterPlanLabel = ratePlan.plan_code
                                    ? `${ratePlan.ratePlanName} (${ratePlan.plan_code})`
                                    : ratePlan.ratePlanName;
                                  setSlavesDialogState({
                                    open: true,
                                    masterPlanLabel,
                                    slaves: ratePlan.ratePlanLink?.slaves ?? [],
                                  });
                                }}
                              >
                                <Eye
                                  className="h-3.5 w-3.5 shrink-0"
                                  strokeWidth={2.25}
                                  aria-hidden
                                />
                                View Slaves
                              </button>
                            )}
                            {canShowAddLinkRateButton(ratePlan) && (
                              <button
                                type="button"
                                aria-label="Create linked rates for this rate plan"
                                disabled={!hotelId}
                                title={
                                  hotelId
                                    ? undefined
                                    : "Hotel is required to create a rate plan link"
                                }
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-green-200 bg-white px-2.5 py-1 text-sm font-semibold text-green-600 shadow-sm transition-colors hover:bg-green-50 hover:text-green-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  if (!hotelId || !onOpenLinkRatePlans) return;
                                  onOpenLinkRatePlans({
                                    roomId: room.roomId,
                                    roomName: room.roomName,
                                    currentRatePlanId: ratePlan.ratePlanId,
                                    currentRatePlanName: ratePlan.ratePlanName,
                                    isSlave: ratePlan.isSlave,
                                    linkMode: "add",
                                  });
                                }}
                              >
                                <Plus
                                  className="h-3.5 w-3.5 shrink-0"
                                  strokeWidth={2.5}
                                  aria-hidden
                                />
                                Add LinkRate
                              </button>
                            )}
                            {canShowUpdateLinkRateButton(ratePlan) && (
                              <button
                                type="button"
                                aria-label="Update linked rates for this rate plan"
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1 text-sm font-medium text-blue-800 shadow-sm transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  onOpenLinkRatePlans({
                                    roomId: room.roomId,
                                    roomName: room.roomName,
                                    currentRatePlanId: ratePlan.ratePlanId,
                                    currentRatePlanName: ratePlan.ratePlanName,
                                    isSlave: ratePlan.isSlave,
                                    linkMode: "update",
                                  });
                                }}
                              >
                                <Link2
                                  className="h-3.5 w-3.5 shrink-0"
                                  strokeWidth={2.25}
                                  aria-hidden
                                />
                                Update LinkRate
                              </button>
                            )}
                          </>
                        )}
                        {!restrictionsReadOnly && hotelId ? (
                          <button
                            type="button"
                            aria-label="Add single day derived rate for this rate plan"
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-sm font-semibold text-[#2A3170] shadow-sm transition-colors hover:bg-gray-50 hover:border-gray-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2A3170] focus-visible:ring-offset-1"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              const q = new URLSearchParams({
                                hotelId,
                                roomId: String(room.roomId),
                                ratePlanId: String(ratePlan.ratePlanId),
                                returnSection: inventorySection,
                              });
                              navigate(
                                `${ROUTES.HOTEL_RATES_ADD_SINGLE_DERIVED}?${q.toString()}`,
                              );
                            }}
                          >
                            Single Day Rate
                          </button>
                        ) : null}
                        {isSlaveLinked && linkedMaster && (
                          <span
                            className="inline-flex shrink-0 items-center gap-2 rounded-md border border-amber-200 bg-amber-50/90 px-2.5 py-1 text-sm text-amber-900"
                            title={LINKED_SLAVE_RATE_TOOLTIP}
                          >
                            <span className="font-semibold">Parent:</span>
                            <span>{formatLinkedMasterLabel(linkedMaster)}</span>
                            <span className="text-amber-700">
                              · {formatRatePlanLinkAdjustment(linkedMaster)}
                            </span>
                          </span>
                        )}
                        {/* {hasMissingRates && (
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                      )} */}
                      </div>
                      {!restrictionsReadOnly && hasMissingRates && (
                        <p className="text-xs text-amber-700 mt-1">
                          Some dates have missing base rates
                        </p>
                      )}
                    </div>

                    {!restrictionsReadOnly && (
                    <>
                    {/* Base Rate Row */}
                    <div
                      className="grid bg-white hover:bg-slate-50/30 transition-colors duration-150"
                      style={{
                        gridTemplateColumns: `280px repeat(${numColumns}, 1fr)`,
                      }}
                    >
                      <div className="flex items-center gap-3 px-6 py-4 border-r border-slate-200 bg-slate-50/60">
                        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-50 text-blue-600">
                          <Users className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-md font-semibold text-slate-900">
                            Base Rate
                          </span>
                        </div>
                      </div>

                      {dates.map((date, i) => {
                        const isSelected = isSameDay(date, activeDate);
                        const dateStr = format(date, "yyyy-MM-dd");
                        const dayData = getDayData(ratePlan.days, dateStr);
                        const baseRate = dayData?.baseRate ?? 0;

                        const cellKey = `${ratePlan.ratePlanId}-${room.roomId}-${dateStr}`;
                        const localValue = localValues.get(cellKey);
                        const displayValue =
                          localValue !== undefined
                            ? localValue
                            : getBaseRateValue(baseRate);

                        const isThisCellEdited =
                          activeEdit?.ratePlanId === ratePlan.ratePlanId &&
                          activeEdit?.roomId === room.roomId &&
                          activeEdit?.date === dateStr;
                        const canEdit = isRateCellEditable(
                          ratePlan,
                          isSelected,
                          isLocked,
                          isThisCellEdited,
                          customerType,
                        );

                        const hasRate = baseRate > 0;
                        const displayBaseRate = baseRate || 0;
                        const isNotSet =
                          baseRate === 0 ||
                          baseRate === null ||
                          baseRate === undefined;

                        return (
                          <div
                            key={i}
                            onMouseDown={() => activateDateForCell(date)}
                            title={
                              isSlaveLinked ? LINKED_SLAVE_RATE_TOOLTIP : undefined
                            }
                            className={`
                            border-r border-slate-200 last:border-r-0 px-3 py-4 flex flex-col items-center justify-center
                            transition-colors duration-150
                            ${isSelected ? getSelectedColumnBg(date) : ""}
                          `}
                          >
                            <input
                              type="number"
                              value={displayValue}
                              min={1}
                              readOnly={!canEdit}
                              title={
                                isSlaveLinked
                                  ? LINKED_SLAVE_RATE_TOOLTIP
                                  : undefined
                              }
                              onMouseDown={(e) => handleRateCellMouseDown(e, date)}
                              onFocus={() =>
                                handleRateCellFocus(
                                  date,
                                  ratePlan.ratePlanId,
                                  room.roomId,
                                  dateStr,
                                  dayData,
                                  isSlaveLinked,
                                )
                              }
                              onChange={(e) => {
                                if (canEdit) {
                                  if (e.target.value.includes("-")) return;
                                  const inputValue = parsePositiveRateInput(
                                    e.target.value,
                                  );
                                  const singleOccupancyRate = getCurrentValue(
                                    ratePlan.ratePlanId,
                                    room.roomId,
                                    dateStr,
                                    "singleOccupancyRate",
                                    dayData,
                                  ) as number | null;
                                  const extraAdultCharge = getCurrentValue(
                                    ratePlan.ratePlanId,
                                    room.roomId,
                                    dateStr,
                                    "extraAdultCharge",
                                    dayData,
                                  ) as number;
                                  const paidChildCharge = getCurrentValue(
                                    ratePlan.ratePlanId,
                                    room.roomId,
                                    dateStr,
                                    "paidChildCharge",
                                    dayData,
                                  ) as number;
                                  const minStay = getCurrentValue(
                                    ratePlan.ratePlanId,
                                    room.roomId,
                                    dateStr,
                                    "minStay",
                                    dayData,
                                  ) as number | null;
                                  const maxStay = getCurrentValue(
                                    ratePlan.ratePlanId,
                                    room.roomId,
                                    dateStr,
                                    "maxStay",
                                    dayData,
                                  ) as number | null;
                                  const cutoffTime = getCurrentValue(
                                    ratePlan.ratePlanId,
                                    room.roomId,
                                    dateStr,
                                    "cutoffTime",
                                    dayData,
                                  ) as string | null;
                                  if (inputValue !== undefined) {
                                    onUpdate(
                                      ratePlan.ratePlanId,
                                      room.roomId,
                                      dateStr,
                                      inputValue,
                                      singleOccupancyRate,
                                      extraAdultCharge,
                                      paidChildCharge,
                                      minStay,
                                      maxStay,
                                      cutoffTime,
                                    );
                                  }
                                  setLocalValues((prev) => {
                                    const next = new Map(prev);
                                    const displayInput =
                                      e.target.value === "" ||
                                      inputValue !== undefined
                                        ? e.target.value
                                        : "";
                                    next.set(cellKey, displayInput);
                                    return next;
                                  });
                                }
                              }}
                              onBlur={() => {
                                if (isSelected) {
                                  setLocalValues((prev) => {
                                    const next = new Map(prev);
                                    next.delete(cellKey);
                                    return next;
                                  });
                                }
                              }}
                              onKeyDown={(
                                e: KeyboardEvent<HTMLInputElement>,
                              ) => {
                                blockNegativeNumberKey(e);
                                if (!isSelected || e.key !== "Enter") return;
                                e.preventDefault();
                                e.currentTarget.blur();
                              }}
                              className={`
                              w-20 h-11 border rounded-lg font-semibold text-lg text-center transition-all duration-150
                              tabular-nums
                              ${
                                canEdit
                                  ? "ring-2 ring-blue-600/40 border-[#2f3d95]/30 shadow-sm bg-white focus:ring-blue-600/60 focus:border-[#2f3d95]"
                                  : `${getReadOnlyGridCellCursor(isPastDateCell(date), isSelected)} bg-slate-50/80 border-slate-200/80 text-slate-400`
                              }
                              ${hasRate && canEdit ? "text-emerald-700" : ""}
                              ${!hasRate && canEdit ? "text-rose-600" : ""}
                              focus:outline-none
                            `}
                              placeholder={isNotSet ? "-" : undefined}
                            />

                            <div className="flex flex-col items-center mt-2.5 gap-0.5">
                              <span
                                className={`
                              text-[10px] font-medium uppercase tracking-wide
                              ${hasRate ? "text-emerald-600" : "text-rose-500"}
                            `}
                              >
                                {hasRate ? `${displayBaseRate} Set` : "Not Set"}
                              </span>
                              {isLocked && !isThisCellEdited && isSelected && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] text-amber-700 font-medium uppercase tracking-wide bg-amber-50/80 border border-amber-200/60">
                                  <svg
                                    className="w-2.5 h-2.5"
                                    fill="currentColor"
                                    viewBox="0 0 20 20"
                                  >
                                    <path
                                      fillRule="evenodd"
                                      d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                                      clipRule="evenodd"
                                    />
                                  </svg>
                                  Locked
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Single Occupancy Rate Row (single-derived); always shown in embedded inventory view */}
                    {showSingleOccupancyRow(ratePlan) && (
                      <div
                        className="grid border-t border-slate-100 bg-slate-50/40 hover:bg-slate-50/50 transition-colors duration-150"
                        style={{
                          gridTemplateColumns: `280px repeat(${numColumns}, 1fr)`,
                        }}
                      >
                        <div className="flex items-center gap-3 px-6 py-3 border-r border-slate-200 bg-slate-50/70">
                          <div className="flex items-center justify-center w-7 h-7 rounded-full bg-slate-100 text-slate-500">
                            <User className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="text-md font-semibold text-slate-900">
                              Single Adult Rate
                            </span>
                          </div>
                        </div>

                        {dates.map((date, i) => {
                          const isSelected = isSameDay(date, activeDate);
                          const dateStr = format(date, "yyyy-MM-dd");
                          const dayData = getDayData(ratePlan.days, dateStr);
                          const singleRate = getCurrentValue(
                            ratePlan.ratePlanId,
                            room.roomId,
                            dateStr,
                            "singleOccupancyRate",
                            dayData,
                          ) as number | null;

                          const cellKey = `${ratePlan.ratePlanId}-${room.roomId}-${dateStr}-singleOccupancy`;
                          const localValue = localValues.get(cellKey);
                          const displayValue =
                            localValue !== undefined
                              ? localValue
                              : singleRate !== null &&
                                  singleRate !== undefined &&
                                  singleRate > 0
                                ? singleRate.toString()
                                : "";

                          const isThisCellEdited =
                            activeEdit?.ratePlanId === ratePlan.ratePlanId &&
                            activeEdit?.roomId === room.roomId &&
                            activeEdit?.date === dateStr;
                          const canEdit = isRateCellEditable(
                            ratePlan,
                            isSelected,
                            isLocked,
                            isThisCellEdited,
                            customerType,
                          );

                          const hasRate =
                            singleRate !== null &&
                            singleRate !== undefined &&
                            singleRate > 0;
                          const displaySingleRate = singleRate || 0;
                          const isNotSet =
                            singleRate === null ||
                            singleRate === undefined ||
                            singleRate === 0;

                          return (
                            <div
                              key={i}
                              onMouseDown={() => activateDateForCell(date)}
                              title={
                                isSlaveLinked
                                  ? LINKED_SLAVE_RATE_TOOLTIP
                                  : undefined
                              }
                              className={`
                              border-r border-slate-200 last:border-r-0 px-3 py-3 flex flex-col items-center justify-center
                              transition-colors duration-150
                              ${isSelected ? getSelectedColumnBg(date) : ""}
                            `}
                            >
                              <input
                                type="number"
                                value={displayValue}
                                min={1}
                                readOnly={!canEdit}
                                title={
                                  isSlaveLinked
                                    ? LINKED_SLAVE_RATE_TOOLTIP
                                    : undefined
                                }
                                onMouseDown={(e) => handleRateCellMouseDown(e, date)}
                                onFocus={() =>
                                  handleRateCellFocus(
                                    date,
                                    ratePlan.ratePlanId,
                                    room.roomId,
                                    dateStr,
                                    dayData,
                                    isSlaveLinked,
                                  )
                                }
                                onChange={(e) => {
                                  if (canEdit) {
                                    if (e.target.value.includes("-")) return;
                                    const inputValue = parsePositiveRateInput(
                                      e.target.value,
                                    );
                                    const baseRate = getCurrentValue(
                                      ratePlan.ratePlanId,
                                      room.roomId,
                                      dateStr,
                                      "baseRate",
                                      dayData,
                                    ) as number;
                                    const extraAdultCharge = getCurrentValue(
                                      ratePlan.ratePlanId,
                                      room.roomId,
                                      dateStr,
                                      "extraAdultCharge",
                                      dayData,
                                    ) as number;
                                    const paidChildCharge = getCurrentValue(
                                      ratePlan.ratePlanId,
                                      room.roomId,
                                      dateStr,
                                      "paidChildCharge",
                                      dayData,
                                    ) as number;
                                    const minStay = getCurrentValue(
                                      ratePlan.ratePlanId,
                                      room.roomId,
                                      dateStr,
                                      "minStay",
                                      dayData,
                                    ) as number | null;
                                    const maxStay = getCurrentValue(
                                      ratePlan.ratePlanId,
                                      room.roomId,
                                      dateStr,
                                      "maxStay",
                                      dayData,
                                    ) as number | null;
                                    const cutoffTime = getCurrentValue(
                                      ratePlan.ratePlanId,
                                      room.roomId,
                                      dateStr,
                                      "cutoffTime",
                                      dayData,
                                    ) as string | null;
                                    if (inputValue !== undefined) {
                                      onUpdate(
                                        ratePlan.ratePlanId,
                                        room.roomId,
                                        dateStr,
                                        baseRate,
                                        inputValue,
                                        extraAdultCharge,
                                        paidChildCharge,
                                        minStay ?? undefined,
                                        maxStay ?? undefined,
                                        cutoffTime ?? undefined,
                                      );
                                    }
                                    setLocalValues((prev) => {
                                      const next = new Map(prev);
                                      const displayInput =
                                        e.target.value === "" ||
                                        inputValue !== undefined
                                          ? e.target.value
                                          : "";
                                      next.set(cellKey, displayInput);
                                      return next;
                                    });
                                  }
                                }}
                                onBlur={() => {
                                  if (isSelected) {
                                    setLocalValues((prev) => {
                                      const next = new Map(prev);
                                      next.delete(cellKey);
                                      return next;
                                    });
                                  }
                                }}
                                onKeyDown={(
                                  e: KeyboardEvent<HTMLInputElement>,
                                ) => {
                                  blockNegativeNumberKey(e);
                                  if (!isSelected || e.key !== "Enter") return;
                                  e.preventDefault();
                                  e.currentTarget.blur();
                                }}
                                className={`
                                w-20 h-10 border rounded-lg font-medium text-base text-center transition-all duration-150
                                tabular-nums
                                ${
                                  canEdit
                                    ? "ring-2 ring-blue-500/30 border-blue-500/20 shadow-sm bg-white focus:ring-[#2f3d95]/50 focus:border-blue-500"
                                    : `${getReadOnlyGridCellCursor(isPastDateCell(date), isSelected)} bg-slate-50/60 border-slate-200/60 text-slate-400`
                                }
                                ${hasRate && canEdit ? "text-emerald-600" : ""}
                                ${!hasRate && canEdit ? "text-slate-500" : ""}
                                focus:outline-none
                              `}
                                placeholder={isNotSet ? "-" : undefined}
                              />

                              <div className="flex flex-col items-center mt-2.5 gap-0.5">
                                <span
                                  className={`
                                text-[10px] font-medium uppercase tracking-wide
                                ${hasRate ? "text-emerald-600" : "text-rose-500"}
                              `}
                                >
                                  {hasRate
                                    ? `${displaySingleRate} Set`
                                    : "Not Set"}
                                </span>
                                {isLocked &&
                                  !isThisCellEdited &&
                                  isSelected && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] text-amber-700 font-medium uppercase tracking-wide bg-amber-50/80 border border-amber-200/60">
                                      <svg
                                        className="w-2.5 h-2.5"
                                        fill="currentColor"
                                        viewBox="0 0 20 20"
                                      >
                                        <path
                                          fillRule="evenodd"
                                          d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                                          clipRule="evenodd"
                                        />
                                      </svg>
                                      Locked
                                    </span>
                                  )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    </>
                    )}

                    {!restrictionsReadOnly && (
                    <>
                    {/* Rate and Restrictions Button with Dropdown */}
                    <div
                      className={`border-t border-slate-200 bg-slate-50/30`}
                      style={{
                        gridTemplateColumns: `280px repeat(${numColumns}, 1fr)`,
                        display: "grid",
                        position: "relative",
                        zIndex: 1,
                        overflow: "visible",
                      }}
                    >
                      <div
                        className="relative flex items-center gap-2 px-6 py-3 border-r border-slate-200"
                        style={{ zIndex: 1000 }}
                      >
                        <div className="relative" style={{ zIndex: 1001 }}>
                          <button
                            type="button"
                            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 hover:border-slate-400 transition-colors flex items-center gap-2"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              if (hideRestrictions) {
                                toggleExtraRatesOnly(
                                  ratePlan.ratePlanId,
                                  room.roomId,
                                );
                                return;
                              }
                              toggleRateRestrictions(
                                ratePlan.ratePlanId,
                                room.roomId,
                              );
                            }}
                          >
                            {hideRestrictions
                              ? "Extra Rates"
                              : "Rate and Restrictions"}
                            <ChevronDown
                              className={`w-4 h-4 transition-transform ${
                                hideRestrictions
                                  ? selectedOption.get(
                                      `${ratePlan.ratePlanId}-${room.roomId}`,
                                    ) === "extra-rates"
                                    ? "rotate-180"
                                    : ""
                                  : expandedRateRestrictions.has(
                                        `${ratePlan.ratePlanId}-${room.roomId}`,
                                      )
                                    ? "rotate-180"
                                    : ""
                              }`}
                            />
                          </button>

                          {!hideRestrictions &&
                            expandedRateRestrictions.has(
                              `${ratePlan.ratePlanId}-${room.roomId}`,
                            ) && (
                              <div
                                className="absolute top-full left-0 mt-1 bg-white border border-slate-300 rounded-md shadow-xl min-w-[180px]"
                                style={{ zIndex: 9999 }}
                              >
                                <button
                                  type="button"
                                  className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors first:rounded-t-md"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    selectOption(
                                      ratePlan.ratePlanId,
                                      room.roomId,
                                      "extra-rates",
                                    );
                                  }}
                                >
                                  Extra Rates
                                </button>
                                {!hideRestrictions && (
                                  <button
                                    type="button"
                                    className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors last:rounded-b-md border-t border-slate-200"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      selectOption(
                                        ratePlan.ratePlanId,
                                        room.roomId,
                                        "restrictions",
                                      );
                                    }}
                                  >
                                    Restrictions
                                  </button>
                                )}
                              </div>
                            )}
                        </div>

                        {selectedOption.get(
                          `${ratePlan.ratePlanId}-${room.roomId}`,
                        ) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              closeRateRestrictions(
                                ratePlan.ratePlanId,
                                room.roomId,
                              );
                            }}
                            className="p-1.5 hover:bg-slate-200 rounded transition-colors flex items-center justify-center"
                            aria-label="Close Rate and Restrictions section"
                          >
                            <X className="w-4 h-4 text-slate-600" />
                          </button>
                        )}
                      </div>
                      {dates.map((date, i) => (
                        <div
                          key={i}
                          className="border-r border-slate-200 last:border-r-0"
                        />
                      ))}
                    </div>

                    {/* Extra Rates Rows */}
                    {selectedOption.get(
                      `${ratePlan.ratePlanId}-${room.roomId}`,
                    ) === "extra-rates" && (
                      <>
                        {/* Extra Adult Charge Row */}
                        <div
                          className="grid border-t border-slate-200 bg-white hover:bg-slate-50/30 transition-colors duration-150"
                          style={{
                            gridTemplateColumns: `280px repeat(${numColumns}, 1fr)`,
                          }}
                        >
                          <div className="flex items-center gap-3 px-6 py-4 border-r border-slate-200 bg-slate-50/60">
                            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-indigo-50 text-indigo-600">
                              <UserPlus className="w-4 h-4" />
                            </div>
                            <div className="flex flex-col">
                              <span className="text-sm font-semibold text-slate-900">
                                Extra Adult Charge
                              </span>
                            </div>
                          </div>

                          {dates.map((date, i) => {
                            const isSelected = isSameDay(date, activeDate);
                            const dateStr = format(date, "yyyy-MM-dd");
                            const dayData = getDayData(ratePlan.days, dateStr);
                            const extraAdultCharge =
                              dayData?.extraAdultCharge ?? 0;

                            const cellKey = `${ratePlan.ratePlanId}-${room.roomId}-${dateStr}-extraAdult`;
                            const localValue = localValues.get(cellKey);
                            const displayValue =
                              localValue !== undefined
                                ? localValue
                                : extraAdultCharge > 0
                                  ? extraAdultCharge.toString()
                                  : "";

                            const isThisCellEdited =
                              activeEdit?.ratePlanId === ratePlan.ratePlanId &&
                              activeEdit?.roomId === room.roomId &&
                              activeEdit?.date === dateStr;
                            const canEdit = isRateCellEditable(
                              ratePlan,
                              isSelected,
                              isLocked,
                              isThisCellEdited,
                              customerType,
                            );

                            return (
                              <div
                                key={i}
                                onMouseDown={() => activateDateForCell(date)}
                                title={
                                  isSlaveLinked
                                    ? LINKED_SLAVE_RATE_TOOLTIP
                                    : undefined
                                }
                                className={`
                                border-r border-slate-200 last:border-r-0 px-3 py-4 flex flex-col items-center justify-center
                                transition-colors duration-150
                                ${isSelected ? getSelectedColumnBg(date) : ""}
                              `}
                              >
                                <input
                                  type="number"
                                  value={displayValue}
                                  min={1}
                                  readOnly={!canEdit}
                                  title={
                                    isSlaveLinked
                                      ? LINKED_SLAVE_RATE_TOOLTIP
                                      : undefined
                                  }
                                  onMouseDown={(e) => handleRateCellMouseDown(e, date)}
                                  onFocus={() =>
                                    handleRateCellFocus(
                                      date,
                                      ratePlan.ratePlanId,
                                      room.roomId,
                                      dateStr,
                                      dayData,
                                      isSlaveLinked,
                                    )
                                  }
                                  onChange={(e) => {
                                    if (canEdit) {
                                      if (e.target.value.includes("-")) return;
                                      const inputValue = parsePositiveRateInput(
                                        e.target.value,
                                      );
                                      const baseRate = getCurrentValue(
                                        ratePlan.ratePlanId,
                                        room.roomId,
                                        dateStr,
                                        "baseRate",
                                        dayData,
                                      ) as number;
                                      const singleOccupancyRate =
                                        getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "singleOccupancyRate",
                                          dayData,
                                        ) as number | null;
                                      const paidChildCharge = getCurrentValue(
                                        ratePlan.ratePlanId,
                                        room.roomId,
                                        dateStr,
                                        "paidChildCharge",
                                        dayData,
                                      ) as number;
                                      const minStay = getCurrentValue(
                                        ratePlan.ratePlanId,
                                        room.roomId,
                                        dateStr,
                                        "minStay",
                                        dayData,
                                      ) as number | null;
                                      const maxStay = getCurrentValue(
                                        ratePlan.ratePlanId,
                                        room.roomId,
                                        dateStr,
                                        "maxStay",
                                        dayData,
                                      ) as number | null;
                                      const cutoffTime = getCurrentValue(
                                        ratePlan.ratePlanId,
                                        room.roomId,
                                        dateStr,
                                        "cutoffTime",
                                        dayData,
                                      ) as string | null;
                                      if (inputValue !== undefined) {
                                        onUpdate(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          baseRate,
                                          singleOccupancyRate ?? undefined,
                                          inputValue,
                                          paidChildCharge,
                                          minStay ?? undefined,
                                          maxStay ?? undefined,
                                          cutoffTime ?? undefined,
                                        );
                                      }
                                      setLocalValues((prev) => {
                                        const next = new Map(prev);
                                        const displayInput =
                                          e.target.value === "" ||
                                          inputValue !== undefined
                                            ? e.target.value
                                            : "";
                                        next.set(cellKey, displayInput);
                                        return next;
                                      });
                                    }
                                  }}
                                  onBlur={() => {
                                    if (isSelected) {
                                      setLocalValues((prev) => {
                                        const next = new Map(prev);
                                        next.delete(cellKey);
                                        return next;
                                      });
                                    }
                                  }}
                                  onKeyDown={(
                                    e: KeyboardEvent<HTMLInputElement>,
                                  ) => {
                                    blockNegativeNumberKey(e);
                                    if (!isSelected || e.key !== "Enter")
                                      return;
                                    e.preventDefault();
                                    e.currentTarget.blur();
                                  }}
                                  className={`
                                  w-20 h-11 border rounded-lg font-semibold text-lg text-center transition-all duration-150
                                  tabular-nums
                                  ${
                                    canEdit
                                      ? "ring-2 ring-blue-600/40 border-[#2f3d95]/30 shadow-sm bg-white focus:ring-blue-600/60 focus:border-[#2f3d95]"
                                      : `${getReadOnlyGridCellCursor(isPastDateCell(date), isSelected)} bg-slate-50/80 border-slate-200/80 text-slate-400`
                                  }
                                  ${extraAdultCharge > 0 && canEdit ? "text-emerald-700" : ""}
                                  ${!extraAdultCharge && canEdit ? "text-rose-600" : ""}
                                  focus:outline-none
                                `}
                                  placeholder={canEdit ? "" : "—"}
                                />

                                <div className="flex flex-col items-center mt-2.5 gap-0.5">
                                  <span
                                    className={`
                                  text-[10px] font-medium uppercase tracking-wide
                                  ${extraAdultCharge > 0 ? "text-emerald-600" : "text-rose-500"}
                                `}
                                  >
                                    {extraAdultCharge > 0
                                      ? `${extraAdultCharge} Set`
                                      : "Not Set"}
                                  </span>
                                  {isLocked &&
                                    !isThisCellEdited &&
                                    isSelected && (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] text-amber-700 font-medium uppercase tracking-wide bg-amber-50/80 border border-amber-200/60">
                                        <svg
                                          className="w-2.5 h-2.5"
                                          fill="currentColor"
                                          viewBox="0 0 20 20"
                                        >
                                          <path
                                            fillRule="evenodd"
                                            d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                                            clipRule="evenodd"
                                          />
                                        </svg>
                                        Locked
                                      </span>
                                    )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Paid Child Charge Row - Conditionally rendered */}
                        {!hidePaidChildCharge && (
                          <div
                            className="grid border-t border-slate-200 bg-white hover:bg-slate-50/30 transition-colors duration-150"
                            style={{
                              gridTemplateColumns: `280px repeat(${numColumns}, 1fr)`,
                            }}
                          >
                            <div className="flex items-center gap-3 px-6 py-4 border-r border-slate-200 bg-slate-50/60">
                              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-pink-50 text-pink-600">
                                <Baby className="w-4 h-4" />
                              </div>
                              <div className="flex flex-col">
                                <span className="text-sm font-semibold text-slate-900">
                                  {getPaidChildChargeLabel()}
                                </span>
                              </div>
                            </div>

                            {dates.map((date, i) => {
                              const isSelected = isSameDay(date, activeDate);
                              const dateStr = format(date, "yyyy-MM-dd");
                              const dayData = getDayData(
                                ratePlan.days,
                                dateStr,
                              );
                              const paidChildCharge =
                                dayData?.paidChildCharge ?? 0;

                              const cellKey = `${ratePlan.ratePlanId}-${room.roomId}-${dateStr}-paidChild`;
                              const localValue = localValues.get(cellKey);
                              const displayValue =
                                localValue !== undefined
                                  ? localValue
                                  : paidChildCharge > 0
                                    ? paidChildCharge.toString()
                                    : "";

                              const isThisCellEdited =
                                activeEdit?.ratePlanId ===
                                  ratePlan.ratePlanId &&
                                activeEdit?.roomId === room.roomId &&
                                activeEdit?.date === dateStr;
                              const canEdit = isRateCellEditable(
                                ratePlan,
                                isSelected,
                                isLocked,
                                isThisCellEdited,
                                customerType,
                              );

                              return (
                                <div
                                  key={i}
                                  onMouseDown={() => activateDateForCell(date)}
                                  title={
                                    isSlaveLinked
                                      ? LINKED_SLAVE_RATE_TOOLTIP
                                      : undefined
                                  }
                                  className={`
                                border-r border-slate-200 last:border-r-0 px-3 py-4 flex flex-col items-center justify-center
                                transition-colors duration-150
                                ${isSelected ? getSelectedColumnBg(date) : ""}
                              `}
                                >
                                  <input
                                    type="number"
                                    value={displayValue}
                                    min={1}
                                    readOnly={!canEdit}
                                    title={
                                      isSlaveLinked
                                        ? LINKED_SLAVE_RATE_TOOLTIP
                                        : undefined
                                    }
                                    onMouseDown={(e) => handleRateCellMouseDown(e, date)}
                                    onFocus={() =>
                                      handleRateCellFocus(
                                        date,
                                        ratePlan.ratePlanId,
                                        room.roomId,
                                        dateStr,
                                        dayData,
                                        isSlaveLinked,
                                      )
                                    }
                                    onChange={(e) => {
                                      if (canEdit) {
                                        if (e.target.value.includes("-")) return;
                                        const inputValue =
                                          parsePositiveRateInput(
                                            e.target.value,
                                          );
                                        const baseRate = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "baseRate",
                                          dayData,
                                        ) as number;
                                        const singleOccupancyRate =
                                          getCurrentValue(
                                            ratePlan.ratePlanId,
                                            room.roomId,
                                            dateStr,
                                            "singleOccupancyRate",
                                            dayData,
                                          ) as number | null;
                                        const extraAdultCharge =
                                          getCurrentValue(
                                            ratePlan.ratePlanId,
                                            room.roomId,
                                            dateStr,
                                            "extraAdultCharge",
                                            dayData,
                                          ) as number;
                                        const minStay = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "minStay",
                                          dayData,
                                        ) as number | null;
                                        const maxStay = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "maxStay",
                                          dayData,
                                        ) as number | null;
                                        const cutoffTime = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "cutoffTime",
                                          dayData,
                                        ) as string | null;
                                        if (inputValue !== undefined) {
                                          onUpdate(
                                            ratePlan.ratePlanId,
                                            room.roomId,
                                            dateStr,
                                            baseRate,
                                            singleOccupancyRate ?? undefined,
                                            extraAdultCharge,
                                            inputValue,
                                            minStay ?? undefined,
                                            maxStay ?? undefined,
                                            cutoffTime ?? undefined,
                                          );
                                        }
                                        setLocalValues((prev) => {
                                          const next = new Map(prev);
                                          const displayInput =
                                            e.target.value === "" ||
                                            inputValue !== undefined
                                              ? e.target.value
                                              : "";
                                          next.set(cellKey, displayInput);
                                          return next;
                                        });
                                      }
                                    }}
                                    onBlur={() => {
                                      if (isSelected) {
                                        setLocalValues((prev) => {
                                          const next = new Map(prev);
                                          next.delete(cellKey);
                                          return next;
                                        });
                                      }
                                    }}
                                    onKeyDown={(
                                      e: KeyboardEvent<HTMLInputElement>,
                                    ) => {
                                      blockNegativeNumberKey(e);
                                      if (!isSelected || e.key !== "Enter")
                                        return;
                                      e.preventDefault();
                                      e.currentTarget.blur();
                                    }}
                                    className={`
                                  w-20 h-11 border rounded-lg font-semibold text-lg text-center transition-all duration-150
                                  tabular-nums
                                  ${
                                    canEdit
                                      ? "ring-2 ring-blue-600/40 border-[#2f3d95]/30 shadow-sm bg-white focus:ring-blue-600/60 focus:border-[#2f3d95]"
                                      : `${getReadOnlyGridCellCursor(isPastDateCell(date), isSelected)} bg-slate-50/80 border-slate-200/80 text-slate-400`
                                  }
                                  ${paidChildCharge > 0 && canEdit ? "text-emerald-700" : ""}
                                  ${!paidChildCharge && canEdit ? "text-rose-600" : ""}
                                  focus:outline-none
                                `}
                                    placeholder={canEdit ? "" : "—"}
                                  />

                                  <div className="flex flex-col items-center mt-2.5 gap-0.5">
                                    <span
                                      className={`
                                  text-[10px] font-medium uppercase tracking-wide
                                  ${paidChildCharge > 0 ? "text-emerald-600" : "text-rose-500"}
                                `}
                                    >
                                      {paidChildCharge > 0
                                        ? `${paidChildCharge} Set`
                                        : "Not Set"}
                                    </span>
                                    {isLocked &&
                                      !isThisCellEdited &&
                                      isSelected && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] text-amber-700 font-medium uppercase tracking-wide bg-amber-50/80 border border-amber-200/60">
                                          <svg
                                            className="w-2.5 h-2.5"
                                            fill="currentColor"
                                            viewBox="0 0 20 20"
                                          >
                                            <path
                                              fillRule="evenodd"
                                              d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                                              clipRule="evenodd"
                                            />
                                          </svg>
                                          Locked
                                        </span>
                                      )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    )}
                    </>
                    )}

                    {restrictionsReadOnly &&
                      !hideRestrictions &&
                      expandedRestrictionPlans.has(
                        `${ratePlan.ratePlanId}-${room.roomId}`,
                      ) && (
                      <ScopedRestrictionRows
                        dates={dates}
                        activeDate={activeDate}
                        title={`Rate plan restrictions · ${
                          ratePlan.plan_code
                            ? `${ratePlan.ratePlanName} (${ratePlan.plan_code})`
                            : ratePlan.ratePlanName
                        }`}
                        subtitle="Rate-plan scope only · edit via Bulk Restrictions"
                        badge="P"
                        badgeClassName="bg-emerald-100 text-emerald-900 border-emerald-200"
                        getDay={(dateStr) =>
                          ratePlanRestrictionByRoomPlanDate[room.roomId]?.[
                            ratePlan.ratePlanId
                          ]?.[dateStr]
                        }
                        getSelectedColumnBg={getSelectedColumnBg}
                      />
                    )}

                    {/* Restrictions Rows */}
                    {!restrictionsReadOnly &&
                      !hideRestrictions &&
                      selectedOption.get(
                        `${ratePlan.ratePlanId}-${room.roomId}`,
                      ) === "restrictions" && (
                        <>
                          {/* Minimum Length of Stay Row */}
                          <div
                            className="grid border-t border-slate-200 bg-white hover:bg-slate-50/30 transition-colors duration-150"
                            style={{
                              gridTemplateColumns: `280px repeat(${numColumns}, 1fr)`,
                            }}
                          >
                            <div className="flex items-center gap-3 px-6 py-4 border-r border-slate-200 bg-slate-50/60">
                              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-amber-50 text-amber-600">
                                <Calendar className="w-4 h-4" />
                              </div>
                              <div className="flex flex-col">
                                <span className="text-sm font-semibold text-slate-900">
                                  Minimum Length of Stay
                                </span>
                                {restrictionsReadOnly ? (
                                  <span className="text-[10px] text-slate-500 font-medium">
                                    Rate-plan scope · edit via Bulk Restrictions
                                  </span>
                                ) : null}
                              </div>
                            </div>

                            {dates.map((date, i) => {
                              const isSelected = isSameDay(date, activeDate);
                              const dateStr = format(date, "yyyy-MM-dd");
                              const dayData = getDayData(
                                ratePlan.days,
                                dateStr,
                              );
                              const minStay = getCurrentValue(
                                ratePlan.ratePlanId,
                                room.roomId,
                                dateStr,
                                "minStay",
                                dayData,
                              ) as number | null;

                              const cellKey = `${ratePlan.ratePlanId}-${room.roomId}-${dateStr}-minStay`;
                              const localValue = localValues.get(cellKey);
                              const displayValue =
                                localValue !== undefined
                                  ? localValue
                                  : minStay !== null && minStay !== undefined
                                    ? minStay.toString()
                                    : "";

                              const isThisCellEdited =
                                activeEdit?.ratePlanId ===
                                  ratePlan.ratePlanId &&
                                activeEdit?.roomId === room.roomId &&
                                activeEdit?.date === dateStr;
                              const canEdit =
                                !restrictionsReadOnly &&
                                isSelected &&
                                (!isLocked || isThisCellEdited);

                              return (
                                <div
                                  key={i}
                                  onMouseDown={() => activateDateForCell(date)}
                                  className={`
                                border-r border-slate-200 last:border-r-0 px-3 py-4 flex flex-col items-center justify-center
                                transition-colors duration-150
                                ${isSelected ? getSelectedColumnBg(date) : ""}
                              `}
                                >
                                  <input
                                    type="number"
                                    value={displayValue}
                                    readOnly={!canEdit}
                                    onMouseDown={(e) => handleGridCellMouseDown(e, date)}
                                    onFocus={() => handleGridCellFocus(date)}
                                    onChange={(e) => {
                                      if (canEdit) {
                                        const inputValue =
                                          e.target.value === ""
                                            ? null
                                            : Number(e.target.value);
                                        const baseRate = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "baseRate",
                                          dayData,
                                        ) as number;
                                        const singleOccupancyRate =
                                          getCurrentValue(
                                            ratePlan.ratePlanId,
                                            room.roomId,
                                            dateStr,
                                            "singleOccupancyRate",
                                            dayData,
                                          ) as number | null;
                                        const extraAdultCharge =
                                          getCurrentValue(
                                            ratePlan.ratePlanId,
                                            room.roomId,
                                            dateStr,
                                            "extraAdultCharge",
                                            dayData,
                                          ) as number;
                                        const paidChildCharge = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "paidChildCharge",
                                          dayData,
                                        ) as number;
                                        const maxStay = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "maxStay",
                                          dayData,
                                        ) as number | null;
                                        const cutoffTime = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "cutoffTime",
                                          dayData,
                                        ) as string | null;
                                        onUpdate(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          baseRate,
                                          singleOccupancyRate ?? undefined,
                                          extraAdultCharge,
                                          paidChildCharge,
                                          inputValue ?? undefined,
                                          maxStay ?? undefined,
                                          cutoffTime ?? undefined,
                                        );
                                        setLocalValues((prev) => {
                                          const next = new Map(prev);
                                          next.set(cellKey, e.target.value);
                                          return next;
                                        });
                                      }
                                    }}
                                    onBlur={() => {
                                      if (isSelected) {
                                        setLocalValues((prev) => {
                                          const next = new Map(prev);
                                          next.delete(cellKey);
                                          return next;
                                        });
                                      }
                                    }}
                                    onKeyDown={(
                                      e: KeyboardEvent<HTMLInputElement>,
                                    ) => {
                                      blockNegativeNumberKey(e);
                                      if (!isSelected || e.key !== "Enter")
                                        return;
                                      e.preventDefault();
                                      e.currentTarget.blur();
                                    }}
                                    className={`
                                  w-20 h-11 border rounded-lg font-semibold text-lg text-center transition-all duration-150
                                  tabular-nums
                                  ${
                                    canEdit
                                      ? "ring-2 ring-blue-600/40 border-[#2f3d95]/30 shadow-sm bg-white focus:ring-blue-600/60 focus:border-[#2f3d95]"
                                      : `${getReadOnlyGridCellCursor(isPastDateCell(date), isSelected)} bg-slate-50/80 border-slate-200/80 text-slate-400`
                                  }
                                  ${minStay !== null && minStay !== undefined && canEdit ? "text-emerald-700" : ""}
                                  ${(minStay === null || minStay === undefined) && canEdit ? "text-rose-600" : ""}
                                  focus:outline-none
                                `}
                                    placeholder={canEdit ? "0" : "—"}
                                    min="0"
                                  />

                                  <div className="flex flex-col items-center mt-2.5 gap-0.5">
                                    <span
                                      className={`
                                  text-[10px] font-medium uppercase tracking-wide
                                  ${minStay !== null && minStay !== undefined ? "text-emerald-600" : "text-rose-500"}
                                `}
                                    >
                                      {minStay !== null && minStay !== undefined
                                        ? `${minStay} Set`
                                        : "Not Set"}
                                    </span>
                                    {isLocked &&
                                      !isThisCellEdited &&
                                      isSelected && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] text-amber-700 font-medium uppercase tracking-wide bg-amber-50/80 border border-amber-200/60">
                                          <svg
                                            className="w-2.5 h-2.5"
                                            fill="currentColor"
                                            viewBox="0 0 20 20"
                                          >
                                            <path
                                              fillRule="evenodd"
                                              d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                                              clipRule="evenodd"
                                            />
                                          </svg>
                                          Locked
                                        </span>
                                      )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Maximum Length of Stay Row */}
                          <div
                            className="grid border-t border-slate-200 bg-white hover:bg-slate-50/30 transition-colors duration-150"
                            style={{
                              gridTemplateColumns: `280px repeat(${numColumns}, 1fr)`,
                            }}
                          >
                            <div className="flex items-center gap-3 px-6 py-4 border-r border-slate-200 bg-slate-50/60">
                              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-purple-50 text-purple-600">
                                <Calendar className="w-4 h-4" />
                              </div>
                              <div className="flex flex-col">
                                <span className="text-sm font-semibold text-slate-900">
                                  Maximum Length of Stay
                                </span>
                              </div>
                            </div>

                            {dates.map((date, i) => {
                              const isSelected = isSameDay(date, activeDate);
                              const dateStr = format(date, "yyyy-MM-dd");
                              const dayData = getDayData(
                                ratePlan.days,
                                dateStr,
                              );
                              const maxStay = getCurrentValue(
                                ratePlan.ratePlanId,
                                room.roomId,
                                dateStr,
                                "maxStay",
                                dayData,
                              ) as number | null;

                              const cellKey = `${ratePlan.ratePlanId}-${room.roomId}-${dateStr}-maxStay`;
                              const localValue = localValues.get(cellKey);
                              const displayValue =
                                localValue !== undefined
                                  ? localValue
                                  : maxStay !== null && maxStay !== undefined
                                    ? maxStay.toString()
                                    : "";

                              const isThisCellEdited =
                                activeEdit?.ratePlanId ===
                                  ratePlan.ratePlanId &&
                                activeEdit?.roomId === room.roomId &&
                                activeEdit?.date === dateStr;
                              const canEdit =
                                !restrictionsReadOnly &&
                                isSelected &&
                                (!isLocked || isThisCellEdited);

                              return (
                                <div
                                  key={i}
                                  onMouseDown={() => activateDateForCell(date)}
                                  className={`
                                border-r border-slate-200 last:border-r-0 px-3 py-4 flex flex-col items-center justify-center
                                transition-colors duration-150
                                ${isSelected ? getSelectedColumnBg(date) : ""}
                              `}
                                >
                                  <input
                                    type="number"
                                    value={displayValue}
                                    readOnly={!canEdit}
                                    onMouseDown={(e) => handleGridCellMouseDown(e, date)}
                                    onFocus={() => handleGridCellFocus(date)}
                                    onChange={(e) => {
                                      if (canEdit) {
                                        const inputValue =
                                          e.target.value === ""
                                            ? null
                                            : Number(e.target.value);
                                        const baseRate = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "baseRate",
                                          dayData,
                                        ) as number;
                                        const singleOccupancyRate =
                                          getCurrentValue(
                                            ratePlan.ratePlanId,
                                            room.roomId,
                                            dateStr,
                                            "singleOccupancyRate",
                                            dayData,
                                          ) as number | null;
                                        const extraAdultCharge =
                                          getCurrentValue(
                                            ratePlan.ratePlanId,
                                            room.roomId,
                                            dateStr,
                                            "extraAdultCharge",
                                            dayData,
                                          ) as number;
                                        const paidChildCharge = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "paidChildCharge",
                                          dayData,
                                        ) as number;
                                        const minStay = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "minStay",
                                          dayData,
                                        ) as number | null;
                                        const cutoffTime = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "cutoffTime",
                                          dayData,
                                        ) as string | null;
                                        onUpdate(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          baseRate,
                                          singleOccupancyRate ?? undefined,
                                          extraAdultCharge,
                                          paidChildCharge,
                                          minStay ?? undefined,
                                          inputValue ?? undefined,
                                          cutoffTime ?? undefined,
                                        );
                                        setLocalValues((prev) => {
                                          const next = new Map(prev);
                                          next.set(cellKey, e.target.value);
                                          return next;
                                        });
                                      }
                                    }}
                                    onBlur={() => {
                                      if (isSelected) {
                                        setLocalValues((prev) => {
                                          const next = new Map(prev);
                                          next.delete(cellKey);
                                          return next;
                                        });
                                      }
                                    }}
                                    onKeyDown={(
                                      e: KeyboardEvent<HTMLInputElement>,
                                    ) => {
                                      blockNegativeNumberKey(e);
                                      if (!isSelected || e.key !== "Enter")
                                        return;
                                      e.preventDefault();
                                      e.currentTarget.blur();
                                    }}
                                    className={`
                                  w-20 h-11 border rounded-lg font-semibold text-lg text-center transition-all duration-150
                                  tabular-nums
                                  ${
                                    canEdit
                                      ? "ring-2 ring-blue-600/40 border-[#2f3d95]/30 shadow-sm bg-white focus:ring-blue-600/60 focus:border-[#2f3d95]"
                                      : `${getReadOnlyGridCellCursor(isPastDateCell(date), isSelected)} bg-slate-50/80 border-slate-200/80 text-slate-400`
                                  }
                                  ${maxStay !== null && maxStay !== undefined && canEdit ? "text-emerald-700" : ""}
                                  ${(maxStay === null || maxStay === undefined) && canEdit ? "text-rose-600" : ""}
                                  focus:outline-none
                                `}
                                    placeholder={canEdit ? "0" : "—"}
                                    min="0"
                                  />

                                  <div className="flex flex-col items-center mt-2.5 gap-0.5">
                                    <span
                                      className={`
                                  text-[10px] font-medium uppercase tracking-wide
                                  ${maxStay !== null && maxStay !== undefined ? "text-emerald-600" : "text-rose-500"}
                                `}
                                    >
                                      {maxStay !== null && maxStay !== undefined
                                        ? `${maxStay} Set`
                                        : "Not Set"}
                                    </span>
                                    {isLocked &&
                                      !isThisCellEdited &&
                                      isSelected && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] text-amber-700 font-medium uppercase tracking-wide bg-amber-50/80 border border-amber-200/60">
                                          <svg
                                            className="w-2.5 h-2.5"
                                            fill="currentColor"
                                            viewBox="0 0 20 20"
                                          >
                                            <path
                                              fillRule="evenodd"
                                              d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                                              clipRule="evenodd"
                                            />
                                          </svg>
                                          Locked
                                        </span>
                                      )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Cutoff Time Row */}
                          <div
                            className="grid border-t border-slate-200 bg-white hover:bg-slate-50/30 transition-colors duration-150"
                            style={{
                              gridTemplateColumns: `280px repeat(${numColumns}, 1fr)`,
                            }}
                          >
                            <div className="flex items-center gap-3 px-6 py-4 border-r border-slate-200 bg-slate-50/60">
                              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-cyan-50 text-cyan-600">
                                <Clock className="w-4 h-4" />
                              </div>
                              <div className="flex flex-col">
                                <span className="text-sm font-semibold text-slate-900">
                                  Cutoff Time
                                </span>
                              </div>
                            </div>

                            {dates.map((date, i) => {
                              const isSelected = isSameDay(date, activeDate);
                              const dateStr = format(date, "yyyy-MM-dd");
                              const dayData = getDayData(
                                ratePlan.days,
                                dateStr,
                              );
                              const cutoffTime = dayData?.cutoffTime ?? null;

                              const cellKey = `${ratePlan.ratePlanId}-${room.roomId}-${dateStr}-cutoffTime`;
                              const localValue = localValues.get(cellKey);
                              const displayValue =
                                localValue !== undefined
                                  ? localValue
                                  : formatTimeForInput(cutoffTime);

                              const isThisCellEdited =
                                activeEdit?.ratePlanId ===
                                  ratePlan.ratePlanId &&
                                activeEdit?.roomId === room.roomId &&
                                activeEdit?.date === dateStr;
                              const canEdit =
                                !restrictionsReadOnly &&
                                isSelected &&
                                (!isLocked || isThisCellEdited);

                              return (
                                <div
                                  key={i}
                                  onMouseDown={() => activateDateForCell(date)}
                                  className={`
                                border-r border-slate-200 last:border-r-0 px-3 py-4 flex flex-col items-center justify-center
                                transition-colors duration-150
                                ${isSelected ? getSelectedColumnBg(date) : ""}
                              `}
                                >
                                  <input
                                    type="time"
                                    value={displayValue}
                                    readOnly={!canEdit}
                                    onMouseDown={(e) => handleGridCellMouseDown(e, date)}
                                    onFocus={() => handleGridCellFocus(date)}
                                    onChange={(e) => {
                                      if (canEdit) {
                                        const inputValue =
                                          e.target.value === ""
                                            ? null
                                            : e.target.value;
                                        const baseRate = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "baseRate",
                                          dayData,
                                        ) as number;
                                        const singleOccupancyRate =
                                          getCurrentValue(
                                            ratePlan.ratePlanId,
                                            room.roomId,
                                            dateStr,
                                            "singleOccupancyRate",
                                            dayData,
                                          ) as number | null;
                                        const extraAdultCharge =
                                          getCurrentValue(
                                            ratePlan.ratePlanId,
                                            room.roomId,
                                            dateStr,
                                            "extraAdultCharge",
                                            dayData,
                                          ) as number;
                                        const paidChildCharge = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "paidChildCharge",
                                          dayData,
                                        ) as number;
                                        const minStay = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "minStay",
                                          dayData,
                                        ) as number | null;
                                        const maxStay = getCurrentValue(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          "maxStay",
                                          dayData,
                                        ) as number | null;
                                        onUpdate(
                                          ratePlan.ratePlanId,
                                          room.roomId,
                                          dateStr,
                                          baseRate,
                                          singleOccupancyRate ?? undefined,
                                          extraAdultCharge,
                                          paidChildCharge,
                                          minStay ?? undefined,
                                          maxStay ?? undefined,
                                          inputValue ?? undefined,
                                        );
                                        setLocalValues((prev) => {
                                          const next = new Map(prev);
                                          next.set(cellKey, e.target.value);
                                          return next;
                                        });
                                      }
                                    }}
                                    onBlur={() => {
                                      if (isSelected) {
                                        setLocalValues((prev) => {
                                          const next = new Map(prev);
                                          next.delete(cellKey);
                                          return next;
                                        });
                                      }
                                    }}
                                    onKeyDown={(
                                      e: KeyboardEvent<HTMLInputElement>,
                                    ) => {
                                      blockNegativeNumberKey(e);
                                      if (!isSelected || e.key !== "Enter")
                                        return;
                                      e.preventDefault();
                                      e.currentTarget.blur();
                                    }}
                                    className={`
                                  w-24 h-11 border rounded-lg font-semibold text-sm text-center transition-all duration-150
                                  tabular-nums
                                  ${
                                    canEdit
                                      ? "ring-2 ring-blue-600/40 border-[#2f3d95]/30 shadow-sm bg-white focus:ring-blue-600/60 focus:border-[#2f3d95]"
                                      : `${getReadOnlyGridCellCursor(isPastDateCell(date), isSelected)} bg-slate-50/80 border-slate-200/80 text-slate-400`
                                  }
                                  ${cutoffTime !== null && cutoffTime !== undefined && canEdit ? "text-emerald-700" : ""}
                                  ${(cutoffTime === null || cutoffTime === undefined) && canEdit ? "text-rose-600" : ""}
                                  focus:outline-none
                                `}
                                    placeholder={canEdit ? "HH:mm" : "—"}
                                  />

                                  <div className="flex flex-col items-center mt-2.5 gap-0.5">
                                    <span
                                      className={`
                                  text-[10px] font-medium uppercase tracking-wide
                                  ${cutoffTime !== null && cutoffTime !== undefined ? "text-emerald-600" : "text-rose-500"}
                                `}
                                    >
                                      {cutoffTime !== null &&
                                      cutoffTime !== undefined
                                        ? formatTimeForInput(cutoffTime) +
                                          " Set"
                                        : "Not Set"}
                                    </span>
                                    {isLocked &&
                                      !isThisCellEdited &&
                                      isSelected && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] text-amber-700 font-medium uppercase tracking-wide bg-amber-50/80 border border-amber-200/60">
                                          <svg
                                            className="w-2.5 h-2.5"
                                            fill="currentColor"
                                            viewBox="0 0 20 20"
                                          >
                                            <path
                                              fillRule="evenodd"
                                              d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                                              clipRule="evenodd"
                                            />
                                          </svg>
                                          Locked
                                        </span>
                                      )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}
                  </div>
                );
              })}
          </div>
        );
      })}
    </div>
    <RatePlanSlavesDialog
      open={slavesDialogState.open}
      onOpenChange={(open) =>
        setSlavesDialogState((prev) => ({ ...prev, open }))
      }
      masterPlanLabel={slavesDialogState.masterPlanLabel}
      slaves={slavesDialogState.slaves}
    />
  </>
  );
};
