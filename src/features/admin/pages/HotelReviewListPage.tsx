import { useState, useEffect, type MouseEvent } from "react";
import { useNavigate } from "react-router";
import {
  adminService,
  type HotelReviewItem,
  type ApprovedHotelItem,
  type RejectedHotelItem,
  type ReviewRemark,
} from "../services/adminService";
import {
  Button,
  ExportButton,
  Tabs,
  TabsContent,
  DataTable,
  formatListCount,
} from "@/components/ui";
import {
  Building2,
  X,
  Loader2,
  AlertCircle,
  Clock,
  CheckCircle2,
  XCircle,
  LayoutGrid,
} from "lucide-react";
import { ROUTES } from "@/constants";
import type { GridColDef, GridPaginationModel } from "@mui/x-data-grid";
import { exportToCSV, exportToExcel, type ExportColumn } from "@/utils/export";
import { useAuth } from "@/hooks/useAuth";
import { isZonalHotelReviewerRole, isQcReviewerRole } from "@/constants/roles";
import { cn } from "@/lib/utils";
import { ReportCustomDateFields } from "@/features/reports/components/ReportCustomDateFields";
import {
  ReportAppliedFilters,
  ReportAppliedRange,
  ReportFilterActions,
  ReportFilterButton,
  ReportRefreshButton,
} from "@/features/reports/components/ReportFilterDrawer";
import {
  isoToReportDateText,
  parseOptionalReportDate,
} from "@/features/reports/components/reportUiHelpers";
import {
  HotelReviewBadge,
  getRemarkTone,
  hotelReviewTableGridSx,
} from "../components/hotelReviewTableUi";

type HotelReviewFetchMode = "super_admin" | "qc" | "zonal";
type ReviewBucket = "all" | "pending" | "approved" | "rejected";
type ReviewFilters = {
  city: string;
  hotelName: string;
  hotelCode: string;
  submittedBy: string;
  submittedAt: string;
};
const REVIEW_CONTEXT_KEY = "hotel-review-context";
const DEFAULT_FILTERS: ReviewFilters = {
  city: "",
  hotelName: "",
  hotelCode: "",
  submittedBy: "",
  submittedAt: "",
};

const REVIEW_TABS: {
  value: ReviewBucket;
  label: string;
  icon: typeof Clock;
}[] = [
  { value: "all", label: "All", icon: LayoutGrid },
  { value: "pending", label: "Pending", icon: Clock },
  { value: "approved", label: "Approved", icon: CheckCircle2 },
  { value: "rejected", label: "Rejected", icon: XCircle },
];

const REVIEW_TAB_ACTIVE: Record<ReviewBucket, string> = {
  all: "bg-[#2f3d95] text-white",
  pending: "bg-amber-500 text-white",
  approved: "bg-emerald-600 text-white",
  rejected: "bg-rose-600 text-white",
};

const REVIEW_STATUS_BADGE: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800 ring-amber-200",
  APPROVED: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  REJECTED: "bg-rose-100 text-rose-800 ring-rose-200",
};

function getHotelReviewFetchMode(
  roles: string[] | undefined,
): HotelReviewFetchMode {
  if (isZonalHotelReviewerRole(roles)) return "zonal";
  if (isQcReviewerRole(roles)) return "qc";
  return "super_admin";
}

