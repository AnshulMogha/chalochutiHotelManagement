import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Link } from "react-router";
import {
  AlertTriangle,
  BadgeCheck,
  Ban,
  BarChart3,
  Building2,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  CircleDollarSign,
  Clock,
  Loader2,
  Receipt,
  RotateCcw,
  Search,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Toast, useToast } from "@/components/ui/Toast";
import { ExportButton } from "@/components/ui/ExportButton";
import { ReportSectionTabs } from "@/components/ui/reportToolbar";
import { DataTable, formatListCount } from "@/components/ui";
import type { GridColDef } from "@mui/x-data-grid";
import { HotelLookupFilterField } from "@/features/reports/components/HotelLookupFilterField";
import { PackageLookupFilterField } from "@/features/reports/components/PackageLookupFilterField";
import {
  ReportAppliedFilters,
  ReportAppliedRange,
  ReportFilterButton,
  ReportFilterDrawer,
} from "@/features/reports/components/ReportFilterDrawer";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import { extractErrorMessage } from "@/features/reports/components/ReportJsonPanel";
import {
  formatFinanceCurrency,
  formatFinanceMoney,
  formatReportDate,
  formatStatusLabel,
  exportStatusLabel,
} from "@/features/reports/components/reportUiHelpers";
import type {
  ExportJobStatus,
  ReportExportFormat,
} from "@/features/reports/services/reportExportService";
import {
  SettlementFilterField,
  SettlementPageShell,
  SettlementRefreshButton,
  SettlementReportSection,
  SettlementReportStatCard,
  settlementStatusSurface,
  SettlementStatusBadge,
} from "../components/settlementUi";
import {
  settlementDashboardService,
  type SettlementBookingFilters,
  type SettlementBookingRow,
  type SettlementBookingSort,
  type SettlementBookingsResponse,
  type SettlementDashboardParams,
  type SettlementDashboardResponse,
  type SettlementDatePreset,
  type SettlementKpiGroup,
  type SettlementMoneyKpi,
  type SettlementProduct,
  type SettlementSupplierComponent,
} from "../services/settlementDashboardService";

type SharedFilter = {
  datePreset: SettlementDatePreset;
  fromDate: string;
  toDate: string;
  product: SettlementProduct;
  hotelId: string;
  hotelLabel: string;
  packageId: string;
  packageLabel: string;
};

type BookingFilter = SharedFilter & {
  supplierId: string;
  settlementStatus: string;
  customerPaymentStatus: string;
  supplierPaymentStatus: string;
  bookingStatus: string;
  paymentStatus: string;
  channel: string;
  businessType: string;
  agencyId: string;
  search: string;
  sortBy: SettlementBookingSort;
  sortDirection: "ASC" | "DESC";
};

const DEFAULT_SHARED: SharedFilter = {
  datePreset: "THIS_MONTH",
  fromDate: "",
  toDate: "",
  product: "ALL",
  hotelId: "",
  hotelLabel: "",
  packageId: "",
  packageLabel: "",
};

const DEFAULT_BOOKING: BookingFilter = {
  ...DEFAULT_SHARED,
  supplierId: "",
  settlementStatus: "",
  customerPaymentStatus: "",
  supplierPaymentStatus: "",
  bookingStatus: "",
  paymentStatus: "",
  channel: "",
  businessType: "",
  agencyId: "",
  search: "",
  sortBy: "bookingDate",
  sortDirection: "DESC",
};

const DATE_PRESETS: { value: SettlementDatePreset; label: string }[] = [
  ["TODAY", "Today"],
  ["YESTERDAY", "Yesterday"],
  ["THIS_WEEK", "This week"],
  ["LAST_WEEK", "Last week"],
  ["LAST_7_DAYS", "Last 7 days"],
  ["LAST_14_DAYS", "Last 14 days"],
  ["LAST_15_DAYS", "Last 15 days"],
  ["THIS_MONTH", "This month"],
  ["LAST_MONTH", "Last month"],
  ["LAST_3_MONTHS", "Last 3 months"],
  ["LAST_6_MONTHS", "Last 6 months"],
  ["LAST_30_DAYS", "Last 30 days"],
  ["LAST_180_DAYS", "Last 180 days"],
  ["LAST_365_DAYS", "Last 365 days"],
  ["ALL_TIME", "All time"],
  ["CUSTOM", "Custom"],
].map(([value, label]) => ({ value: value as SettlementDatePreset, label }));

const SETTLEMENT_STATUSES = [
  "FULLY_SETTLED",
  "CUSTOMER_PAYMENT_PENDING",
  "SUPPLIER_PAYMENT_PENDING",
  "BOTH_PENDING",
  "REFUND_PENDING",
  "NO_SETTLEMENT_DUE",
  "SETTLEMENT_TRACKING_INCOMPLETE",
];
const TRACKED_PAYMENT_STATUSES = [
  "PAID",
  "PARTIALLY_PAID",
  "PENDING",
  "NOT_APPLICABLE",
];
const SETTLEMENT_SORT_LABELS: Record<SettlementBookingSort, string> = {
  bookingDate: "Booking date",
  serviceDate: "Service date",
  bookingValue: "Booking value",
  customerCollected: "Customer collected",
  customerOutstanding: "Customer outstanding",
  supplierPayable: "Supplier payable",
  supplierPaid: "Supplier paid",
  supplierOutstanding: "Supplier outstanding",
  platformRevenue: "Platform revenue",
};

const PAGE_SIZE = 20;
const fieldClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100";

const OVERALL_KPIS = [
  ["supplierPayable", "Supplier payable", Building2, "violet"],
  ["supplierPaid", "Supplier paid", Wallet, "emerald"],
  ["supplierOutstanding", "Supplier pending", Receipt, "amber"],
  ["untrackedActivityPayable", "Activity payable", AlertTriangle, "rose"],
] as const;

