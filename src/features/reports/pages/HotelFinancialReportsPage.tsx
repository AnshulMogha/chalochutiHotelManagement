import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import {
  BadgeCheck,
  CheckCircle2,
  FilePlus2,
  FileText,
  History,
  IndianRupee,
  Loader2,
  Percent,
  Receipt,
  Scale,
  Send,
  Users,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { ExportButton } from "@/components/ui/ExportButton";
import { ReportSectionTabs } from "@/components/ui/reportToolbar";
import { Toast, useToast } from "@/components/ui/Toast";
import { getStoredSelectedHotelId } from "@/lib/selectedHotelStorage";
import {
  canGenerateHotelCommissionReports,
  canViewHotelCommissionReports,
} from "@/constants/roles";
import { extractErrorMessage } from "@/features/reports/components/ReportJsonPanel";
import { ReportRefreshButton } from "@/features/reports/components/ReportFilterDrawer";
import {
  ReportPageHeader,
  formatStatusLabel,
} from "@/features/reports/components/reportUiHelpers";
import {
  CommissionStatCard,
  InvoiceStatusPill,
  currentYearMonth,
  formatCommissionMoney,
  formatReportDate,
  formatReportingMonthLabel,
  previousYearMonth,
  resolveInvoiceStatus,
} from "@/features/reports/components/hotelCommissionReportUi";
import { hotelCommissionReportService } from "@/features/reports/services/hotelCommissionReportService";
import type {
  HotelCommissionStatement,
  HotelFinancialReportTab,
  HotelTcsTdsReport,
  InvoiceStatusFilter,
} from "@/features/reports/services/hotelCommissionReportTypes";

const INVOICE_STATUS_OPTIONS: { value: InvoiceStatusFilter; label: string }[] = [
  { value: "ALL", label: "All statuses" },
  { value: "ISSUED", label: "Issued" },
  { value: "DRAFT", label: "Draft invoice" },
  { value: "NONE", label: "No invoice" },
];

const TAB_ITEMS: { id: HotelFinancialReportTab; label: string }[] = [
  { id: "commission", label: "Commission" },
  { id: "tcs", label: "TCS Details" },
  { id: "tds", label: "TDS Details" },
];

const TAB_IDS = TAB_ITEMS.map((tab) => tab.id) as string[];

const TH_CLASS = "whitespace-nowrap px-3 py-2 font-semibold";

function errorMessageOr(err: unknown, fallback: string) {
  const message = extractErrorMessage(err);
  return !message || message === "Request failed" ? fallback : message;
}

function formatRate(value: number | null | undefined) {
  if (value == null || Number.isNaN(Number(value))) return "—";
  return `${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}%`;
}

function SectionHeader({ title }: { title: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#f4f6fb] px-4 py-3">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
    </div>
  );
}

function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center gap-2 px-4 py-16 text-sm text-slate-500">
      <Loader2 className="h-4 w-4 animate-spin" />
      {label}
    </div>
  );
}

