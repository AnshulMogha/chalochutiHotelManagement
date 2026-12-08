import { useState, useEffect, useMemo, useRef, type KeyboardEvent, type RefObject } from "react";
import { useSearchParams, useNavigate, useLocation } from "react-router";
import { ROUTES } from "@/constants";
import { isAuditorRole, isSuperAdmin } from "@/constants/roles";
import { useAuth } from "@/hooks";
import {
  getReturnBackLabel,
  readReturnToFromLocation,
  appendReturnToQuery,
} from "@/lib/navigationReturn";
import {
  bookingService,
  type BookingListItem,
  type BookingListResponse,
  type BookingListOrderBy,
  type BookingListSortDir,
  type BookingListDateFilter,
  type BookingListBookingMode,
  type BookingListBookedBy,
  type BookingListExportParams,
} from "../services/bookingService";
import {
  adminService,
  type TravelAgentOnboardingListItem,
} from "@/features/admin/services/adminService";
import { Toast, useToast } from "@/components/ui/Toast";
import { DataTable } from "@/components/ui";
import { ExportButton } from "@/components/ui/ExportButton";
import type { GridColDef } from "@mui/x-data-grid";
import { HotelLookupMultiSelectField } from "@/features/reports/components/HotelLookupFilterField";
import {
  ReportAppliedFilters,
  ReportAppliedRange,
  ReportFilterButton,
  ReportFilterDrawer,
  ReportRefreshButton,
} from "@/features/reports/components/ReportFilterDrawer";
import type {
  ExportJobStatus,
  ReportExportFormat,
} from "@/features/reports/services/reportExportService";
import {
  exportStatusLabel,
  formatReportDate,
} from "@/features/reports/components/reportUiHelpers";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Layers,
  Loader2,
  FileText,
  Radio,
} from "lucide-react";
import { VoucherViewModal } from "../components/VoucherViewModal";
import {
  BOOKING_STATUS_FILTER_OPTIONS,
  bookingStatusForApi,
  formatBookingStatusLabel,
  getStatusConfig,
  isBookingStatusFilterActive,
  normalizeBookingStatusFilter,
} from "../components/bookingTableUi";

const BOOKING_ORDER_OPTIONS: { value: BookingListOrderBy; label: string }[] = [
  { value: "bookingDate", label: "Booking date" },
  { value: "checkIn", label: "Check-in date" },
];

const BOOKING_MODE_OPTIONS: { value: BookingListBookingMode; label: string }[] =
  [
    { value: "", label: "Hotel & Package" },
    { value: "HOTEL", label: "Hotel only" },
    { value: "PACKAGE", label: "Package only" },
  ];

const BOOKED_BY_OPTIONS: { value: BookingListBookedBy; label: string }[] = [
  { value: "", label: "Agent & Customer" },
  { value: "AGENT", label: "Travel agent" },
  { value: "CUSTOMER", label: "Customer" },
];

type BookingDateAxis =
  | "NONE"
  | "BOOKING"
  | "CHECK_IN"
  | "CHECK_OUT"
  | "STAYING"
  | "CHECK_OUT_RANGE";

type BookingDatePreset =
  | "TODAY"
  | "YESTERDAY"
  | "LAST_7_DAYS"
  | "LAST_30_DAYS"
  | "THIS_MONTH"
  | "LAST_MONTH"
  | "CUSTOM";

const DATE_AXIS_OPTIONS: { value: BookingDateAxis; label: string }[] = [
  { value: "NONE", label: "Any date" },
  { value: "BOOKING", label: "Booked on" },
  { value: "CHECK_IN", label: "Check-in" },
  { value: "CHECK_OUT", label: "Check-out" },
  { value: "STAYING", label: "Staying on" },
  { value: "CHECK_OUT_RANGE", label: "Check-out range" },
];

const DATE_PRESET_OPTIONS: { value: BookingDatePreset; label: string }[] = [
  { value: "TODAY", label: "Today" },
  { value: "YESTERDAY", label: "Yesterday" },
  { value: "LAST_7_DAYS", label: "Last 7 days" },
  { value: "LAST_30_DAYS", label: "Last 30 days" },
  { value: "THIS_MONTH", label: "This month" },
  { value: "LAST_MONTH", label: "Last month" },
  { value: "CUSTOM", label: "Custom" },
];

/** Filter params Booking Summary drill-downs can put on the URL. */
const DRILL_PARAM_KEYS = [
  "view",
  "dateFilter",
  "fromDate",
  "toDate",
  "checkInDate",
  "bookingDate",
  "checkOutDate",
  "today",
  "checkOutFrom",
  "checkOutTo",
  "bookingStatus",
];

function mapAxisToDateFilter(
  axis: BookingDateAxis,
): BookingListDateFilter | undefined {
  switch (axis) {
    case "BOOKING":
      return "BOOKING_DATE";
    case "CHECK_IN":
      return "CHECK_IN";
    case "CHECK_OUT":
    case "CHECK_OUT_RANGE":
      return "CHECK_OUT";
    case "STAYING":
      return "STAYING";
    default:
      return undefined;
  }
}

const DRILL_VIEW_LABELS: Record<string, string> = {
  TODAYS_BOOKINGS: "Today's bookings",
  TODAYS_CHECKINS: "Today's check-ins",
  STAYING_TODAY: "Staying today",
  TODAYS_CHECKOUTS: "Today's check-outs",
  NET_BOOKINGS: "Net bookings",
  NET_EARNINGS: "Net earnings",
};

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function resolvePresetRange(
  preset: BookingDatePreset,
  customFrom: string,
  customTo: string,
): { from: string; to: string } | null {
  if (preset === "CUSTOM") {
    if (!customFrom && !customTo) return null;
    return {
      from: customFrom || customTo,
      to: customTo || customFrom,
    };
  }

  const today = startOfDay(new Date());
  const end = new Date(today);
  const start = new Date(today);

  switch (preset) {
    case "TODAY":
      break;
    case "YESTERDAY":
      start.setDate(start.getDate() - 1);
      end.setDate(end.getDate() - 1);
      break;
    case "LAST_7_DAYS":
      start.setDate(start.getDate() - 6);
      break;
    case "LAST_30_DAYS":
      start.setDate(start.getDate() - 29);
      break;
    case "THIS_MONTH":
      start.setDate(1);
      break;
    case "LAST_MONTH": {
      start.setMonth(start.getMonth() - 1, 1);
      end.setDate(0); // last day of previous month
      break;
    }
    default:
      break;
  }

  return { from: toIsoDate(start), to: toIsoDate(end) };
}

