import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router";
import { ROUTES } from "@/constants";
import { canApproveSupplierSettlement } from "@/constants/roles";
import { useAuth } from "@/hooks/useAuth";
import { Toast, useToast } from "@/components/ui/Toast";
import { ExportButton } from "@/components/ui/ExportButton";
import { DataTable, formatListCount } from "@/components/ui";
import type { GridColDef, GridRowSelectionModel } from "@mui/x-data-grid";
import { extractErrorMessage } from "@/features/reports/components/ReportJsonPanel";
import {
  exportStatusLabel,
  formatFinanceMoney,
  formatReportDateTime,
  formatStatusLabel,
  validateOptionalDateRange,
} from "@/features/reports/components/reportUiHelpers";
import { ReportCustomDateFields } from "@/features/reports/components/ReportCustomDateFields";
import {
  ReportAppliedFilters,
  ReportAppliedRange,
  ReportFilterButton,
} from "@/features/reports/components/ReportFilterDrawer";
import type {
  ExportJobStatus,
  ReportExportFormat,
} from "@/features/reports/services/reportExportService";
import { settlementService } from "../services/settlementService";
import {
  SETTLEMENT_COMPONENTS,
  type MoneyAmount,
  type SettlementSummary,
} from "../services/settlementTypes";
import {
  SettlementActionConfirmDialog,
  SettlementFilterDrawer,
  SettlementFilterField,
  SettlementMoney,
  SettlementPageShell,
  SettlementRefreshButton,
  SettlementReportStatCard,
  SettlementStatusBadge,
  formatSettlementPeriod,
  type SettlementConfirmAction,
} from "../components/settlementUi";
import {
  CheckCircle2,
  ClipboardList,
  Eye,
  IndianRupee,
  RotateCcw,
  Send,
} from "lucide-react";

function isActionBusyMode(mode: QueueMode) {
  return mode === "pending" || mode === "approved";
}

const PAGE_SIZE = 20;
const EMPTY_SELECTION: GridRowSelectionModel = {
  type: "include",
  ids: new Set(),
};

type QueueMode = "pending" | "approved" | "rejected";

type QueueFilterDraft = {
  settlementNo: string;
  supplierName: string;
  component: string;
  fromDateText: string;
  toDateText: string;
};

const DEFAULT_QUEUE_FILTERS: QueueFilterDraft = {
  settlementNo: "",
  supplierName: "",
  component: "",
  fromDateText: "",
  toDateText: "",
};

function QueueAppliedRange({ applied }: { applied: QueueFilterDraft }) {
  const range = validateOptionalDateRange(
    applied.fromDateText,
    applied.toDateText,
  );
  const from = range.ok ? range.fromDate : null;
  const to = range.ok ? range.toDate : null;
  return (
    <ReportAppliedRange
      from={from}
      to={to}
      detail={!from && !to ? "All dates" : null}
    />
  );
}

function getMode(pathname: string): QueueMode {
  if (pathname.includes("/approved")) return "approved";
  if (pathname.includes("/rejected")) return "rejected";
  return "pending";
}

