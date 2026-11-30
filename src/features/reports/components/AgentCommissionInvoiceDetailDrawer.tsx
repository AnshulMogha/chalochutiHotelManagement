"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  Loader2,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import { extractErrorMessage } from "@/features/reports/components/ReportJsonPanel";
import {
  formatFinanceCurrency,
  formatReportDate,
  formatReportDateTime,
  formatStatusLabel,
} from "@/features/reports/components/reportUiHelpers";
import { agentCommissionInvoiceService } from "@/features/reports/services/agentCommissionInvoiceService";
import type {
  AgentCommissionAuditEntry,
  AgentCommissionGstReconStatus,
  AgentCommissionStatementDetail,
} from "@/features/reports/services/agentCommissionInvoiceTypes";
import { cn } from "@/lib/utils";

const GST_OPTIONS: AgentCommissionGstReconStatus[] = [
  "NOT_STARTED",
  "INVOICE_ISSUED",
  "UPLOADED_TO_STAYCORE",
  "FILED",
  "RECONCILED",
  "MISMATCH",
];

type Props = {
  open: boolean;
  statementId: number | null;
  canAct: boolean;
  onClose: () => void;
  onChanged: () => Promise<void> | void;
  onToast: (message: string, type: "success" | "error") => void;
};

function money(value: number | null | undefined) {
  return formatFinanceCurrency(value ?? 0);
}

function CompareRow({
  label,
  statementValue,
  invoiceValue,
}: {
  label: string;
  statementValue: string;
  invoiceValue: string;
}) {
  const match = statementValue === invoiceValue;
  return (
    <div className="grid grid-cols-3 gap-2 border-b border-slate-100 py-2 text-sm last:border-0">
      <div className="font-medium text-slate-700">{label}</div>
      <div className="tabular-nums text-slate-600">{statementValue}</div>
      <div
        className={cn(
          "tabular-nums font-medium",
          match ? "text-emerald-700" : "text-rose-700",
        )}
      >
        {invoiceValue}
      </div>
    </div>
  );
}

