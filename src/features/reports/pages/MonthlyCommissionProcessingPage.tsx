import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GridColDef, GridRowSelectionModel } from "@mui/x-data-grid";
import {
  AlertTriangle,
  Ban,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Layers,
  ListChecks,
  Loader2,
  PlayCircle,
  RotateCcw,
  Send,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { DataTable, ExportButton, formatListCount } from "@/components/ui";
import {
  DownloadToolbarButton,
  ReportSectionTabs,
} from "@/components/ui/reportToolbar";
import {
  ReportAppliedFilters,
  ReportAppliedRange,
  ReportFilterButton,
  ReportFilterDrawer,
  ReportFilterSelect,
  ReportRefreshButton,
} from "@/features/reports/components/ReportFilterDrawer";
import { formatReportingMonthLabel } from "@/features/reports/components/hotelCommissionReportUi";
import { Toast, useToast } from "@/components/ui/Toast";
import { canGenerateHotelCommissionReports } from "@/constants/roles";
import { useAuth } from "@/hooks/useAuth";
import { extractErrorMessage } from "@/features/reports/components/ReportJsonPanel";
import {
  exportStatusLabel,
  formatFinanceCurrency,
  formatStatusLabel,
  SummaryCard,
} from "@/features/reports/components/reportUiHelpers";
import { hotelCommissionProcessingService } from "@/features/reports/services/hotelCommissionProcessingService";
import type {
  CommissionBatch,
  CommissionBatchType,
  CommissionProcessingDashboard,
  CommissionProcessingRow,
  CommissionStatementStatus,
} from "@/features/reports/services/hotelCommissionProcessingTypes";
import type {
  ExportJobStatus,
  ReportExportFormat,
} from "@/features/reports/services/reportExportService";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Constants & helpers                                                 */
/* ------------------------------------------------------------------ */

type TabId = "queue" | "exceptions" | "batches";
type BulkType = Exclude<CommissionBatchType, "RETRY_FAILED">;

const EMPTY_SELECTION: GridRowSelectionModel = {
  type: "include",
  ids: new Set(),
};

const EMPTY_DASHBOARD: CommissionProcessingDashboard = {
  reportingYearMonth: "",
  currency: "INR",
  totalHotels: 0,
  draftGenerated: 0,
  readyForApproval: 0,
  exceptions: 0,
  approved: 0,
  invoiced: 0,
  issued: 0,
  approvedByMe: 0,
};

/** Queue filter statuses aligned with Approve → invoice → issue as one step. */
const STATUS_OPTIONS: { value: CommissionStatementStatus; label: string }[] = [
  { value: "DRAFT", label: "Draft" },
  { value: "VALIDATED", label: "Ready for approval" },
  { value: "ISSUED", label: "Approved & issued" },
];

const BULK_ACTIONS: Record<
  BulkType,
  { label: string; confirm: string; icon: typeof ShieldCheck }
> = {
  VALIDATE: {
    label: "Validate drafts",
    confirm: "Validate draft statements",
    icon: ShieldCheck,
  },
  APPROVE: {
    label: "Approve",
    confirm:
      "Approve selected statements and generate + issue their tax invoices",
    icon: CheckCircle2,
  },
  // Kept for type completeness / historical batches; UI no longer offers these.
  GENERATE_INVOICE: {
    label: "Generate invoices",
    confirm: "Generate invoices for approved statements",
    icon: FileText,
  },
  ISSUE_INVOICE: {
    label: "Issue invoices",
    confirm: "Issue draft invoices",
    icon: Send,
  },
};

/** Primary finance actions shown in the toolbar (Approve chains invoice + issue). */
const PRIMARY_BULK_ACTIONS: BulkType[] = ["APPROVE"];

function isQueueRowSelectable(row: CommissionProcessingRow): boolean {
  if (row.statementId == null) return false;
  const status = String(row.statementStatus ?? "").toUpperCase();
  if (status === "ISSUED" || status === "VOID") return false;
  return String(row.invoiceStatus ?? "").toUpperCase() !== "ISSUED";
}

function queueRowSelectionId(
  row: CommissionProcessingRow,
): number | string | null {
  const id = row.statementId ?? row.hotelId;
  return id == null ? null : id;
}

function eligibleQueueRowIds(
  pageRows: CommissionProcessingRow[],
): Set<number | string> {
  return new Set(
    pageRows
      .filter(isQueueRowSelectable)
      .map(queueRowSelectionId)
      .filter((id): id is number | string => id != null),
  );
}

const POLL_INTERVAL_MS = 2000;
const PAGE_SIZE_OPTIONS = [20, 50, 100];

function previousMonth(): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const FILTER_FIELD_CLASS =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100";

type QueueFilters = {
  reportingMonth: string;
  status: CommissionStatementStatus | "";
  stateCode: string;
};

const DEFAULT_QUEUE_FILTERS: QueueFilters = {
  reportingMonth: previousMonth(),
  status: "",
  stateCode: "",
};

const STATUS_SELECT_OPTIONS = [
  { value: "", label: "All statuses" },
  ...STATUS_OPTIONS.map((s) => ({ value: s.value, label: s.label })),
];

const QUEUE_GRID_SX = {
  "& .MuiDataGrid-cell": {
    alignItems: "flex-start",
    py: 1,
  },
  "& .MuiDataGrid-columnHeaderCheckbox .MuiDataGrid-columnHeaderTitleContainer": {
    display: "none",
  },
} as const;

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-IN", { hour12: true });
}