const HOTEL_KPIS = [
  ["hotelBookingValue", "Booking value", CircleDollarSign],
  ["customerCollected", "Customer collected", Wallet],
  ["customerOutstanding", "Customer outstanding", Clock],
  ["hotelPayable", "Hotel payable", Building2],
  ["hotelPaid", "Hotel paid", BadgeCheck],
  ["hotelOutstanding", "Hotel outstanding", Receipt],
  ["refundPending", "Refund pending", RotateCcw],
] as const;

const PACKAGE_KPIS = [
  ["packageBookingValue", "Booking value", CircleDollarSign],
  ["customerCollected", "Customer collected", Wallet],
  ["customerOutstanding", "Customer outstanding", Clock],
  ["supplierPayable", "Supplier payable", Building2],
  ["trackedSupplierPayable", "Tracked payable", BadgeCheck],
  ["supplierPaid", "Supplier paid", Wallet],
  ["supplierOutstanding", "Supplier outstanding", Clock],
  ["untrackedActivityPayable", "Untracked activity", AlertTriangle],
  ["packageRevenue", "Package revenue", CircleDollarSign],
  ["refundPending", "Refund pending", RotateCcw],
] as const;

const STATUS_CARD_META: Record<
  string,
  { icon: LucideIcon; iconClass: string; labelClass: string }
> = {
  FULLY_SETTLED: {
    icon: BadgeCheck,
    iconClass: "bg-emerald-600",
    labelClass: "text-emerald-700",
  },
  CUSTOMER_PAYMENT_PENDING: {
    icon: Clock,
    iconClass: "bg-amber-500",
    labelClass: "text-amber-700",
  },
  SUPPLIER_PAYMENT_PENDING: {
    icon: Building2,
    iconClass: "bg-orange-500",
    labelClass: "text-orange-700",
  },
  BOTH_PENDING: {
    icon: AlertTriangle,
    iconClass: "bg-rose-500",
    labelClass: "text-rose-700",
  },
  REFUND_PENDING: {
    icon: RotateCcw,
    iconClass: "bg-rose-500",
    labelClass: "text-rose-700",
  },
  NO_SETTLEMENT_DUE: {
    icon: Ban,
    iconClass: "bg-cyan-600",
    labelClass: "text-cyan-700",
  },
  SETTLEMENT_TRACKING_INCOMPLETE: {
    icon: CircleAlert,
    iconClass: "bg-violet-600",
    labelClass: "text-violet-700",
  },
};

function getKpi(group: SettlementKpiGroup | null | undefined, key: string) {
  const value = group?.[key];
  return value && typeof value === "object" && "available" in value
    ? (value as SettlementMoneyKpi)
    : null;
}

function kpiText(kpi: SettlementMoneyKpi | null | undefined): string {
  if (!kpi?.available || !kpi.amount) return "N/A";
  return formatFinanceMoney(kpi.amount);
}

function kpiReason(kpi: SettlementMoneyKpi | null | undefined) {
  return !kpi?.available
    ? kpi?.unavailableReason || "Not available"
    : undefined;
}

function validateCustom(filter: SharedFilter): string | null {
  if (filter.datePreset !== "CUSTOM") return null;
  if (!filter.fromDate || !filter.toDate) return "Select both custom dates";
  if (filter.fromDate > filter.toDate)
    return "From date cannot be after to date";
  return null;
}

function sharedParams(filter: SharedFilter): SettlementDashboardParams {
  return {
    datePreset: filter.datePreset,
    fromDate: filter.datePreset === "CUSTOM" ? filter.fromDate : undefined,
    toDate: filter.datePreset === "CUSTOM" ? filter.toDate : undefined,
    product: filter.product,
    hotelId: filter.hotelId || undefined,
    packageId: filter.packageId || undefined,
  };
}

function bookingParams(
  filter: BookingFilter,
  page: number,
): SettlementBookingFilters {
  const common = sharedParams(filter);
  return {
    datePreset: common.datePreset,
    fromDate: common.fromDate,
    toDate: common.toDate,
    hotelId: common.hotelId,
    packageId: common.packageId,
    productType: filter.product,
    supplierId: filter.supplierId || undefined,
    settlementStatus: filter.settlementStatus || undefined,
    customerPaymentStatus: filter.customerPaymentStatus || undefined,
    supplierPaymentStatus: filter.supplierPaymentStatus || undefined,
    bookingStatus: filter.bookingStatus.trim() || undefined,
    paymentStatus: filter.paymentStatus || undefined,
    channel: filter.channel.trim() || undefined,
    businessType: filter.businessType || undefined,
    agencyId: filter.agencyId.trim() || undefined,
    search: filter.search.trim() || undefined,
    page,
    size: PAGE_SIZE,
    sortBy: filter.sortBy,
    sortDirection: filter.sortDirection,
  };
}

function productTypeKind(
  productType: string | null | undefined,
): "HOTEL" | "PACKAGE" | null {
  const value = String(productType || "")
    .trim()
    .toUpperCase();
  if (value === "HOTEL") return "HOTEL";
  if (value === "PACKAGE") return "PACKAGE";
  return null;
}

/** Date presets Hotel Booking Financial MIS understands as uiDatePreset. */
const HOTEL_MIS_DATE_PRESETS = new Set<string>([
  "TODAY",
  "YESTERDAY",
  "LAST_7_DAYS",
  "LAST_30_DAYS",
  "THIS_MONTH",
  "LAST_MONTH",
  "CUSTOM",
]);

const PACKAGE_MIS_DATE_PRESETS = new Set<string>([
  "TODAY",
  "YESTERDAY",
  "THIS_WEEK",
  "LAST_7_DAYS",
  "THIS_MONTH",
  "LAST_MONTH",
  "CUSTOM",
]);