export default function HotelReviewListPage() {
  const [activeTab, setActiveTab] = useState<ReviewBucket>("pending");
  const [allHotels, setAllHotels] = useState<HotelReviewItem[]>([]);
  const [pendingHotels, setPendingHotels] = useState<HotelReviewItem[]>([]);
  const [approvedHotels, setApprovedHotels] = useState<ApprovedHotelItem[]>([]);
  const [rejectedHotels, setRejectedHotels] = useState<RejectedHotelItem[]>([]);
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({
    page: 0,
    pageSize: 20,
  });
  const [totalRows, setTotalRows] = useState({
    all: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  });
  /** Server page total for the active tab table (may differ from chip sum on All). */
  const [activeTotalElements, setActiveTotalElements] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [remarkModalData, setRemarkModalData] = useState<{
    hotelName: string;
    remarks: ReviewRemark[];
  } | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftFilters, setDraftFilters] =
    useState<ReviewFilters>(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] =
    useState<ReviewFilters>(DEFAULT_FILTERS);
  const navigate = useNavigate();
  const { user } = useAuth();
  const fetchMode = getHotelReviewFetchMode(user?.roles);
  const useReviewerReadOnlyView = fetchMode === "qc" || fetchMode === "zonal";

  const persistReviewContext = (tab: ReviewBucket, hotelId?: string) => {
    if (typeof window === "undefined") return;
    sessionStorage.setItem(
      REVIEW_CONTEXT_KEY,
      JSON.stringify({ tab, hotelId: hotelId || null, updatedAt: Date.now() }),
    );
  };

  useEffect(() => {
    persistReviewContext(activeTab as ReviewBucket);
  }, [activeTab]);

  useEffect(() => {
    const fetchHotelsByTab = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const params = {
          page: paginationModel.page,
          size: paginationModel.pageSize,
          ...(appliedFilters.city ? { city: appliedFilters.city } : {}),
          ...(appliedFilters.hotelName
            ? { hotelName: appliedFilters.hotelName }
            : {}),
          ...(appliedFilters.hotelCode
            ? { hotelCode: appliedFilters.hotelCode }
            : {}),
          ...(appliedFilters.submittedBy
            ? { submittedBy: appliedFilters.submittedBy }
            : {}),
          ...(appliedFilters.submittedAt
            ? { submittedAt: appliedFilters.submittedAt }
            : {}),
        };
        const applyStatusSummary = (
          summary?: {
            pending?: number;
            approved?: number;
            rejected?: number;
            total?: number;
          },
          fallbackTotal?: number,
        ) => {
          if (summary) {
            setTotalRows({
              all: summary.total ?? 0,
              pending: summary.pending ?? 0,
              approved: summary.approved ?? 0,
              rejected: summary.rejected ?? 0,
            });
            return;
          }
          setTotalRows((prev) => ({
            ...prev,
            [activeTab]: fallbackTotal || 0,
          }));
        };

        if (activeTab === "all") {
          const response =
            fetchMode === "zonal"
              ? await adminService.getZonalAllHotelsPaginated(params)
              : fetchMode === "qc"
                ? await adminService.getQcAllHotelsPaginated(params)
                : await adminService.getAllHotelsForReviewPaginated(params);
          setAllHotels(response.content || []);
          setActiveTotalElements(response.totalElements || 0);
          applyStatusSummary(response.statusSummary, response.totalElements);
        } else if (activeTab === "pending") {
          const response =
            fetchMode === "zonal"
              ? await adminService.getZonalPendingHotelsPaginated(params)
              : fetchMode === "qc"
                ? await adminService.getQcPendingHotelsPaginated(params)
                : await adminService.getHotelsForReviewPaginated(params);
          setPendingHotels(response.content || []);
          setActiveTotalElements(response.totalElements || 0);
          applyStatusSummary(response.statusSummary, response.totalElements);
        } else if (activeTab === "approved") {
          const response =
            fetchMode === "zonal"
              ? await adminService.getZonalApprovedHotelsPaginated(params)
              : fetchMode === "qc"
                ? await adminService.getQcApprovedHotelsPaginated(params)
                : await adminService.getApprovedHotelsPaginated(params);
          setApprovedHotels(response.content || []);
          setActiveTotalElements(response.totalElements || 0);
          applyStatusSummary(response.statusSummary, response.totalElements);
        } else {
          const response =
            fetchMode === "zonal"
              ? await adminService.getZonalRejectedHotelsPaginated(params)
              : fetchMode === "qc"
                ? await adminService.getQcRejectedHotelsPaginated(params)
                : await adminService.getRejectedHotelsPaginated(params);
          setRejectedHotels(response.content || []);
          setActiveTotalElements(response.totalElements || 0);
          applyStatusSummary(response.statusSummary, response.totalElements);
        }
      } catch (err) {
        setError("Failed to load hotels");
        console.error("Error fetching hotels:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchHotelsByTab();
  }, [
    fetchMode,
    activeTab,
    paginationModel.page,
    paginationModel.pageSize,
    appliedFilters,
    refreshNonce,
  ]);

  const formatDate = (dateString?: string | null) => {
    if (!dateString) return "—";
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return dateString;
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const yyyy = String(date.getFullYear());
    return `${dd}/${mm}/${yyyy}`;
  };

  const getLatestReviewRemark = (
    row: HotelReviewItem | ApprovedHotelItem | RejectedHotelItem,
  ) => {
    const remarks = row.qcRemarks ?? [];
    if (!remarks.length) return null;
    return remarks.reduce((latest, current) =>
      new Date(current.remarkedAt).getTime() >
      new Date(latest.remarkedAt).getTime()
        ? current
        : latest,
    );
  };
  const truncateRemark = (remark: string, max = 52) =>
    remark.length > max ? `${remark.slice(0, max)}...` : remark;

  const [submittedDateError, setSubmittedDateError] = useState("");

  const applyFilters = () => {
    const submittedAtIso = parseOptionalReportDate(draftFilters.submittedAt);
    if (draftFilters.submittedAt.trim() && !submittedAtIso) {
      setSubmittedDateError("Enter submitted date as dd/mm/yyyy");
      return;
    }
    setSubmittedDateError("");
    setAppliedFilters({
      city: draftFilters.city.trim(),
      hotelName: draftFilters.hotelName.trim(),
      hotelCode: draftFilters.hotelCode.trim(),
      submittedBy: draftFilters.submittedBy.trim(),
      submittedAt: submittedAtIso || "",
    });
    setPaginationModel((prev) => ({ ...prev, page: 0 }));
    setFilterOpen(false);
  };

  const resetFilters = () => {
    setSubmittedDateError("");
    setDraftFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
    setPaginationModel((prev) => ({ ...prev, page: 0 }));
    setFilterOpen(false);
  };

  const activeFilterCount = [
    appliedFilters.city,
    appliedFilters.hotelName,
    appliedFilters.hotelCode,
    appliedFilters.submittedBy,
    appliedFilters.submittedAt,
  ].filter(Boolean).length;
  const hasActiveFilters = activeFilterCount > 0;

  const appliedFilterItems = [
    appliedFilters.city.trim()
      ? { label: "City", value: appliedFilters.city.trim() }
      : null,
    appliedFilters.hotelName.trim()
      ? { label: "Hotel name", value: appliedFilters.hotelName.trim() }
      : null,
    appliedFilters.hotelCode.trim()
      ? { label: "Hotel code", value: appliedFilters.hotelCode.trim() }
      : null,
    appliedFilters.submittedBy.trim()
      ? { label: "Submitted by", value: appliedFilters.submittedBy.trim() }
      : null,
  ];

  const getCurrentHotels = () => {
    switch (activeTab) {
      case "all":
        return allHotels;
      case "pending":
        return pendingHotels;
      case "approved":
        return approvedHotels;
      case "rejected":
        return rejectedHotels;
      default:
        return [];
    }
  };

  const getCurrentTotalRows = () => activeTotalElements;

  const resolveReviewTabForRow = (
    row: HotelReviewItem | ApprovedHotelItem | RejectedHotelItem,
  ): Exclude<ReviewBucket, "all"> => {
    const status = String(row.reviewStatus || "").toUpperCase();
    if (status === "APPROVED") return "approved";
    if (status === "REJECTED") return "rejected";
    if (status === "PENDING") return "pending";
    return activeTab === "all" ? "pending" : activeTab;
  };

  const handleExportCSV = () => {
    const hotels = getCurrentHotels();
    const exportColumns: ExportColumn[] = [
      { field: "hotelName", headerName: "Hotel Name" },
      { field: "hotelCity", headerName: "Hotel City" },
      { field: "hotelCode", headerName: "Hotel Code" },
      { field: "requestedBy", headerName: "Submitted By" },
      {
        field: "submittedAt",
        headerName: "Submitted At",
        valueGetter: (row) => formatDate(row.submittedAt),
      },
      {
        field: "latestRemark",
        headerName: "QC/Zonal Remark",
        valueGetter: (row) => getLatestReviewRemark(row)?.remark || "",
      },
    ];
    exportToCSV(
      hotels,
      exportColumns,
      `hotel-review-${activeTab}-${new Date().toISOString().split("T")[0]}`,
    );
  };

  const handleExportExcel = () => {
    const hotels = getCurrentHotels();
    const exportColumns: ExportColumn[] = [
      { field: "hotelName", headerName: "Hotel Name" },
      { field: "hotelCity", headerName: "Hotel City" },
      { field: "hotelCode", headerName: "Hotel Code" },
      { field: "requestedBy", headerName: "Submitted By" },
      {
        field: "submittedAt",
        headerName: "Submitted At",
        valueGetter: (row) => formatDate(row.submittedAt),
      },
      {
        field: "latestRemark",
        headerName: "QC/Zonal Remark",
        valueGetter: (row) => getLatestReviewRemark(row)?.remark || "",
      },
    ];
    exportToExcel(
      hotels,
      exportColumns,
      `hotel-review-${activeTab}-${new Date().toISOString().split("T")[0]}`,
    );
  };

  const columns: GridColDef[] = [
    {
      field: "hotelName",
      headerName: "Hotel Name",
      flex: 1.5,
      minWidth: 180,
      renderCell: (params) => (
        <span className="truncate text-sm font-semibold leading-tight text-slate-900">
          {params.value}
        </span>
      ),
    },
    ...(activeTab === "all"
      ? [
          {
            field: "reviewStatus",
            headerName: "Status",
            width: 120,
            minWidth: 110,
            sortable: false,
            renderCell: (params) => {
              const status = String(params.value || "PENDING").toUpperCase();
              return (
                <HotelReviewBadge
                  className={
                    REVIEW_STATUS_BADGE[status] ||
                    "bg-slate-100 text-slate-700 ring-slate-200"
                  }
                >
                  {status}
                </HotelReviewBadge>
              );
            },
          } satisfies GridColDef,
        ]
      : []),
    {
      field: "hotelCity",
      headerName: "Hotel City",
      flex: 0.9,
      minWidth: 130,
      renderCell: (params) =>
        params.value ? (
          <HotelReviewBadge className="bg-violet-50 text-violet-700 ring-violet-200">
            {params.value}
          </HotelReviewBadge>
        ) : (
          <span className="text-sm text-slate-400">—</span>
        ),
    },
    {
      field: "hotelCode",
      headerName: "Hotel Code",
      flex: 0.8,
      minWidth: 140,
      renderCell: (params) => (
        <HotelReviewBadge className="bg-indigo-50 font-mono text-indigo-700 ring-indigo-200">
          {params.value}
        </HotelReviewBadge>
      ),
    },
    {
      field: "requestedBy",
      headerName: "Submitted By",
      flex: 1,
      minWidth: 180,
      renderCell: (params) => (
        <HotelReviewBadge
          className="bg-slate-50 font-normal text-slate-600 ring-slate-200"
          title={params.value}
        >
          {params.value}
        </HotelReviewBadge>
      ),
    },
    {
      field: "submittedAt",
      headerName: "Submitted At",
      width: 130,
      minWidth: 120,
      renderCell: (params) => (
        <span className="whitespace-nowrap text-sm font-medium text-slate-600">
          {formatDate(params.value)}
        </span>
      ),
    },
    {
      field: "qcRemarks",
      headerName: "QC/Zonal Remark",
      flex: 1.3,
      minWidth: 220,
      sortable: false,
      valueGetter: (_value, row) => getLatestReviewRemark(row)?.remark ?? "",
      renderCell: (params) => {
        const latest = getLatestReviewRemark(params.row);
        if (!latest) {
          return <span className="text-sm text-slate-400">—</span>;
        }
        const allRemarks = params.row.qcRemarks ?? [];
        const extraCount = Math.max(0, allRemarks.length - 1);
        const sortedRemarks = [...allRemarks].sort(
          (a, b) =>
            new Date(b.remarkedAt).getTime() - new Date(a.remarkedAt).getTime(),
        );
        const openRemarksModal = (e: MouseEvent) => {
          e.stopPropagation();
          setRemarkModalData({
            hotelName: String(params.row.hotelName || "Hotel"),
            remarks: sortedRemarks,
          });
        };
        const tone = getRemarkTone(latest);
        return (
          <div className="flex min-w-0 max-w-full flex-col py-0.5 leading-tight">
            <div className="flex min-w-0 items-center gap-1.5">
              <button
                type="button"
                onClick={openRemarksModal}
                className="group min-w-0 text-left"
                title={latest.remark}
              >
                <span
                  className={cn(
                    "inline-flex h-auto max-w-full min-w-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold leading-tight ring-1 transition-opacity group-hover:opacity-80",
                    tone.className,
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full",
                      tone.dotClass,
                    )}
                  />
                  <span className="truncate">
                    {truncateRemark(latest.remark, 48)}
                  </span>
                </span>
              </button>
              {extraCount > 0 ? (
                <button
                  type="button"
                  onClick={openRemarksModal}
                  className="shrink-0 rounded-md border border-[#2f3d95]/20 bg-[#eef2ff] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#2f3d95] transition-colors hover:border-[#2f3d95]/40 hover:bg-[#2f3d95] hover:text-white"
                  aria-label={`View ${extraCount} more remark${extraCount === 1 ? "" : "s"}`}
                  title={`View all ${allRemarks.length} remarks`}
                >
                  +{extraCount}
                </button>
              ) : null}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {formatDate(latest.remarkedAt)}
            </p>
          </div>
        );
      },
    },
    {
      field: "actions",
      headerName: "",
      width: 88,
      minWidth: 88,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      align: "right",
      headerAlign: "right",
      renderCell: (params) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const reviewTab = resolveReviewTabForRow(params.row);
            persistReviewContext(reviewTab, String(params.row.hotelId));
            const q = new URLSearchParams({
              draftId: String(params.row.hotelId),
              reviewTab,
            });
            if (useReviewerReadOnlyView) q.set("readOnly", "true");
            navigate(`${ROUTES.PROPERTIES.CREATE}?${q.toString()}`, {
              state: { reviewTab },
            });
          }}
          className="rounded-lg border border-[#2f3d95]/25 bg-[#eef2ff] px-3 py-1 text-xs font-semibold text-[#2f3d95] transition-colors hover:border-[#2f3d95] hover:bg-[#2f3d95] hover:text-white"
        >
          View
        </button>
      ),
    },
  ];

  const emptyMessages: Record<
    ReviewBucket,
    { title: string; description: string }
  > = {
    all: {
      title: "No hotels in review",
      description: "No hotel review requests found",
    },
    pending: {
      title: "No hotels pending review",
      description: "All hotel requests have been processed",
    },
    approved: {
      title: "No approved hotels",
      description: "No hotels have been approved yet",
    },
    rejected: {
      title: "No rejected hotels",
      description: "No hotels have been rejected yet",
    },
  };

  const renderPanel = (
    hotels: (HotelReviewItem | ApprovedHotelItem | RejectedHotelItem)[],
  ) => {
    const message = emptyMessages[activeTab as ReviewBucket];

    const totalRows = getCurrentTotalRows();
    const totalPages = Math.max(
      1,
      Math.ceil(totalRows / paginationModel.pageSize) || 1,
    );

    if (isLoading) {
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-4 shadow-sm">
          <Loader2 className="mb-3 h-9 w-9 animate-spin text-[#2f3d95]" />
          <p className="text-sm font-medium text-slate-600">Loading hotels...</p>
        </div>
      );
    }

    if (error) {
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 px-4 text-center">
          <AlertCircle className="mb-3 h-10 w-10 text-red-400" />
          <p className="mb-3 text-sm font-medium text-red-600">{error}</p>
          <Button
            onClick={() => window.location.reload()}
            variant="primary"
            className="text-sm"
          >
            Retry
          </Button>
        </div>
      );
    }

    if (hotels.length === 0) {
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-4 text-center shadow-sm">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100">
            <Building2 className="h-8 w-8 text-slate-400" />
          </div>
          <h3 className="mb-1 text-lg font-semibold text-slate-900">
            {hasActiveFilters ? "No hotels match your filters" : message.title}
          </h3>
          <p className="max-w-sm text-sm text-slate-500">
            {hasActiveFilters
              ? "Try a different hotel name, code, or city."
              : message.description}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <X className="h-4 w-4" />
              Clear filters
            </button>
          ) : null}
        </div>
      );
    }

    return (
      <DataTable
        subtitle={
          <>
            <span className="font-medium text-slate-600">
              {formatListCount(totalRows, "hotel")}
            </span>
            <span className="text-slate-400">
              {hasActiveFilters ? " · filtered" : ""} · Page{" "}
              {paginationModel.page + 1} of {totalPages}
            </span>
          </>
        }
        rows={hotels}
        columns={columns}
        getRowId={(row) => row.hotelId}
        paginationMode="server"
        paginationModel={paginationModel}
        onPaginationModelChange={setPaginationModel}
        rowCount={totalRows}
        disableRowSelectionOnClick
        showToolbar
        showExport={false}
        fillContainer
        dense
        rowHeight={52}
        exportFileName={`hotel-review-${activeTab}-${new Date().toISOString().split("T")[0]}`}
        sx={hotelReviewTableGridSx}
        className="min-h-0"
        localeText={{
          noRowsLabel: hasActiveFilters
            ? "No hotels match your filters"
            : message.title,
        }}
      />
    );
  };

  const currentHotels = getCurrentHotels();

  return (
    <div className="flex h-[calc(100vh-4rem)] min-h-0 flex-col overflow-hidden bg-slate-50">
      <div className="mx-auto flex h-full w-full max-w-350 min-h-0 flex-1 flex-col gap-3 px-3 py-4 sm:px-5">
        <Tabs
          value={activeTab}
          onValueChange={(nextTab) => {
            persistReviewContext(nextTab as ReviewBucket);
            setActiveTab(nextTab as ReviewBucket);
            setPaginationModel((prev) => ({ ...prev, page: 0 }));
          }}
          className="flex min-h-0 flex-1 flex-col gap-3"
        >
          <div className="shrink-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div className="flex flex-wrap items-center gap-1">
                {REVIEW_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => {
                        persistReviewContext(tab.value);
                        setActiveTab(tab.value);
                        setPaginationModel((prev) => ({ ...prev, page: 0 }));
                      }}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold transition",
                        isActive
                          ? REVIEW_TAB_ACTIVE[tab.value]
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" strokeWidth={2.25} />
                      {tab.label}
                      <span
                        className={cn(
                          "rounded-full px-1.5 text-[10px] font-bold",
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-white text-slate-500",
                        )}
                      >
                        {totalRows[tab.value]}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ReportAppliedRange
                  from={appliedFilters.submittedAt || null}
                />
                <ReportFilterButton
                  onClick={() => {
                    setSubmittedDateError("");
                    setDraftFilters({
                      ...appliedFilters,
                      submittedAt: isoToReportDateText(appliedFilters.submittedAt),
                    });
                    setFilterOpen(true);
                  }}
                  activeCount={activeFilterCount}
                  open={filterOpen}
                />
                <ExportButton
                  iconOnly
                  onExportCSV={handleExportCSV}
                  onExportExcel={handleExportExcel}
                  disabled={isLoading || currentHotels.length === 0}
                />
                <ReportRefreshButton
                  onClick={() => setRefreshNonce((n) => n + 1)}
                  loading={isLoading}
                />
              </div>
            </div>
            <div className="border-t border-slate-100 px-4 py-2">
              <ReportAppliedFilters items={appliedFilterItems} />
            </div>
          </div>

          <TabsContent
            value="all"
            className="mt-0 flex min-h-0 flex-1 flex-col"
          >
            {renderPanel(allHotels)}
          </TabsContent>

          <TabsContent
            value="pending"
            className="mt-0 flex min-h-0 flex-1 flex-col"
          >
            {renderPanel(pendingHotels)}
          </TabsContent>

          <TabsContent
            value="approved"
            className="mt-0 flex min-h-0 flex-1 flex-col"
          >
            {renderPanel(approvedHotels)}
          </TabsContent>

          <TabsContent
            value="rejected"
            className="mt-0 flex min-h-0 flex-1 flex-col"
          >
            {renderPanel(rejectedHotels)}
          </TabsContent>
        </Tabs>

        {filterOpen ? (
          <div className="fixed inset-0 z-50 flex">
            <button
              type="button"
              aria-label="Close filters"
              className="absolute inset-0 bg-slate-900/40"
              onClick={() => setFilterOpen(false)}
            />
            <aside className="relative ml-auto flex h-full w-full max-w-sm flex-col bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Filters
                </h2>
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    City
                  </label>
                  <input
                    type="search"
                    value={draftFilters.city}
                    onChange={(event) =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        city: event.target.value,
                      }))
                    }
                    placeholder="Goa"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Hotel name
                  </label>
                  <input
                    type="search"
                    value={draftFilters.hotelName}
                    onChange={(event) =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        hotelName: event.target.value,
                      }))
                    }
                    placeholder="Taj"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Hotel code
                  </label>
                  <input
                    type="search"
                    value={draftFilters.hotelCode}
                    onChange={(event) =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        hotelCode: event.target.value,
                      }))
                    }
                    placeholder="HTL"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Submitted by
                  </label>
                  <input
                    type="search"
                    value={draftFilters.submittedBy}
                    onChange={(event) =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        submittedBy: event.target.value,
                      }))
                    }
                    placeholder="owner@"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <ReportCustomDateFields
                    singleDate
                    singleLabel="Submitted date"
                    fromText={draftFilters.submittedAt}
                    onFromTextChange={(value) => {
                      setSubmittedDateError("");
                      setDraftFilters((prev) => ({
                        ...prev,
                        submittedAt: value,
                      }));
                    }}
                  />
                  {submittedDateError ? (
                    <p className="mt-1 text-xs text-rose-600">
                      {submittedDateError}
                    </p>
                  ) : null}
                </div>
              </div>
              <ReportFilterActions
                onReset={resetFilters}
                onApply={applyFilters}
              />
            </aside>
          </div>
        ) : null}

        {remarkModalData && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
            onClick={() => setRemarkModalData(null)}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl m-4 max-h-[85vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-6 py-4 border-b bg-linear-to-r from-gray-50 to-blue-50/60">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">
                    Review Remarks
                  </h2>
                  <p className="text-sm text-gray-600">
                    {remarkModalData.hotelName}
                  </p>
                  <p className="mt-1 inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                    {remarkModalData.remarks.length} remark
                    {remarkModalData.remarks.length !== 1 ? "s" : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRemarkModalData(null)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                  aria-label="Close remarks"
                >
                  <X className="w-5 h-5 text-gray-600" />
                </button>
              </div>

              <div
                className="p-6 max-h-[62vh] overflow-y-scroll space-y-3"
                style={{ scrollbarGutter: "stable" }}
              >
                {remarkModalData.remarks.length === 0 ? (
                  <p className="text-sm text-gray-500">No remarks found.</p>
                ) : (
                  remarkModalData.remarks.map((item, idx) => (
                    <div
                      key={`${item.remarkedAt}-${idx}`}
                      className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs"
                    >
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        {item.reviewerSource && (
                          <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                            {item.reviewerSource}
                          </span>
                        )}
                        {item.reviewAction && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              item.reviewAction.includes("APPROVED")
                                ? "bg-emerald-100 text-emerald-700"
                                : item.reviewAction.includes("REJECT")
                                  ? "bg-red-100 text-red-700"
                                  : "bg-gray-100 text-gray-700"
                            }`}
                          >
                            {item.reviewAction}
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-gray-900 whitespace-pre-wrap wrap-break-word leading-relaxed">
                        {item.remark}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                        <p>
                          <span className="font-medium text-gray-700">At:</span>{" "}
                          {formatDate(item.remarkedAt)}
                        </p>
                        <p className="break-all">
                          <span className="font-medium text-gray-700">
                            Acted By:
                          </span>{" "}
                          {item.actedBy || "-"}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
