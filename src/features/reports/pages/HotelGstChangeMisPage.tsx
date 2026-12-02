import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { GridColDef } from "@mui/x-data-grid";
import {
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { DataTable, ExportButton, formatListCount } from "@/components/ui";
import { Toast, useToast } from "@/components/ui/Toast";
import { ROUTES } from "@/constants";
import {
  canProcessHotelGstChange,
  canViewHotelGstChangeMis,
} from "@/constants/roles";
import { useAuth } from "@/hooks/useAuth";
import { HotelLookupFilterField } from "@/features/reports/components/HotelLookupFilterField";
import {
  ReportAppliedRange,
  ReportFilterActions,
  ReportFilterButton,
} from "@/features/reports/components/ReportFilterDrawer";
import { extractErrorMessage } from "@/features/reports/components/ReportJsonPanel";
import {
  exportStatusLabel,
  formatStatusLabel,
  ReportPageHeader,
  SummaryCard,
} from "@/features/reports/components/reportUiHelpers";
import { VendorBeneficiaryStatusPill } from "@/features/reports/components/vendorBeneficiaryUi";
import { hotelGstChangeService } from "@/features/reports/services/hotelGstChangeService";
import { transportGstChangeService } from "@/features/reports/services/transportGstChangeService";
import type {
  GstChangeVendorType,
  HotelGstChangeMisSummary,
  HotelGstChangeRequest,
  HotelGstChangeRequestStatus,
} from "@/features/reports/services/hotelGstChangeTypes";
import type {
  ExportJobStatus,
  ReportExportFormat,
} from "@/features/reports/services/reportExportService";
import { cn } from "@/lib/utils";

const EMPTY_SUMMARY: HotelGstChangeMisSummary = {
  pending: 0,
  processed: 0,
  rejected: 0,
  total: 0,
};

const STATUS_OPTIONS: HotelGstChangeRequestStatus[] = [
  "PENDING",
  "PROCESSED",
  "REJECTED",
];

type FilterDraft = {
  status: HotelGstChangeRequestStatus | "";
  vendorType: GstChangeVendorType | "ALL" | "";
  hotelId: string;
  hotelLabel: string;
  search: string;
};

const DEFAULT_FILTERS: FilterDraft = {
  status: "",
  vendorType: "ALL",
  hotelId: "",
  hotelLabel: "",
  search: "",
};

export default function HotelGstChangeMisPage() {
  const { requestId: requestIdParam } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canView = canViewHotelGstChangeMis(user?.roles);
  const canProcess = canProcessHotelGstChange(user?.roles);
  const { toast, showToast, hideToast } = useToast();

  const [applied, setApplied] = useState<FilterDraft>(DEFAULT_FILTERS);
  const [draft, setDraft] = useState<FilterDraft>(DEFAULT_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<HotelGstChangeMisSummary>(EMPTY_SUMMARY);
  const [rows, setRows] = useState<HotelGstChangeRequest[]>([]);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selected, setSelected] = useState<HotelGstChangeRequest | null>(null);
  const [decision, setDecision] = useState<"process" | "reject" | null>(null);
  const [remarks, setRemarks] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<ExportJobStatus | null>(null);

  const activeFilterCount = useMemo(
    () =>
      (applied.status ? 1 : 0) +
      (applied.vendorType && applied.vendorType !== "ALL" ? 1 : 0) +
      (applied.hotelId ? 1 : 0) +
      (applied.search.trim() ? 1 : 0),
    [applied],
  );

  const load = useCallback(async () => {
    if (!canView) return;
    setLoading(true);
    try {
      const vendorType = applied.vendorType || "ALL";
      const shared = {
        page,
        size: pageSize,
        status: applied.status,
        search: applied.search.trim() || undefined,
      };

      if (vendorType === "TRANSPORT") {
        const data = await transportGstChangeService.getDashboard(shared);
        setSummary(data.summary || EMPTY_SUMMARY);
        setRows(data.items || []);
        setTotalElements(data.totalElements ?? 0);
        setTotalPages(data.totalPages ?? 0);
        return;
      }

      if (vendorType === "HOTEL") {
        const data = await hotelGstChangeService.getDashboard({
          ...shared,
          hotelId: applied.hotelId || undefined,
        });
        setSummary(data.summary || EMPTY_SUMMARY);
        setRows(data.items || []);
        setTotalElements(data.totalElements ?? 0);
        setTotalPages(data.totalPages ?? 0);
        return;
      }

      // ALL — merge hotel + transport (client-side for type visibility).
      const [hotelData, transportData] = await Promise.all([
        hotelGstChangeService.getDashboard({
          ...shared,
          hotelId: applied.hotelId || undefined,
        }),
        transportGstChangeService.getDashboard(shared),
      ]);
      const hotelSummary = hotelData.summary || EMPTY_SUMMARY;
      const transportSummary = transportData.summary || EMPTY_SUMMARY;
      setSummary({
        pending: hotelSummary.pending + transportSummary.pending,
        processed: hotelSummary.processed + transportSummary.processed,
        rejected: hotelSummary.rejected + transportSummary.rejected,
        total: hotelSummary.total + transportSummary.total,
      });
      const merged = [...(hotelData.items || []), ...(transportData.items || [])].sort(
        (a, b) =>
          new Date(b.requestedAt || 0).getTime() -
          new Date(a.requestedAt || 0).getTime(),
      );
      setRows(merged);
      setTotalElements(merged.length);
      setTotalPages(1);
    } catch (error) {
      setRows([]);
      setTotalElements(0);
      setTotalPages(0);
      showToast(extractErrorMessage(error), "error");
    } finally {
      setLoading(false);
    }
  }, [applied, canView, page, pageSize, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const id = Number(requestIdParam);
    if (!Number.isFinite(id) || id <= 0) return;
    const typeParam = new URLSearchParams(window.location.search)
      .get("vendorType")
      ?.toUpperCase();
    const loadDetail = async () => {
      try {
        if (typeParam === "TRANSPORT") {
          setSelected(await transportGstChangeService.getById(id));
          return;
        }
        if (typeParam === "HOTEL") {
          setSelected(await hotelGstChangeService.getById(id));
          return;
        }
        try {
          setSelected(await hotelGstChangeService.getById(id));
        } catch {
          setSelected(await transportGstChangeService.getById(id));
        }
      } catch (error) {
        showToast(extractErrorMessage(error), "error");
      }
    };
    void loadDetail();
  }, [requestIdParam, showToast]);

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

  const applyStatusKpi = (status: HotelGstChangeRequestStatus | "") => {
    setApplied((prev) => ({ ...prev, status }));
    setDraft((prev) => ({ ...prev, status }));
    setPage(0);
  };

  const handleExport = async (format: ReportExportFormat) => {
    setExporting(true);
    setExportStatus("QUEUED");
    try {
      const vendorType = applied.vendorType || "ALL";
      if (vendorType === "TRANSPORT") {
        await transportGstChangeService.exportDashboard(
          {
            status: applied.status,
            search: applied.search.trim() || undefined,
          },
          format,
          setExportStatus,
        );
        showToast("Transport GST change export downloaded", "success");
      } else {
        await hotelGstChangeService.exportDashboard(
          {
            status: applied.status,
            hotelId: applied.hotelId || undefined,
            search: applied.search.trim() || undefined,
          },
          format,
          setExportStatus,
        );
        showToast(
          vendorType === "HOTEL"
            ? "Hotel GST change export downloaded"
            : "Hotel GST change export downloaded (filter Transport separately)",
          "success",
        );
      }
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setExporting(false);
      setExportStatus(null);
    }
  };

  const columns = useMemo<GridColDef<HotelGstChangeRequest>[]>(
    () => [
      {
        field: "id",
        headerName: "Request",
        width: 100,
        renderCell: ({ row }) => (
          <span className="font-semibold text-slate-800">#{row.id}</span>
        ),
      },
      {
        field: "vendorType",
        headerName: "Type",
        width: 110,
        renderCell: ({ row }) => (
          <span
            className={cn(
              "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset",
              row.vendorType === "TRANSPORT"
                ? "bg-teal-50 text-teal-800 ring-teal-200"
                : "bg-amber-50 text-amber-900 ring-amber-200",
            )}
          >
            {row.vendorType === "TRANSPORT" ? "Transport" : "Hotel"}
          </span>
        ),
      },
      {
        field: "hotelName",
        headerName: "Entity",
        flex: 1.2,
        minWidth: 180,
        renderCell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">
              {row.entityName || row.hotelName || "—"}
            </p>
            <p className="truncate font-mono text-[11px] text-slate-500">
              {row.vendorType === "TRANSPORT"
                ? row.vendorId != null
                  ? `Vendor #${row.vendorId}`
                  : "—"
                : row.hotelId || "—"}
            </p>
          </div>
        ),
      },
      {
        field: "proposedGstin",
        headerName: "Proposed GSTIN",
        minWidth: 160,
        renderCell: ({ row }) => (
          <span className="font-mono text-[12px]">{row.proposedGstin || "—"}</span>
        ),
      },
      {
        field: "proposedBusinessName",
        headerName: "Legal name",
        flex: 1,
        minWidth: 160,
        renderCell: ({ row }) => (
          <span className="truncate">{row.proposedBusinessName || "—"}</span>
        ),
      },
      {
        field: "status",
        headerName: "Status",
        width: 130,
        renderCell: ({ row }) => (
          <VendorBeneficiaryStatusPill value={row.status} />
        ),
      },
      {
        field: "requestedAt",
        headerName: "Requested",
        width: 140,
        renderCell: ({ row }) =>
          row.requestedAt
            ? new Date(row.requestedAt).toLocaleDateString("en-IN")
            : "—",
      },
      {
        field: "actions",
        headerName: "",
        width: 90,
        sortable: false,
        renderCell: ({ row }) => (
          <button
            type="button"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[12px] font-semibold text-[#2f3d95] hover:bg-slate-50"
            onClick={() => {
              setSelected(row);
              setDecision(null);
              setRemarks("");
              const type = row.vendorType === "TRANSPORT" ? "TRANSPORT" : "HOTEL";
              navigate(
                `${ROUTES.REPORTS.HOTEL_GST_CHANGE_DETAIL(row.id)}?vendorType=${type}`,
              );
            }}
          >
            <Eye className="h-3.5 w-3.5" />
            View
          </button>
        ),
      },
    ],
    [navigate],
  );

  const confirmDecision = async () => {
    if (!selected || !decision) return;
    if (decision === "reject" && !remarks.trim()) {
      showToast("Rejection remarks are required", "error");
      return;
    }
    setActionLoading(true);
    const isTransport = selected.vendorType === "TRANSPORT";
    const svc = isTransport ? transportGstChangeService : hotelGstChangeService;
    try {
      const updated =
        decision === "process"
          ? await svc.process(selected.id, remarks.trim() || undefined)
          : await svc.reject(selected.id, remarks.trim());
      setSelected(updated);
      setDecision(null);
      setRemarks("");
      showToast(
        decision === "process"
          ? `${isTransport ? "Transport" : "Hotel"} GST change processed`
          : `${isTransport ? "Transport" : "Hotel"} GST change rejected`,
        "success",
      );
      await load();
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setActionLoading(false);
    }
  };

  if (!canView) {
    return (
      <div className="p-6 text-sm text-slate-600">
        You do not have access to Hotel GST Change MIS.
      </div>
    );
  }

  return (
    <>
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
      <div className="min-h-full bg-[#f7f8fa]">
        <div className="mx-auto max-w-350 space-y-3 px-3 py-2 sm:px-4">
          <ReportPageHeader
            title="GST Change"
            description="Pending, processed and rejected GST update requests for hotel and transport partners"
            icon={FileText}
            iconClassName="bg-gradient-to-br from-amber-500 to-orange-600"
            borderClassName="border-amber-100"
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ReportAppliedRange
                  from={null}
                  to={null}
                  detail={
                    [
                      applied.vendorType && applied.vendorType !== "ALL"
                        ? applied.vendorType === "TRANSPORT"
                          ? "Transport"
                          : "Hotel"
                        : "All types",
                      applied.status
                        ? formatStatusLabel(applied.status)
                        : "All statuses",
                      applied.hotelLabel ||
                        (applied.hotelId ? applied.hotelId : null),
                      applied.search.trim() || null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "All GST change requests"
                  }
                />
                <ReportFilterButton
                  onClick={openFilterDrawer}
                  activeCount={activeFilterCount}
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
                <button
                  type="button"
                  onClick={() => void load()}
                  disabled={loading}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  title="Refresh"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                </button>
              </div>
            }
          />

          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <SummaryCard
              label="Total"
              value={loading ? "…" : summary.total.toLocaleString("en-IN")}
              icon={Building2}
              tone="indigo"
              active={!applied.status}
              onClick={() => applyStatusKpi("")}
            />
            <SummaryCard
              label="Pending"
              value={loading ? "…" : summary.pending.toLocaleString("en-IN")}
              icon={Clock}
              tone="amber"
              active={applied.status === "PENDING"}
              onClick={() => applyStatusKpi("PENDING")}
            />
            <SummaryCard
              label="Processed"
              value={loading ? "…" : summary.processed.toLocaleString("en-IN")}
              icon={CheckCircle2}
              tone="emerald"
              active={applied.status === "PROCESSED"}
              onClick={() => applyStatusKpi("PROCESSED")}
            />
            <SummaryCard
              label="Rejected"
              value={loading ? "…" : summary.rejected.toLocaleString("en-IN")}
              icon={XCircle}
              tone="danger"
              active={applied.status === "REJECTED"}
              onClick={() => applyStatusKpi("REJECTED")}
            />
          </div>

          <DataTable
            title="GST change requests"
            subtitle={
              <>
                <span className="font-medium text-slate-600">
                  {formatListCount(totalElements, "request")}
                </span>
                <span className="text-slate-400">
                  {" "}
                  · Page {page + 1} of {Math.max(totalPages, 1)}
                </span>
              </>
            }
            rows={rows}
            columns={columns}
            getRowId={(row) => row.id}
            loading={loading}
            paginationMode="server"
            rowCount={totalElements}
            paginationModel={{ page, pageSize }}
            onPaginationModelChange={(model) => {
              if (model.page !== page) setPage(model.page);
              if (model.pageSize !== pageSize) {
                setPageSize(model.pageSize);
                setPage(0);
              }
            }}
            pageSizeOptions={[20, 50]}
            disableRowSelectionOnClick
            disableColumnFilter
            showToolbar
            showExport={false}
            allowHorizontalScroll
            localeText={{
              noRowsLabel: "No GST change requests found. Adjust filters.",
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
                Summary cards follow status; hotel and search narrow the grid
              </p>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Type
                </span>
                <select
                  value={draft.vendorType || "ALL"}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      vendorType: e.target.value as FilterDraft["vendorType"],
                      hotelId:
                        e.target.value === "TRANSPORT" ? "" : prev.hotelId,
                      hotelLabel:
                        e.target.value === "TRANSPORT" ? "" : prev.hotelLabel,
                    }))
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-[13px]"
                >
                  <option value="ALL">All types</option>
                  <option value="HOTEL">Hotel</option>
                  <option value="TRANSPORT">Transport</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Status
                </span>
                <select
                  value={draft.status}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      status: e.target.value as HotelGstChangeRequestStatus | "",
                    }))
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-[13px]"
                >
                  <option value="">All statuses</option>
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {formatStatusLabel(status)}
                    </option>
                  ))}
                </select>
              </label>

              {draft.vendorType !== "TRANSPORT" ? (
                <HotelLookupFilterField
                  value={draft.hotelId}
                  selectedLabel={draft.hotelLabel}
                  onChange={({ hotelId, hotelLabel }) =>
                    setDraft((prev) => ({
                      ...prev,
                      hotelId,
                      hotelLabel,
                    }))
                  }
                  label="Hotel"
                  allLabel="All hotels"
                  placeholder="Search hotels…"
                />
              ) : null}

              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Search
                </span>
                <input
                  value={draft.search}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, search: e.target.value }))
                  }
                  placeholder="Hotel, GSTIN, legal name"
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

      {selected ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="flex h-full w-full max-w-3xl flex-col bg-white shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <p className="text-[12px] font-semibold uppercase tracking-wide text-slate-500">
                  GST change request #{selected.id}
                </p>
                <h3 className="mt-0.5 truncate text-lg font-bold text-slate-900">
                  {selected.entityName || selected.hotelName || selected.hotelId || "—"}
                </h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset",
                      selected.vendorType === "TRANSPORT"
                        ? "bg-teal-50 text-teal-800 ring-teal-200"
                        : "bg-amber-50 text-amber-900 ring-amber-200",
                    )}
                  >
                    {selected.vendorType === "TRANSPORT" ? "Transport" : "Hotel"}
                  </span>
                  <VendorBeneficiaryStatusPill value={selected.status} />
                  {selected.requestSource ? (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                      {formatStatusLabel(selected.requestSource)}
                    </span>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-[12px] font-semibold text-slate-600"
                onClick={() => {
                  setSelected(null);
                  setDecision(null);
                  navigate(ROUTES.REPORTS.HOTEL_GST_CHANGE);
                }}
              >
                Close
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
              <div className="grid gap-3 md:grid-cols-2">
                <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Current (live)
                  </h4>
                  <dl className="space-y-2">
                    <Field label="GSTIN" value={selected.oldGstin} mono />
                    <Field label="PAN" value={selected.oldPan} mono />
                    <Field label="Legal name" value={selected.oldBusinessName} />
                    <Field
                      label="Address"
                      value={selected.oldBusinessAddress}
                    />
                  </dl>
                </section>

                <section className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                  <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-amber-800">
                    Proposed
                  </h4>
                  <dl className="space-y-2">
                    <Field
                      label="GSTIN"
                      value={selected.proposedGstin}
                      mono
                      changed={valuesDiffer(
                        selected.oldGstin,
                        selected.proposedGstin,
                      )}
                    />
                    <Field
                      label="PAN"
                      value={selected.proposedPan}
                      mono
                      changed={valuesDiffer(
                        selected.oldPan,
                        selected.proposedPan,
                      )}
                    />
                    <Field
                      label="Legal name"
                      value={selected.proposedBusinessName}
                      changed={valuesDiffer(
                        selected.oldBusinessName,
                        selected.proposedBusinessName,
                      )}
                    />
                    <Field
                      label="Address"
                      value={selected.proposedBusinessAddress}
                      changed={valuesDiffer(
                        selected.oldBusinessAddress,
                        selected.proposedBusinessAddress,
                      )}
                    />
                  </dl>
                </section>
              </div>

              {selected.gstCertificateDocumentUrl ? (
                <a
                  href={selected.gstCertificateDocumentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[13px] font-semibold text-slate-800 shadow-sm hover:bg-slate-50"
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-amber-700" />
                    <span className="truncate">GST certificate</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold text-[#2f3d95]">
                    <Eye className="h-3.5 w-3.5" />
                    View / Download
                  </span>
                </a>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-2.5 text-[12px] text-slate-500">
                  No GST certificate attached
                </div>
              )}

              <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-[12px] text-slate-600">
                <p>
                  <span className="font-semibold text-slate-700">Requested</span>
                  {" · "}
                  {selected.requestedByName || "—"}
                  {selected.requestedAt
                    ? ` · ${new Date(selected.requestedAt).toLocaleString("en-IN")}`
                    : ""}
                </p>
                {selected.processedAt || selected.rejectedAt ? (
                  <p className="mt-1">
                    <span className="font-semibold text-slate-700">
                      {selected.processedAt ? "Processed" : "Rejected"}
                    </span>
                    {" · "}
                    {selected.processedByName ||
                      selected.rejectedByName ||
                      "—"}
                    {selected.processedAt || selected.rejectedAt
                      ? ` · ${new Date(
                          (selected.processedAt ||
                            selected.rejectedAt) as string,
                        ).toLocaleString("en-IN")}`
                      : ""}
                  </p>
                ) : null}
              </div>

              {selected.status === "REJECTED" && selected.rejectionRemarks ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] text-rose-900">
                  <p className="font-semibold">Rejection remarks</p>
                  <p className="mt-0.5">{selected.rejectionRemarks}</p>
                </div>
              ) : null}

              {selected.status === "PROCESSED" && selected.processRemarks ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px] text-emerald-900">
                  <p className="font-semibold">Process remarks</p>
                  <p className="mt-0.5">{selected.processRemarks}</p>
                </div>
              ) : null}

              {selected.status === "PROCESSED" &&
              selected.bankReverifyRequired ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-950">
                  Bank re-verification required — legal name no longer matches
                  account holder.{" "}
                  {selected.vendorType === "TRANSPORT"
                    ? "Transport owner / TBD were notified to update bank details."
                    : "Hotel owner was notified to submit a bank change request."}
                </div>
              ) : null}

              {canProcess && selected.status === "PENDING" && !decision ? (
                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setDecision("process");
                      setRemarks("");
                    }}
                    className="inline-flex h-9 items-center rounded-lg bg-emerald-600 px-4 text-[13px] font-semibold text-white hover:bg-emerald-700"
                  >
                    Process
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDecision("reject");
                      setRemarks("");
                    }}
                    className="inline-flex h-9 items-center rounded-lg bg-rose-600 px-4 text-[13px] font-semibold text-white hover:bg-rose-700"
                  >
                    Reject
                  </button>
                </div>
              ) : null}

              {decision ? (
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[13px] font-semibold text-slate-800">
                    Confirm {decision === "process" ? "process" : "rejection"}
                  </p>
                  <textarea
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    rows={3}
                    placeholder={
                      decision === "reject"
                        ? "Rejection remarks (required)"
                        : "Optional remarks"
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px]"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => void confirmDecision()}
                      className={cn(
                        "inline-flex h-9 items-center rounded-lg px-4 text-[13px] font-semibold text-white disabled:opacity-60",
                        decision === "process"
                          ? "bg-emerald-600 hover:bg-emerald-700"
                          : "bg-rose-600 hover:bg-rose-700",
                      )}
                    >
                      {actionLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        "Confirm"
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => {
                        setDecision(null);
                        setRemarks("");
                      }}
                      className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="border-t border-slate-200 px-4 py-2 text-[12px]">
              <Link
                to={ROUTES.REPORTS.HOTEL_GST_CHANGE}
                className="font-semibold text-[#2f3d95] hover:underline"
                onClick={() => setSelected(null)}
              >
                Back to list
              </Link>
              <span className="mx-2 text-slate-300">·</span>
              <span className="text-slate-500">
                Status: {formatStatusLabel(selected.status)}
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function valuesDiffer(
  left?: string | null,
  right?: string | null,
): boolean {
  return (
    String(left || "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase() !==
    String(right || "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase()
  );
}

function Field({
  label,
  value,
  mono,
  changed,
  className,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
  changed?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-lg bg-white px-2.5 py-2 ring-1",
        changed ? "ring-amber-300 bg-amber-50/80" : "ring-slate-100",
        className,
      )}
    >
      <dt className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        <span>{label}</span>
        {changed ? (
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-amber-800">
            Changed
          </span>
        ) : null}
      </dt>
      <dd
        className={cn(
          "mt-0.5 break-words text-[13px] font-semibold text-slate-900",
          mono && "font-mono tracking-wide",
          changed && "text-amber-950",
        )}
      >
        {value?.trim() ? value : "—"}
      </dd>
    </div>
  );
}