function appendSettlementFilterParams(
  params: URLSearchParams,
  filter: BookingFilter,
  dateRange: { fromDate?: string | null; toDate?: string | null } | undefined,
  supportedPresets: Set<string>,
) {
  const preset = filter.datePreset;
  if (preset) params.set("datePreset", preset);
  const fromDate =
    preset === "CUSTOM" ? filter.fromDate : dateRange?.fromDate || "";
  const toDate = preset === "CUSTOM" ? filter.toDate : dateRange?.toDate || "";
  if (
    preset === "CUSTOM" ||
    (preset && !supportedPresets.has(preset))
  ) {
    if (fromDate) params.set("fromDate", fromDate);
    if (toDate) params.set("toDate", toDate);
  }

  if (filter.bookingStatus.trim()) {
    params.set("bookingStatus", filter.bookingStatus.trim());
  }
  if (filter.paymentStatus.trim()) {
    params.set("paymentStatus", filter.paymentStatus.trim());
  }
  const businessType = filter.businessType.trim().toUpperCase();
  if (businessType === "B2B" || businessType === "B2C") {
    params.set("bookingSource", businessType);
  }
  if (filter.agencyId.trim()) params.set("agencyId", filter.agencyId.trim());
  if (filter.search.trim()) params.set("search", filter.search.trim());
  if (filter.channel.trim()) params.set("channel", filter.channel.trim());
  if (filter.settlementStatus.trim()) {
    params.set("settlementStatus", filter.settlementStatus.trim());
  }
  if (filter.customerPaymentStatus.trim()) {
    params.set("customerPaymentStatus", filter.customerPaymentStatus.trim());
  }
  if (filter.supplierPaymentStatus.trim()) {
    params.set("supplierPaymentStatus", filter.supplierPaymentStatus.trim());
  }
  if (filter.supplierId.trim()) {
    params.set("supplierId", filter.supplierId.trim());
  }
}

function hotelFinancialMisUrl(
  row: SettlementBookingRow,
  filter: BookingFilter,
  dateRange?: { fromDate?: string | null; toDate?: string | null },
): string | null {
  const params = new URLSearchParams();
  const hotel =
    filter.hotelId.trim() || String(row.hotelId ?? "").trim();
  const ref = String(row.bookingRef ?? "").trim();
  const id = row.bookingId != null ? String(row.bookingId).trim() : "";
  if (!hotel && !ref && !id) return null;

  if (hotel) params.set("hotelId", hotel);
  if (ref) params.set("bookingRef", ref);
  if (id) params.set("bookingId", id);
  else if (ref) params.set("bookingId", ref);

  appendSettlementFilterParams(params, filter, dateRange, HOTEL_MIS_DATE_PRESETS);

  return `${ROUTES.REPORTS.HOTEL_BOOKING_FINANCIAL_MIS}?${params.toString()}`;
}

function packageFinancialMisUrl(
  row: SettlementBookingRow,
  filter: BookingFilter,
  dateRange?: { fromDate?: string | null; toDate?: string | null },
): string | null {
  const params = new URLSearchParams();
  const ref = String(row.bookingRef ?? "").trim();
  const id = row.bookingId != null ? String(row.bookingId).trim() : "";
  if (!ref && !id) return null;
  if (ref) params.set("bookingRef", ref);
  if (id) params.set("bookingId", id);
  else if (ref) params.set("bookingId", ref);

  appendSettlementFilterParams(
    params,
    filter,
    dateRange,
    PACKAGE_MIS_DATE_PRESETS,
  );

  const packageId =
    filter.packageId.trim() || String(row.packageId ?? "").trim();
  if (packageId) params.set("packageId", packageId);

  return `${ROUTES.ADMIN.PACKAGE_BOOKING_FINANCIAL_MIS}?${params.toString()}`;
}

function BookingRefCell({
  row,
  filter,
  dateRange,
}: {
  row: SettlementBookingRow;
  filter: BookingFilter;
  dateRange?: { fromDate?: string | null; toDate?: string | null };
}) {
  const kind = productTypeKind(row.productType);
  const refLabel = row.bookingRef || "—";
  const hotelHref =
    kind === "HOTEL" ? hotelFinancialMisUrl(row, filter, dateRange) : null;
  const packageHref =
    kind === "PACKAGE" ? packageFinancialMisUrl(row, filter, dateRange) : null;
  const linkClass = "font-semibold text-[#2f3d95] hover:underline";
  const subtitle = (
    <p className="text-xs text-slate-500">
      {formatStatusLabel(row.productType)} · {row.customerName}
    </p>
  );

  if (hotelHref) {
    return (
      <div className="min-w-0 py-1 leading-tight">
        <Link to={hotelHref} className={linkClass}>
          {refLabel}
        </Link>
        {subtitle}
      </div>
    );
  }

  if (packageHref) {
    return (
      <div className="min-w-0 py-1 leading-tight">
        <a
          href={packageHref}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
        >
          {refLabel}
        </a>
        {subtitle}
      </div>
    );
  }

  return (
    <div className="min-w-0 py-1 leading-tight">
      <p className="font-semibold text-[#2f3d95]">{refLabel}</p>
      {subtitle}
    </div>
  );
}

function activeSharedCount(filter: SharedFilter): number {
  return (
    (filter.datePreset !== "THIS_MONTH" ? 1 : 0) +
    (filter.product !== "ALL" ? 1 : 0) +
    (filter.hotelId ? 1 : 0) +
    (filter.packageId ? 1 : 0)
  );
}

