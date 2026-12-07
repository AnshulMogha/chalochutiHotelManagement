import { useCallback, useEffect, useMemo, useState } from "react";
import type { GridColDef } from "@mui/x-data-grid";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock3,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Loader2,
  MoreVertical,
  PlayCircle,
  Users,
} from "lucide-react";
import {
  DataTable,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  formatListCount,
} from "@/components/ui";
import { Toast, useToast } from "@/components/ui/Toast";
import {
  canGenerateHotelCommissionReports,
  canViewAgentCommissionInvoices,
} from "@/constants/roles";
import { useAuth } from "@/hooks/useAuth";
import { AgentCommissionInvoiceDetailDrawer } from "@/features/reports/components/AgentCommissionInvoiceDetailDrawer";
import {
  ReportAppliedFilters,
  ReportFilterButton,
  ReportFilterDrawer,
  ReportRefreshButton,
} from "@/features/reports/components/ReportFilterDrawer";
import { extractErrorMessage } from "@/features/reports/components/ReportJsonPanel";
import {
  formatFinanceCurrency,
  formatReportDate,
  formatStatusLabel,
  ReportPageHeader,
  SummaryCard,
} from "@/features/reports/components/reportUiHelpers";
import { agentCommissionInvoiceService } from "@/features/reports/services/agentCommissionInvoiceService";
import type {
  AgentCommissionAgencyOption,
  AgentCommissionBatchGeneratePreview,
  AgentCommissionBatchGenerateResult,
  AgentCommissionFinanceStatus,
  AgentCommissionFinanceSummary,
  AgentCommissionGstReconStatus,
  AgentCommissionInvoiceDashboardRow,
  AgentCommissionStatementSummary,
  AgentCommissionSubmissionStatus,
  AgentCommissionValidationStatus,
} from "@/features/reports/services/agentCommissionInvoiceTypes";
import { cn } from "@/lib/utils";

const PAGE_SIZE_OPTIONS = [20, 50, 100];

const VALIDATION_OPTIONS: AgentCommissionValidationStatus[] = [
  "PENDING",
  "PASSED",
  "FAILED",
  "MANUAL_REVIEW",
];

const FINANCE_OPTIONS: AgentCommissionFinanceStatus[] = [
  "PENDING",
  "ACCEPTED",
  "REJECTED",
  "CORRECTION_REQUESTED",
];

const GST_OPTIONS: AgentCommissionGstReconStatus[] = [
  "NOT_STARTED",
  "INVOICE_ISSUED",
  "UPLOADED_TO_STAYCORE",
  "FILED",
  "RECONCILED",
  "MISMATCH",
];

const SUBMISSION_OPTIONS: AgentCommissionSubmissionStatus[] = [
  "PENDING_AGENT",
  "INVOICE_DETAILS_ENTERED",
  "DRAFT_READY",
  "UPLOADED",
  "CORRECTION_REQUIRED",
];

const STATUS_TONES: Record<string, string> = {
  PENDING: "bg-slate-100 text-slate-700 ring-slate-200",
  PENDING_AGENT: "bg-amber-50 text-amber-800 ring-amber-200",
  INVOICE_DETAILS_ENTERED: "bg-sky-50 text-sky-800 ring-sky-200",
  DRAFT_READY: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  UPLOADED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  CORRECTION_REQUIRED: "bg-amber-50 text-amber-800 ring-amber-200",
  PASSED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  FAILED: "bg-rose-50 text-rose-700 ring-rose-200",
  MANUAL_REVIEW: "bg-amber-50 text-amber-800 ring-amber-200",
  ACCEPTED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  REJECTED: "bg-rose-50 text-rose-700 ring-rose-200",
  CORRECTION_REQUESTED: "bg-amber-50 text-amber-800 ring-amber-200",
  NOT_STARTED: "bg-slate-100 text-slate-600 ring-slate-200",
  INVOICE_ISSUED: "bg-sky-50 text-sky-800 ring-sky-200",
  UPLOADED_TO_STAYCORE: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  FILED: "bg-blue-50 text-blue-700 ring-blue-200",
  RECONCILED: "bg-teal-50 text-teal-700 ring-teal-200",
  MISMATCH: "bg-rose-50 text-rose-700 ring-rose-200",
  READY: "bg-sky-50 text-sky-800 ring-sky-200",
  DRAFT: "bg-slate-100 text-slate-700 ring-slate-200",
  DRAFT_INVOICE_GENERATED: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  ISSUED_UPLOADED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  FINANCE_ACCEPTED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  FINANCE_REJECTED: "bg-rose-50 text-rose-700 ring-rose-200",
};