const STATUS_TONES: Record<string, string> = {
  VALIDATED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  APPROVED: "bg-blue-50 text-blue-700 ring-blue-200",
  INVOICED: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  ISSUED: "bg-teal-50 text-teal-700 ring-teal-200",
  DRAFT: "bg-slate-100 text-slate-700 ring-slate-200",
  PENDING_REVIEW: "bg-amber-50 text-amber-800 ring-amber-200",
  VOID: "bg-slate-100 text-slate-500 ring-slate-200",
  // batch + item statuses
  QUEUED: "bg-slate-100 text-slate-700 ring-slate-200",
  RUNNING: "bg-sky-50 text-sky-800 ring-sky-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  FAILED: "bg-rose-50 text-rose-700 ring-rose-200",
  CANCELLED: "bg-slate-100 text-slate-500 ring-slate-200",
  SUCCESS: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  SKIPPED: "bg-slate-100 text-slate-600 ring-slate-200",
  EXCEPTION: "bg-amber-50 text-amber-800 ring-amber-200",
};

function StatusPill({
  value,
  hasValidationErrors = false,
}: {
  value?: string | null;
  /** When DRAFT failed validation, show it as needing a fix (not a plain draft). */
  hasValidationErrors?: boolean;
}) {
  if (!value) return <span className="text-slate-400">—</span>;
  const status = String(value).toUpperCase();
  const needsFix = hasValidationErrors && status === "DRAFT";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
        needsFix
          ? STATUS_TONES.EXCEPTION
          : (STATUS_TONES[status] ?? "bg-slate-100 text-slate-700 ring-slate-200"),
      )}
      title={
        needsFix
          ? "Draft blocked by validation errors — see Exceptions / Validation column"
          : undefined
      }
    >
      {needsFix ? "Draft — needs fix" : formatStatusLabel(value)}
    </span>
  );
}