const MONEY_KPI_TONES = [
  {
    card: "border-sky-100 bg-gradient-to-br from-sky-50 to-white",
    label: "text-sky-700",
    icon: "bg-sky-500",
  },
  {
    card: "border-emerald-100 bg-gradient-to-br from-emerald-50 to-white",
    label: "text-emerald-700",
    icon: "bg-emerald-600",
  },
  {
    card: "border-amber-100 bg-gradient-to-br from-amber-50 to-white",
    label: "text-amber-700",
    icon: "bg-amber-500",
  },
  {
    card: "border-indigo-100 bg-gradient-to-br from-indigo-50 to-white",
    label: "text-indigo-700",
    icon: "bg-indigo-600",
  },
  {
    card: "border-teal-100 bg-gradient-to-br from-teal-50 to-white",
    label: "text-teal-700",
    icon: "bg-teal-600",
  },
  {
    card: "border-violet-100 bg-gradient-to-br from-violet-50 to-white",
    label: "text-violet-700",
    icon: "bg-violet-600",
  },
  {
    card: "border-cyan-100 bg-gradient-to-br from-cyan-50 to-white",
    label: "text-cyan-700",
    icon: "bg-cyan-600",
  },
  {
    card: "border-blue-100 bg-gradient-to-br from-blue-50 to-white",
    label: "text-blue-700",
    icon: "bg-blue-600",
  },
  {
    card: "border-rose-100 bg-gradient-to-br from-rose-50 to-white",
    label: "text-rose-700",
    icon: "bg-rose-500",
  },
  {
    card: "border-orange-100 bg-gradient-to-br from-orange-50 to-white",
    label: "text-orange-700",
    icon: "bg-orange-500",
  },
  {
    card: "border-fuchsia-100 bg-gradient-to-br from-fuchsia-50 to-white",
    label: "text-fuchsia-700",
    icon: "bg-fuchsia-600",
  },
];