function previousMonth(): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-IN", { hour12: true });
}

function StatusPill({
  value,
  title,
}: {
  value?: string | null;
  title?: string;
}) {
  if (!value) return <span className="text-slate-400">—</span>;
  const key = String(value).toUpperCase();
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
        STATUS_TONES[key] ?? "bg-slate-100 text-slate-700 ring-slate-200",
      )}
    >
      {formatStatusLabel(value)}
    </span>
  );
}

const EMPTY_SUMMARY: AgentCommissionFinanceSummary = {
  reportingYearMonth: null,
  totalAgencies: 0,
  statementsGenerated: 0,
  pendingAgentSubmission: 0,
  underFinanceReview: 0,
  acceptedInvoices: 0,
  overdueInvoices: 0,
};

type InvoiceGridFilters = {
  validationStatus: AgentCommissionValidationStatus | "";
  financeStatus: AgentCommissionFinanceStatus | "";
  gstStatus: AgentCommissionGstReconStatus | "";
  submissionStatus: AgentCommissionSubmissionStatus | "";
  overdueOnly: boolean;
  agencyName: string;
};

const DEFAULT_INVOICE_FILTERS: InvoiceGridFilters = {
  validationStatus: "",
  financeStatus: "",
  gstStatus: "",
  submissionStatus: "",
  overdueOnly: false,
  agencyName: "",
};