export default function HotelFinancialReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const hotelId =
    searchParams.get("hotelId") || getStoredSelectedHotelId() || "";
  const tabParam = searchParams.get("tab") ?? "";
  const activeTab: HotelFinancialReportTab = TAB_IDS.includes(tabParam)
    ? (tabParam as HotelFinancialReportTab)
    : "commission";
  const { user } = useAuth();
  const { toast, showToast, hideToast } = useToast();
  const canView = canViewHotelCommissionReports(user?.roles);
  const canGenerate = canGenerateHotelCommissionReports(user?.roles);

  const [reportingMonth, setReportingMonth] = useState(previousYearMonth());
  const [invoiceStatusFilter, setInvoiceStatusFilter] =
    useState<InvoiceStatusFilter>("ALL");
  const [statements, setStatements] = useState<HotelCommissionStatement[]>([]);
  const [statement, setStatement] = useState<HotelCommissionStatement | null>(
    null,
  );
  const [taxReport, setTaxReport] = useState<HotelTcsTdsReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [workflowBusy, setWorkflowBusy] = useState(false);
  const [downloadingExcel, setDownloadingExcel] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [taxError, setTaxError] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!hotelId || !canView) return;
    setLoading(true);
    setError(null);
    setTaxError(null);
    setDownloadError(null);

    const loadCommission = async () => {
      try {
        const page = await hotelCommissionReportService.listStatements(
          hotelId,
          0,
          100,
        );
        setStatements(page.content);
        const match = page.content.find(
          (row) => row.reportingYearMonth === reportingMonth,
        );
        if (!match) {
          setStatement(null);
          return;
        }
        const detail = await hotelCommissionReportService.getStatement(
          match.id,
        );
        setStatement(detail);
      } catch (err) {
        setStatement(null);
        setStatements([]);
        setError(errorMessageOr(err, "Failed to load commission report"));
      }
    };

    const loadTax = async () => {
      try {
        const data = await hotelCommissionReportService.getTcsTdsReport(
          hotelId,
          reportingMonth,
        );
        setTaxReport(data);
      } catch (err) {
        setTaxReport(null);
        setTaxError(errorMessageOr(err, "Failed to load TCS & TDS report"));
      }
    };

    try {
      await Promise.all([loadCommission(), loadTax()]);
    } finally {
      setLoading(false);
    }
  }, [hotelId, reportingMonth, canView]);

  useEffect(() => {
    void load();
  }, [load]);

  const onTabChange = (id: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", id);
        return next;
      },
      { replace: true },
    );
  };

  const invoiceStatus = resolveInvoiceStatus(statement);
  const statusFilterPass =
    invoiceStatusFilter === "ALL" ||
    (invoiceStatusFilter === "NONE"
      ? invoiceStatus === "NONE"
      : invoiceStatus === invoiceStatusFilter);

  const visibleStatement = statusFilterPass ? statement : null;
  const commissionLines = useMemo(
    () =>
      (visibleStatement?.lines ?? []).filter(
        (line) => Number(line.commissionAmount) > 0,
      ),
    [visibleStatement],
  );
  const taxLines = taxReport?.lines ?? [];
  const pdfEnabled =
    !!visibleStatement?.invoice &&
    String(visibleStatement.invoice.invoiceStatus).toUpperCase() === "ISSUED";
  const statementStatus = String(statement?.statementStatus ?? "").toUpperCase();
  const statementLocked = ["APPROVED", "INVOICED", "ISSUED"].includes(
    statementStatus,
  );
  const monthNotClosed = reportingMonth >= currentYearMonth();
  const canSubmitReview = canGenerate && statementStatus === "DRAFT";
  const hasBillableCommission =
    Number(statement?.grossCommission ?? 0) > 0 &&
    Number(statement?.invoiceTotal ?? 0) > 0;
  /** Approve chains generate-invoice + issue (same as bulk Monthly Commission Processing). */
  const canApprove =
    canGenerate &&
    hasBillableCommission &&
    ["DRAFT", "PENDING_REVIEW", "VALIDATED", "APPROVED", "INVOICED"].includes(
      statementStatus,
    ) &&
    String(statement?.invoice?.invoiceStatus ?? "").toUpperCase() !== "ISSUED";
  const workflowDisabled =
    workflowBusy || generating || loading || !statement?.id;

  const historyRows = useMemo(
    () =>
      statements
        .filter((row) => row.invoice)
        .slice()
        .sort((a, b) =>
          String(b.reportingYearMonth).localeCompare(String(a.reportingYearMonth)),
        ),
    [statements],
  );

  const applyStatementUpdate = (next: HotelCommissionStatement) => {
    setStatement(next);
    setStatements((prev) => {
      const without = prev.filter(
        (row) =>
          row.id !== next.id &&
          row.reportingYearMonth !== next.reportingYearMonth,
      );
      return [next, ...without];
    });
  };

  const onGenerate = async () => {
    if (!hotelId || !canGenerate) return;
    setGenerating(true);
    setError(null);
    try {
      const draft = await hotelCommissionReportService.generateDraft(
        hotelId,
        reportingMonth,
      );
      applyStatementUpdate(draft);
      showToast(
        `Commission statement generated for ${formatReportingMonthLabel(reportingMonth)}`,
        "success",
      );
    } catch (err) {
      const message = errorMessageOr(
        err,
        "Failed to generate commission statement",
      );
      setError(message);
      showToast(message, "error");
    } finally {
      setGenerating(false);
    }
  };

  const runWorkflow = async (action: "submit" | "approve") => {
    if (!statement?.id || !canGenerate) return;
    setWorkflowBusy(true);
    setError(null);
    try {
      let next: HotelCommissionStatement;
      if (action === "submit") {
        next = await hotelCommissionReportService.submitForReview(statement.id);
        showToast("Statement submitted for review", "success");
      } else {
        next = await hotelCommissionReportService.approve(statement.id);
        showToast(
          "Approved — tax invoice generated and issued. PDF is ready.",
          "success",
        );
      }
      applyStatementUpdate(next);
    } catch (err) {
      const fallback =
        action === "submit"
          ? "Failed to submit for review"
          : "Failed to approve and issue invoice";
      const message = errorMessageOr(err, fallback);
      setError(message);
      showToast(message, "error");
    } finally {
      setWorkflowBusy(false);
    }
  };

  const onDownloadExcel = async () => {
    if (!hotelId) return;
    setDownloadingExcel(true);
    setDownloadError(null);
    try {
      await hotelCommissionReportService.downloadCompleteFinancialExcel(
        hotelId,
        reportingMonth,
      );
      showToast("Hotel financial report Excel downloaded", "success");
    } catch (err) {
      const message = errorMessageOr(err, "Failed to download Excel");
      setDownloadError(message);
      showToast(message, "error");
    } finally {
      setDownloadingExcel(false);
    }
  };

  const onDownloadPdf = async () => {
    if (!visibleStatement?.id || !pdfEnabled) return;
    setDownloadingPdf(true);
    setDownloadError(null);
    try {
      await hotelCommissionReportService.downloadInvoicePdf(visibleStatement.id);
      showToast("Commission invoice PDF downloaded", "success");
    } catch (err) {
      const message = errorMessageOr(err, "Failed to download invoice PDF");
      setDownloadError(message);
      showToast(message, "error");
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (!canView) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        You do not have permission to view hotel commission reports.
      </div>
    );
  }

  if (!hotelId) {
    return (
      <div className="space-y-3">
        <ReportPageHeader
          icon={Receipt}
          iconClassName="bg-slate-800"
          title="Hotel Commission Reports"
          description="Select a hotel from top bar."
        />
        <div className="flex min-h-70 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white">
          <p className="text-sm text-slate-500">Select a hotel from top bar.</p>
        </div>
      </div>
    );
  }

  const taxEmpty = !loading && !taxError && taxLines.length === 0;

  return (
    <div className="space-y-3">
      <ReportPageHeader
        icon={Receipt}
        iconClassName="bg-slate-800"
        title="Hotel Commission Reports"
        description={
          <>
            Commission, TCS and TDS for{" "}
            <span className="font-medium text-slate-700">
              {formatReportingMonthLabel(reportingMonth)}
            </span>
            {taxReport?.hotelName ? (
              <>
                {" · "}
                <span className="font-medium text-slate-700">
                  {taxReport.hotelName}
                </span>
              </>
            ) : null}
          </>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canGenerate ? (
              <button
                type="button"
                onClick={() => void onGenerate()}
                disabled={
                  generating || loading || statementLocked || monthNotClosed
                }
                title={
                  monthNotClosed
                    ? "Commission statements can only be generated for closed (past) months"
                    : statementLocked
                      ? "Approved/invoiced/issued statements are locked and cannot be regenerated"
                      : `Generate or refresh draft for ${formatReportingMonthLabel(reportingMonth)}`
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FilePlus2 className="h-4 w-4" />
                )}
                {statement ? "Regenerate draft" : "Generate statement"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <History className="h-4 w-4" />
              Invoice history
            </button>
            <ExportButton
              iconOnly
              disabled={downloadingExcel || downloadingPdf}
              exporting={downloadingExcel || downloadingPdf}
              exportingLabel={
                downloadingPdf ? "Downloading PDF…" : "Downloading Excel…"
              }
              onExportExcel={() => void onDownloadExcel()}
              onExportPDF={
                pdfEnabled ? () => void onDownloadPdf() : undefined
              }
            />
            <ReportRefreshButton
              onClick={() => void load()}
              loading={loading}
            />
          </div>
        }
      />

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-sm">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Reporting month
            </span>
            <input
              type="month"
              value={reportingMonth}
              max={previousYearMonth()}
              onChange={(e) => {
                if (e.target.value) setReportingMonth(e.target.value);
              }}
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Invoice status
            </span>
            <select
              value={invoiceStatusFilter}
              onChange={(e) =>
                setInvoiceStatusFilter(e.target.value as InvoiceStatusFilter)
              }
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
            >
              {INVOICE_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end sm:col-span-2 lg:col-span-2">
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
              <span>Statement:</span>
              <InvoiceStatusPill
                status={statement?.statementStatus || "NONE"}
              />
              <span>Invoice:</span>
              <InvoiceStatusPill status={invoiceStatus} />
              {visibleStatement?.invoice?.invoiceNumber ? (
                <span className="font-medium text-slate-800">
                  {visibleStatement.invoice.invoiceNumber}
                </span>
              ) : null}
              {visibleStatement?.statementNumber ? (
                <span className="text-slate-400">
                  · Statement {visibleStatement.statementNumber}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <ReportSectionTabs
        tabs={TAB_ITEMS}
        activeId={activeTab}
        onChange={onTabChange}
      />

      {error && activeTab === "commission" ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      ) : null}
      {taxError && activeTab !== "commission" ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {taxError}
        </div>
      ) : null}
      {downloadError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          Download error: {downloadError}
        </div>
      ) : null}

      {activeTab === "commission" ? (
        <>
          {canGenerate && statement ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Finance workflow
                  </p>
                  <p className="text-xs text-slate-500">
                    Draft → Approve (invoice generated &amp; issued) → PDF
                  </p>
                </div>
                {workflowBusy ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Updating…
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canSubmitReview ? (
                  <button
                    type="button"
                    onClick={() => void runWorkflow("submit")}
                    disabled={workflowDisabled}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                    Submit for review
                  </button>
                ) : null}
                {canApprove ? (
                  <button
                    type="button"
                    onClick={() => void runWorkflow("approve")}
                    disabled={workflowDisabled}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-sky-700 px-3 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60"
                    title="Approve, generate tax invoice, and issue in one step"
                  >
                    <BadgeCheck className="h-4 w-4" />
                    Approve &amp; issue
                  </button>
                ) : null}
                {statementStatus === "ISSUED" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">
                    <CheckCircle2 className="h-4 w-4" />
                    Approved &amp; issued — Invoice PDF ready
                  </span>
                ) : null}
                {!canSubmitReview &&
                !canApprove &&
                statementStatus !== "ISSUED" ? (
                  <span className="text-sm text-slate-500">
                    {!hasBillableCommission
                      ? "Approve is unavailable when total commission is zero."
                      : `No workflow action available for status ${formatStatusLabel(statementStatus)}.`}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <CommissionStatCard
              label="Total commission"
              value={
                loading
                  ? "…"
                  : formatCommissionMoney(visibleStatement?.grossCommission)
              }
              icon={IndianRupee}
              tone="navy"
            />
            <CommissionStatCard
              label="Total GST"
              value={
                loading
                  ? "…"
                  : formatCommissionMoney(visibleStatement?.totalTax)
              }
              icon={Receipt}
              tone="sky"
            />
            <CommissionStatCard
              label="Total Invoice Value"
              value={
                loading
                  ? "…"
                  : formatCommissionMoney(
                      (Number(visibleStatement?.netCommission) || 0) +
                        (Number(visibleStatement?.totalTax) || 0),
                    )
              }
              icon={FileText}
              tone="indigo"
            />
            <CommissionStatCard
              label="Eligible bookings"
              value={
                loading
                  ? "…"
                  : (visibleStatement?.totalBookings ?? 0).toLocaleString(
                      "en-IN",
                    )
              }
              icon={Users}
              tone="rose"
            />
          </div>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <SectionHeader title="Booking-wise commission" />

            {loading ? (
              <LoadingBlock label="Loading commission lines…" />
            ) : !visibleStatement ? (
              <div className="px-4 py-16 text-center text-sm text-slate-500">
                {statement && !statusFilterPass ? (
                  "No commission statement matches the selected invoice status for this month."
                ) : (
                  <div className="space-y-3">
                    <p>
                      No commission statement for{" "}
                      {formatReportingMonthLabel(reportingMonth)}.
                      {canGenerate
                        ? " Generate a draft for this hotel and month (including past months)."
                        : " Ask Finance to generate the statement for this hotel and month."}
                    </p>
                    {canGenerate && !monthNotClosed ? (
                      <button
                        type="button"
                        onClick={() => void onGenerate()}
                        disabled={generating}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
                      >
                        {generating ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <FilePlus2 className="h-4 w-4" />
                        )}
                        Generate statement
                      </button>
                    ) : null}
                  </div>
                )}
              </div>
            ) : commissionLines.length === 0 ? (
              <div className="px-4 py-16 text-center text-sm text-slate-500">
                Statement exists but has no earned hotel commission bookings for
                this month (booking or cancellation commission &gt; 0).
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className={TH_CLASS}>Booking Reference</th>
                      <th className={TH_CLASS}>Booking Type</th>
                      <th className={TH_CLASS}>Vendor</th>
                      <th className={TH_CLASS}>Guest</th>
                      <th className={TH_CLASS}>Booking Date</th>
                      <th className={TH_CLASS}>Check-in</th>
                      <th className={TH_CLASS}>Check-out</th>
                      <th className={`${TH_CLASS} text-right`}>
                        Commission Amount
                      </th>
                      <th className={`${TH_CLASS} text-right`}>GST Amount</th>
                      <th className={`${TH_CLASS} text-right`}>
                        Total Commission Invoice Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {commissionLines.map((line) => (
                      <tr
                        key={line.id}
                        className="border-t border-slate-100 text-slate-800"
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium">
                          {line.bookingReference}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {formatStatusLabel(line.bookingType)}
                        </td>
                        <td className="max-w-[160px] truncate px-3 py-2.5">
                          {line.hotelNameSnapshot || "—"}
                        </td>
                        <td className="max-w-[140px] truncate px-3 py-2.5">
                          {line.guestNameSnapshot || "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {formatReportDate(line.bookingDate)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {formatReportDate(line.checkInDate)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {formatReportDate(line.checkOutDate)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                          {formatCommissionMoney(line.commissionAmount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                          {formatCommissionMoney(line.totalTax)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums">
                          {formatCommissionMoney(line.totalAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}

      {activeTab === "tcs" ? (
        <>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <CommissionStatCard
              label="Total TCS"
              value={loading ? "…" : formatCommissionMoney(taxReport?.totalTcs)}
              icon={IndianRupee}
              tone="navy"
            />
            <CommissionStatCard
              label="TCS Base"
              value={
                loading
                  ? "…"
                  : formatCommissionMoney(taxReport?.totalTcsBaseAmount)
              }
              icon={Receipt}
              tone="sky"
            />
            <CommissionStatCard
              label="Central TCS"
              value={loading ? "…" : formatCommissionMoney(taxReport?.totalCtcs)}
              icon={Percent}
              tone="amber"
            />
            <CommissionStatCard
              label="State TCS"
              value={loading ? "…" : formatCommissionMoney(taxReport?.totalStcs)}
              icon={Percent}
              tone="rose"
            />
          </div>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <SectionHeader title="Booking-wise TCS" />
            {loading ? (
              <LoadingBlock label="Loading TCS lines…" />
            ) : taxEmpty ? (
              <div className="px-4 py-16 text-center text-sm text-slate-500">
                No hotel TCS for {formatReportingMonthLabel(reportingMonth)} on
                bookings with earned OTA commission. Try another month.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className={TH_CLASS}>Booking Reference</th>
                      <th className={TH_CLASS}>Guest Name</th>
                      <th className={TH_CLASS}>Booking Date</th>
                      <th className={TH_CLASS}>Check-in</th>
                      <th className={TH_CLASS}>Check-out</th>
                      <th className={`${TH_CLASS} text-right`}>
                        TCS Base Amount
                      </th>
                      <th className={`${TH_CLASS} text-right`}>TCS Rate</th>
                      <th className={`${TH_CLASS} text-right`}>Central TCS</th>
                      <th className={`${TH_CLASS} text-right`}>State TCS</th>
                      <th className={`${TH_CLASS} text-right`}>Total TCS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {taxLines.map((line, index) => (
                      <tr
                        key={`${line.bookingReference}-${index}`}
                        className="border-t border-slate-100 text-slate-800"
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium">
                          {line.bookingReference}
                        </td>
                        <td className="max-w-[160px] truncate px-3 py-2.5">
                          {line.guestName || "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {formatReportDate(line.bookingDate)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {formatReportDate(line.checkInDate)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {formatReportDate(line.checkOutDate)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                          {formatCommissionMoney(line.tcsBaseAmount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                          {formatRate(line.tcsRate)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                          {formatCommissionMoney(line.ctcsAmount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                          {formatCommissionMoney(line.stcsAmount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums">
                          {formatCommissionMoney(line.totalTcs)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}

      {activeTab === "tds" ? (
        <>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-2">
            <CommissionStatCard
              label="Total TDS"
              value={loading ? "…" : formatCommissionMoney(taxReport?.totalTds)}
              icon={Wallet}
              tone="emerald"
            />
            <CommissionStatCard
              label="TDS Base"
              value={
                loading
                  ? "…"
                  : formatCommissionMoney(taxReport?.totalTdsBaseAmount)
              }
              icon={Scale}
              tone="indigo"
            />
          </div>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <SectionHeader title="Booking-wise TDS" />
            {loading ? (
              <LoadingBlock label="Loading TDS lines…" />
            ) : taxEmpty ? (
              <div className="px-4 py-16 text-center text-sm text-slate-500">
                No hotel TDS for {formatReportingMonthLabel(reportingMonth)} on
                bookings with earned OTA commission. Try another month.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className={TH_CLASS}>Booking Reference</th>
                      <th className={TH_CLASS}>Guest Name</th>
                      <th className={TH_CLASS}>Booking Date</th>
                      <th className={TH_CLASS}>Check-in</th>
                      <th className={TH_CLASS}>Check-out</th>
                      <th className={`${TH_CLASS} text-right`}>
                        TDS Base Amount
                      </th>
                      <th className={`${TH_CLASS} text-right`}>TDS Rate</th>
                      <th className={`${TH_CLASS} text-right`}>TDS Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {taxLines.map((line, index) => (
                      <tr
                        key={`${line.bookingReference}-${index}`}
                        className="border-t border-slate-100 text-slate-800"
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium">
                          {line.bookingReference}
                        </td>
                        <td className="max-w-[160px] truncate px-3 py-2.5">
                          {line.guestName || "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {formatReportDate(line.bookingDate)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {formatReportDate(line.checkInDate)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {formatReportDate(line.checkOutDate)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                          {formatCommissionMoney(line.tdsBaseAmount)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                          {formatRate(line.tdsRate)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums">
                          {formatCommissionMoney(line.totalTds)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}

      {historyOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h3 className="text-base font-semibold text-slate-900">
                Invoice history
              </h3>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto">
              {historyRows.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-slate-500">
                  No commission invoices yet for this hotel.
                </p>
              ) : (
                <table className="min-w-full text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold">Month</th>
                      <th className="px-3 py-2 text-left font-semibold">
                        Invoice
                      </th>
                      <th className="px-3 py-2 text-left font-semibold">
                        Status
                      </th>
                      <th className="px-3 py-2 text-right font-semibold">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyRows.map((row) => (
                      <tr key={row.id} className="border-t border-slate-100">
                        <td className="px-3 py-2.5">
                          {formatReportingMonthLabel(row.reportingYearMonth)}
                        </td>
                        <td className="px-3 py-2.5 font-medium">
                          {row.invoice?.invoiceNumber || "—"}
                          {row.invoice?.invoiceDate ? (
                            <div className="text-[11px] font-normal text-slate-400">
                              {formatReportDate(row.invoice.invoiceDate)}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5">
                          <InvoiceStatusPill
                            status={resolveInvoiceStatus(row)}
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatCommissionMoney(
                            row.invoice?.invoiceTotal ?? row.invoiceTotal,
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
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
    </div>
  );
}