function ErrorChips({ errors }: { errors: string[] }) {
  if (errors.length === 0) return <span className="text-slate-400">—</span>;
  const shown = errors.slice(0, 2);
  return (
    <div className="flex flex-wrap items-center gap-1" title={errors.join(", ")}>
      {shown.map((code) => (
        <span
          key={code}
          className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200"
        >
          {formatStatusLabel(code)}
        </span>
      ))}
      {errors.length > shown.length ? (
        <span className="text-[11px] font-semibold text-slate-500">
          +{errors.length - shown.length}
        </span>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function MonthlyCommissionProcessingPage() {
  const { user } = useAuth();
  const canAct = canGenerateHotelCommissionReports(user?.roles);
  const { toast, showToast, hideToast } = useToast();

  const [appliedFilters, setAppliedFilters] =
    useState<QueueFilters>(DEFAULT_QUEUE_FILTERS);
  const [draftFilters, setDraftFilters] =
    useState<QueueFilters>(DEFAULT_QUEUE_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [tab, setTab] = useState<TabId>("queue");

  const month = appliedFilters.reportingMonth;
  const statusFilter = appliedFilters.status;
  const stateFilter = appliedFilters.stateCode;

  const [dashboard, setDashboard] =
    useState<CommissionProcessingDashboard>(EMPTY_DASHBOARD);
  const [dashboardLoading, setDashboardLoading] = useState(true);

  // queue
  const [approvedByMeFilter, setApprovedByMeFilter] = useState(false);
  const [rows, setRows] = useState<CommissionProcessingRow[]>([]);
  const [queuePage, setQueuePage] = useState(0);
  const [queueSize, setQueueSize] = useState(20);
  const [queueTotal, setQueueTotal] = useState(0);
  const [queueLoading, setQueueLoading] = useState(true);
  const [selection, setSelection] = useState<GridRowSelectionModel>(EMPTY_SELECTION);
  const [selectAllEligible, setSelectAllEligible] = useState(false);
  /** Avoid clearing select-all when we update the grid selection programmatically. */
  const selectionSyncRef = useRef(false);

  // exceptions
  const [exceptionRows, setExceptionRows] = useState<CommissionProcessingRow[]>([]);
  const [exceptionPage, setExceptionPage] = useState(0);
  const [exceptionSize, setExceptionSize] = useState(20);
  const [exceptionTotal, setExceptionTotal] = useState(0);
  const [exceptionLoading, setExceptionLoading] = useState(false);

  // batches
  const [batches, setBatches] = useState<CommissionBatch[]>([]);
  const [batchPage, setBatchPage] = useState(0);
  const [batchTotal, setBatchTotal] = useState(0);
  const [batchLoading, setBatchLoading] = useState(false);
  const [activeBatch, setActiveBatch] = useState<CommissionBatch | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [downloadingBatchId, setDownloadingBatchId] = useState<number | null>(null);
  const [confirmAction, setConfirmAction] = useState<BulkType | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<ExportJobStatus | null>(null);

  const selectedStatementIds = useMemo(() => {
    if (selection.type !== "include") return [] as number[];
    return Array.from(selection.ids)
      .map((id) => Number(id))
      .filter((id) => Number.isFinite(id));
  }, [selection]);

  const batchActive = Boolean(activeBatch?.active);

  /* ----------------------------- loaders ----------------------------- */

  const loadDashboard = useCallback(async () => {
    setDashboardLoading(true);
    try {
      setDashboard(await hotelCommissionProcessingService.getDashboard(month));
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setDashboardLoading(false);
    }
  }, [month, showToast]);

  const loadQueue = useCallback(async () => {
    setQueueLoading(true);
    try {
      const data = await hotelCommissionProcessingService.listStatements({
        reportingYearMonth: month,
        statementStatus: approvedByMeFilter ? "" : statusFilter,
        approvedByMe: approvedByMeFilter || undefined,
        stateCode: stateFilter,
        page: queuePage,
        size: queueSize,
      });
      setRows(data.content);
      setQueueTotal(data.totalElements);
    } catch (error) {
      setRows([]);
      setQueueTotal(0);
      showToast(extractErrorMessage(error), "error");
    } finally {
      setQueueLoading(false);
    }
  }, [
    approvedByMeFilter,
    month,
    queuePage,
    queueSize,
    showToast,
    stateFilter,
    statusFilter,
  ]);

  const loadExceptions = useCallback(async () => {
    setExceptionLoading(true);
    try {
      const data = await hotelCommissionProcessingService.listExceptions(
        month,
        exceptionPage,
        exceptionSize,
      );
      setExceptionRows(data.content);
      setExceptionTotal(data.totalElements);
    } catch (error) {
      setExceptionRows([]);
      setExceptionTotal(0);
      showToast(extractErrorMessage(error), "error");
    } finally {
      setExceptionLoading(false);
    }
  }, [exceptionPage, exceptionSize, month, showToast]);

  const loadBatches = useCallback(async () => {
    setBatchLoading(true);
    try {
      const data = await hotelCommissionProcessingService.listBatches(
        month,
        batchPage,
        20,
      );
      setBatches(data.content);
      setBatchTotal(data.totalElements);
      // Resume tracking a batch that is still running (e.g. after a page reload).
      setActiveBatch((current) => {
        if (current) return current;
        return data.content.find((b) => b.active) ?? null;
      });
    } catch (error) {
      setBatches([]);
      setBatchTotal(0);
      showToast(extractErrorMessage(error), "error");
    } finally {
      setBatchLoading(false);
    }
  }, [batchPage, month, showToast]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadDashboard(), loadQueue(), loadBatches()]);
    if (tab === "exceptions") await loadExceptions();
  }, [loadBatches, loadDashboard, loadExceptions, loadQueue, tab]);

  useEffect(() => {
    if (canAct) void loadDashboard();
  }, [canAct, loadDashboard]);

  useEffect(() => {
    if (canAct) void loadQueue();
  }, [canAct, loadQueue]);

  useEffect(() => {
    if (canAct) void loadBatches();
  }, [canAct, loadBatches]);

  useEffect(() => {
    if (canAct && tab === "exceptions") void loadExceptions();
  }, [canAct, loadExceptions, tab]);

  // New month → new world: drop selection, tracked batch, and paging.
  useEffect(() => {
    setSelection(EMPTY_SELECTION);
    setSelectAllEligible(false);
    setApprovedByMeFilter(false);
    setQueuePage(0);
    setExceptionPage(0);
    setBatchPage(0);
    setActiveBatch(null);
  }, [month]);

  const syncPageSelectionForSelectAll = useCallback(
    (pageRows: CommissionProcessingRow[]) => {
      const pageEligible = eligibleQueueRowIds(pageRows);
      selectionSyncRef.current = true;
      setSelection((prev) => {
        const next =
          prev.type === "include" ? new Set(prev.ids) : new Set<number | string>();
        for (const row of pageRows) {
          const id = queueRowSelectionId(row);
          if (id == null) continue;
          if (pageEligible.has(id)) {
            next.add(id);
          } else {
            next.delete(id);
          }
        }
        return { type: "include", ids: next };
      });
    },
    [],
  );

  const handleSelectAllEligibleChange = (checked: boolean) => {
    setSelectAllEligible(checked);
    if (!checked) {
      setSelection(EMPTY_SELECTION);
      return;
    }
    syncPageSelectionForSelectAll(rows);
  };

  // Keep visible row checkboxes in sync when "select all eligible" is on.
  useEffect(() => {
    if (!selectAllEligible) return;
    syncPageSelectionForSelectAll(rows);
  }, [rows, selectAllEligible, syncPageSelectionForSelectAll]);

  // Drop issued / void rows from the selection after refresh (e.g. just approved).
  useEffect(() => {
    const blocked = new Set(
      rows
        .filter((row) => !isQueueRowSelectable(row))
        .map((row) => row.statementId)
        .filter((id): id is number => id != null),
    );
    if (blocked.size === 0) return;
    setSelection((prev) => {
      if (prev.type !== "include") return prev;
      const next = new Set(
        Array.from(prev.ids).filter((id) => !blocked.has(Number(id))),
      );
      if (next.size === prev.ids.size) return prev;
      return { type: "include", ids: next };
    });
  }, [rows]);

  /* ----------------------------- polling ----------------------------- */

  const refreshAllRef = useRef(refreshAll);
  refreshAllRef.current = refreshAll;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  const activeBatchId = activeBatch?.id ?? null;
  const activeBatchRunning = activeBatch?.active ?? false;

  useEffect(() => {
    if (activeBatchId == null || !activeBatchRunning) return;
    let cancelled = false;
    const timer = window.setInterval(() => {
      void (async () => {
        try {
          const next = await hotelCommissionProcessingService.getBatch(activeBatchId);
          if (cancelled) return;
          setActiveBatch(next);
          if (!next.active) {
            window.clearInterval(timer);
            const problems = next.failedCount + next.exceptionCount;
            showToastRef.current(
              next.batchStatus === "FAILED"
                ? `Batch #${next.id} failed: ${next.errorSummary ?? "unexpected error"}`
                : `Batch #${next.id} finished — ${next.successCount} done, ${next.skippedCount} skipped, ${problems} need attention`,
              next.batchStatus === "FAILED" || problems > 0 ? "error" : "success",
            );
            void refreshAllRef.current();
          }
        } catch {
          // transient poll failure: keep polling
        }
      })();
    }, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeBatchId, activeBatchRunning]);

  /* ----------------------------- actions ----------------------------- */

  const eligibleCount = (type: BulkType): number => {
    switch (type) {
      case "APPROVE":
        // Approve advances VALIDATED / APPROVED / INVOICED through to ISSUED.
        return (
          dashboard.readyForApproval + dashboard.approved + dashboard.invoiced
        );
      case "GENERATE_INVOICE":
        return dashboard.approved;
      case "ISSUE_INVOICE":
        return dashboard.invoiced;
      case "VALIDATE":
        return Math.max(
          dashboard.draftGenerated -
            dashboard.readyForApproval -
            dashboard.approved -
            dashboard.invoiced -
            dashboard.issued,
          0,
        );
    }
  };

  const scopeCount = (type: BulkType): number =>
    selectAllEligible ? eligibleCount(type) : selectedStatementIds.length;

  const retryCandidate = useMemo(() => {
    if (
      activeBatch &&
      !activeBatch.active &&
      activeBatch.failedCount + activeBatch.exceptionCount > 0
    ) {
      return activeBatch;
    }
    return (
      batches.find(
        (b) => !b.active && b.failedCount + b.exceptionCount > 0,
      ) ?? null
    );
  }, [activeBatch, batches]);

  const runBulk = async (type: BulkType) => {
    setSubmitting(true);
    try {
      const batch = await hotelCommissionProcessingService.startBatch({
        batchType: type,
        reportingYearMonth: month,
        selectAllEligible,
        statementIds: selectAllEligible ? undefined : selectedStatementIds,
        stateCode: selectAllEligible ? stateFilter : undefined,
      });
      setActiveBatch(batch);
      setSelection(EMPTY_SELECTION);
      setSelectAllEligible(false);
      setConfirmAction(null);
      showToast(`Batch #${batch.id} queued (${batch.totalCount} items)`, "success");
      void loadBatches();
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const runRetry = async (batch: CommissionBatch) => {
    setSubmitting(true);
    try {
      const next = await hotelCommissionProcessingService.retryFailed(batch.id);
      setActiveBatch(next);
      showToast(`Retry batch #${next.id} queued (${next.totalCount} items)`, "success");
      void loadBatches();
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const downloadResults = async (batchId: number) => {
    setDownloadingBatchId(batchId);
    try {
      await hotelCommissionProcessingService.downloadResults(batchId);
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setDownloadingBatchId(null);
    }
  };

  const handleExport = async (format: ReportExportFormat) => {
    setExporting(true);
    setExportStatus("QUEUED");
    try {
      const exportScope = tab === "exceptions" ? "EXCEPTIONS" : "QUEUE";
      await hotelCommissionProcessingService.exportQueue(
        {
          reportingYearMonth: month,
          currency: dashboard.currency || "INR",
          statementStatus:
            exportScope === "QUEUE" && !approvedByMeFilter ? statusFilter : "",
          approvedByMe:
            exportScope === "QUEUE" ? approvedByMeFilter || undefined : undefined,
          stateCode: exportScope === "QUEUE" ? stateFilter || undefined : undefined,
          exportScope,
        },
        format,
        setExportStatus,
      );
      showToast(
        exportScope === "EXCEPTIONS"
          ? "Commission exceptions export downloaded"
          : "Commission processing export downloaded",
        "success",
      );
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setExporting(false);
      setExportStatus(null);
    }
  };

  const activeFilterCount = useMemo(
    () =>
      (appliedFilters.reportingMonth !== previousMonth() ? 1 : 0) +
      (appliedFilters.status ? 1 : 0) +
      (appliedFilters.stateCode.trim() ? 1 : 0) +
      (approvedByMeFilter ? 1 : 0),
    [appliedFilters, approvedByMeFilter],
  );

  const appliedFilterItems = useMemo(
    () => [
      {
        label: "Month",
        value: formatReportingMonthLabel(appliedFilters.reportingMonth),
      },
      appliedFilters.status
        ? {
            label: "Status",
            value:
              STATUS_OPTIONS.find((s) => s.value === appliedFilters.status)
                ?.label ?? formatStatusLabel(appliedFilters.status),
          }
        : null,
      appliedFilters.stateCode.trim()
        ? { label: "State (GST)", value: appliedFilters.stateCode.trim() }
        : null,
      approvedByMeFilter ? { label: "Approved by me", value: "Yes" } : null,
    ],
    [appliedFilters, approvedByMeFilter],
  );

  const openFilterDrawer = () => {
    setDraftFilters(appliedFilters);
    setFilterOpen(true);
  };

  const applyQueueFilters = () => {
    setAppliedFilters({
      ...draftFilters,
      stateCode: draftFilters.stateCode.replace(/\D/g, "").slice(0, 2),
    });
    setApprovedByMeFilter(false);
    setQueuePage(0);
    setFilterOpen(false);
  };

  const resetQueueFilters = () => {
    setDraftFilters(DEFAULT_QUEUE_FILTERS);
    setAppliedFilters(DEFAULT_QUEUE_FILTERS);
    setApprovedByMeFilter(false);
    setQueuePage(0);
    setFilterOpen(false);
  };

  const applyStatusKpi = (status: CommissionStatementStatus | "") => {
    setTab("queue");
    setApprovedByMeFilter(false);
    setAppliedFilters((prev) => ({ ...prev, status }));
    setDraftFilters((prev) => ({ ...prev, status }));
    setQueuePage(0);
  };

  const applyApprovedByMeKpi = () => {
    setTab("queue");
    setAppliedFilters((prev) => ({ ...prev, status: "" }));
    setDraftFilters((prev) => ({ ...prev, status: "" }));
    setApprovedByMeFilter(true);
    setQueuePage(0);
  };

  /* ----------------------------- columns ----------------------------- */

  const hotelColumn: GridColDef<CommissionProcessingRow> = useMemo(
    () => ({
      field: "hotelName",
      headerName: "Hotel",
      flex: 1.3,
      minWidth: 200,
      sortable: false,
      renderCell: ({ row }) => (
        <div
          className="min-w-0 py-0.5"
          title={row.hotelId ? `Hotel ID: ${row.hotelId}` : undefined}
        >
          <p className="line-clamp-2 font-semibold leading-snug text-slate-900">
            {row.hotelName || "—"}
          </p>
        </div>
      ),
    }),
    [],
  );

  const queueColumns = useMemo<GridColDef<CommissionProcessingRow>[]>(
    () => [
      hotelColumn,
      {
        field: "stateCode",
        headerName: "State",
        width: 80,
        sortable: false,
        renderCell: ({ row }) => row.stateCode || "—",
      },
      {
        field: "statementNumber",
        headerName: "Statement",
        minWidth: 170,
        sortable: false,
        renderCell: ({ row }) => (
          <span className="font-mono text-[12px]">{row.statementNumber || "—"}</span>
        ),
      },
      {
        field: "totalBookings",
        headerName: "Bookings",
        width: 96,
        align: "right",
        headerAlign: "right",
        sortable: false,
        valueGetter: (_, row) =>
          row.totalBookings == null
            ? "—"
            : row.totalBookings.toLocaleString("en-IN"),
      },
      {
        field: "netCommission",
        headerName: "Net commission",
        minWidth: 128,
        align: "right",
        headerAlign: "right",
        sortable: false,
        renderCell: ({ row }) => formatFinanceCurrency(row.netCommission, row.currency),
      },
      {
        field: "totalTax",
        headerName: "GST",
        minWidth: 108,
        align: "right",
        headerAlign: "right",
        sortable: false,
        renderCell: ({ row }) => formatFinanceCurrency(row.totalTax, row.currency),
      },
      {
        field: "invoiceTotal",
        headerName: "Invoice total",
        minWidth: 128,
        align: "right",
        headerAlign: "right",
        sortable: false,
        renderCell: ({ row }) => formatFinanceCurrency(row.invoiceTotal, row.currency),
      },
      {
        field: "statementStatus",
        headerName: "Status",
        width: 150,
        sortable: false,
        renderCell: ({ row }) => (
          <StatusPill
            value={row.statementStatus}
            hasValidationErrors={row.validationErrors.length > 0}
          />
        ),
      },
      {
        field: "invoiceNumber",
        headerName: "Invoice",
        minWidth: 160,
        sortable: false,
        renderCell: ({ row }) =>
          row.invoiceNumber ? (
            <div className="min-w-0">
              <p className="truncate font-mono text-[12px]">{row.invoiceNumber}</p>
              <p className="text-[10px] text-slate-500">
                {formatStatusLabel(row.invoiceStatus)}
              </p>
            </div>
          ) : (
            "—"
          ),
      },
      {
        field: "approvedByEmail",
        headerName: "Approved by",
        minWidth: 180,
        sortable: false,
        renderCell: ({ row }) => row.approvedByEmail || "—",
      },
      {
        field: "approvedAt",
        headerName: "Approved at",
        minWidth: 150,
        sortable: false,
        renderCell: ({ row }) => formatDateTime(row.approvedAt),
      },
      {
        field: "validationErrors",
        headerName: "Validation",
        minWidth: 160,
        flex: 0.8,
        sortable: false,
        renderCell: ({ row }) => <ErrorChips errors={row.validationErrors} />,
      },
    ],
    [hotelColumn],
  );

  const exceptionColumns = useMemo<GridColDef<CommissionProcessingRow>[]>(
    () => [
      hotelColumn,
      {
        field: "stateCode",
        headerName: "State",
        width: 80,
        sortable: false,
        renderCell: ({ row }) => row.stateCode || "—",
      },
      {
        field: "statementStatus",
        headerName: "Status",
        width: 150,
        sortable: false,
        renderCell: ({ row }) => (
          <StatusPill
            value={row.statementStatus}
            hasValidationErrors={row.validationErrors.length > 0}
          />
        ),
      },
      {
        field: "validationErrors",
        headerName: "Validation errors",
        flex: 2,
        minWidth: 280,
        sortable: false,
        renderCell: ({ row }) => (
          <div className="flex flex-wrap gap-1 py-1">
            {row.validationErrors.length === 0
              ? "—"
              : row.validationErrors.map((code) => (
                  <span
                    key={code}
                    className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200"
                  >
                    {formatStatusLabel(code)}
                  </span>
                ))}
          </div>
        ),
      },
    ],
    [hotelColumn],
  );

  const batchColumns = useMemo<GridColDef<CommissionBatch>[]>(
    () => [
      {
        field: "id",
        headerName: "Batch",
        width: 90,
        renderCell: ({ row }) => (
          <span className="font-semibold text-slate-800">#{row.id}</span>
        ),
      },
      {
        field: "batchType",
        headerName: "Action",
        minWidth: 160,
        renderCell: ({ row }) => (
          <span>
            {formatStatusLabel(row.batchType)}
            {row.batchType === "RETRY_FAILED" && row.effectiveType
              ? ` (${formatStatusLabel(row.effectiveType)})`
              : ""}
          </span>
        ),
      },
      {
        field: "batchStatus",
        headerName: "Status",
        width: 120,
        renderCell: ({ row }) => <StatusPill value={row.batchStatus} />,
      },
      {
        field: "progress",
        headerName: "Progress",
        minWidth: 150,
        sortable: false,
        renderCell: ({ row }) => (
          <span className="tabular-nums">
            {row.processedCount}/{row.totalCount} ({row.progressPercent}%)
          </span>
        ),
      },
      {
        field: "successCount",
        headerName: "Done",
        width: 80,
        type: "number",
      },
      {
        field: "skippedCount",
        headerName: "Skipped",
        width: 90,
        type: "number",
      },
      {
        field: "exceptionCount",
        headerName: "Exceptions",
        width: 100,
        type: "number",
      },
      {
        field: "failedCount",
        headerName: "Failed",
        width: 80,
        type: "number",
      },
      {
        field: "createdAt",
        headerName: "Created",
        minWidth: 170,
        renderCell: ({ row }) => formatDateTime(row.createdAt),
      },
      {
        field: "actions",
        headerName: "",
        minWidth: 230,
        sortable: false,
        renderCell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[12px] font-semibold text-[#2f3d95] hover:bg-slate-50"
              onClick={() => setActiveBatch(row)}
            >
              <Layers className="h-3.5 w-3.5" />
              Track
            </button>
            <button
              type="button"
              disabled={downloadingBatchId === row.id}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[12px] font-semibold text-[#2f3d95] hover:bg-slate-50 disabled:opacity-60"
              onClick={() => void downloadResults(row.id)}
            >
              {downloadingBatchId === row.id ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              CSV
            </button>
            {!row.active && row.failedCount + row.exceptionCount > 0 ? (
              <button
                type="button"
                disabled={submitting || batchActive}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-[12px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                onClick={() => void runRetry(row)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry
              </button>
            ) : null}
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [batchActive, downloadingBatchId, submitting],
  );

  /* ------------------------------ render ------------------------------ */

  if (!canAct) {
    return (
      <div className="p-6 text-sm text-slate-600">
        You do not have access to Monthly Commission Processing.
      </div>
    );
  }

  const bulkDisabled = (type: BulkType) =>
    submitting || batchActive || scopeCount(type) === 0;

  const failedForRetry = retryCandidate
    ? retryCandidate.failedCount + retryCandidate.exceptionCount
    : 0;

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
          <div className="overflow-hidden rounded-2xl border border-indigo-100 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-blue-700 text-white shadow-sm">
                  <ClipboardCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h1 className="truncate text-lg font-bold text-slate-900">
                    Monthly Commission Processing
                  </h1>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Validate drafts, then approve to generate and issue tax invoices
                    in one step.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ReportAppliedRange
                  detail={formatReportingMonthLabel(month)}
                />
                <ReportFilterButton
                  onClick={openFilterDrawer}
                  activeCount={activeFilterCount}
                  open={filterOpen}
                  label="Filters"
                />
                <ExportButton
                  iconOnly
                  disabled={exporting || dashboardLoading}
                  exporting={exporting}
                  exportingLabel={
                    exportStatusLabel(exportStatus) || "Exporting…"
                  }
                  onExportExcel={() => void handleExport("EXCEL")}
                  onExportCSV={() => void handleExport("CSV")}
                  onExportPDF={() => void handleExport("PDF")}
                />
                <ReportRefreshButton
                  onClick={() => void refreshAll()}
                  loading={dashboardLoading || queueLoading}
                />
              </div>
            </div>
            <div className="border-t border-slate-100 px-4 py-2.5">
              <ReportAppliedFilters items={appliedFilterItems} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
            <SummaryCard
              label="Total Hotels"
              value={dashboardLoading ? "…" : dashboard.totalHotels.toLocaleString("en-IN")}
              icon={Building2}
              tone="indigo"
            />
            <SummaryCard
              label="Draft Generated"
              value={dashboardLoading ? "…" : dashboard.draftGenerated.toLocaleString("en-IN")}
              icon={FileText}
              tone="sky"
              active={tab === "queue" && statusFilter === "" && !approvedByMeFilter}
              onClick={() => applyStatusKpi("")}
            />
            <SummaryCard
              label="Ready for Approval"
              value={dashboardLoading ? "…" : dashboard.readyForApproval.toLocaleString("en-IN")}
              icon={ShieldCheck}
              tone="emerald"
              active={tab === "queue" && statusFilter === "VALIDATED" && !approvedByMeFilter}
              onClick={() => applyStatusKpi("VALIDATED")}
            />
            <SummaryCard
              label="Exceptions"
              value={dashboardLoading ? "…" : dashboard.exceptions.toLocaleString("en-IN")}
              icon={AlertTriangle}
              tone="amber"
              active={tab === "exceptions"}
              onClick={() => setTab("exceptions")}
            />
            <SummaryCard
              label="Approved & issued"
              value={dashboardLoading ? "…" : dashboard.issued.toLocaleString("en-IN")}
              icon={CheckCircle2}
              tone="emerald"
              active={tab === "queue" && statusFilter === "ISSUED" && !approvedByMeFilter}
              onClick={() => applyStatusKpi("ISSUED")}
            />
            <SummaryCard
              label="Approved by me"
              value={dashboardLoading ? "…" : dashboard.approvedByMe.toLocaleString("en-IN")}
              icon={UserCheck}
              tone="indigo"
              active={tab === "queue" && approvedByMeFilter}
              onClick={applyApprovedByMeKpi}
            />
          </div>

          {activeBatch ? (
            <BatchProgressPanel
              batch={activeBatch}
              downloading={downloadingBatchId === activeBatch.id}
              retrying={submitting}
              onDownload={() => void downloadResults(activeBatch.id)}
              onRetry={() => void runRetry(activeBatch)}
              onDismiss={() => setActiveBatch(null)}
            />
          ) : null}

          <ReportSectionTabs
            activeId={tab}
            onChange={(id) => setTab(id as TabId)}
            tabs={[
              { id: "queue", label: "Queue", icon: ListChecks, badge: queueTotal },
              {
                id: "exceptions",
                label: "Exceptions",
                icon: AlertTriangle,
                badge: dashboard.exceptions,
              },
              { id: "batches", label: "Batches", icon: Layers, badge: batchTotal },
            ]}
          />

          {tab === "queue" ? (
            <DataTable
              title="Commission queue"
              subtitle={
                <>
                  <span className="font-medium text-slate-600">
                    {formatListCount(queueTotal, "statement")}
                  </span>
                  <span className="text-slate-400">
                    {" "}
                    · {formatReportingMonthLabel(month)}
                  </span>
                  {selectAllEligible ? (
                    <span className="ml-1 font-semibold text-[#2f3d95]">
                      · all eligible selected
                    </span>
                  ) : selectedStatementIds.length > 0 ? (
                    <span className="ml-1 font-semibold text-[#2f3d95]">
                      · {selectedStatementIds.length} selected
                    </span>
                  ) : null}
                </>
              }
              afterHeader={
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-3 py-2">
                  <label
                    className="flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-slate-700"
                    title="Select every eligible statement for this month and filter. Issued or void rows cannot be selected."
                  >
                    <input
                      type="checkbox"
                      checked={selectAllEligible}
                      onChange={(e) =>
                        handleSelectAllEligibleChange(e.target.checked)
                      }
                      className="h-3.5 w-3.5 accent-[#2f3d95]"
                    />
                    Select all eligible
                    {stateFilter ? ` (state ${stateFilter})` : ""}
                  </label>
                  <span className="mx-1 h-4 w-px bg-slate-200" />
                  {PRIMARY_BULK_ACTIONS.map((type) => {
                    const meta = BULK_ACTIONS[type];
                    const Icon = meta.icon;
                    const count = scopeCount(type);
                    return (
                      <button
                        key={type}
                        type="button"
                        disabled={bulkDisabled(type)}
                        onClick={() => setConfirmAction(type)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2f3d95] px-3 text-[12px] font-semibold text-white hover:bg-[#26317a] disabled:cursor-not-allowed disabled:opacity-50"
                        title="Approve, generate invoice, and issue in one step"
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {meta.label}
                        {count > 0 ? ` (${count})` : ""}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={bulkDisabled("VALIDATE")}
                    onClick={() => setConfirmAction("VALIDATE")}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-semibold text-[#2f3d95] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Validate drafts
                  </button>
                  <button
                    type="button"
                    disabled={submitting || batchActive || !retryCandidate}
                    onClick={() => retryCandidate && void runRetry(retryCandidate)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 text-[12px] font-semibold text-amber-800 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry failed{failedForRetry > 0 ? ` (${failedForRetry})` : ""}
                  </button>
                </div>
              }
              rows={rows}
              columns={queueColumns}
              getRowId={(row) => row.statementId ?? row.hotelId}
              loading={queueLoading}
              paginationMode="server"
              rowCount={queueTotal}
              paginationModel={{ page: queuePage, pageSize: queueSize }}
              onPaginationModelChange={(model) => {
                if (model.page !== queuePage) setQueuePage(model.page);
                if (model.pageSize !== queueSize) {
                  setQueueSize(model.pageSize);
                  setQueuePage(0);
                }
              }}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              checkboxSelection
              keepNonExistentRowsSelected
              rowSelectionModel={selection}
              onRowSelectionModelChange={(model) => {
                setSelection(model);
                if (selectionSyncRef.current) {
                  selectionSyncRef.current = false;
                  return;
                }
                setSelectAllEligible(false);
              }}
              isRowSelectable={(params) =>
                isQueueRowSelectable(params.row as CommissionProcessingRow)
              }
              disableRowSelectionOnClick
              disableColumnFilter
              showToolbar={false}
              showExport={false}
              allowHorizontalScroll
              getRowHeight={() => "auto"}
              sx={QUEUE_GRID_SX}
              localeText={{
                noRowsLabel:
                  "No statements for this month yet. Drafts are generated on the 1st of every month.",
              }}
            />
          ) : null}

          {tab === "exceptions" ? (
            <DataTable
              title="Validation exceptions"
              subtitle={
                <span className="font-medium text-slate-600">
                  {formatListCount(exceptionTotal, "exception")} ·{" "}
                  {formatReportingMonthLabel(month)}
                </span>
              }
              rows={exceptionRows}
              columns={exceptionColumns}
              getRowId={(row) => row.statementId ?? row.hotelId}
              loading={exceptionLoading}
              paginationMode="server"
              rowCount={exceptionTotal}
              paginationModel={{ page: exceptionPage, pageSize: exceptionSize }}
              onPaginationModelChange={(model) => {
                if (model.page !== exceptionPage) setExceptionPage(model.page);
                if (model.pageSize !== exceptionSize) {
                  setExceptionSize(model.pageSize);
                  setExceptionPage(0);
                }
              }}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              disableRowSelectionOnClick
              disableColumnFilter
              showToolbar={false}
              showExport={false}
              allowHorizontalScroll
              getRowHeight={() => "auto"}
              localeText={{
                noRowsLabel:
                  "No open exceptions. Fix hotel finance details, then run Validate drafts.",
              }}
            />
          ) : null}

          {tab === "batches" ? (
            <DataTable
              title="Processing batches"
              subtitle={
                <span className="font-medium text-slate-600">
                  {formatListCount(batchTotal, "batch")} ·{" "}
                  {formatReportingMonthLabel(month)}
                </span>
              }
              rows={batches}
              columns={batchColumns}
              getRowId={(row) => row.id}
              loading={batchLoading}
              paginationMode="server"
              rowCount={batchTotal}
              paginationModel={{ page: batchPage, pageSize: 20 }}
              onPaginationModelChange={(model) => {
                if (model.page !== batchPage) setBatchPage(model.page);
              }}
              pageSizeOptions={[20]}
              disableRowSelectionOnClick
              disableColumnFilter
              showToolbar={false}
              showExport={false}
              allowHorizontalScroll
              localeText={{ noRowsLabel: "No batches have run for this month." }}
            />
          ) : null}
        </div>
      </div>

      <ReportFilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        onReset={resetQueueFilters}
        onApply={applyQueueFilters}
        title="Filters"
        resetLabel="Reset"
        applyLabel="Apply"
      >
        <section>
          <h3 className="mb-2 text-sm font-bold text-slate-900">
            Reporting period
          </h3>
          <label className="block text-sm">
            <span className="mb-1 block text-xs font-medium text-slate-600">
              Reporting month
            </span>
            <input
              type="month"
              className={FILTER_FIELD_CLASS}
              max={currentMonth()}
              value={draftFilters.reportingMonth}
              onChange={(event) => {
                if (!event.target.value) return;
                setDraftFilters((prev) => ({
                  ...prev,
                  reportingMonth: event.target.value,
                }));
              }}
            />
          </label>
        </section>

        <section className="border-t border-slate-100 pt-5">
          <h3 className="mb-2 text-sm font-bold text-slate-900">Queue filters</h3>
          <div className="space-y-3">
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-medium text-slate-600">
                Statement status
              </span>
              <ReportFilterSelect
                aria-label="Statement status"
                value={draftFilters.status}
                options={STATUS_SELECT_OPTIONS}
                onChange={(value) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    status: value as CommissionStatementStatus | "",
                  }))
                }
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-medium text-slate-600">
                State code (GST)
              </span>
              <input
                className={FILTER_FIELD_CLASS}
                value={draftFilters.stateCode}
                onChange={(event) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    stateCode: event.target.value.replace(/\D/g, "").slice(0, 2),
                  }))
                }
                placeholder="e.g. 27"
                inputMode="numeric"
                aria-label="State code filter"
              />
            </label>
          </div>
        </section>
      </ReportFilterDrawer>

      {confirmAction ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              {BULK_ACTIONS[confirmAction].confirm}?
            </h3>
            <p className="mt-2 text-[13px] text-slate-600">
              {selectAllEligible
                ? `This applies to all eligible statements for ${month}${
                    stateFilter ? ` in state ${stateFilter}` : ""
                  } (about ${eligibleCount(confirmAction)}).`
                : `This applies to ${selectedStatementIds.length} selected statement(s) for ${month}.`}{" "}
              Ineligible or already-processed statements are skipped, and the batch
              runs in the background.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                disabled={submitting}
                className="h-9 rounded-lg border border-slate-200 px-4 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void runBulk(confirmAction)}
                disabled={submitting}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#2f3d95] px-4 text-[13px] font-semibold text-white hover:bg-[#26317a] disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <PlayCircle className="h-4 w-4" />
                )}
                Start batch
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Batch progress panel                                                */
/* ------------------------------------------------------------------ */

function BatchProgressPanel({
  batch,
  downloading,
  retrying,
  onDownload,
  onRetry,
  onDismiss,
}: {
  batch: CommissionBatch;
  downloading: boolean;
  retrying: boolean;
  onDownload: () => void;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const problems = batch.failedCount + batch.exceptionCount;
  const barTone =
    batch.batchStatus === "FAILED"
      ? "bg-rose-500"
      : batch.active
        ? "bg-sky-500"
        : problems > 0
          ? "bg-amber-500"
          : "bg-emerald-500";

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {batch.active ? (
            <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
          ) : batch.batchStatus === "FAILED" ? (
            <Ban className="h-4 w-4 text-rose-600" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          )}
          <p className="text-[13px] font-semibold text-slate-900">
            Batch #{batch.id} ·{" "}
            {formatStatusLabel(batch.effectiveType ?? batch.batchType)}
            {batch.batchType === "RETRY_FAILED" ? " (retry)" : ""}
          </p>
          <StatusPill value={batch.batchStatus} />
        </div>
        <div className="flex items-center gap-2">
          <DownloadToolbarButton
            onClick={onDownload}
            busy={downloading}
            tooltip="Download results (CSV)"
          />
          {!batch.active && problems > 0 ? (
            <button
              type="button"
              disabled={retrying}
              onClick={onRetry}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 text-[12px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry failed ({problems})
            </button>
          ) : null}
          {!batch.active ? (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={cn("h-full rounded-full transition-all duration-500", barTone)}
          style={{ width: `${Math.min(100, Math.max(0, batch.progressPercent))}%` }}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-slate-600">
        <span className="font-semibold tabular-nums text-slate-800">
          {batch.processedCount}/{batch.totalCount} ({batch.progressPercent}%)
        </span>
        <span className="text-emerald-700">{batch.successCount} done</span>
        <span>{batch.skippedCount} skipped</span>
        <span className="text-amber-700">{batch.exceptionCount} exceptions</span>
        <span className="text-rose-700">{batch.failedCount} failed</span>
        <span className="text-slate-400">
          Started {formatDateTime(batch.startedAt ?? batch.createdAt)}
          {batch.completedAt ? ` · Finished ${formatDateTime(batch.completedAt)}` : ""}
        </span>
      </div>
      {batch.errorSummary ? (
        <p className="mt-1 text-[12px] text-rose-700">{batch.errorSummary}</p>
      ) : null}
    </div>
  );
}