function preventManualDateEntry(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== "Tab" && event.key !== "Shift") {
    event.preventDefault();
  }
}

function openNativeDatePicker(input: HTMLInputElement | null) {
  if (!input) return;
  input.focus();
  if ("showPicker" in input && typeof input.showPicker === "function") {
    input.showPicker();
    return;
  }
  input.click();
}

function CalendarDateField({
  label,
  value,
  min,
  onChange,
  inputRef,
}: {
  label: string;
  value: string;
  min?: string;
  onChange: (iso: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs text-slate-500">{label}</label>
      <div
        className="relative cursor-pointer"
        onClick={() => openNativeDatePicker(inputRef.current)}
      >
        <CalendarDays className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          readOnly
          value={value ? formatReportDate(value) : ""}
          placeholder="dd/mm/yyyy"
          className="w-full cursor-pointer rounded-md border border-slate-200 px-2 py-1.5 pr-8 text-sm focus:border-[#2f3d95] focus:outline-none focus:ring-2 focus:ring-[#2f3d95]/30"
        />
        <input
          ref={inputRef}
          type="date"
          value={value}
          min={min}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={preventManualDateEntry}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

function inferAxisFromDrill(params: URLSearchParams): BookingDateAxis {
  const dateFilter = params.get("dateFilter")?.trim().toUpperCase();
  if (dateFilter === "BOOKING_DATE") return "BOOKING";
  if (dateFilter === "CHECK_IN") return "CHECK_IN";
  if (dateFilter === "CHECK_OUT") {
    const from = params.get("fromDate")?.trim();
    const to = params.get("toDate")?.trim();
    if (from && to && from !== to) return "CHECK_OUT_RANGE";
    return "CHECK_OUT";
  }
  if (dateFilter === "STAYING") return "STAYING";
  if (params.get("checkOutFrom") || params.get("checkOutTo")) {
    return "CHECK_OUT_RANGE";
  }
  if (params.get("bookingDate")) return "BOOKING";
  if (params.get("checkInDate")) return "CHECK_IN";
  if (params.get("checkOutDate")) return "CHECK_OUT";
  if (params.get("today")) return "STAYING";
  return "NONE";
}

type BookingListAppliedFilters = {
  guestName: string;
  bookingId: string;
  dateAxis: BookingDateAxis;
  datePreset: BookingDatePreset;
  customFrom: string;
  customTo: string;
  bookingStatus: string;
  bookingMode: BookingListBookingMode;
  bookedBy: BookingListBookedBy;
  agencyId: string;
  orderBy: BookingListOrderBy;
  sortDir: BookingListSortDir;
};

function defaultAppliedFilters(): BookingListAppliedFilters {
  return {
    guestName: "",
    bookingId: "",
    dateAxis: "NONE",
    datePreset: "THIS_MONTH",
    customFrom: "",
    customTo: "",
    bookingStatus: "ALL",
    bookingMode: "",
    bookedBy: "",
    agencyId: "",
    orderBy: "bookingDate",
    sortDir: "desc",
  };
}

function readDateParamsFromSearch(params: URLSearchParams): {
  from: string;
  to: string;
} {
  const read = (key: string) => params.get(key)?.trim() || "";
  const from =
    read("fromDate") ||
    read("bookingDate") ||
    read("checkInDate") ||
    read("checkOutDate") ||
    read("today") ||
    read("checkOutFrom") ||
    "";
  const to =
    read("toDate") ||
    read("checkOutTo") ||
    read("fromDate") ||
    read("bookingDate") ||
    read("checkInDate") ||
    read("checkOutDate") ||
    read("today") ||
    "";
  return { from, to };
}

function appliedFiltersFromSearchParams(
  params: URLSearchParams,
): BookingListAppliedFilters {
  const read = (key: string) => params.get(key)?.trim() || "";
  const axis = inferAxisFromDrill(params);
  const { from, to } = readDateParamsFromSearch(params);
  const bookingModeRaw = read("bookingMode").toUpperCase();
  const bookedByRaw = read("bookedBy").toUpperCase();
  return {
    ...defaultAppliedFilters(),
    bookingId: read("bookingId"),
    bookingStatus: normalizeBookingStatusFilter(read("bookingStatus")),
    dateAxis: axis,
    datePreset: axis === "NONE" ? "THIS_MONTH" : "CUSTOM",
    customFrom: from,
    customTo: to,
    bookingMode:
      bookingModeRaw === "HOTEL" || bookingModeRaw === "PACKAGE"
        ? bookingModeRaw
        : "",
    bookedBy:
      bookedByRaw === "AGENT" || bookedByRaw === "CUSTOMER"
        ? bookedByRaw
        : "",
    agencyId: read("agencyId"),
  };
}

function formatDate(value: string | undefined): string {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return String(value);
  }
}

function formatCurrency(amount: number | undefined | null): string {
  if (amount === undefined || amount === null) return "—";
  if (Number.isNaN(amount)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function getMealPlanStyle(plan: string | undefined): string {
  const p = (plan || "").toUpperCase();
  if (p.includes("MAP")) return "bg-orange-50 text-orange-700 ring-orange-100";
  if (p.includes("AP") || p.includes("AI"))
    return "bg-violet-50 text-violet-700 ring-violet-100";
  if (p.includes("CP")) return "bg-cyan-50 text-cyan-700 ring-cyan-100";
  if (p.includes("EP") || p.includes("RO"))
    return "bg-slate-100 text-slate-600 ring-slate-200";
  return "bg-gray-50 text-gray-600 ring-gray-200";
}

function formatBookingModeLabel(mode: string | undefined | null): string {
  if (!mode?.trim()) return "—";
  return mode
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getBookingModeStyle(mode: string | undefined | null): string {
  const normalized = (mode || "").trim().toUpperCase();
  if (normalized === "B2B" || normalized.includes("AGENT")) {
    return "bg-indigo-50 text-indigo-700 ring-indigo-200";
  }
  if (normalized === "B2C" || normalized.includes("CUSTOMER")) {
    return "bg-teal-50 text-teal-700 ring-teal-200";
  }
  if (normalized.includes("PACKAGE")) {
    return "bg-violet-50 text-violet-700 ring-violet-200";
  }
  return "bg-slate-50 text-slate-700 ring-slate-200";
}

export default function BookingListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const seesAllBookings =
    isSuperAdmin(user?.roles) || isAuditorRole(user?.roles);
  /** Hotel Owner / Manager / Accountant — no travel-agent picker in booking filters. */
  const canFilterByTravelAgent = useMemo(() => {
    if (seesAllBookings) return true;
    const roles = user?.roles ?? [];
    const hotelPropertyRoles = new Set([
      "HOTEL_OWNER",
      "HOTEL_MANAGER",
      "HOTEL_ACCOUNTANT",
    ]);
    return !roles.some((role) => hotelPropertyRoles.has(role));
  }, [seesAllBookings, user?.roles]);
  const selectedHotelIds = useMemo(() => {
    const propertyIds = searchParams
      .get("propertyIds")
      ?.split(",")
      .map((id) => id.trim())
      .filter(Boolean);
    if (propertyIds?.length) return [...new Set(propertyIds)];
    // The top-bar hotel dropdown writes ?hotelId=. That must not filter this
    // list. Only hotels chosen in the bookings filter (propertyIds) apply.
    if (seesAllBookings) return [];
    const hotelId = searchParams.get("hotelId")?.trim();
    return hotelId ? [hotelId] : [];
  }, [searchParams, seesAllBookings]);
  const selectedHotelId =
    selectedHotelIds.length === 1 ? selectedHotelIds[0] : null;
  const bookingIdFromUrl = searchParams.get("bookingId")?.trim() || "";
  const returnTo = readReturnToFromLocation(searchParams, location.state);
  const backLabel = getReturnBackLabel(returnTo);
  const autoNavigatedRef = useRef(false);
  const isSettlementDeepLink = Boolean(returnTo && bookingIdFromUrl);
  const [deepLinkExhausted, setDeepLinkExhausted] = useState(false);
  const { toast, showToast, hideToast } = useToast();
  const [listData, setListData] = useState<BookingListResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const [appliedFilters, setAppliedFilters] = useState(() =>
    appliedFiltersFromSearchParams(searchParams),
  );
  const [filterDraft, setFilterDraft] = useState(() =>
    appliedFiltersFromSearchParams(searchParams),
  );
  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 10,
  });
  const [voucherBookingId, setVoucherBookingId] = useState<number | null>(null);
  const [voucherBookingRef, setVoucherBookingRef] = useState<string>("");
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<ExportJobStatus | null>(
    null,
  );

  const [travelAgents, setTravelAgents] = useState<
    TravelAgentOnboardingListItem[]
  >([]);
  const [travelAgentsLoading, setTravelAgentsLoading] = useState(false);
  const [drillView, setDrillView] = useState(
    () => searchParams.get("view")?.trim() || "",
  );
  const [bookingFilterOpen, setBookingFilterOpen] = useState(false);
  const [draftHotelIds, setDraftHotelIds] = useState<string[]>([]);
  const fromDateInputRef = useRef<HTMLInputElement>(null);
  const toDateInputRef = useRef<HTMLInputElement>(null);

  const rows = listData?.data ?? [];
  const rowCount = listData?.totalElements ?? 0;

  const drillViewLabel = drillView
    ? (DRILL_VIEW_LABELS[drillView] ?? drillView)
    : "";

  const {
    guestName,
    bookingId,
    dateAxis,
    datePreset,
    customFrom,
    customTo,
    bookingStatus,
    bookingMode,
    bookedBy,
    agencyId,
    orderBy,
    sortDir,
  } = appliedFilters;

  const resolvedDates = useMemo(() => {
    if (dateAxis === "NONE" || !customFrom || !customTo) return null;
    const from = customFrom <= customTo ? customFrom : customTo;
    const to = customFrom <= customTo ? customTo : customFrom;
    return { from, to };
  }, [dateAxis, customFrom, customTo]);

  const applyDraftPresetRange = (preset: BookingDatePreset) => {
    const range = resolvePresetRange(
      preset,
      filterDraft.customFrom,
      filterDraft.customTo,
    );
    if (!range) return;
    setFilterDraft((prev) => ({
      ...prev,
      customFrom: range.from,
      customTo: range.to,
      datePreset: preset,
    }));
  };

  const handleDraftFromDateChange = (value: string) => {
    setFilterDraft((prev) => {
      let nextTo = prev.customTo;
      if (nextTo && value > nextTo) nextTo = value;
      return {
        ...prev,
        customFrom: value,
        customTo: nextTo,
        datePreset: "CUSTOM",
      };
    });
  };

  const handleDraftToDateChange = (value: string) => {
    setFilterDraft((prev) => {
      let nextFrom = prev.customFrom;
      if (nextFrom && value < nextFrom) nextFrom = value;
      return {
        ...prev,
        customTo: value,
        customFrom: nextFrom,
        datePreset: "CUSTOM",
      };
    });
  };

  const dateFilterParams = useMemo(() => {
    if (!resolvedDates || dateAxis === "NONE") {
      return {
        dateFilter: undefined as BookingListDateFilter | undefined,
        fromDate: undefined as string | undefined,
        toDate: undefined as string | undefined,
      };
    }

    const { from, to } = resolvedDates;
    return {
      dateFilter: mapAxisToDateFilter(dateAxis),
      fromDate: from,
      toDate: to,
    };
  }, [dateAxis, resolvedDates]);

  // Seed Booking ID search from deep links (e.g. settlement preview).
  useEffect(() => {
    if (!bookingIdFromUrl) return;
    const next = {
      ...defaultAppliedFilters(),
      bookingId: bookingIdFromUrl,
    };
    setAppliedFilters(next);
    setFilterDraft(next);
    setPaginationModel((prev) => ({ ...prev, page: 0 }));
  }, [bookingIdFromUrl]);

  const listExportParams = useMemo((): BookingListExportParams | null => {
    if (!seesAllBookings && !selectedHotelId) return null;
    return {
      propertyIds: selectedHotelIds.length ? selectedHotelIds : undefined,
      guestName: guestName.trim() || undefined,
      bookingId: bookingId.trim() || undefined,
      dateFilter: dateFilterParams.dateFilter,
      fromDate: dateFilterParams.fromDate,
      toDate: dateFilterParams.toDate,
      bookingStatus: bookingStatusForApi(bookingStatus),
      bookingMode: bookingMode || undefined,
      bookedBy: bookedBy || undefined,
      agencyId:
        canFilterByTravelAgent && agencyId.trim()
          ? agencyId.trim()
          : undefined,
      view: drillView || undefined,
      orderBy,
      sortDir,
    };
  }, [
    selectedHotelId,
    selectedHotelIds,
    guestName,
    bookingId,
    dateFilterParams.dateFilter,
    dateFilterParams.fromDate,
    dateFilterParams.toDate,
    bookingStatus,
    bookingMode,
    bookedBy,
    agencyId,
    canFilterByTravelAgent,
    drillView,
    orderBy,
    sortDir,
    seesAllBookings,
  ]);

  const exportBaseName = () => {
    const hotelPart = selectedHotelId
      ? selectedHotelId.slice(0, 8)
      : "bookings";
    const datePart = new Date().toISOString().slice(0, 10);
    return `booking-list-${hotelPart}-${datePart}`;
  };

  const handleExport = async (format: ReportExportFormat) => {
    if (!listExportParams) return;
    setExporting(true);
    setExportStatus("QUEUED");
    try {
      await bookingService.exportBookingList({
        params: listExportParams,
        format,
        defaultFileName: exportBaseName(),
        onStatus: setExportStatus,
      });
      showToast("Booking list downloaded.", "success");
    } catch (err) {
      console.error("Booking list export failed:", err);
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message?: unknown }).message)
          : "Export failed";
      showToast(message, "error");
    } finally {
      setExporting(false);
      setExportStatus(null);
    }
  };

  // Seed the filter bar from Booking Summary drill-down params, then drop them
  // from the URL so the filters stay fully editable afterwards.
  const urlFilterKey = searchParams.toString();
  useEffect(() => {
    if (!DRILL_PARAM_KEYS.some((key) => searchParams.has(key))) return;
    const read = (key: string) => searchParams.get(key)?.trim() || "";
    const nextAxis = inferAxisFromDrill(searchParams);
    const { from: nextFrom, to: nextTo } = readDateParamsFromSearch(searchParams);
    const nextFilters: BookingListAppliedFilters = {
      ...appliedFiltersFromSearchParams(searchParams),
      bookingStatus: normalizeBookingStatusFilter(read("bookingStatus")),
      dateAxis: nextAxis,
      datePreset: nextAxis === "NONE" ? "THIS_MONTH" : "CUSTOM",
      customFrom: nextFrom,
      customTo: nextTo,
    };
    setDrillView(read("view"));
    setAppliedFilters(nextFilters);
    setFilterDraft(nextFilters);
    setPaginationModel((prev) => ({ ...prev, page: 0 }));

    const hotelId = searchParams.get("hotelId")?.trim() || "";
    const propertyIds = searchParams.get("propertyIds")?.trim() || "";
    const next = new URLSearchParams();
    const keptHotels = propertyIds || hotelId;
    if (keptHotels) next.set("propertyIds", keptHotels);
    const qs = next.toString();
    navigate(qs ? `${ROUTES.BOOKINGS.LIST}?${qs}` : ROUTES.BOOKINGS.LIST, {
      replace: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlFilterKey]);

  // Drop a hotel id left by the top-bar dropdown. It is not a bookings filter.
  useEffect(() => {
    if (!seesAllBookings || !searchParams.has("hotelId")) return;
    if (DRILL_PARAM_KEYS.some((key) => searchParams.has(key))) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("hotelId");
        return next;
      },
      { replace: true },
    );
  }, [seesAllBookings, searchParams, setSearchParams]);

  const hasDateFilter = dateAxis !== "NONE";
  const hasActiveFilters =
    (seesAllBookings && selectedHotelIds.length > 0) ||
    guestName.trim() !== "" ||
    bookingId.trim() !== "" ||
    hasDateFilter ||
    isBookingStatusFilterActive(bookingStatus) ||
    bookingMode !== "" ||
    bookedBy !== "" ||
    (canFilterByTravelAgent && agencyId.trim() !== "") ||
    orderBy !== "bookingDate" ||
    sortDir !== "desc" ||
    !!drillView;

  const activeFilterCount =
    (seesAllBookings && selectedHotelIds.length > 0 ? 1 : 0) +
    (guestName.trim() ? 1 : 0) +
    (bookingId.trim() ? 1 : 0) +
    (hasDateFilter ? 1 : 0) +
    (isBookingStatusFilterActive(bookingStatus) ? 1 : 0) +
    (bookingMode ? 1 : 0) +
    (bookedBy ? 1 : 0) +
    (canFilterByTravelAgent && agencyId.trim() ? 1 : 0) +
    (orderBy !== "bookingDate" || sortDir !== "desc" ? 1 : 0) +
    (drillView ? 1 : 0);

  const datePresetLabel =
    DATE_PRESET_OPTIONS.find((option) => option.value === datePreset)?.label ??
    null;
  const dateAxisLabel =
    DATE_AXIS_OPTIONS.find((option) => option.value === dateAxis)?.label ??
    "Any date";
  const bookingStatusLabel =
    BOOKING_STATUS_FILTER_OPTIONS.find(
      (option) => option.value === normalizeBookingStatusFilter(bookingStatus),
    )?.label ?? "All statuses";
  const bookingModeLabel =
    BOOKING_MODE_OPTIONS.find((option) => option.value === bookingMode)
      ?.label ?? "Hotel & Package";
  const bookedByLabel =
    BOOKED_BY_OPTIONS.find((option) => option.value === bookedBy)?.label ??
    "Agent & Customer";
  const travelAgentLabel = (() => {
    if (!canFilterByTravelAgent || !agencyId.trim()) return null;
    const match = travelAgents.find(
      (agent) => String(agent.userId ?? "") === agencyId.trim(),
    );
    if (match) {
      return match.agencyName || match.fullName || agencyId.trim();
    }
    return agencyId.trim();
  })();
  const sortLabel = `${
    BOOKING_ORDER_OPTIONS.find((option) => option.value === orderBy)?.label ??
    "Booking date"
  } · ${sortDir === "asc" ? "Oldest first" : "Newest first"}`;

  const appliedFilterItems = [
    {
      label: "Date type",
      value: dateAxisLabel,
    },
    {
      label: "Status",
      value: isBookingStatusFilterActive(bookingStatus)
        ? bookingStatusLabel
        : "All statuses",
    },
    seesAllBookings
      ? {
          label: "Hotels",
          value: selectedHotelIds.length
            ? selectedHotelIds.length === 1
              ? "1 hotel"
              : `${selectedHotelIds.length} hotels`
            : "All",
        }
      : null,
    guestName.trim()
      ? { label: "Guest", value: guestName.trim() }
      : null,
    bookingId.trim()
      ? { label: "Booking ID", value: bookingId.trim() }
      : null,
    bookingMode
      ? { label: "Booked via", value: bookingModeLabel }
      : null,
    bookedBy ? { label: "Booked by", value: bookedByLabel } : null,
    travelAgentLabel
      ? { label: "Travel agent", value: travelAgentLabel }
      : null,
    drillView
      ? {
          label: "View",
          value: drillViewLabel || drillView,
        }
      : null,
    orderBy !== "bookingDate" || sortDir !== "desc"
      ? { label: "Sort", value: sortLabel }
      : null,
  ];

  const totalPages = Math.max(
    1,
    Math.ceil(rowCount / Math.max(1, paginationModel.pageSize)),
  );

  const clearFilters = () => {
    const cleared = defaultAppliedFilters();
    setAppliedFilters(cleared);
    setFilterDraft(cleared);
    setDrillView("");
    setPaginationModel((prev) => ({ ...prev, page: 0 }));
    if (seesAllBookings && selectedHotelIds.length) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("hotelId");
          next.delete("propertyIds");
          next.delete("bookingMode");
          next.delete("bookedBy");
          next.delete("agencyId");
          return next;
        },
        { replace: true },
      );
    }
    if (searchParams.has("bookingId")) {
      const hotelId = searchParams.get("hotelId");
      navigate(
        hotelId
          ? `${ROUTES.BOOKINGS.LIST}?hotelId=${encodeURIComponent(hotelId)}`
          : ROUTES.BOOKINGS.LIST,
        { replace: true },
      );
    }
  };

  const openBookingFilters = () => {
    setFilterDraft(appliedFilters);
    setDraftHotelIds(selectedHotelIds);
    setBookingFilterOpen(true);
  };

  const applyBookingFilters = () => {
    setAppliedFilters(filterDraft);
    setPaginationModel((prev) => ({ ...prev, page: 0 }));
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("hotelId");
        if (draftHotelIds.length) {
          next.set("propertyIds", draftHotelIds.join(","));
        } else {
          next.delete("propertyIds");
        }
        return next;
      },
      { replace: true },
    );
    setBookingFilterOpen(false);
  };

  const fetchBookings = async () => {
    if (!seesAllBookings && !selectedHotelId) return;
    setLoading(true);
    try {
      const data = await bookingService.getBookingList({
        propertyIds: selectedHotelIds.length ? selectedHotelIds : undefined,
        guestName: guestName.trim() || undefined,
        bookingId: bookingId.trim() || undefined,
        dateFilter: dateFilterParams.dateFilter,
        fromDate: dateFilterParams.fromDate,
        toDate: dateFilterParams.toDate,
        bookingStatus: bookingStatusForApi(bookingStatus),
        bookingMode: bookingMode || undefined,
        bookedBy: bookedBy || undefined,
        agencyId:
          canFilterByTravelAgent && agencyId.trim()
            ? agencyId.trim()
            : undefined,
        view: drillView || undefined,
        orderBy,
        sortDir,
        page: paginationModel.page,
        size: paginationModel.pageSize,
      });
      setListData(data);
    } catch (err) {
      console.error("Error fetching booking list:", err);
      showToast("Failed to load bookings", "error");
      setListData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canFilterByTravelAgent && agencyId) {
      const clearAgency = (prev: BookingListAppliedFilters) =>
        prev.agencyId ? { ...prev, agencyId: "" } : prev;
      setAppliedFilters(clearAgency);
      setFilterDraft(clearAgency);
    }
  }, [canFilterByTravelAgent, agencyId]);

  useEffect(() => {
    if (
      !canFilterByTravelAgent ||
      !bookingFilterOpen ||
      travelAgents.length > 0
    ) {
      return;
    }
    let cancelled = false;
    setTravelAgentsLoading(true);
    void adminService
      .getTravelAgentOnboardingList({ status: "APPROVED", page: 0, size: 200 })
      .then((res) => {
        if (cancelled) return;
        setTravelAgents(
          (res.content ?? []).filter(
            (agent) => agent.userId != null && Number(agent.userId) > 0,
          ),
        );
      })
      .catch((err) => {
        console.error("Error loading travel agents for booking filters:", err);
      })
      .finally(() => {
        if (!cancelled) setTravelAgentsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bookingFilterOpen, canFilterByTravelAgent, travelAgents.length]);

  useEffect(() => {
    if (seesAllBookings || selectedHotelId) {
      fetchBookings();
    } else {
      setListData(null);
    }
  }, [
    seesAllBookings,
    selectedHotelId,
    selectedHotelIds,
    guestName,
    bookingId,
    dateFilterParams.dateFilter,
    dateFilterParams.fromDate,
    dateFilterParams.toDate,
    bookingStatus,
    bookingMode,
    bookedBy,
    agencyId,
    drillView,
    orderBy,
    sortDir,
    paginationModel.page,
    paginationModel.pageSize,
  ]);

  const openBookingDetail = (rowId: number) => {
    const query = new URLSearchParams();
    if (!seesAllBookings && selectedHotelId) {
      query.set("hotelId", selectedHotelId);
    }
    appendReturnToQuery(query, returnTo);
    const listParams = new URLSearchParams(location.search);
    listParams.delete("hotelId");
    const bookingsQuery = listParams.toString();
    const qs = query.toString();
    navigate(`${ROUTES.BOOKINGS.DETAIL(String(rowId))}${qs ? `?${qs}` : ""}`, {
      state: {
        ...(returnTo ? { returnTo } : {}),
        ...(seesAllBookings ? { bookingsQuery } : {}),
      },
    });
  };

  useEffect(() => {
    autoNavigatedRef.current = false;
    setDeepLinkExhausted(false);
  }, [bookingIdFromUrl, returnTo]);

  useEffect(() => {
    if (
      autoNavigatedRef.current ||
      !isSettlementDeepLink ||
      loading ||
      (!seesAllBookings && !selectedHotelId)
    ) {
      return;
    }
    if (!listData) return;
    if (listData.data.length === 1 && paginationModel.page === 0) {
      autoNavigatedRef.current = true;
      openBookingDetail(listData.data[0].id);
      return;
    }
    setDeepLinkExhausted(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isSettlementDeepLink,
    loading,
    listData,
    paginationModel.page,
    selectedHotelId,
  ]);

  const showDeepLinkLoader =
    isSettlementDeepLink &&
    !deepLinkExhausted &&
    (loading || !listData || listData.data.length === 1);

  if (!seesAllBookings && !selectedHotelId) {
    return (
      <div className="min-h-full bg-slate-50">
        <div className="mx-auto max-w-350 px-3 py-8 sm:px-5">
          <h1 className="text-lg font-semibold text-slate-900">Bookings</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Select a hotel from the top bar to view bookings.
          </p>
          <div className="mt-6 flex min-h-70 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white">
            <div className="text-center">
              <Building2 className="mx-auto mb-3 h-10 w-10 text-slate-300" />
              <p className="text-sm font-medium text-slate-600">No hotel selected</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (showDeepLinkLoader) {
    return (
      <>
        <Toast
          message={toast.message}
          type={toast.type}
          isVisible={toast.isVisible}
          onClose={hideToast}
        />
        <div className="flex min-h-[50vh] flex-col items-center justify-center px-4 py-16 text-center">
          <Loader2 className="mb-3 h-9 w-9 animate-spin text-[#2f3d95]" />
          <p className="text-sm font-medium text-gray-600">Opening booking…</p>
        </div>
      </>
    );
  }

  const columns: GridColDef<BookingListItem>[] = [
    {
      field: "bookingId",
      headerName: "Booking ID",
      width: 150,
      sortable: false,
      renderCell: (params) => (
        <p
          className="truncate font-mono text-xs font-semibold text-[#2f3d95]"
          title={params.row.bookingId}
        >
          {params.row.bookingId}
        </p>
      ),
    },
    ...(seesAllBookings
      ? [
          {
            field: "hotelName",
            headerName: "Hotel",
            width: 180,
            sortable: false,
            renderCell: (params) => (
              <p className="truncate text-sm text-slate-700">
                {params.row.hotelName || "—"}
              </p>
            ),
          } satisfies GridColDef<BookingListItem>,
        ]
      : []),
    {
      field: "guestName",
      headerName: "Guest",
      flex: 1,
      minWidth: 180,
      sortable: false,
      renderCell: (params) => {
        const row = params.row;
        const displayName =
          row.guestName?.trim() || row.guestContact?.trim() || "—";
        const showContactBelow =
          !!row.guestName?.trim() &&
          !!row.guestContact?.trim() &&
          row.guestContact.trim() !== row.guestName?.trim();
        const metaLine = [
          showContactBelow ? row.guestContact : null,
          `${row.numberOfGuests} guest${row.numberOfGuests !== 1 ? "s" : ""}`,
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <div className="min-w-0">
            <p
              className="truncate text-sm font-medium text-slate-900"
              title={displayName !== "—" ? displayName : undefined}
            >
              {displayName}
            </p>
            {metaLine ? (
              <p className="truncate text-xs text-slate-500" title={metaLine}>
                {metaLine}
              </p>
            ) : null}
          </div>
        );
      },
    },
    {
      field: "bookingDate",
      headerName: "Booking date",
      width: 120,
      sortable: false,
      renderCell: (params) => (
        <span className="whitespace-nowrap text-xs text-slate-600">
          {formatDate(params.row.bookingDate)}
        </span>
      ),
    },
    {
      field: "checkInDate",
      headerName: "Check-in",
      width: 110,
      sortable: false,
      renderCell: (params) => (
        <span className="whitespace-nowrap text-xs text-slate-600">
          {formatDate(params.row.checkInDate)}
        </span>
      ),
    },
    {
      field: "checkOutDate",
      headerName: "Check-out",
      width: 110,
      sortable: false,
      renderCell: (params) => (
        <span className="whitespace-nowrap text-xs text-slate-600">
          {formatDate(params.row.checkOutDate)}
        </span>
      ),
    },
    {
      field: "roomDisplay",
      headerName: "Room",
      width: 160,
      sortable: false,
      renderCell: (params) => (
        <span className="line-clamp-2 text-sm text-slate-700">
          {params.row.roomDisplay || "—"}
        </span>
      ),
    },
    {
      field: "mealPlan",
      headerName: "Meal",
      width: 90,
      sortable: false,
      renderCell: (params) => (
        <span
          className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ${getMealPlanStyle(params.row.mealPlan)}`}
          title={params.row.mealPlan || undefined}
        >
          {params.row.mealPlan || "—"}
        </span>
      ),
    },
    {
      field: "bookingSource",
      headerName: "Source",
      width: 110,
      sortable: false,
      renderCell: (params) => (
        <span
          className="inline-flex items-center gap-1 truncate rounded-md bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-sky-200"
          title={params.row.bookingSource || undefined}
        >
          <Radio className="h-3 w-3 shrink-0" />
          {params.row.bookingSource || "—"}
        </span>
      ),
    },
    {
      field: "bookingMode",
      headerName: "Booking type",
      width: 130,
      sortable: false,
      renderCell: (params) => {
        const modeLabel = formatBookingModeLabel(params.row.bookingMode);
        if (modeLabel === "—") {
          return <span className="text-sm text-slate-400">—</span>;
        }
        return (
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ${getBookingModeStyle(params.row.bookingMode)}`}
            title={params.row.bookingMode || undefined}
          >
            <Layers className="h-3 w-3 shrink-0 opacity-70" />
            {modeLabel}
          </span>
        );
      },
    },
    {
      field: "status",
      headerName: "Booking status",
      width: 140,
      sortable: false,
      renderCell: (params) => {
        const statusStyle = getStatusConfig(params.row.status);
        return (
          <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusStyle.className}`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusStyle.dotClass}`}
            />
            {formatBookingStatusLabel(params.row.status)}
          </span>
        );
      },
    },
    {
      field: "netAmount",
      headerName: "Net amount",
      width: 120,
      sortable: false,
      align: "right",
      headerAlign: "right",
      renderCell: (params) => (
        <span className="tabular-nums text-sm font-bold text-emerald-700">
          {formatCurrency(params.row.netAmount)}
        </span>
      ),
    },
    {
      field: "voucher",
      headerName: "Voucher",
      width: 120,
      sortable: false,
      align: "center",
      headerAlign: "center",
      renderCell: (params) => (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            setVoucherBookingId(params.row.id);
            setVoucherBookingRef(params.row.bookingId || "");
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
        >
          <FileText className="h-3.5 w-3.5" />
          Voucher
        </button>
      ),
    },
  ];

  return (
    <>
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
      <div className="min-h-full bg-slate-50">
        <div className="mx-auto max-w-350 px-3 py-4 sm:px-5">
          {returnTo ? (
            <button
              type="button"
              onClick={() => navigate(returnTo)}
              className="mb-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {backLabel}
            </button>
          ) : null}

          <div className="relative z-20 mb-3 overflow-visible rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <div className="min-w-0">
                <h1 className="text-sm font-semibold text-slate-900">
                  Bookings
                  {listData != null ? (
                    <span className="ml-1.5 font-semibold text-slate-500">
                      ({rowCount.toLocaleString("en-IN")} booking
                      {rowCount !== 1 ? "s" : ""})
                    </span>
                  ) : null}
                </h1>
                {drillViewLabel ? (
                  <p className="mt-0.5 text-xs text-slate-500">{drillViewLabel}</p>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ReportAppliedRange
                  from={hasDateFilter ? dateFilterParams.fromDate : null}
                  to={hasDateFilter ? dateFilterParams.toDate : null}
                  detail={
                    hasDateFilter
                      ? [dateAxisLabel, datePresetLabel]
                          .filter(Boolean)
                          .join(" · ")
                      : "Any date"
                  }
                />
                <ReportFilterButton
                  onClick={openBookingFilters}
                  activeCount={activeFilterCount}
                  open={bookingFilterOpen}
                  label="Filters"
                />
                <ExportButton
                  iconOnly
                  disabled={exporting || loading || !listExportParams}
                  exporting={exporting}
                  exportingLabel={exportStatusLabel(exportStatus) || "Exporting…"}
                  onExportExcel={() => void handleExport("EXCEL")}
                  onExportCSV={() => void handleExport("CSV")}
                  onExportPDF={() => void handleExport("PDF")}
                />
                <ReportRefreshButton
                  onClick={() => void fetchBookings()}
                  loading={loading}
                />
              </div>
            </div>
            <div className="border-t border-slate-100 px-4 py-2">
              <ReportAppliedFilters items={appliedFilterItems} />
            </div>
          </div>

          {drillView ? (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3 py-2 text-sm text-indigo-900">
              <span className="flex flex-wrap items-center gap-2">
                Filters applied from Booking Summary
                {drillViewLabel ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-[#2f3d95] ring-1 ring-indigo-200">
                    {drillViewLabel}
                    <button
                      type="button"
                      onClick={() => {
                        setDrillView("");
                        setPaginationModel((prev) => ({ ...prev, page: 0 }));
                      }}
                      aria-label="Remove drill-down view"
                      className="cursor-pointer rounded-full p-0.5 hover:bg-indigo-50"
                    >
                      ×
                    </button>
                  </span>
                ) : null}
              </span>
              <button
                type="button"
                onClick={() => navigate(ROUTES.REPORTS.BOOKING_SUMMARY)}
                className="cursor-pointer font-semibold text-[#2f3d95] hover:underline"
              >
                Back to summary
              </button>
            </div>
          ) : null}

          <DataTable
            subtitle={
              loading && rows.length === 0 ? (
                "Loading…"
              ) : (
                <>
                  <span className="font-medium text-slate-600">
                    {rowCount.toLocaleString("en-IN")} booking
                    {rowCount === 1 ? "" : "s"}
                  </span>
                  <span className="text-slate-400">
                    {" "}
                    · Page {paginationModel.page + 1} of {totalPages}
                  </span>
                </>
              )
            }
            rows={rows}
            columns={columns}
            getRowId={(row) => row.id}
            loading={loading}
            paginationMode="server"
            rowCount={rowCount}
            paginationModel={paginationModel}
            onPaginationModelChange={(model) => {
              if (model.pageSize !== paginationModel.pageSize) {
                setPaginationModel({ page: 0, pageSize: model.pageSize });
                return;
              }
              if (model.page !== paginationModel.page) {
                setPaginationModel((prev) => ({ ...prev, page: model.page }));
              }
            }}
            pageSizeOptions={[10, 20, 50]}
            disableRowSelectionOnClick
            disableColumnFilter
            showToolbar
            showExport={false}
            allowHorizontalScroll
            getRowHeight={() => "auto"}
            onRowClick={(params) => openBookingDetail(params.row.id)}
            localeText={{
              noRowsLabel: hasActiveFilters
                ? "No bookings match the current filters."
                : "There are no bookings for this hotel.",
            }}
            sx={{
              "& .MuiDataGrid-cell": {
                alignItems: "center",
                whiteSpace: "normal",
                py: "8px",
                cursor: "pointer",
              },
            }}
          />
        </div>
      </div>

      <ReportFilterDrawer
        open={bookingFilterOpen}
        onClose={() => setBookingFilterOpen(false)}
        onReset={() => {
          setDraftHotelIds([]);
          clearFilters();
        }}
        onApply={applyBookingFilters}
        title="Booking Filters"
      >
        {seesAllBookings ? (
          <HotelLookupMultiSelectField
            label="Hotels"
            allLabel="All hotels"
            value={draftHotelIds}
            onChange={setDraftHotelIds}
          />
        ) : null}

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">
            Guest name
          </span>
          <input
            type="text"
            value={filterDraft.guestName}
            onChange={(event) =>
              setFilterDraft((prev) => ({
                ...prev,
                guestName: event.target.value,
              }))
            }
            placeholder="Search by guest name"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-violet-300 focus:outline-none focus:ring-2 focus:ring-violet-100"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">
            Booking ID
          </span>
          <input
            type="text"
            value={filterDraft.bookingId}
            onChange={(event) =>
              setFilterDraft((prev) => ({
                ...prev,
                bookingId: event.target.value,
              }))
            }
            placeholder="Search by booking ID"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-violet-300 focus:outline-none focus:ring-2 focus:ring-violet-100"
          />
        </label>

        <section className="space-y-3 border-t border-slate-100 pt-5">
          <h3 className="text-sm font-bold text-slate-900">Date range</h3>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-500">Date field</span>
            <select
              value={filterDraft.dateAxis}
              onChange={(event) => {
                const nextAxis = event.target.value as BookingDateAxis;
                setFilterDraft((prev) => {
                  const next = { ...prev, dateAxis: nextAxis };
                  if (
                    nextAxis !== "NONE" &&
                    (!prev.customFrom || !prev.customTo)
                  ) {
                    const preset =
                      prev.datePreset === "CUSTOM" ? "THIS_MONTH" : prev.datePreset;
                    const range = resolvePresetRange(
                      preset,
                      prev.customFrom,
                      prev.customTo,
                    );
                    if (range) {
                      next.customFrom = range.from;
                      next.customTo = range.to;
                      next.datePreset = preset;
                    }
                  }
                  return next;
                });
              }}
              className="w-full cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-violet-300 focus:outline-none"
            >
              {DATE_AXIS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          {filterDraft.dateAxis !== "NONE" ? (
            <>
              <label className="block">
                <span className="mb-1 block text-xs text-slate-500">
                  Quick range
                </span>
                <select
                  value={filterDraft.datePreset}
                  onChange={(event) =>
                    applyDraftPresetRange(event.target.value as BookingDatePreset)
                  }
                  className="w-full cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-violet-300 focus:outline-none"
                >
                  {DATE_PRESET_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <CalendarDateField
                  label="From"
                  value={filterDraft.customFrom}
                  onChange={handleDraftFromDateChange}
                  inputRef={fromDateInputRef}
                />
                <CalendarDateField
                  label="To"
                  value={filterDraft.customTo}
                  min={filterDraft.customFrom || undefined}
                  onChange={handleDraftToDateChange}
                  inputRef={toDateInputRef}
                />
              </div>
            </>
          ) : null}
        </section>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">
            Booking status
          </span>
          <select
            value={normalizeBookingStatusFilter(filterDraft.bookingStatus)}
            onChange={(event) =>
              setFilterDraft((prev) => ({
                ...prev,
                bookingStatus: normalizeBookingStatusFilter(event.target.value),
              }))
            }
            className="w-full cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-violet-300 focus:outline-none"
          >
            {BOOKING_STATUS_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">
            Booked via
          </span>
          <select
            value={filterDraft.bookingMode}
            onChange={(event) =>
              setFilterDraft((prev) => ({
                ...prev,
                bookingMode: event.target.value as BookingListBookingMode,
              }))
            }
            className="w-full cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-violet-300 focus:outline-none"
          >
            {BOOKING_MODE_OPTIONS.map((option) => (
              <option key={option.value || "all"} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-600">
            Booked by
          </span>
          <select
            value={filterDraft.bookedBy}
            onChange={(event) => {
              const next = event.target.value as BookingListBookedBy;
              setFilterDraft((prev) => ({
                ...prev,
                bookedBy: next,
                agencyId: next === "CUSTOMER" ? "" : prev.agencyId,
              }));
            }}
            className="w-full cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-violet-300 focus:outline-none"
          >
            {BOOKED_BY_OPTIONS.map((option) => (
              <option key={option.value || "all"} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        {canFilterByTravelAgent ? (
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">
              Travel agent
            </span>
            <select
              value={filterDraft.agencyId}
              onChange={(event) => {
                const nextAgencyId = event.target.value;
                setFilterDraft((prev) => ({
                  ...prev,
                  agencyId: nextAgencyId,
                  bookedBy: nextAgencyId ? "AGENT" : prev.bookedBy,
                }));
              }}
              disabled={travelAgentsLoading}
              className="w-full cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-violet-300 focus:outline-none disabled:opacity-60"
            >
              <option value="">
                {travelAgentsLoading ? "Loading agents…" : "Any travel agent"}
              </option>
              {travelAgents.map((agent) => (
                <option
                  key={agent.userId ?? agent.id}
                  value={String(agent.userId)}
                >
                  {agent.agencyName || agent.fullName}
                  {agent.email ? ` (${agent.email})` : ""}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">
              Sort by
            </span>
            <select
              value={filterDraft.orderBy}
              onChange={(event) =>
                setFilterDraft((prev) => ({
                  ...prev,
                  orderBy: event.target.value as BookingListOrderBy,
                }))
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-violet-300 focus:outline-none"
            >
              {BOOKING_ORDER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">
              Direction
            </span>
            <select
              value={filterDraft.sortDir}
              onChange={(event) =>
                setFilterDraft((prev) => ({
                  ...prev,
                  sortDir: event.target.value as BookingListSortDir,
                }))
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-violet-300 focus:outline-none"
            >
              <option value="desc">Newest first</option>
              <option value="asc">Oldest first</option>
            </select>
          </label>
        </div>
      </ReportFilterDrawer>

      <VoucherViewModal
        open={voucherBookingId != null}
        onClose={() => setVoucherBookingId(null)}
        bookingId={voucherBookingId != null ? String(voucherBookingId) : ""}
        bookingReference={voucherBookingRef}
      />
    </>
  );
}