export default function AgentCommissionInvoiceProcessingPage() {
  const { user } = useAuth();
  const canAct = canGenerateHotelCommissionReports(user?.roles);
  const canView = canViewAgentCommissionInvoices(user?.roles);
  const { toast, showToast, hideToast } = useToast();

  const [month, setMonth] = useState(previousMonth);
  const [appliedFilters, setAppliedFilters] =
    useState<InvoiceGridFilters>(DEFAULT_INVOICE_FILTERS);
  const [draftFilters, setDraftFilters] =
    useState<InvoiceGridFilters>(DEFAULT_INVOICE_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);

  const [rows, setRows] = useState<AgentCommissionInvoiceDashboardRow[]>([]);
  const [statements, setStatements] = useState<AgentCommissionStatementSummary[]>([]);
  const [summary, setSummary] = useState<AgentCommissionFinanceSummary>(EMPTY_SUMMARY);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statementsLoading, setStatementsLoading] = useState(false);
  const [downloadingAllStatements, setDownloadingAllStatements] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  /** `"ALL"` = batch generate; otherwise a specific onboarding id. */
  const [selectedAgencyId, setSelectedAgencyId] = useState("ALL");
  const [agencyOptions, setAgencyOptions] = useState<AgentCommissionAgencyOption[]>([]);
  const [agenciesLoading, setAgenciesLoading] = useState(false);

  const [detailStatementId, setDetailStatementId] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [batchPreview, setBatchPreview] =
    useState<AgentCommissionBatchGeneratePreview | null>(null);
  const [batchResult, setBatchResult] =
    useState<AgentCommissionBatchGenerateResult | null>(null);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchPhase, setBatchPhase] = useState<"preview" | "running" | "done">(
    "preview",
  );

  useEffect(() => {
    if (!canView) return;
    let cancelled = false;
    (async () => {
      setAgenciesLoading(true);
      try {
        const items = await agentCommissionInvoiceService.listAgencies();
        if (!cancelled) setAgencyOptions(items);
      } catch (error) {
        if (!cancelled) {
          setAgencyOptions([]);
          showToast(
            extractErrorMessage(error) || "Could not load agency list",
            "error",
          );
        }
      } finally {
        if (!cancelled) setAgenciesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canView, showToast]);

  const loadStatements = useCallback(async () => {
    if (!canView) return;
    setStatementsLoading(true);
    try {
      const data = await agentCommissionInvoiceService.listStatements(month);
      setStatements(data);
    } catch (error) {
      setStatements([]);
      showToast(extractErrorMessage(error), "error");
    } finally {
      setStatementsLoading(false);
    }
  }, [canView, month, showToast]);

  const loadSummary = useCallback(async () => {
    if (!canView) return;
    setSummaryLoading(true);
    try {
      const data = await agentCommissionInvoiceService.getSummary(month);
      setSummary(data);
    } catch (error) {
      setSummary(EMPTY_SUMMARY);
      showToast(extractErrorMessage(error), "error");
    } finally {
      setSummaryLoading(false);
    }
  }, [canView, month, showToast]);

  const load = useCallback(async () => {
    if (!canView) return;
    setLoading(true);
    try {
      const data = await agentCommissionInvoiceService.getDashboard({
        reportingYearMonth: month,
        validationStatus: appliedFilters.validationStatus,
        financeStatus: appliedFilters.financeStatus,
        gstStatus: appliedFilters.gstStatus,
        submissionStatus: appliedFilters.submissionStatus,
        overdueOnly: appliedFilters.overdueOnly,
        agencyName: appliedFilters.agencyName,
        page,
        size: pageSize,
      });
      setRows(data.content);
      setTotalElements(data.totalElements);
    } catch (error) {
      setRows([]);
      setTotalElements(0);
      showToast(extractErrorMessage(error), "error");
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, canView, month, page, pageSize, showToast]);

  const activeFilterCount = useMemo(
    () =>
      (appliedFilters.validationStatus ? 1 : 0) +
      (appliedFilters.financeStatus ? 1 : 0) +
      (appliedFilters.gstStatus ? 1 : 0) +
      (appliedFilters.submissionStatus ? 1 : 0) +
      (appliedFilters.overdueOnly ? 1 : 0) +
      (appliedFilters.agencyName.trim() ? 1 : 0),
    [appliedFilters],
  );

  const appliedFilterItems = useMemo(
    () => [
      appliedFilters.validationStatus
        ? {
            label: "Validation",
            value: formatStatusLabel(appliedFilters.validationStatus),
          }
        : null,
      appliedFilters.financeStatus
        ? {
            label: "Finance",
            value: formatStatusLabel(appliedFilters.financeStatus),
          }
        : null,
      appliedFilters.gstStatus
        ? {
            label: "GST recon",
            value: formatStatusLabel(appliedFilters.gstStatus),
          }
        : null,
      appliedFilters.submissionStatus
        ? {
            label: "Submission",
            value: formatStatusLabel(appliedFilters.submissionStatus),
          }
        : null,
      appliedFilters.overdueOnly
        ? { label: "Overdue", value: "Yes" }
        : null,
      appliedFilters.agencyName.trim()
        ? { label: "Agency", value: appliedFilters.agencyName.trim() }
        : null,
    ],
    [appliedFilters],
  );

  const openFilterDrawer = () => {
    setDraftFilters(appliedFilters);
    setFilterOpen(true);
  };

  const applyInvoiceFilters = () => {
    setAppliedFilters({
      ...draftFilters,
      agencyName: draftFilters.agencyName.trim(),
    });
    setPage(0);
    setFilterOpen(false);
  };

  const resetInvoiceFilters = () => {
    setDraftFilters(DEFAULT_INVOICE_FILTERS);
    setAppliedFilters(DEFAULT_INVOICE_FILTERS);
    setPage(0);
    setFilterOpen(false);
  };

  const refreshAll = useCallback(async () => {
    await Promise.all([load(), loadStatements(), loadSummary()]);
  }, [load, loadStatements, loadSummary]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadStatements();
  }, [loadStatements]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const openDetail = useCallback((statementId: number) => {
    setDetailStatementId(statementId);
    setDrawerOpen(true);
  }, []);

  const handleOpenBatchPreview = useCallback(async () => {
    if (!canAct) return;
    setGenerating(true);
    setBatchResult(null);
    setBatchPhase("preview");
    try {
      const preview = await agentCommissionInvoiceService.previewGenerateAll(month);
      setBatchPreview(preview);
      setBatchModalOpen(true);
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setGenerating(false);
    }
  }, [canAct, month, showToast]);

  const handleConfirmBatch = useCallback(async () => {
    if (!canAct) return;
    setBatchPhase("running");
    setGenerating(true);
    try {
      const result = await agentCommissionInvoiceService.generateAll(month);
      setBatchResult(result);
      setBatchPhase("done");
      showToast(
        `Batch complete: ${result.created} created, ${result.refreshed} refreshed, ${result.skippedLocked} skipped, ${result.failed} failed`,
        result.failed > 0 ? "error" : "success",
      );
      await refreshAll();
    } catch (error) {
      setBatchPhase("preview");
      showToast(extractErrorMessage(error), "error");
    } finally {
      setGenerating(false);
    }
  }, [canAct, month, refreshAll, showToast]);

  const handleGenerate = useCallback(async () => {
    if (!canAct) return;
    if (selectedAgencyId === "ALL" || selectedAgencyId === "") {
      await handleOpenBatchPreview();
      return;
    }
    const id = Number(selectedAgencyId);
    if (!Number.isFinite(id) || id <= 0) {
      showToast("Select an agency from the list", "error");
      return;
    }
    const agency = agencyOptions.find((a) => a.agentOnboardingId === id);
    setGenerating(true);
    try {
      await agentCommissionInvoiceService.generateStatement({
        agentOnboardingId: id,
        reportingYearMonth: month,
      });
      showToast(
        agency?.agencyName
          ? `Statement generated for ${agency.agencyName}`
          : "Statement generated",
        "success",
      );
      setSelectedAgencyId("ALL");
      await refreshAll();
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setGenerating(false);
    }
  }, [
    agencyOptions,
    canAct,
    handleOpenBatchPreview,
    month,
    refreshAll,
    selectedAgencyId,
    showToast,
  ]);

  const columns = useMemo<GridColDef<AgentCommissionInvoiceDashboardRow>[]>(
    () => [
      {
        field: "agencyName",
        headerName: "Agency",
        flex: 1.1,
        minWidth: 150,
        valueGetter: (_, row) => row.agencyName ?? "—",
      },
      {
        field: "gstin",
        headerName: "GSTIN",
        flex: 0.85,
        minWidth: 120,
        valueGetter: (_, row) => row.gstin ?? "—",
      },
      {
        field: "statementNumber",
        headerName: "Statement #",
        flex: 0.95,
        minWidth: 130,
        valueGetter: (_, row) => row.statementNumber ?? "—",
      },
      {
        field: "invoiceNumber",
        headerName: "Agent invoice #",
        flex: 0.9,
        minWidth: 120,
        valueGetter: (_, row) => row.invoiceNumber ?? "—",
      },
      {
        field: "invoiceDate",
        headerName: "Invoice date",
        flex: 0.7,
        minWidth: 100,
        valueGetter: (_, row) => formatReportDate(row.invoiceDate),
      },
      {
        field: "taxableAmount",
        headerName: "GST Taxable Value",
        flex: 0.85,
        minWidth: 120,
        valueGetter: (_, row) => formatFinanceCurrency(row.taxableAmount),
      },
      {
        field: "gstAmount",
        headerName: "GST",
        flex: 0.6,
        minWidth: 90,
        valueGetter: (_, row) => formatFinanceCurrency(row.gstAmount),
      },
      {
        field: "invoiceTotal",
        headerName: "Total",
        flex: 0.65,
        minWidth: 95,
        valueGetter: (_, row) => formatFinanceCurrency(row.invoiceTotal),
      },
      {
        field: "agentSubmissionStatus",
        headerName: "Agent status",
        flex: 0.9,
        minWidth: 120,
        sortable: false,
        renderCell: ({ row }) => (
          <StatusPill
            value={row.agentSubmissionStatus}
            title="Whether the agent has prepared / uploaded the commission invoice"
          />
        ),
      },
      {
        field: "submissionDeadline",
        headerName: "Deadline",
        flex: 0.75,
        minWidth: 105,
        valueGetter: (_, row) => formatReportDate(row.submissionDeadline),
      },
      {
        field: "uploadedAt",
        headerName: "Uploaded",
        flex: 0.85,
        minWidth: 120,
        valueGetter: (_, row) => formatDateTime(row.uploadedAt),
      },
      {
        field: "overdue",
        headerName: "Overdue",
        flex: 0.55,
        minWidth: 85,
        valueGetter: (_, row) => (row.overdue ? "Yes" : "No"),
      },
      {
        field: "rcmPending",
        headerName: "RCM notice",
        flex: 0.7,
        minWidth: 100,
        valueGetter: (_, row) =>
          row.rcmPending ? (row.rcmAlertSentAt ? "Sent" : "Pending") : "—",
      },
      {
        field: "validationStatus",
        headerName: "Validation",
        flex: 0.8,
        minWidth: 110,
        sortable: false,
        renderCell: ({ row }) => (
          <StatusPill
            value={row.validationStatus}
            title="Document / amount validation against StayCore statement"
          />
        ),
      },
      {
        field: "financeStatus",
        headerName: "Finance",
        flex: 0.8,
        minWidth: 110,
        sortable: false,
        renderCell: ({ row }) => <StatusPill value={row.financeStatus} />,
      },
      {
        field: "gstReconciliationStatus",
        headerName: "GST recon",
        flex: 0.85,
        minWidth: 115,
        sortable: false,
        renderCell: ({ row }) => (
          <StatusPill
            value={row.gstReconciliationStatus}
            title="Separate from GSTR filing — tracks StayCore reconciliation only"
          />
        ),
      },
      {
        field: "actions",
        headerName: "Action",
        flex: 1.1,
        minWidth: 180,
        sortable: false,
        filterable: false,
        renderCell: ({ row }) => {
          if (row.statementId == null) return <span className="text-slate-400">—</span>;
          return (
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-800 ring-1 ring-inset ring-indigo-200"
                onClick={() => openDetail(row.statementId!)}
              >
                <Eye className="h-3 w-3" /> Review
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200"
                onClick={() =>
                  void agentCommissionInvoiceService
                    .downloadCommissionReportExcel(row.statementId!)
                    .then(() => showToast("Commission report downloaded", "success"))
                    .catch((error) =>
                      showToast(extractErrorMessage(error), "error"),
                    )
                }
                title="Download commission report (Excel)"
              >
                <Download className="h-3 w-3" /> Excel
              </button>
            </div>
          );
        },
      },
    ],
    [openDetail, showToast],
  );

  if (!canView) {
    return (
      <div className="p-6 text-sm text-slate-600">
        You do not have permission to view agent commission invoices.
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 md:p-6">
      <ReportPageHeader
        title="Agent Commission Invoices"
        description="Manage monthly agent commission statements, invoice submissions, validation and GST reconciliation."
        icon={FileText}
        iconClassName="bg-gradient-to-br from-indigo-500 to-slate-800"
        borderClassName="border-indigo-100"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              <span className="whitespace-nowrap">Reporting Month</span>
              <input
                type="month"
                value={month}
                onChange={(e) => {
                  setMonth(e.target.value);
                  setPage(0);
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm font-medium text-slate-800 shadow-sm"
              />
            </label>
            <ReportRefreshButton
              onClick={() => void refreshAll()}
              loading={loading || statementsLoading || summaryLoading}
            />
            {canAct ? (
              <>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                  <span className="whitespace-nowrap">Agency</span>
                  <select
                    value={selectedAgencyId}
                    onChange={(e) => setSelectedAgencyId(e.target.value)}
                    disabled={agenciesLoading || generating}
                    className="h-9 min-w-[200px] max-w-[280px] rounded-lg border border-slate-200 bg-white px-2 text-sm font-medium text-slate-800 shadow-sm disabled:opacity-60"
                  >
                    <option value="ALL">
                      {agenciesLoading ? "Loading agencies…" : "All agencies"}
                    </option>
                    {agencyOptions.map((agency) => (
                      <option
                        key={agency.agentOnboardingId}
                        value={agency.agentOnboardingId}
                      >
                        {agency.agencyName ||
                          agency.fullName ||
                          `Agency #${agency.agentOnboardingId}`}
                        {agency.email ? ` · ${agency.email}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => void handleGenerate()}
                  disabled={generating || agenciesLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-50"
                >
                  {generating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <PlayCircle className="h-4 w-4" />
                  )}
                  {selectedAgencyId === "ALL" || selectedAgencyId === ""
                    ? "Generate statements"
                    : "Generate statement"}
                </button>
              </>
            ) : null}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        <SummaryCard
          label="Total Agencies"
          value={summaryLoading ? "…" : summary.totalAgencies.toLocaleString("en-IN")}
          icon={Users}
          tone="indigo"
        />
        <SummaryCard
          label="Statements Generated"
          value={
            summaryLoading ? "…" : summary.statementsGenerated.toLocaleString("en-IN")
          }
          icon={FileText}
          tone="sky"
        />
        <SummaryCard
          label="Pending Agent Submission"
          value={
            summaryLoading
              ? "…"
              : summary.pendingAgentSubmission.toLocaleString("en-IN")
          }
          icon={Clock3}
          tone="amber"
        />
        <SummaryCard
          label="Under Finance Review"
          value={
            summaryLoading ? "…" : summary.underFinanceReview.toLocaleString("en-IN")
          }
          icon={FileCheck2}
          tone="blue"
        />
        <SummaryCard
          label="Accepted Invoices"
          value={
            summaryLoading ? "…" : summary.acceptedInvoices.toLocaleString("en-IN")
          }
          icon={CheckCircle2}
          tone="emerald"
        />
        <SummaryCard
          label="Overdue Invoices"
          value={
            summaryLoading ? "…" : summary.overdueInvoices.toLocaleString("en-IN")
          }
          icon={AlertTriangle}
          tone="rose"
          active={appliedFilters.overdueOnly}
          onClick={() => {
            setAppliedFilters((prev) => ({
              ...prev,
              overdueOnly: !prev.overdueOnly,
            }));
            setDraftFilters((prev) => ({
              ...prev,
              overdueOnly: !prev.overdueOnly,
            }));
            setPage(0);
          }}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Generated statements
            </h2>
            <p className="text-xs text-slate-500">
              StayCore statement numbers are internal. Agent invoice numbers are entered by
              the agency and must never be mixed.
            </p>
          </div>
          <button
            type="button"
            disabled={
              downloadingAllStatements ||
              statementsLoading ||
              statements.length === 0
            }
            onClick={() => {
              setDownloadingAllStatements(true);
              void agentCommissionInvoiceService
                .downloadAllCommissionReports(month)
                .then(() =>
                  showToast(
                    `Downloaded ${statements.length} statement${statements.length === 1 ? "" : "s"}`,
                    "success",
                  ),
                )
                .catch((error) =>
                  showToast(extractErrorMessage(error), "error"),
                )
                .finally(() => setDownloadingAllStatements(false));
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {downloadingAllStatements ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {downloadingAllStatements
              ? "Preparing Excel…"
              : "Download all statements"}
          </button>
        </div>
        {statementsLoading && statements.length === 0 ? (
          <p className="text-sm text-slate-500">Loading statements…</p>
        ) : statements.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-8 text-center">
            <Building2 className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No statements for {month}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {canAct
                ? "Use Generate at the top — All agencies or a specific agency."
                : "No statements have been generated for this month yet."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Agency Name</th>
                  <th className="px-3 py-2.5">GSTIN</th>
                  <th className="px-3 py-2.5">Statement Number</th>
                  <th className="px-3 py-2.5">Booking Count</th>
                  <th className="px-3 py-2.5">Gross Commission</th>
                  <th className="px-3 py-2.5">GST Taxable Value</th>
                  <th className="px-3 py-2.5">GST Amount</th>
                  <th className="px-3 py-2.5">Invoice Total</th>
                  <th className="px-3 py-2.5">Statement Status</th>
                  <th className="px-3 py-2.5">Agent Invoice Status</th>
                  <th className="px-3 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody>
                {statements.map((row) => (
                  <tr key={row.id} className="border-t border-slate-100 text-slate-700">
                    <td className="px-3 py-2.5 font-medium text-slate-900">
                      {row.agencyName || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-xs">{row.agencyGstin || "—"}</td>
                    <td className="px-3 py-2.5 font-mono text-xs">
                      {row.statementNumber || "—"}
                    </td>
                    <td className="px-3 py-2.5">{row.totalBookings}</td>
                    <td className="px-3 py-2.5">
                      {formatFinanceCurrency(row.grossCommission)}
                    </td>
                    <td className="px-3 py-2.5">
                      {formatFinanceCurrency(row.taxableAmount)}
                    </td>
                    <td className="px-3 py-2.5">
                      {formatFinanceCurrency(row.totalTax)}
                    </td>
                    <td className="px-3 py-2.5">
                      {formatFinanceCurrency(row.invoiceTotal)}
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusPill value={row.statementStatus} />
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusPill
                        value={row.agentSubmissionStatus}
                        title={
                          row.agentInvoiceNumber
                            ? `Agent invoice #: ${row.agentInvoiceNumber}`
                            : "Agent has not entered invoice details yet"
                        }
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            aria-label={`Actions for ${row.agencyName || "statement"}`}
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem
                            onClick={() => openDetail(row.id)}
                            className="gap-2"
                          >
                            <Eye className="h-3.5 w-3.5" /> View details
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="gap-2"
                            onClick={() =>
                              void agentCommissionInvoiceService
                                .downloadCommissionReportExcel(row.id)
                                .then(() =>
                                  showToast("Commission report downloaded", "success"),
                                )
                                .catch((error) =>
                                  showToast(extractErrorMessage(error), "error"),
                                )
                            }
                          >
                            <Download className="h-3.5 w-3.5" /> Excel report
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={!row.draftPdfAvailable}
                            className="gap-2"
                            onClick={() => {
                              if (!row.draftPdfAvailable) return;
                              void agentCommissionInvoiceService
                                .downloadDraftPdf(row.id)
                                .then(() =>
                                  showToast("Tax invoice PDF downloaded", "success"),
                                )
                                .catch((error) =>
                                  showToast(extractErrorMessage(error), "error"),
                                );
                            }}
                          >
                            <FileText className="h-3.5 w-3.5" /> Invoice PDF
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DataTable
        title="Uploaded invoices"
        subtitle={
          <>
            <span className="font-medium text-slate-600">
              {formatListCount(totalElements, "invoice")}
            </span>
            <span className="text-slate-400"> · {month}</span>
          </>
        }
        headerActions={
          <div className="flex items-center gap-2">
            <ReportFilterButton
              onClick={openFilterDrawer}
              activeCount={activeFilterCount}
              open={filterOpen}
            />
            <ReportRefreshButton
              onClick={() => void load()}
              loading={loading}
            />
          </div>
        }
        afterHeader={
          activeFilterCount > 0 ? (
            <div className="border-b border-slate-100 px-1 pb-2">
              <ReportAppliedFilters items={appliedFilterItems} />
            </div>
          ) : null
        }
        rows={rows}
        columns={columns}
        getRowId={(row) =>
          String(row.statementId ?? row.invoiceId ?? Math.random())
        }
        loading={loading}
        rowCount={totalElements}
        paginationMode="server"
        paginationModel={{ page, pageSize }}
        onPaginationModelChange={(model) => {
          setPage(model.page);
          setPageSize(model.pageSize);
        }}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        disableRowSelectionOnClick
        autoHeight
        showToolbar={false}
      />

      <ReportFilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        onReset={resetInvoiceFilters}
        onApply={applyInvoiceFilters}
        title="Filter uploaded invoices"
      >
        <section>
          <h3 className="mb-2 text-sm font-bold text-slate-900">Status filters</h3>
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-500">
                Validation Status
              </span>
              <select
                value={draftFilters.validationStatus}
                onChange={(e) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    validationStatus: e.target
                      .value as AgentCommissionValidationStatus | "",
                  }))
                }
                className="w-full cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-400 focus:outline-none"
              >
                <option value="">All</option>
                {VALIDATION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {formatStatusLabel(opt)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-500">
                Finance Status
              </span>
              <select
                value={draftFilters.financeStatus}
                onChange={(e) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    financeStatus: e.target
                      .value as AgentCommissionFinanceStatus | "",
                  }))
                }
                className="w-full cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-400 focus:outline-none"
              >
                <option value="">All</option>
                {FINANCE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {formatStatusLabel(opt)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-500">
                GST Reconciliation Status
              </span>
              <select
                value={draftFilters.gstStatus}
                onChange={(e) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    gstStatus: e.target.value as AgentCommissionGstReconStatus | "",
                  }))
                }
                className="w-full cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-400 focus:outline-none"
                title="Tracks StayCore GST reconciliation — separate from GSTR filing"
              >
                <option value="">All</option>
                {GST_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {formatStatusLabel(opt)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-500">
                Agent Submission Status
              </span>
              <select
                value={draftFilters.submissionStatus}
                onChange={(e) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    submissionStatus: e.target
                      .value as AgentCommissionSubmissionStatus | "",
                  }))
                }
                className="w-full cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-400 focus:outline-none"
              >
                <option value="">All</option>
                {SUBMISSION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {formatStatusLabel(opt)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-500">Overdue</span>
              <select
                value={draftFilters.overdueOnly ? "yes" : ""}
                onChange={(e) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    overdueOnly: e.target.value === "yes",
                  }))
                }
                className="w-full cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-400 focus:outline-none"
              >
                <option value="">All</option>
                <option value="yes">Overdue only</option>
              </select>
            </label>
          </div>
        </section>

        <section className="border-t border-slate-100 pt-5">
          <h3 className="mb-2 text-sm font-bold text-slate-900">Agency search</h3>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-500">Agency name</span>
            <input
              type="search"
              value={draftFilters.agencyName}
              onChange={(e) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  agencyName: e.target.value,
                }))
              }
              placeholder="Search agency name"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-400 focus:outline-none"
            />
          </label>
        </section>
      </ReportFilterDrawer>

      <AgentCommissionInvoiceDetailDrawer
        open={drawerOpen}
        statementId={detailStatementId}
        canAct={canAct}
        onClose={() => setDrawerOpen(false)}
        onChanged={refreshAll}
        onToast={showToast}
      />

      {batchModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-lg font-bold text-slate-900">
                Generate Statements for All Agencies
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Reporting month {month}. Idempotent — approved / issued invoices are never
                overwritten.
              </p>
            </div>
            <div className="max-h-[60vh] space-y-4 overflow-y-auto px-5 py-4 text-sm">
              {batchPhase === "running" ? (
                <div className="flex items-center gap-2 py-8 text-slate-600">
                  <Loader2 className="h-5 w-5 animate-spin" /> Running batch generation…
                </div>
              ) : null}

              {batchPhase === "preview" && batchPreview ? (
                <>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-[11px] uppercase text-slate-400">Eligible</p>
                      <p className="text-xl font-bold">{batchPreview.eligibleAgencies}</p>
                    </div>
                    <div className="rounded-lg bg-emerald-50 p-3">
                      <p className="text-[11px] uppercase text-emerald-700">New</p>
                      <p className="text-xl font-bold text-emerald-800">
                        {batchPreview.newStatements}
                      </p>
                    </div>
                    <div className="rounded-lg bg-sky-50 p-3">
                      <p className="text-[11px] uppercase text-sky-700">Refresh</p>
                      <p className="text-xl font-bold text-sky-800">
                        {batchPreview.statementsRequiringRefresh}
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-[11px] uppercase text-slate-400">Existing</p>
                      <p className="text-xl font-bold">{batchPreview.existingStatements}</p>
                    </div>
                    <div className="rounded-lg bg-amber-50 p-3">
                      <p className="text-[11px] uppercase text-amber-700">Locked</p>
                      <p className="text-xl font-bold text-amber-800">
                        {batchPreview.lockedStatements}
                      </p>
                    </div>
                    <div className="rounded-lg bg-rose-50 p-3">
                      <p className="text-[11px] uppercase text-rose-700">Errors</p>
                      <p className="text-xl font-bold text-rose-800">
                        {batchPreview.agenciesWithErrors}
                      </p>
                    </div>
                  </div>
                  {batchPreview.errorItems.length > 0 ? (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                      <p className="font-semibold">Agencies with errors</p>
                      <ul className="mt-1 list-disc pl-4">
                        {batchPreview.errorItems.slice(0, 10).map((item, idx) => (
                          <li key={`${item.agentUserId}-${idx}`}>
                            {item.agencyName || `User #${item.agentUserId}`}: {item.message}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </>
              ) : null}

              {batchPhase === "done" && batchResult ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-lg bg-emerald-50 p-3">
                    <p className="text-[11px] uppercase text-emerald-700">Created</p>
                    <p className="text-xl font-bold">{batchResult.created}</p>
                  </div>
                  <div className="rounded-lg bg-sky-50 p-3">
                    <p className="text-[11px] uppercase text-sky-700">Refreshed</p>
                    <p className="text-xl font-bold">{batchResult.refreshed}</p>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-3">
                    <p className="text-[11px] uppercase text-amber-700">Skipped</p>
                    <p className="text-xl font-bold">{batchResult.skippedLocked}</p>
                  </div>
                  <div className="rounded-lg bg-rose-50 p-3">
                    <p className="text-[11px] uppercase text-rose-700">Failed</p>
                    <p className="text-xl font-bold">{batchResult.failed}</p>
                  </div>
                  {batchResult.failedItems.length > 0 ? (
                    <div className="col-span-full rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                      <ul className="list-disc pl-4">
                        {batchResult.failedItems.map((item, idx) => (
                          <li key={`${item.agentOnboardingId}-${idx}`}>
                            {item.agencyName || "Agency"}: {item.message}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button
                type="button"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700"
                onClick={() => {
                  setBatchModalOpen(false);
                  setBatchPreview(null);
                  setBatchResult(null);
                  setBatchPhase("preview");
                }}
              >
                Close
              </button>
              {batchPhase === "preview" ? (
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => void handleConfirmBatch()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Confirm generate
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <Toast {...toast} onClose={hideToast} />
    </div>
  );
}
