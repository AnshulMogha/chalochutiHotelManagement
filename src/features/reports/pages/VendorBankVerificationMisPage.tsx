import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate } from "react-router";
import type {
  GridColDef,
  GridColumnVisibilityModel,
} from "@mui/x-data-grid";
import useMediaQuery from "@mui/material/useMediaQuery";
import {
  Building2,
  Bus,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  ShieldAlert,
  Users,
  XCircle,
} from "lucide-react";
import { DataTable, ExportButton, formatListCount } from "@/components/ui";
import { Toast, useToast } from "@/components/ui/Toast";
import { ROUTES } from "@/constants";
import { useAuth } from "@/hooks/useAuth";
import {
  canViewVendorBankVerificationMis,
} from "@/constants/roles";
import {
  ReportAppliedFilters,
  ReportFilterActions,
  ReportFilterButton,
  ReportRefreshButton,
} from "@/features/reports/components/ReportFilterDrawer";
import { extractErrorMessage } from "@/features/reports/components/ReportJsonPanel";
import {
  exportStatusLabel,
  formatStatusLabel,
  ReportPageHeader,
  SummaryCard,
} from "@/features/reports/components/reportUiHelpers";
import { VendorBeneficiaryStatusPill } from "@/features/reports/components/vendorBeneficiaryUi";
import { vendorBankChangeService } from "@/features/reports/services/vendorBankChangeService";
import type {
  BeneficiaryRegistrationStatus,
  InternalBankVerificationStatus,
  VendorBankChangeMisSummary,
  VendorBankChangeRequestStatus,
  VendorBankChangeVendorTypeFilter,
  VendorBankVerificationMisRow,
} from "@/features/reports/services/vendorBankChangeTypes";
import type {
  ExportJobStatus,
  ReportExportFormat,
} from "@/features/reports/services/reportExportService";

const PAGE_SIZE = 20;

const VENDOR_TYPE_OPTIONS: {
  value: VendorBankChangeVendorTypeFilter;
  label: string;
}[] = [
  { value: "ALL", label: "All vendors" },
  { value: "HOTEL", label: "Hotel" },
  { value: "TRANSPORT", label: "Transport" },
];

const INTERNAL_STATUS_OPTIONS: InternalBankVerificationStatus[] = [
  "PENDING",
  "VERIFIED",
  "REJECTED",
];

type FilterDraft = {
  vendorType: VendorBankChangeVendorTypeFilter;
  internalBankVerificationStatus: InternalBankVerificationStatus | "";
  changeRequestStatus: VendorBankChangeRequestStatus | "";
  beneficiaryStatus: BeneficiaryRegistrationStatus | "";
  search: string;
};

const DEFAULT_FILTERS: FilterDraft = {
  vendorType: "ALL",
  internalBankVerificationStatus: "",
  changeRequestStatus: "",
  beneficiaryStatus: "",
  search: "",
};

function StatusPill({ value }: { value?: string | null }) {
  return <VendorBeneficiaryStatusPill value={value} />;
}