function MoneyKpiGrid({
  group,
  items,
}: {
  group: SettlementKpiGroup;
  items: readonly (readonly [string, string, LucideIcon])[];
}) {
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
      {items.map(([key, label, Icon], index) => {
        const kpi = getKpi(group, key);
        const tone = MONEY_KPI_TONES[index % MONEY_KPI_TONES.length];
        return (
          <div
            key={key}
            className={cn("rounded-lg border px-3 py-2.5 shadow-sm", tone.card)}
          >
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white",
                  tone.icon,
                )}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={2.25} />
              </span>
              <p
                className={cn(
                  "min-w-0 truncate text-[11px] font-semibold uppercase tracking-wide",
                  tone.label,
                )}
              >
                {label}
              </p>
            </div>
            <p
              className={cn(
                "mt-1 font-semibold tabular-nums",
                kpi?.available ? "text-slate-900" : "text-slate-500",
              )}
            >
              {kpiText(kpi)}
            </p>
            {kpiReason(kpi) ? (
              <p className="mt-0.5 text-[10px] leading-snug text-amber-700">
                {kpiReason(kpi)}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function moneyCell(kpi: SettlementMoneyKpi, activityNote = false) {
  const reason = kpiReason(kpi);
  const title =
    activityNote && !kpi.available
      ? "Activity settlement tracking is not available in Phase 1"
      : reason;
  return (
    <div className="min-w-0 py-1 leading-tight" title={title || undefined}>
      <span
        className={cn(
          "font-semibold tabular-nums",
          kpi.available ? "text-slate-900" : "text-slate-500",
        )}
      >
        {kpiText(kpi)}
      </span>
      {reason ? (
        <p className="max-w-xs text-[10px] text-amber-700">{reason}</p>
      ) : null}
    </div>
  );
}

function SupplierComponents({ rows }: { rows: SettlementSupplierComponent[] }) {
  const columns: GridColDef<SettlementSupplierComponent>[] = [
    {
      field: "component",
      headerName: "Component",
      width: 140,
      sortable: false,
      renderCell: (params) => (
        <SettlementStatusBadge
          status={params.row.component}
          className="h-auto self-center leading-tight"
        />
      ),
    },
    {
      field: "payable",
      headerName: "Payable",
      flex: 1,
      minWidth: 140,
      sortable: false,
      renderCell: (params) => moneyCell(params.row.payable),
    },
    {
      field: "paid",
      headerName: "Paid",
      flex: 1,
      minWidth: 140,
      sortable: false,
      renderCell: (params) =>
        moneyCell(params.row.paid, params.row.component === "ACTIVITY"),
    },
    {
      field: "outstanding",
      headerName: "Outstanding",
      flex: 1.2,
      minWidth: 180,
      sortable: false,
      renderCell: (params) =>
        moneyCell(params.row.outstanding, params.row.component === "ACTIVITY"),
    },
  ];

  return (
    <DataTable
      title="Package supplier components"
      subtitle="Availability follows Phase 1 settlement tracking coverage."
      rows={rows}
      columns={columns}
      getRowId={(row) => row.component}
      disableRowSelectionOnClick
      disableColumnFilter
      showToolbar
      showExport={false}
      getRowHeight={() => "auto"}
      pageSizeOptions={[10, 20]}
      initialState={{
        pagination: { paginationModel: { page: 0, pageSize: 10 } },
      }}
      sx={{
        "& .MuiDataGrid-cell": {
          alignItems: "flex-start",
          whiteSpace: "normal",
          py: "8px",
        },
      }}
      localeText={{ noRowsLabel: "No supplier component data." }}
    />
  );
}

function SharedFilterFields({
  draft,
  setDraft,
}: {
  draft: SharedFilter;
  setDraft: (next: SharedFilter) => void;
}) {
  return (
    <>
      <SettlementFilterField label="Date period">
        <select
          className={fieldClass}
          value={draft.datePreset}
          onChange={(event) =>
            setDraft({
              ...draft,
              datePreset: event.target.value as SettlementDatePreset,
            })
          }
        >
          {DATE_PRESETS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </SettlementFilterField>
      {draft.datePreset === "CUSTOM" ? (
        <div className="grid grid-cols-2 gap-2">
          <SettlementFilterField label="From date">
            <input
              type="date"
              className={fieldClass}
              value={draft.fromDate}
              onChange={(event) =>
                setDraft({ ...draft, fromDate: event.target.value })
              }
            />
          </SettlementFilterField>
          <SettlementFilterField label="To date">
            <input
              type="date"
              className={fieldClass}
              value={draft.toDate}
              onChange={(event) =>
                setDraft({ ...draft, toDate: event.target.value })
              }
            />
          </SettlementFilterField>
        </div>
      ) : null}
      <SettlementFilterField label="Product">
        <select
          className={fieldClass}
          value={draft.product}
          onChange={(event) =>
            setDraft({
              ...draft,
              product: event.target.value as SettlementProduct,
            })
          }
        >
          <option value="ALL">All products</option>
          <option value="HOTEL">Hotel</option>
          <option value="PACKAGE">Package</option>
        </select>
      </SettlementFilterField>
      <HotelLookupFilterField
        value={draft.hotelId}
        selectedLabel={draft.hotelLabel}
        onChange={({ hotelId, hotelLabel }) =>
          setDraft({ ...draft, hotelId, hotelLabel })
        }
      />
      <PackageLookupFilterField
        value={draft.packageId}
        selectedLabel={draft.packageLabel}
        onChange={({ packageId, packageLabel }) =>
          setDraft({ ...draft, packageId, packageLabel })
        }
      />
    </>
  );
}

export default function SettlementDashboardPage() {
  const { toast, showToast, hideToast } = useToast();
  const [filterOpen, setFilterOpen] = useState(false);
  const [bookingFilter, setBookingFilter] = useState(DEFAULT_BOOKING);
  const [bookingDraft, setBookingDraft] = useState(DEFAULT_BOOKING);
  const [dashboard, setDashboard] =
    useState<SettlementDashboardResponse | null>(null);
  const [bookings, setBookings] = useState<SettlementBookingsResponse | null>(
    null,
  );
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [overviewExporting, setOverviewExporting] = useState(false);
  const [overviewExportStatus, setOverviewExportStatus] =
    useState<ExportJobStatus | null>(null);
  const [bookingsExporting, setBookingsExporting] = useState(false);
  const [bookingsExportStatus, setBookingsExportStatus] =
    useState<ExportJobStatus | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [bookingsError, setBookingsError] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      setDashboard(
        await settlementDashboardService.getDashboard(
          sharedParams(bookingFilter),
        ),
      );
    } catch (error) {
      const message = extractErrorMessage(error);
      setOverviewError(message);
      showToast(message, "error");
    } finally {
      setOverviewLoading(false);
    }
  }, [bookingFilter, showToast]);

  const loadBookings = useCallback(async () => {
    setBookingsLoading(true);
    setBookingsError(null);
    try {
      setBookings(
        await settlementDashboardService.getBookings(
          bookingParams(bookingFilter, page),
        ),
      );
    } catch (error) {
      const message = extractErrorMessage(error);
      setBookingsError(message);
      showToast(message, "error");
    } finally {
      setBookingsLoading(false);
    }
  }, [bookingFilter, page, showToast]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const activeCount = useMemo(() => {
    return (
      activeSharedCount(bookingFilter) +
      [
        bookingFilter.supplierId,
        bookingFilter.settlementStatus,
        bookingFilter.customerPaymentStatus,
        bookingFilter.supplierPaymentStatus,
        bookingFilter.bookingStatus,
        bookingFilter.paymentStatus,
        bookingFilter.channel,
        bookingFilter.businessType,
        bookingFilter.agencyId,
        bookingFilter.search,
      ].filter(Boolean).length +
      (bookingFilter.sortBy !== "bookingDate" ||
      bookingFilter.sortDirection !== "DESC"
        ? 1
        : 0)
    );
  }, [bookingFilter]);

  const appliedFilterItems = useMemo(() => {
    const chosen = (value: string, emptyLabel = "All") => {
      const trimmed = value.trim();
      return trimmed ? formatStatusLabel(trimmed) : emptyLabel;
    };
    const sortChanged =
      bookingFilter.sortBy !== "bookingDate" ||
      bookingFilter.sortDirection !== "DESC";
    return [
      {
        label: "Product",
        value:
          bookingFilter.product === "HOTEL"
            ? "Hotel"
            : bookingFilter.product === "PACKAGE"
              ? "Package"
              : "All",
      },
      {
        label: "Settlement status",
        value: chosen(bookingFilter.settlementStatus),
      },
      {
        label: "Customer payment",
        value: chosen(bookingFilter.customerPaymentStatus),
      },
      {
        label: "Supplier payment",
        value: chosen(bookingFilter.supplierPaymentStatus),
      },
      {
        label: "Booking status",
        value: chosen(bookingFilter.bookingStatus),
      },
      {
        label: "Payment status",
        value: chosen(bookingFilter.paymentStatus),
      },
      { label: "Channel", value: chosen(bookingFilter.channel) },
      {
        label: "Business type",
        value: chosen(bookingFilter.businessType, "All types"),
      },
      bookingFilter.hotelId
        ? {
            label: "Hotel",
            value: bookingFilter.hotelLabel || "Selected hotel",
          }
        : null,
      bookingFilter.packageId
        ? {
            label: "Package",
            value: bookingFilter.packageLabel || "Selected package",
          }
        : null,
      bookingFilter.supplierId.trim()
        ? { label: "Supplier", value: bookingFilter.supplierId.trim() }
        : null,
      bookingFilter.agencyId.trim()
        ? { label: "Agency", value: bookingFilter.agencyId.trim() }
        : null,
      bookingFilter.search.trim()
        ? { label: "Search", value: bookingFilter.search.trim() }
        : null,
      sortChanged
        ? {
            label: "Sort",
            value: `${SETTLEMENT_SORT_LABELS[bookingFilter.sortBy]} · ${
              bookingFilter.sortDirection === "ASC" ? "Ascending" : "Descending"
            }`,
          }
        : null,
    ];
  }, [bookingFilter]);

  const openFilters = () => {
    setBookingDraft(bookingFilter);
    setFilterOpen(true);
  };

  const applyFilters = () => {
    const error = validateCustom(bookingDraft);
    if (error) {
      showToast(error, "error");
      return;
    }
    setBookingFilter(bookingDraft);
    setPage(0);
    setFilterOpen(false);
  };

  const resetFilters = () => {
    setBookingDraft(DEFAULT_BOOKING);
    setBookingFilter(DEFAULT_BOOKING);
    setPage(0);
    setFilterOpen(false);
  };

  const exportOverview = async (format: ReportExportFormat) => {
    setOverviewExporting(true);
    setOverviewExportStatus("QUEUED");
    try {
      await settlementDashboardService.exportDashboard(
        sharedParams(bookingFilter),
        format,
        setOverviewExportStatus,
      );
      showToast("Settlement KPI dashboard downloaded", "success");
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setOverviewExporting(false);
      setOverviewExportStatus(null);
    }
  };

  const exportBookings = async (format: ReportExportFormat) => {
    setBookingsExporting(true);
    setBookingsExportStatus("QUEUED");
    try {
      await settlementDashboardService.exportBookings(
        bookingParams(bookingFilter, page),
        format,
        setBookingsExportStatus,
      );
      showToast("Settlement booking dashboard downloaded", "success");
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setBookingsExporting(false);
      setBookingsExportStatus(null);
    }
  };

  const dateLabel = (() => {
    const range = dashboard?.dateRange || bookings?.dateRange;
    return range?.fromDate && range.toDate
      ? `${formatReportDate(range.fromDate)} – ${formatReportDate(range.toDate)}`
      : formatStatusLabel(bookingFilter.datePreset);
  })();

  return (
    <>
      <Toast {...toast} onClose={hideToast} />
      <SettlementPageShell
        title="Settlement Dashboard"
        subtitle="Customer collection, supplier payable and settlement/payment tracking."
        icon={BarChart3}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ReportAppliedRange
              from={(dashboard?.dateRange || bookings?.dateRange)?.fromDate}
              to={(dashboard?.dateRange || bookings?.dateRange)?.toDate}
              detail={
                (dashboard?.dateRange || bookings?.dateRange)?.fromDate
                  ? formatStatusLabel(
                      dashboard?.dateAxis || bookings?.dateAxis || "BOOKING",
                    )
                  : dateLabel
              }
            />
            <ReportFilterButton
              onClick={openFilters}
              activeCount={activeCount}
            />
            <ExportButton
              iconOnly
              disabled={overviewLoading}
              exporting={overviewExporting}
              exportingLabel={
                exportStatusLabel(overviewExportStatus) || "Exporting…"
              }
              onExportExcel={() => void exportOverview("EXCEL")}
              onExportCSV={() => void exportOverview("CSV")}
              onExportPDF={() => void exportOverview("PDF")}
            />
            <SettlementRefreshButton
              loading={overviewLoading || bookingsLoading}
              onClick={() => {
                void loadOverview();
                void loadBookings();
              }}
            />
          </div>
        }
      >
        <ReportAppliedFilters items={appliedFilterItems} className="mb-3" />
        <OverviewTab
          report={dashboard}
          loading={overviewLoading}
          error={overviewError}
          onRetry={loadOverview}
        />
        <div className="mt-2">
          <BookingsTab
            report={bookings}
            loading={bookingsLoading}
            error={bookingsError}
            onRetry={loadBookings}
            onPage={setPage}
            filter={bookingFilter}
            onSort={(sortBy) => {
              setBookingFilter((current) => ({
                ...current,
                sortBy,
                sortDirection:
                  current.sortBy === sortBy && current.sortDirection === "DESC"
                    ? "ASC"
                    : "DESC",
              }));
              setPage(0);
            }}
            sortBy={bookingFilter.sortBy}
            sortDirection={bookingFilter.sortDirection}
            exportAction={
              <ExportButton
                iconOnly
                disabled={bookingsLoading}
                exporting={bookingsExporting}
                exportingLabel={
                  exportStatusLabel(bookingsExportStatus) || "Exporting…"
                }
                onExportExcel={() => void exportBookings("EXCEL")}
                onExportCSV={() => void exportBookings("CSV")}
                onExportPDF={() => void exportBookings("PDF")}
              />
            }
          />
        </div>
      </SettlementPageShell>

      <ReportFilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        onReset={resetFilters}
        onApply={applyFilters}
        resetLabel="Reset"
        applyLabel="Apply"
      >
        <BookingFilterFields draft={bookingDraft} setDraft={setBookingDraft} />
      </ReportFilterDrawer>
    </>
  );
}

function OverviewTab({
  report,
  loading,
  error,
  onRetry,
}: {
  report: SettlementDashboardResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => Promise<void>;
}) {
  const [productSection, setProductSection] = useState<"HOTEL" | "PACKAGE">(
    "HOTEL",
  );
  if (loading && !report) return <CenteredLoading />;
  if (error && !report) return <ErrorState message={error} onRetry={onRetry} />;
  if (!report) return <EmptyState />;
  const components = Array.isArray(report.packages.supplierComponents)
    ? (report.packages.supplierComponents as SettlementSupplierComponent[])
    : [];
  return (
    <div className={cn("space-y-2", loading && "opacity-70")}>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {OVERALL_KPIS.map(([key, label, Icon, tone]) => {
          const kpi = getKpi(report.overall, key);
          return (
            <SettlementReportStatCard
              key={key}
              label={label}
              value={kpiText(kpi)}
              sub={kpiReason(kpi)}
              icon={Icon}
              tone={tone}
              className="p-2.5"
            />
          );
        })}
      </div>
      {report.statusDistribution.length ? (
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {report.statusDistribution.map((item) => {
            const meta = STATUS_CARD_META[item.status] ?? {
              icon: CircleAlert,
              iconClass: "bg-indigo-600",
              labelClass: "text-indigo-700",
            };
            const StatusIcon = meta.icon;
            return (
              <div
                key={item.status}
                className={cn(
                  "rounded-lg border px-3 py-2.5 shadow-sm",
                  settlementStatusSurface(item.status),
                )}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white",
                      meta.iconClass,
                    )}
                  >
                    <StatusIcon className="h-3.5 w-3.5" strokeWidth={2.25} />
                  </span>
                  <p
                    className={cn(
                      "min-w-0 truncate text-[11px] font-semibold uppercase tracking-wide",
                      meta.labelClass,
                    )}
                  >
                    {formatStatusLabel(item.status)}
                  </p>
                </div>
                <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">
                  {item.bookingCount.toLocaleString("en-IN")}
                </p>
              </div>
            );
          })}
        </div>
      ) : null}
      <ReportSectionTabs
        layout="inline"
        tabs={[
          { id: "HOTEL", label: "Hotel" },
          { id: "PACKAGE", label: "Package" },
        ]}
        activeId={productSection}
        onChange={(id) => setProductSection(id as "HOTEL" | "PACKAGE")}
      />
      {productSection === "HOTEL" ? (
        <SettlementReportSection
          title="Hotel settlement"
          description={`${report.hotel.bookingCount.toLocaleString("en-IN")} bookings`}
          compact
        >
          <MoneyKpiGrid group={report.hotel} items={HOTEL_KPIS} />
        </SettlementReportSection>
      ) : (
        <SettlementReportSection
          title="Package settlement"
          description={`${report.packages.bookingCount.toLocaleString("en-IN")} bookings`}
          compact
        >
          <MoneyKpiGrid group={report.packages} items={PACKAGE_KPIS} />
        </SettlementReportSection>
      )}
      <SupplierComponents rows={components} />
    </div>
  );
}

function BookingFilterFields({
  draft,
  setDraft,
}: {
  draft: BookingFilter;
  setDraft: (next: BookingFilter) => void;
}) {
  const sharedSetter = (next: SharedFilter) => setDraft({ ...draft, ...next });
  return (
    <>
      <SharedFilterFields draft={draft} setDraft={sharedSetter} />
      <SettlementFilterField label="Search">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            className={`${fieldClass} pl-9`}
            value={draft.search}
            onChange={(event) =>
              setDraft({ ...draft, search: event.target.value })
            }
            placeholder="Booking ref, customer, email, mobile"
          />
        </div>
      </SettlementFilterField>
      <SettlementFilterField label="Supplier">
        <input
          className={fieldClass}
          value={draft.supplierId}
          onChange={(event) =>
            setDraft({ ...draft, supplierId: event.target.value })
          }
          placeholder="Hotel UUID or transport vendor ID"
        />
      </SettlementFilterField>
      <SettlementFilterField label="Settlement status">
        <SelectAny
          value={draft.settlementStatus}
          onChange={(value) => setDraft({ ...draft, settlementStatus: value })}
          options={SETTLEMENT_STATUSES}
        />
      </SettlementFilterField>
      <SettlementFilterField label="Customer payment status">
        <SelectAny
          value={draft.customerPaymentStatus}
          onChange={(value) =>
            setDraft({ ...draft, customerPaymentStatus: value })
          }
          options={TRACKED_PAYMENT_STATUSES}
        />
      </SettlementFilterField>
      <SettlementFilterField label="Supplier payment status">
        <SelectAny
          value={draft.supplierPaymentStatus}
          onChange={(value) =>
            setDraft({ ...draft, supplierPaymentStatus: value })
          }
          options={TRACKED_PAYMENT_STATUSES}
        />
      </SettlementFilterField>
      <SettlementFilterField label="Booking status">
        <input
          className={fieldClass}
          value={draft.bookingStatus}
          onChange={(event) =>
            setDraft({ ...draft, bookingStatus: event.target.value })
          }
          placeholder="Hotel or package booking status"
        />
      </SettlementFilterField>
      <SettlementFilterField label="Payment status">
        <select
          className={fieldClass}
          value={draft.paymentStatus}
          onChange={(event) =>
            setDraft({ ...draft, paymentStatus: event.target.value })
          }
        >
          <option value="">All statuses</option>
          <option value="PAID">Paid</option>
          <option value="PARTIALLY_PAID">Partially paid</option>
          <option value="PENDING">Pending</option>
        </select>
      </SettlementFilterField>
      <SettlementFilterField label="Channel">
        <input
          className={fieldClass}
          value={draft.channel}
          onChange={(event) =>
            setDraft({ ...draft, channel: event.target.value })
          }
          placeholder="Hotel channel or B2B/B2C"
        />
      </SettlementFilterField>
      <SettlementFilterField label="Business type">
        <select
          className={fieldClass}
          value={draft.businessType}
          onChange={(event) =>
            setDraft({ ...draft, businessType: event.target.value })
          }
        >
          <option value="">All types</option>
          <option value="B2B">B2B</option>
          <option value="B2C">B2C</option>
        </select>
      </SettlementFilterField>
      <SettlementFilterField label="Agency ID">
        <input
          className={fieldClass}
          value={draft.agencyId}
          onChange={(event) =>
            setDraft({ ...draft, agencyId: event.target.value })
          }
          placeholder="Exact bookedByUserId"
        />
      </SettlementFilterField>
    </>
  );
}

function SelectAny({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <select
      className={fieldClass}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">All statuses</option>
      {options.map((option) => (
        <option key={option} value={option}>
          {formatStatusLabel(option)}
        </option>
      ))}
    </select>
  );
}

function BookingsTab({
  report,
  loading,
  error,
  onRetry,
  onPage,
  onSort,
  sortBy,
  sortDirection,
  exportAction,
  filter,
}: {
  report: SettlementBookingsResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => Promise<void>;
  onPage: (page: number) => void;
  onSort: (key: SettlementBookingSort) => void;
  sortBy: SettlementBookingSort;
  sortDirection: "ASC" | "DESC";
  exportAction: ReactNode;
  filter: BookingFilter;
}) {
  if (loading && !report) return <CenteredLoading />;
  if (error && !report) return <ErrorState message={error} onRetry={onRetry} />;
  if (!report) return <EmptyState />;

  const columns: GridColDef<SettlementBookingRow>[] = [
    {
      field: "bookingRef",
      headerName: "Booking reference",
      flex: 1.2,
      minWidth: 180,
      sortable: false,
      renderCell: (params) => (
        <BookingRefCell
          row={params.row}
          filter={filter}
          dateRange={report.dateRange}
        />
      ),
    },
    {
      field: "serviceDate",
      headerName: "Service date",
      width: 140,
      sortable: false,
      renderHeader: () => (
        <SortableHeader
          label="Service date"
          sortKey="serviceDate"
          onSort={onSort}
          sortBy={sortBy}
          sortDirection={sortDirection}
        />
      ),
      renderCell: (params) => (
        <span className="whitespace-nowrap">
          {formatReportDate(params.row.serviceDate)}
        </span>
      ),
    },
    {
      field: "bookingValue",
      headerName: "Booking value",
      width: 140,
      sortable: false,
      renderHeader: () => (
        <SortableHeader
          label="Booking value"
          sortKey="bookingValue"
          onSort={onSort}
          sortBy={sortBy}
          sortDirection={sortDirection}
        />
      ),
      renderCell: (params) => (
        <span className="font-medium tabular-nums">
          {formatFinanceCurrency(params.row.bookingValue)}
        </span>
      ),
    },
    {
      field: "customerCollected",
      headerName: "Customer collected",
      width: 160,
      sortable: false,
      renderHeader: () => (
        <SortableHeader
          label="Customer collected"
          sortKey="customerCollected"
          onSort={onSort}
          sortBy={sortBy}
          sortDirection={sortDirection}
        />
      ),
      renderCell: (params) => (
        <span className="font-medium tabular-nums">
          {formatFinanceCurrency(params.row.customerCollected)}
        </span>
      ),
    },
    {
      field: "customerOutstanding",
      headerName: "Customer outstanding",
      width: 180,
      sortable: false,
      renderHeader: () => (
        <SortableHeader
          label="Customer outstanding"
          sortKey="customerOutstanding"
          onSort={onSort}
          sortBy={sortBy}
          sortDirection={sortDirection}
        />
      ),
      renderCell: (params) => (
        <span className="font-medium tabular-nums">
          {formatFinanceCurrency(params.row.customerOutstanding)}
        </span>
      ),
    },
    {
      field: "supplierOutstanding",
      headerName: "Supplier outstanding",
      width: 180,
      sortable: false,
      renderHeader: () => (
        <SortableHeader
          label="Supplier outstanding"
          sortKey="supplierOutstanding"
          onSort={onSort}
          sortBy={sortBy}
          sortDirection={sortDirection}
        />
      ),
      renderCell: (params) => (
        <span className="font-medium tabular-nums">
          {formatFinanceCurrency(params.row.supplierOutstanding)}
        </span>
      ),
    },
    {
      field: "settlementStatus",
      headerName: "Settlement status",
      width: 190,
      sortable: false,
      renderCell: (params) => (
        <SettlementStatusBadge
          status={params.row.settlementStatus}
          className="h-auto self-center leading-tight"
        />
      ),
    },
  ];

  return (
    <div className={cn(loading && "opacity-70")}>
      <DataTable
        title="Booking settlement dashboard"
        subtitle={
          <>
            <span className="font-medium text-slate-600">
              {formatListCount(report.totalElements, "record")}
            </span>
            <span className="text-slate-400">
              {" "}
              · Page {report.totalPages ? report.page + 1 : 0} of{" "}
              {Math.max(report.totalPages, 1)}
            </span>
          </>
        }
        headerActions={exportAction}
        rows={report.content}
        columns={columns}
        getRowId={(row) => String(row.bookingId ?? row.bookingRef)}
        loading={loading}
        paginationMode="server"
        rowCount={report.totalElements}
        paginationModel={{ page: report.page, pageSize: PAGE_SIZE }}
        onPaginationModelChange={(model) => {
          if (model.page === report.page) return;
          if (model.page < report.page && !report.hasPrevious) return;
          if (model.page > report.page && !report.hasNext) return;
          onPage(Math.max(0, model.page));
        }}
        pageSizeOptions={[PAGE_SIZE]}
        disableRowSelectionOnClick
        disableColumnFilter
        showToolbar
        showExport={false}
        allowHorizontalScroll
        rowHeight={64}
        localeText={{ noRowsLabel: "No settlement data found." }}
      />
    </div>
  );
}

function SortableHeader({
  label,
  sortKey,
  onSort,
  sortBy,
  sortDirection,
}: {
  label: string;
  sortKey: SettlementBookingSort;
  onSort: (key: SettlementBookingSort) => void;
  sortBy: SettlementBookingSort;
  sortDirection: "ASC" | "DESC";
}) {
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className="inline-flex items-center gap-1 text-[0.68rem] font-semibold uppercase tracking-wide text-slate-500"
    >
      {label}
      {sortBy === sortKey ? (
        sortDirection === "ASC" ? (
          <ChevronUp className="h-3.5 w-3.5" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" />
        )
      ) : null}
    </button>
  );
}

function CenteredLoading() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center">
      <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => Promise<void>;
}) {
  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
      <AlertTriangle className="mx-auto h-6 w-6 text-rose-600" />
      <p className="mt-2 text-sm text-rose-800">{message}</p>
      <button
        type="button"
        onClick={() => void onRetry()}
        className="mt-3 rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-medium text-white"
      >
        Retry
      </button>
    </div>
  );
}

function EmptyState({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center justify-center text-sm text-slate-500",
        compact ? "min-h-24" : "min-h-[35vh]",
      )}
    >
      No settlement data found.
    </div>
  );
}