export function AgentCommissionInvoiceDetailDrawer({
  open,
  statementId,
  canAct,
  onClose,
  onChanged,
  onToast,
}: Props) {
  const [detail, setDetail] = useState<AgentCommissionStatementDetail | null>(null);
  const [audit, setAudit] = useState<AgentCommissionAuditEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState(false);
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!open || statementId == null) {
      setDetail(null);
      setAudit([]);
      setReason("");
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [statement, history] = await Promise.all([
          agentCommissionInvoiceService.getStatementDetail(statementId),
          agentCommissionInvoiceService.listAudit(statementId),
        ]);
        if (cancelled) return;
        setDetail(statement);
        setAudit(history);
      } catch (error) {
        if (!cancelled) {
          onToast(extractErrorMessage(error), "error");
          onClose();
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, statementId, onClose, onToast]);

  if (!open) return null;

  const invoice = detail?.invoice ?? null;

  async function runAction(fn: () => Promise<void>, success: string) {
    setActing(true);
    try {
      await fn();
      onToast(success, "success");
      await onChanged();
      if (statementId != null) {
        const [statement, history] = await Promise.all([
          agentCommissionInvoiceService.getStatementDetail(statementId),
          agentCommissionInvoiceService.listAudit(statementId),
        ]);
        setDetail(statement);
        setAudit(history);
      }
    } catch (error) {
      onToast(extractErrorMessage(error), "error");
    } finally {
      setActing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40">
      <button
        type="button"
        className="h-full flex-1 cursor-default"
        aria-label="Close drawer"
        onClick={onClose}
      />
      <aside className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-600">
              Invoice review
            </p>
            <h2 className="mt-1 text-lg font-bold text-slate-900">
              {detail?.agencyName || "Agency"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              StayCore statement {detail?.statementNumber || "—"} · Agent invoice{" "}
              {invoice?.invoiceNumber || "—"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {loading || !detail ? (
            <div className="flex items-center gap-2 py-12 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading detail…
            </div>
          ) : (
            <>
              <section className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    1. Original StayCore statement
                  </h3>
                  <button
                    type="button"
                    disabled={acting}
                    onClick={() =>
                      void runAction(
                        () =>
                          agentCommissionInvoiceService.downloadCommissionReportExcel(
                            detail.id,
                          ),
                        "Commission report downloaded",
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 disabled:opacity-50"
                    title="Download commission report (Excel)"
                  >
                    <Download className="h-3 w-3" /> Excel
                  </button>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-[11px] uppercase text-slate-400">Bookings</dt>
                    <dd className="font-medium">{detail.totalBookings}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase text-slate-400">GST rate</dt>
                    <dd className="font-medium">{detail.gstRatePercent}%</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase text-slate-400">
                      Gross Commission
                    </dt>
                    <dd className="font-medium">{money(detail.grossCommission)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase text-slate-400">
                      TDS Withheld
                    </dt>
                    <dd className="font-medium">{money(detail.totalTdsWithheld)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase text-slate-400">
                      GST Taxable Value
                    </dt>
                    <dd className="font-medium">{money(detail.taxableAmount)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase text-slate-400">GST</dt>
                    <dd className="font-medium">{money(detail.totalTax)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase text-slate-400">Invoice total</dt>
                    <dd className="font-medium">{money(detail.invoiceTotal)}</dd>
                  </div>
                </dl>
                {detail.lines.length > 0 ? (
                  <div className="mt-3 max-h-40 overflow-auto rounded-lg border border-slate-100">
                    <table className="min-w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500">
                        <tr>
                          <th className="px-2 py-1.5">Booking</th>
                          <th className="px-2 py-1.5">Product</th>
                          <th className="px-2 py-1.5">Gross Commission</th>
                          <th className="px-2 py-1.5">TDS Withheld</th>
                          <th className="px-2 py-1.5">GST Taxable Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.lines.slice(0, 50).map((line) => (
                          <tr key={line.id ?? `${line.bookingId}-${line.bookingReference}`} className="border-t">
                            <td className="px-2 py-1.5">{line.bookingReference || "—"}</td>
                            <td className="px-2 py-1.5">{line.productType || "—"}</td>
                            <td className="px-2 py-1.5">{money(line.commissionAmount)}</td>
                            <td className="px-2 py-1.5">{money(line.agentTdsAmount)}</td>
                            <td className="px-2 py-1.5">{money(line.taxableContribution)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </section>

              <section className="rounded-xl border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Submission deadline / RCM
                </h3>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-[11px] uppercase text-slate-400">Deadline</dt>
                    <dd className="font-medium">
                      {formatReportDate(invoice?.submissionDeadline) || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase text-slate-400">RCM notice</dt>
                    <dd className="font-medium">
                      {detail.rcmAlertSentAt
                        ? `Sent ${formatReportDateTime(detail.rcmAlertSentAt)}`
                        : invoice?.submissionDeadline
                          ? "Not sent"
                          : "—"}
                    </dd>
                  </div>
                </dl>
                <p className="mt-2 text-xs text-slate-500">
                  After the deadline, an informational RCM notice is sent once (no automatic
                  GST deposit). Markers prevent repeat spam.
                </p>
              </section>

              <section className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    2. Tax invoice PDF (StayCore)
                  </h3>
                  <button
                    type="button"
                    disabled={!invoice?.draftPdfAvailable || acting}
                    onClick={() =>
                      void runAction(
                        () => agentCommissionInvoiceService.downloadDraftPdf(detail.id),
                        "Tax invoice PDF downloaded",
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 disabled:opacity-50"
                  >
                    <Download className="h-3 w-3" /> Tax invoice PDF
                  </button>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Prefills agent invoice number/date entered in Travel Agent Portal. Amounts
                  always come from StayCore statement calculations.
                </p>
              </section>

              <section className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    3. Agent-uploaded issued invoice
                  </h3>
                  <button
                    type="button"
                    disabled={!invoice?.issuedPdfAvailable || acting}
                    onClick={() =>
                      void runAction(
                        () => agentCommissionInvoiceService.downloadIssuedPdf(detail.id),
                        "Issued PDF downloaded",
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 disabled:opacity-50"
                  >
                    <Download className="h-3 w-3" /> Issued PDF
                  </button>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-[11px] uppercase text-slate-400">Agent invoice #</dt>
                    <dd className="font-medium">{invoice?.invoiceNumber || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase text-slate-400">Invoice date</dt>
                    <dd className="font-medium">{formatReportDate(invoice?.invoiceDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase text-slate-400">Uploaded</dt>
                    <dd className="font-medium">
                      {invoice?.uploadedAt
                        ? new Date(invoice.uploadedAt).toLocaleString("en-IN")
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase text-slate-400">IRN</dt>
                    <dd className="font-medium">{invoice?.irn || "Not provided"}</dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-xl border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  4–8. Amount & party comparison
                </h3>
                <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  <span>Field</span>
                  <span>Statement</span>
                  <span>Agent invoice</span>
                </div>
                <CompareRow
                  label="GST Taxable Value"
                  statementValue={money(detail.taxableAmount)}
                  invoiceValue={money(invoice?.taxableAmount)}
                />
                <CompareRow
                  label="GST"
                  statementValue={money(detail.totalTax)}
                  invoiceValue={money(invoice?.totalTax)}
                />
                <CompareRow
                  label="Total"
                  statementValue={money(detail.invoiceTotal)}
                  invoiceValue={money(invoice?.totalAmount)}
                />
                <CompareRow
                  label="Supplier GSTIN"
                  statementValue={detail.agencyGstin || "—"}
                  invoiceValue={invoice?.supplierGstin || "—"}
                />
                <CompareRow
                  label="Supplier name"
                  statementValue={detail.agencyName || "—"}
                  invoiceValue={invoice?.supplierLegalName || "—"}
                />
                <CompareRow
                  label="Recipient GSTIN"
                  statementValue={invoice?.recipientGstin || "—"}
                  invoiceValue={invoice?.recipientGstin || "—"}
                />
              </section>

              {invoice?.validationMismatches?.length ? (
                <section className="rounded-xl border border-rose-200 bg-rose-50 p-4">
                  <h3 className="text-sm font-semibold text-rose-900">
                    10. Validation errors
                  </h3>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-rose-800">
                    {invoice.validationMismatches.map((m) => (
                      <li key={`${m.field}-${m.message}`}>
                        <span className="font-semibold">{m.field}</span>: {m.message}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {invoice?.rejectionReason ? (
                <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  <p className="font-semibold">Rejection / correction reason</p>
                  <p className="mt-1 text-xs">{invoice.rejectionReason}</p>
                </section>
              ) : null}

              <section className="rounded-xl border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  11. Finance actions
                </h3>
                {(() => {
                  const financeStatus = invoice?.financeStatus ?? null;
                  const issuedReady = Boolean(invoice?.issuedPdfAvailable);
                  const awaitingDecision =
                    issuedReady &&
                    (financeStatus === "PENDING" || financeStatus == null);
                  const decisionComplete =
                    financeStatus === "ACCEPTED" ||
                    financeStatus === "REJECTED" ||
                    financeStatus === "CORRECTION_REQUESTED";

                  if (!invoice) {
                    return (
                      <p className="mt-2 text-xs text-slate-500">
                        No agent invoice yet — finance actions open after upload.
                      </p>
                    );
                  }

                  if (!issuedReady) {
                    return (
                      <p className="mt-2 text-xs text-slate-500">
                        Waiting for the agent to upload the signed invoice before
                        Accept / Reject.
                      </p>
                    );
                  }

                  if (decisionComplete) {
                    return (
                      <div className="mt-3 space-y-3">
                        <div
                          className={cn(
                            "rounded-lg px-3 py-2 text-sm font-semibold",
                            financeStatus === "ACCEPTED" &&
                              "bg-emerald-50 text-emerald-800",
                            financeStatus === "REJECTED" &&
                              "bg-rose-50 text-rose-800",
                            financeStatus === "CORRECTION_REQUESTED" &&
                              "bg-amber-50 text-amber-900",
                          )}
                        >
                          Finance decision complete:{" "}
                          {formatStatusLabel(financeStatus || "")}
                        </div>
                        <p className="text-xs text-slate-500">
                          Accept / Reject are closed for this stage. GST
                          reconciliation can still be updated separately.
                        </p>
                        <label className="block text-xs font-semibold text-slate-600">
                          GST reconciliation
                          <select
                            disabled={!canAct || acting}
                            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                            value={invoice.gstReconciliationStatus ?? ""}
                            onChange={(e) => {
                              const status = e.target
                                .value as AgentCommissionGstReconStatus;
                              if (!status) return;
                              void runAction(
                                () =>
                                  agentCommissionInvoiceService.updateGstReconciliation(
                                    detail.id,
                                    { status },
                                  ),
                                "GST status updated",
                              );
                            }}
                          >
                            <option value="">Select…</option>
                            {GST_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {formatStatusLabel(opt)}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    );
                  }

                  if (!awaitingDecision) {
                    return (
                      <p className="mt-2 text-xs text-slate-500">
                        Finance actions are not available in the current stage (
                        {formatStatusLabel(financeStatus || "UNKNOWN")}).
                      </p>
                    );
                  }

                  return (
                    <>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={!canAct || acting}
                          onClick={() =>
                            void runAction(
                              () =>
                                agentCommissionInvoiceService.financeAccept(
                                  detail.id,
                                ),
                              "Invoice accepted",
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          {acting ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={!canAct || acting || !reason.trim()}
                          onClick={() =>
                            void runAction(
                              () =>
                                agentCommissionInvoiceService.financeReject(
                                  detail.id,
                                  { reason: reason.trim() },
                                ),
                              "Invoice rejected",
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                        <button
                          type="button"
                          disabled={!canAct || acting || !reason.trim()}
                          onClick={() =>
                            void runAction(
                              () =>
                                agentCommissionInvoiceService.financeRequestCorrection(
                                  detail.id,
                                  { reason: reason.trim() },
                                ),
                              "Correction requested",
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Request correction
                        </button>
                      </div>
                      <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Reason required for reject / correction"
                        rows={3}
                        className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      />
                      <label className="mt-3 block text-xs font-semibold text-slate-600">
                        GST reconciliation
                        <select
                          disabled={!canAct || acting}
                          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                          value={invoice.gstReconciliationStatus ?? ""}
                          onChange={(e) => {
                            const status = e.target
                              .value as AgentCommissionGstReconStatus;
                            if (!status) return;
                            void runAction(
                              () =>
                                agentCommissionInvoiceService.updateGstReconciliation(
                                  detail.id,
                                  { status },
                                ),
                              "GST status updated",
                            );
                          }}
                        >
                          <option value="">Select…</option>
                          {GST_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {formatStatusLabel(opt)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </>
                  );
                })()}
              </section>

              <section className="rounded-xl border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-900">12. Audit history</h3>
                {audit.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">No audit entries yet.</p>
                ) : (
                  <ol className="mt-3 space-y-2">
                    {audit.map((entry) => (
                      <li
                        key={entry.id}
                        className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <p className="font-semibold text-slate-800">
                          {formatStatusLabel(entry.action || "EVENT")}
                        </p>
                        <p className="text-slate-500">
                          {entry.createdAt
                            ? new Date(entry.createdAt).toLocaleString("en-IN")
                            : "—"}
                          {entry.actorUserId ? ` · user #${entry.actorUserId}` : ""}
                        </p>
                        {entry.detail ? (
                          <p className="mt-1 text-slate-600">{entry.detail}</p>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