export default function VendorBankVerificationMisPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const canView = canViewVendorBankVerificationMis(user?.roles);
  const { toast, showToast, hideToast } = useToast();
  const isSmUp = useMediaQuery("(min-width:640px)");
  const isMdUp = useMediaQuery("(min-width:768px)");

  const [applied, setApplied] = useState<FilterDraft>(DEFAULT_FILTERS);
  const [draft, setDraft] = useState<FilterDraft>(DEFAULT_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<VendorBankVerificationMisRow[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [summary, setSummary] = useState<VendorBankChangeMisSummary>({
    totalVendorAccounts: 0,
    pendingApproval: 0,
    approved: 0,
    rejected: 0,
    changeRequestPending: 0,
    reVerificationRequired: 0,
    sbiRegistrationPending: 0,
    sbiVerified: 0,
    total: 0,
  });
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<ExportJobStatus | null>(null);
  const activeFilterCount = useMemo(
    () =>
      (applied.vendorType !== "ALL" ? 1 : 0) +
      (applied.internalBankVerificationStatus ? 1 : 0) +
      (applied.changeRequestStatus ? 1 : 0) +
      (applied.beneficiaryStatus ? 1 : 0) +
      (applied.search.trim() ? 1 : 0),
    [applied],
  );

  const appliedFilterItems = [
    {
      label: "Vendor type",
      value:
        VENDOR_TYPE_OPTIONS.find((opt) => opt.value === applied.vendorType)
          ?.label ?? "All vendors",
    },
    {
      label: "Internal bank verification",
      value: applied.internalBankVerificationStatus
        ? formatStatusLabel(applied.internalBankVerificationStatus)
        : "All",
    },
    applied.changeRequestStatus
      ? {
          label: "Change request",
          value: formatStatusLabel(applied.changeRequestStatus),
        }
      : null,
    applied.beneficiaryStatus
      ? {
          label: "Beneficiary status",
          value: formatStatusLabel(applied.beneficiaryStatus),
        }
      : null,
    applied.search.trim()
      ? { label: "Search", value: applied.search.trim() }
      : null,
  ];

  const notifyCopied = useCallback(
    (label: string) => showToast(`${label} copied`, "success"),
    [showToast],
  );

  const load = useCallback(async () => {
    if (!canView) return;
    setLoading(true);
    try {
      const response = await vendorBankChangeService.getDashboard({
        page,
        size: PAGE_SIZE,
        vendorType: applied.vendorType,
        internalBankVerificationStatus:
          applied.changeRequestStatus || applied.beneficiaryStatus
            ? undefined
            : applied.internalBankVerificationStatus || undefined,
        changeRequestStatus: applied.changeRequestStatus || undefined,
        beneficiaryStatus: applied.beneficiaryStatus || undefined,
        search: applied.search.trim() || undefined,
        sort: "updatedAt",
        sortDir: "desc",
      });
      setRows(response.items);
      setSummary(response.summary);
      setTotalPages(response.totalPages);
      setTotalElements(response.totalElements);
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [applied, canView, page, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const openFilterDrawer = () => {
    setDraft(applied);
    setFilterOpen(true);
  };

  const applyFilters = () => {
    setApplied(draft);
    setPage(0);
    setFilterOpen(false);
  };

  const resetFilters = () => {
    setDraft(DEFAULT_FILTERS);
    setApplied(DEFAULT_FILTERS);
    setPage(0);
    setFilterOpen(false);
  };

  const handleExport = async (format: ReportExportFormat) => {
    setExporting(true);
    setExportStatus("QUEUED");
    try {
      await vendorBankChangeService.exportDashboard(
        {
          vendorType: applied.vendorType,
          internalBankVerificationStatus:
            applied.changeRequestStatus || applied.beneficiaryStatus
              ? undefined
              : applied.internalBankVerificationStatus || undefined,
          changeRequestStatus: applied.changeRequestStatus || undefined,
          beneficiaryStatus: applied.beneficiaryStatus || undefined,
          search: applied.search.trim() || undefined,
          sort: "updatedAt",
          sortDir: "desc",
        },
        format,
        setExportStatus,
      );
      showToast("Vendor bank verification export downloaded", "success");
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setExporting(false);
      setExportStatus(null);
    }
  };

  const applyStatusKpi = (status: InternalBankVerificationStatus | "") => {
    setApplied((prev) => ({
      ...prev,
      internalBankVerificationStatus: status,
      changeRequestStatus: "",
      beneficiaryStatus: "",
    }));
    setDraft((prev) => ({
      ...prev,
      internalBankVerificationStatus: status,
      changeRequestStatus: "",
      beneficiaryStatus: "",
    }));
    setPage(0);
  };

  const applyChangeRequestKpi = (
    status: VendorBankChangeRequestStatus | "",
  ) => {
    setApplied((prev) => ({
      ...prev,
      changeRequestStatus: status,
      internalBankVerificationStatus: "",
      beneficiaryStatus: "",
    }));
    setDraft((prev) => ({
      ...prev,
      changeRequestStatus: status,
      internalBankVerificationStatus: "",
      beneficiaryStatus: "",
    }));
    setPage(0);
  };

  const applyBeneficiaryStatusKpi = (
    status: BeneficiaryRegistrationStatus | "",
  ) => {
    setApplied((prev) => ({
      ...prev,
      beneficiaryStatus: status,
      internalBankVerificationStatus: "",
      changeRequestStatus: "",
    }));
    setDraft((prev) => ({
      ...prev,
      beneficiaryStatus: status,
      internalBankVerificationStatus: "",
      changeRequestStatus: "",
    }));
    setPage(0);
  };

  const openDetail = useCallback(
    (row: VendorBankVerificationMisRow) => {
      navigate(
        ROUTES.REPORTS.VENDOR_BANK_VERIFICATION_DETAIL(row.beneficiaryId),
      );
    },
    [navigate],
  );

  const columns = useMemo<GridColDef<VendorBankVerificationMisRow>[]>(
    () => [
      {
        field: "vendorName",
        headerName: "Vendor",
        minWidth: 160,
        flex: 1,
        renderCell: ({ row }) => (
          <p
            className="truncate text-[13px] font-medium text-slate-800"
            title={row.vendorName || undefined}
          >
            {row.vendorName || "—"}
          </p>
        ),
      },
      {
        field: "vendorType",
        headerName: "Type",
        width: 108,
        renderCell: ({ row }) => (
          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-slate-700">
            {row.vendorType === "TRANSPORT" ? (
              <Bus className="h-3.5 w-3.5 text-sky-600" />
            ) : (
              <Building2 className="h-3.5 w-3.5 text-indigo-600" />
            )}
            {formatStatusLabel(row.vendorType)}
          </span>
        ),
      },
      {
        field: "contact",
        headerName: "Contact",
        minWidth: 220,
        flex: 1.2,
        renderCell: ({ row }) => (
          <div className="w-full min-w-0 space-y-1 py-1 pr-1">
            <div className="flex min-w-0 items-center gap-1">
              <Phone className="h-3 w-3 shrink-0 text-slate-400" />
              <span
                className="min-w-0 flex-1 truncate text-[12px] text-slate-700"
                title={row.contactMobile || undefined}
              >
                {row.contactMobile || "—"}
              </span>
            </div>
            {isSmUp ? (
              <div className="flex min-w-0 items-center gap-1">
                <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                <span
                  className="min-w-0 flex-1 truncate text-[12px] text-slate-700"
                  title={row.contactEmail || undefined}
                >
                  {row.contactEmail || "—"}
                </span>
              </div>
            ) : null}
          </div>
        ),
      },
      {
        field: "bankName",
        headerName: "Bank",
        minWidth: 140,
        flex: 0.9,
        renderCell: ({ row }) => (
          <div className="min-w-0 py-1">
            <p
              className="truncate text-[13px] text-slate-800"
              title={row.bankName || undefined}
            >
              {row.bankName || "—"}
            </p>
            {isMdUp ? (
              <p
                className="truncate font-mono text-[11px] text-slate-500"
                title={row.ifscCode || undefined}
              >
                {row.ifscCode || "—"}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        field: "maskedAccountNumber",
        headerName: "Account",
        minWidth: 120,
        flex: 0.7,
        renderCell: ({ row }) => (
          <span className="font-mono text-[12px] text-slate-800">
            {row.maskedAccountNumber || "—"}
          </span>
        ),
      },
      {
        field: "internalBankVerificationStatus",
        headerName: "Bank status",
        minWidth: 130,
        flex: 0.8,
        renderCell: ({ row }) => (
          <StatusPill value={row.internalBankVerificationStatus} />
        ),
      },
      {
        field: "beneficiaryStatus",
        headerName: "Beneficiary Status",
        minWidth: 140,
        flex: 0.8,
        renderCell: ({ row }) => <StatusPill value={row.beneficiaryStatus} />,
      },
      {
        field: "changeRequest",
        headerName: "Change req.",
        minWidth: 130,
        flex: 0.7,
        renderCell: ({ row }) =>
          row.hasPendingChangeRequest ? (
            <StatusPill value="PENDING_APPROVAL" />
          ) : (
            <span className="text-[12px] text-slate-400">—</span>
          ),
      },
      {
        field: "actions",
        headerName: "",
        width: 92,
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        align: "center",
        headerAlign: "center",
        renderCell: ({ row }) => (
          <button
            type="button"
            onClick={() => void openDetail(row)}
            title="View bank verification details"
            aria-label={`View details for ${row.vendorName || row.vendorId}`}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 text-[11px] font-semibold text-[#2f3d95] transition hover:border-indigo-300 hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f3d95]/40"
          >
            <Eye className="h-3.5 w-3.5 shrink-0" />
            View
          </button>
        ),
      },
    ],
    [isMdUp, isSmUp, openDetail],
  );

  const columnVisibilityModel = useMemo<GridColumnVisibilityModel>(
    () => ({
      bankName: isSmUp,
      changeRequest: isMdUp,
      beneficiaryStatus: isMdUp,
    }),
    [isMdUp, isSmUp],
  );

  if (!canView) {
    return (
      <div className="p-6 text-sm text-slate-600">
        You do not have access to Vendor Bank Verification MIS.
      </div>
    );
  }

  return (
    <>
      <div className="min-h-full bg-[#f7f8fa]">
        <div className="mx-auto max-w-350 space-y-3 px-3 py-2 sm:px-4">
          <ReportPageHeader
            title="Vendor Bank Verification"
            description="Hotel + transport bank accounts — pending, verified and rejected"
            icon={ShieldAlert}
            iconClassName="bg-gradient-to-br from-indigo-500 to-violet-600"
            borderClassName="border-indigo-100"
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ReportFilterButton
                  onClick={openFilterDrawer}
                  activeCount={activeFilterCount}
                  open={filterOpen}
                />
                <ExportButton
                  iconOnly
                  disabled={exporting || loading}
                  exporting={exporting}
                  exportingLabel={
                    exportStatusLabel(exportStatus) || "Exporting…"
                  }
                  onExportExcel={() => void handleExport("EXCEL")}
                  onExportCSV={() => void handleExport("CSV")}
                  onExportPDF={() => void handleExport("PDF")}
                />
                <ReportRefreshButton
                  onClick={() => void load()}
                  loading={loading}
                />
              </div>
            }
          />

          <ReportAppliedFilters items={appliedFilterItems} className="mb-3" />

          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
            <SummaryCard
              label="Total Accounts"
              value={
                loading
                  ? "…"
                  : summary.totalVendorAccounts.toLocaleString("en-IN")
              }
              icon={Users}
              tone="indigo"
              active={
                !applied.internalBankVerificationStatus &&
                !applied.changeRequestStatus &&
                !applied.beneficiaryStatus
              }
              onClick={() => applyStatusKpi("")}
            />
            <SummaryCard
              label="Pending"
              value={
                loading ? "…" : summary.pendingApproval.toLocaleString("en-IN")
              }
              icon={Clock}
              tone="amber"
              active={
                !applied.changeRequestStatus &&
                !applied.beneficiaryStatus &&
                applied.internalBankVerificationStatus === "PENDING"
              }
              onClick={() => applyStatusKpi("PENDING")}
            />
            <SummaryCard
              label="Verified"
              value={loading ? "…" : summary.approved.toLocaleString("en-IN")}
              icon={CheckCircle2}
              tone="emerald"
              active={
                !applied.changeRequestStatus &&
                !applied.beneficiaryStatus &&
                applied.internalBankVerificationStatus === "VERIFIED"
              }
              onClick={() => applyStatusKpi("VERIFIED")}
            />
            <SummaryCard
              label="Rejected"
              value={loading ? "…" : summary.rejected.toLocaleString("en-IN")}
              icon={XCircle}
              tone="danger"
              active={
                !applied.changeRequestStatus &&
                !applied.beneficiaryStatus &&
                applied.internalBankVerificationStatus === "REJECTED"
              }
              onClick={() => applyStatusKpi("REJECTED")}
            />
            <SummaryCard
              label="Change Req Pending"
              value={
                loading
                  ? "…"
                  : summary.changeRequestPending.toLocaleString("en-IN")
              }
              icon={FileText}
              tone="blue"
              active={applied.changeRequestStatus === "PENDING_APPROVAL"}
              onClick={() => applyChangeRequestKpi("PENDING_APPROVAL")}
            />
            <SummaryCard
              label="Re-verification"
              value={
                loading
                  ? "…"
                  : summary.reVerificationRequired.toLocaleString("en-IN")
              }
              icon={RefreshCw}
              tone="sky"
              active={applied.beneficiaryStatus === "UPDATE_REQUIRED"}
              onClick={() => applyBeneficiaryStatusKpi("UPDATE_REQUIRED")}
            />
          </div>

          <DataTable
            title="Vendor bank accounts"
            subtitle={
              <>
                <span className="font-medium text-slate-600">
                  {formatListCount(totalElements, "account")}
                </span>
                <span className="text-slate-400">
                  {" "}
                  · Page {page + 1} of {Math.max(totalPages, 1)}
                </span>
              </>
            }
            rows={rows}
            columns={columns}
            getRowId={(row) => row.beneficiaryId}
            loading={loading}
            paginationMode="server"
            rowCount={totalElements}
            paginationModel={{ page, pageSize: PAGE_SIZE }}
            onPaginationModelChange={(model) => {
              if (model.page !== page) setPage(model.page);
            }}
            pageSizeOptions={[PAGE_SIZE]}
            disableRowSelectionOnClick
            disableColumnFilter
            showToolbar
            showExport={false}
            allowHorizontalScroll
            dense={false}
            rowHeight={isSmUp ? 64 : 52}
            columnVisibilityModel={columnVisibilityModel}
            localeText={{
              noRowsLabel:
                "No vendor bank accounts found. Adjust filters or rebuild beneficiary ledger.",
            }}
            sx={{
              "& .MuiDataGrid-cell": {
                alignItems: "center",
                display: "flex",
                overflow: "visible",
              },
              "& .MuiDataGrid-columnHeader": {
                overflow: "visible",
              },
              "& .MuiDataGrid-virtualScroller": {
                overflowX: "auto !important",
              },
            }}
          />
        </div>
      </div>

      {filterOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-xl">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="text-base font-semibold text-slate-900">Filters</h3>
              <p className="text-[12px] text-slate-500">
                Summary cards follow vendor type; status cards filter the grid
              </p>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Vendor type
                </span>
                <select
                  value={draft.vendorType}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      vendorType: e.target
                        .value as VendorBankChangeVendorTypeFilter,
                    }))
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-[13px]"
                >
                  {VENDOR_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Internal bank verification
                </span>
                <select
                  value={draft.internalBankVerificationStatus}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      internalBankVerificationStatus: e.target
                        .value as InternalBankVerificationStatus | "",
                    }))
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-[13px]"
                >
                  <option value="">All</option>
                  {INTERNAL_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {formatStatusLabel(status)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Search
                </span>
                <input
                  value={draft.search}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, search: e.target.value }))
                  }
                  placeholder="Vendor name"
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-[13px]"
                />
              </label>
            </div>
            <div className="border-t border-slate-100 px-4 py-3">
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="mb-2 text-[12px] font-semibold text-slate-500 hover:text-slate-700"
              >
                Close
              </button>
              <ReportFilterActions
                onReset={resetFilters}
                onApply={applyFilters}
              />
            </div>
          </div>
        </div>
      ) : null}

      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
    </>
  );
}