export default function SettlementQueuePage() {
  const location = useLocation();
  const mode = getMode(location.pathname);
  const { user } = useAuth();
  const canFinanceAct = canApproveSupplierSettlement(user?.roles);
  const { toast, showToast, hideToast } = useToast();

  const [applied, setApplied] = useState<QueueFilterDraft>(DEFAULT_QUEUE_FILTERS);
  const [draft, setDraft] = useState<QueueFilterDraft>(DEFAULT_QUEUE_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<SettlementSummary[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPayableAmount, setTotalPayableAmount] =
    useState<MoneyAmount | null>(null);
  const [rowSelectionModel, setRowSelectionModel] =
    useState<GridRowSelectionModel>(EMPTY_SELECTION);
  const [confirmAction, setConfirmAction] =
    useState<SettlementConfirmAction | null>(null);
  const [singleActionId, setSingleActionId] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<ExportJobStatus | null>(null);

  const meta = useMemo(() => {
    if (mode === "approved") {
      return {
        title: "Approved Settlements",
        subtitle: "Ready for payout release",
        icon: CheckCircle2,
      };
    }
    if (mode === "rejected") {
      return {
        title: "Rejected Settlements",
        subtitle: "Historical rejections — regenerate via workbench",
        icon: RotateCcw,
      };
    }
    return {
      title: "Pending Settlements",
      subtitle: "Awaiting checker approval (maker-checker)",
      icon: ClipboardList,
    };
  }, [mode]);

  const columns = useMemo<GridColDef<SettlementSummary>[]>(() => {
    const base: GridColDef<SettlementSummary>[] = [
      {
        field: "settlementNo",
        headerName: "Settlement",
        width: 200,
        sortable: false,
        renderCell: (params) => {
          const id = params.row.settlementId || params.row.settlementNo || "";
          return (
            <Link
              to={ROUTES.SETTLEMENT.DETAIL(id)}
              className="font-mono text-xs font-semibold text-[#2f3d95] hover:underline"
            >
              {id}
            </Link>
          );
        },
      },
      {
        field: "supplierName",
        headerName: "Supplier",
        flex: 1,
        minWidth: 200,
        sortable: false,
        renderCell: (params) => (
          <div className="min-w-0 py-1">
            <p className="truncate font-medium text-slate-900">
              {params.row.supplierName || "—"}
            </p>
            <p className="truncate text-[11px] text-slate-400">
              {formatStatusLabel(params.row.component)}
            </p>
          </div>
        ),
      },
      {
        field: "period",
        headerName: "Period",
        width: 180,
        sortable: false,
        renderCell: (params) => (
          <span className="text-xs text-slate-600">
            {formatSettlementPeriod(params.row.period)}
          </span>
        ),
      },
      {
        field: "payableAmount",
        headerName: "Payable",
        width: 140,
        sortable: false,
        renderCell: (params) => (
          <SettlementMoney value={params.row.payableAmount} />
        ),
      },
      {
        field: "status",
        headerName: "Status",
        width: 150,
        sortable: false,
        renderCell: (params) => (
          <SettlementStatusBadge
            status={params.row.payoutStatus || params.row.status}
          />
        ),
      },
    ];
    if (mode !== "pending") {
      base.push({
        field: "meta",
        headerName: "Meta",
        width: 200,
        sortable: false,
        renderCell: (params) => (
          <span className="text-xs text-slate-500">
            {mode === "approved" && params.row.approvedBy ? (
              <>
                {params.row.approvedBy}
                <br />
                {formatReportDateTime(params.row.approvedAt)}
              </>
            ) : mode === "rejected" ? (
              <>
                {params.row.rejectedBy || "—"}
                <br />
                {params.row.rejectionReason || "—"}
              </>
            ) : (
              "—"
            )}
          </span>
        ),
      });
    }
    const showRowAction =
      canFinanceAct && (mode === "approved" || mode === "pending");
    base.push({
      field: "actions",
      headerName: "Actions",
      width: showRowAction ? 210 : 110,
      sortable: false,
      renderCell: (params) => {
        const id = params.row.settlementId || params.row.settlementNo || "";
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              to={ROUTES.SETTLEMENT.DETAIL(id)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700"
            >
              <Eye className="h-3.5 w-3.5" />
              View
            </Link>
            {mode === "pending" && canFinanceAct ? (
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => {
                  setSingleActionId(id);
                  setConfirmAction("approve");
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-xs font-semibold text-white disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approve
              </button>
            ) : null}
            {mode === "approved" && canFinanceAct ? (
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => {
                  setSingleActionId(id);
                  setConfirmAction("release");
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#2f3d95] px-2 py-1 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Release
              </button>
            ) : null}
          </div>
        );
      },
    });
    return base;
  }, [actionBusy, canFinanceAct, mode]);

  const activeFilterCount = useMemo(
    () =>
      (applied.settlementNo.trim() ? 1 : 0) +
      (applied.supplierName.trim() ? 1 : 0) +
      (applied.component ? 1 : 0) +
      (applied.fromDateText || applied.toDateText ? 1 : 0),
    [applied],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const range = validateOptionalDateRange(
        applied.fromDateText,
        applied.toDateText,
      );
      if (!range.ok) {
        showToast(range.message, "error");
        setLoading(false);
        return;
      }
      const params = {
        supplierName: applied.supplierName.trim() || undefined,
        component: applied.component || undefined,
        settlementNo: applied.settlementNo.trim() || undefined,
        fromDate: range.fromDate || undefined,
        toDate: range.toDate || undefined,
        page,
        size: PAGE_SIZE,
      };
      const fetcher =
        mode === "approved"
          ? settlementService.getApproved
          : mode === "rejected"
            ? settlementService.getRejected
            : settlementService.getPending;
      const response = await fetcher(params);
      setRows(response.data.content);
      setTotalPages(response.data.totalPages);
      setTotalElements(response.data.totalElements);
      setTotalPayableAmount(response.data.totalPayableAmount ?? null);
      setRowSelectionModel(EMPTY_SELECTION);
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
      setRows([]);
      setTotalPayableAmount(null);
      setRowSelectionModel(EMPTY_SELECTION);
    } finally {
      setLoading(false);
    }
  }, [
    applied,
    mode,
    page,
    showToast,
  ]);

  const selectedSettlementNos = useMemo(() => {
    if (rowSelectionModel.type !== "include") return [] as string[];
    return Array.from(rowSelectionModel.ids).map((id) => String(id));
  }, [rowSelectionModel]);

  const selectedPayableTotal = useMemo(() => {
    if (!selectedSettlementNos.length) return 0;
    const selected = new Set(selectedSettlementNos);
    return rows.reduce((sum, row) => {
      const id = row.settlementId || row.settlementNo || "";
      if (!selected.has(id)) return sum;
      return sum + (row.payableAmount?.amount ?? 0);
    }, 0);
  }, [rows, selectedSettlementNos]);

  const openFilterDrawer = () => {
    setDraft(applied);
    setFilterOpen(true);
  };

  const applyFilterDraft = () => {
    const range = validateOptionalDateRange(
      draft.fromDateText,
      draft.toDateText,
    );
    if (!range.ok) {
      showToast(range.message, "error");
      return;
    }
    setApplied({
      settlementNo: draft.settlementNo,
      supplierName: draft.supplierName,
      component: draft.component,
      fromDateText: draft.fromDateText,
      toDateText: draft.toDateText,
    });
    if (page !== 0) setPage(0);
    setFilterOpen(false);
  };

  const resetFilters = () => {
    setDraft(DEFAULT_QUEUE_FILTERS);
    setApplied(DEFAULT_QUEUE_FILTERS);
    if (page !== 0) setPage(0);
    setFilterOpen(false);
  };

  const exportQueue = async (format: ReportExportFormat) => {
    const range = validateOptionalDateRange(
      applied.fromDateText,
      applied.toDateText,
    );
    if (!range.ok) {
      showToast(range.message, "error");
      return;
    }

    setExporting(true);
    setExportStatus("QUEUED");
    try {
      await settlementService.exportQueue({
        mode,
        params: {
          supplierName: applied.supplierName.trim() || undefined,
          component: applied.component || undefined,
          settlementNo: applied.settlementNo.trim() || undefined,
          fromDate: range.fromDate || undefined,
          toDate: range.toDate || undefined,
        },
        format,
        defaultFileName: `settlements-${mode}`,
        onStatus: setExportStatus,
      });
      showToast(`${meta.title} export downloaded`, "success");
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setExporting(false);
      setExportStatus(null);
    }
  };

  useEffect(() => {
    setPage(0);
    setRowSelectionModel(EMPTY_SELECTION);
    setConfirmAction(null);
    setSingleActionId(null);
  }, [mode]);

  useEffect(() => {
    void load();
  }, [load]);

  const closeConfirm = () => {
    if (actionBusy) return;
    setConfirmAction(null);
    setSingleActionId(null);
  };

  const runConfirmedAction = async () => {
    if (!confirmAction) return;
    setActionBusy(true);
    try {
      if (confirmAction === "approve" && singleActionId) {
        await settlementService.approve(singleActionId);
        showToast(`Settlement ${singleActionId} approved`, "success");
      } else if (confirmAction === "bulk-approve") {
        if (!selectedSettlementNos.length) {
          showToast("Select at least one settlement", "error");
          return;
        }
        const result = await settlementService.approveBulk(selectedSettlementNos);
        const ok = result.data.succeeded.length;
        const failed = result.data.failed.length;
        if (ok && !failed) {
          showToast(
            `${ok} settlement${ok === 1 ? "" : "s"} approved`,
            "success",
          );
        } else if (ok && failed) {
          showToast(
            `${ok} approved, ${failed} failed. Failed rows stay pending.`,
            "error",
          );
        } else {
          const first = result.data.failed[0]?.message;
          showToast(first || "Unable to approve selected settlements", "error");
        }
      } else if (confirmAction === "release" && singleActionId) {
        await settlementService.releasePayment(singleActionId);
        showToast(`Payment queued for ${singleActionId}`, "success");
      } else if (confirmAction === "bulk-release") {
        if (!selectedSettlementNos.length) {
          showToast("Select at least one settlement", "error");
          return;
        }
        const result = await settlementService.releasePaymentsBulk(
          selectedSettlementNos,
        );
        const ok = result.data.succeeded.length;
        const failed = result.data.failed.length;
        if (ok && !failed) {
          showToast(
            `${ok} payment${ok === 1 ? "" : "s"} queued for release`,
            "success",
          );
        } else if (ok && failed) {
          showToast(
            `${ok} queued, ${failed} failed. Failed rows stay approved.`,
            "error",
          );
        } else {
          const first = result.data.failed[0]?.message;
          showToast(first || "Unable to release selected payments", "error");
        }
      }
      setConfirmAction(null);
      setSingleActionId(null);
      setRowSelectionModel(EMPTY_SELECTION);
      await load();
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <>
      <SettlementPageShell
        title={meta.title}
        subtitle={meta.subtitle}
        icon={meta.icon}
        iconClassName="bg-gradient-to-br from-indigo-500 to-violet-600"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <QueueAppliedRange applied={applied} />
            <ReportFilterButton
              onClick={openFilterDrawer}
              activeCount={activeFilterCount}
            />
            <ExportButton
              iconOnly
              exporting={exporting}
              exportingLabel={exportStatusLabel(exportStatus) || "Exporting…"}
              onExportExcel={() => void exportQueue("EXCEL")}
              onExportCSV={() => void exportQueue("CSV")}
              onExportPDF={() => void exportQueue("PDF")}
            />
            <SettlementRefreshButton loading={loading} onClick={() => void load()} />
          </div>
        }
      >
        <ReportAppliedFilters
          className="mb-3"
          items={[
            {
              label: "Component",
              value: applied.component
                ? formatStatusLabel(applied.component)
                : "All",
            },
            applied.supplierName.trim()
              ? { label: "Supplier", value: applied.supplierName.trim() }
              : null,
            applied.settlementNo.trim()
              ? {
                  label: "Settlement no",
                  value: applied.settlementNo.trim(),
                }
              : null,
          ]}
        />

        {mode === "pending" || mode === "approved" ? (
          <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <SettlementReportStatCard
              label={mode === "pending" ? "Total pending payable" : "Total to be paid"}
              value={
                loading
                  ? "…"
                  : formatFinanceMoney({
                      amount: totalPayableAmount?.amount ?? 0,
                      currency: totalPayableAmount?.currency || "INR",
                    })
              }
              icon={IndianRupee}
              tone="emerald"
              sub={
                loading
                  ? undefined
                  : `${totalElements.toLocaleString("en-IN")} ${
                      mode === "pending" ? "pending" : "approved"
                    } settlement${totalElements === 1 ? "" : "s"}`
              }
            />
            {canFinanceAct ? (
              <div
                className={
                  mode === "pending"
                    ? "rounded-lg border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-3 shadow-sm sm:col-span-1 lg:col-span-2"
                    : "rounded-lg border border-indigo-100 bg-gradient-to-br from-indigo-50 to-white p-3 shadow-sm sm:col-span-1 lg:col-span-2"
                }
              >
                <p
                  className={
                    mode === "pending"
                      ? "text-[11px] font-semibold uppercase tracking-wide text-emerald-700"
                      : "text-[11px] font-semibold uppercase tracking-wide text-indigo-700"
                  }
                >
                  {mode === "pending" ? "Approve settlements" : "Release payments"}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {selectedSettlementNos.length
                    ? `${selectedSettlementNos.length} selected · ${formatFinanceMoney(
                        {
                          amount: selectedPayableTotal,
                          currency: "INR",
                        },
                      )}`
                    : mode === "pending"
                      ? "Select settlements below, or approve one at a time from Actions."
                      : "Select settlements below, or release one at a time from Actions."}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      actionBusy || loading || selectedSettlementNos.length === 0
                    }
                    onClick={() =>
                      setConfirmAction(
                        mode === "pending" ? "bulk-approve" : "bulk-release",
                      )
                    }
                    className={
                      mode === "pending"
                        ? "inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        : "inline-flex items-center gap-1.5 rounded-lg bg-[#2f3d95] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    }
                  >
                    {mode === "pending" ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    {mode === "pending" ? "Approve selected" : "Release selected"}
                  </button>
                  {selectedSettlementNos.length ? (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => setRowSelectionModel(EMPTY_SELECTION)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
                    >
                      Clear selection
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <DataTable
          subtitle={
            <>
              <span className="font-medium text-slate-600">
                {formatListCount(totalElements, "settlement")}
              </span>
              <span className="text-slate-400">
                {" "}
                · Page {page + 1} of {Math.max(totalPages, 1)}
                {isActionBusyMode(mode) && canFinanceAct
                  ? " · Select all uses this page"
                  : ""}
              </span>
            </>
          }
          rows={rows}
          columns={columns}
          getRowId={(row) => row.settlementId || row.settlementNo || ""}
          loading={loading}
          paginationMode="server"
          rowCount={totalElements}
          paginationModel={{ page, pageSize: PAGE_SIZE }}
          onPaginationModelChange={(model) => {
            if (model.page !== page) setPage(Math.max(0, model.page));
          }}
          pageSizeOptions={[PAGE_SIZE]}
          checkboxSelection={isActionBusyMode(mode) && canFinanceAct}
          rowSelectionModel={rowSelectionModel}
          onRowSelectionModelChange={(model) => setRowSelectionModel(model)}
          keepNonExistentRowsSelected={false}
          disableRowSelectionOnClick
          disableColumnFilter
          showToolbar
          showExport={false}
          allowHorizontalScroll
          getRowHeight={() => "auto"}
          localeText={{ noRowsLabel: "No settlements in this queue." }}
          sx={{
            "& .MuiDataGrid-cell": {
              alignItems: "center",
              whiteSpace: "normal",
              py: "8px",
            },
          }}
        />
      </SettlementPageShell>

      <SettlementActionConfirmDialog
        open={
          confirmAction === "approve" ||
          confirmAction === "bulk-approve" ||
          confirmAction === "release" ||
          confirmAction === "bulk-release"
        }
        action={confirmAction ?? "approve"}
        settlementNo={
          confirmAction === "approve" || confirmAction === "release"
            ? singleActionId
            : undefined
        }
        contextLines={
          confirmAction === "bulk-approve" || confirmAction === "bulk-release"
            ? [
                `${selectedSettlementNos.length} settlement${
                  selectedSettlementNos.length === 1 ? "" : "s"
                }`,
                `Selected payable ${formatFinanceMoney({
                  amount: selectedPayableTotal,
                  currency: "INR",
                })}`,
              ]
            : undefined
        }
        busy={actionBusy}
        onClose={closeConfirm}
        onConfirm={() => void runConfirmedAction()}
      />

      <SettlementFilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        onReset={resetFilters}
        onApply={applyFilterDraft}
      >
        <SettlementFilterField label="Settlement no">
          <input
            type="text"
            value={draft.settlementNo}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, settlementNo: e.target.value }))
            }
            placeholder="e.g. STL-202608-000002"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </SettlementFilterField>
        <SettlementFilterField label="Supplier name">
          <input
            type="text"
            value={draft.supplierName}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, supplierName: e.target.value }))
            }
            placeholder="Supplier name"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </SettlementFilterField>
        <SettlementFilterField label="Component">
          <select
            value={draft.component}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, component: e.target.value }))
            }
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="">All components</option>
            {SETTLEMENT_COMPONENTS.map((item) => (
              <option key={item} value={item}>
                {formatStatusLabel(item)}
              </option>
            ))}
          </select>
        </SettlementFilterField>
        <ReportCustomDateFields
          fromText={draft.fromDateText}
          toText={draft.toDateText}
          onFromTextChange={(value) =>
            setDraft((prev) => ({ ...prev, fromDateText: value }))
          }
          onToTextChange={(value) =>
            setDraft((prev) => ({ ...prev, toDateText: value }))
          }
        />
      </SettlementFilterDrawer>

      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
    </>
  );
}
