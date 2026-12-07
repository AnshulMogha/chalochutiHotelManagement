import { API_ENDPOINTS } from "@/constants";
import { apiClient } from "@/services/api/client";
import type { ApiSuccessResponse } from "@/services/api/types";
import { downloadReportExportFile } from "./reportExportService";
import type {
  AgentCommissionAgencyOption,
  AgentCommissionAuditEntry,
  AgentCommissionBatchGeneratePreview,
  AgentCommissionBatchGenerateResult,
  AgentCommissionFinanceDecisionPayload,
  AgentCommissionFinanceSummary,
  AgentCommissionGstReconUpdatePayload,
  AgentCommissionInvoiceDashboardPage,
  AgentCommissionInvoiceDashboardParams,
  AgentCommissionInvoiceDashboardRow,
  AgentCommissionInvoiceDetail,
  AgentCommissionStatementDetail,
  AgentCommissionStatementSummary,
  AgentCommissionSubmissionStatus,
  GenerateAgentCommissionStatementPayload,
} from "./agentCommissionInvoiceTypes";

type Envelope = ApiSuccessResponse<Record<string, unknown>> | Record<string, unknown>;

function unwrapPayload<T>(response: ApiSuccessResponse<T> | T): T {
  if (
    response &&
    typeof response === "object" &&
    "data" in response &&
    (response as ApiSuccessResponse<T>).status === "SUCCESS"
  ) {
    return (response as ApiSuccessResponse<T>).data as T;
  }
  return response as T;
}

function buildQuery(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value == null || value === "") continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function numOrNull(value: unknown): number | null {
  if (value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function strOrNull(value: unknown): string | null {
  return value != null && String(value).trim() !== "" ? String(value) : null;
}

function bool(value: unknown): boolean {
  return value === true || value === "true";
}

function resolveSubmissionStatus(
  statementStatus: string | null,
  hasInvoice: boolean,
  draftPdfAvailable: boolean,
  issuedPdfAvailable: boolean,
): AgentCommissionSubmissionStatus {
  const status = (statementStatus || "").toUpperCase();
  if (status === "CORRECTION_REQUESTED") return "CORRECTION_REQUIRED";
  if (
    status === "ISSUED_UPLOADED" ||
    status === "FINANCE_ACCEPTED" ||
    status === "FINANCE_REJECTED" ||
    issuedPdfAvailable
  ) {
    return "UPLOADED";
  }
  if (status === "DRAFT_INVOICE_GENERATED" || draftPdfAvailable) return "DRAFT_READY";
  if (status === "INVOICE_METADATA_CAPTURED" || hasInvoice) return "INVOICE_DETAILS_ENTERED";
  return "PENDING_AGENT";
}

function normalizeMismatch(raw: Record<string, unknown>) {
  return {
    field: String(raw.field ?? "field"),
    expected: strOrNull(raw.expected),
    actual: strOrNull(raw.actual),
    message: String(raw.message ?? ""),
  };
}

function normalizeInvoice(raw: Record<string, unknown> | null | undefined): AgentCommissionInvoiceDetail | null {
  if (!raw) return null;
  const mismatches = Array.isArray(raw.validationMismatches)
    ? (raw.validationMismatches as Record<string, unknown>[]).map(normalizeMismatch)
    : [];
  return {
    id: numOrNull(raw.id),
    statementId: numOrNull(raw.statementId),
    invoiceNumber: strOrNull(raw.invoiceNumber),
    invoiceDate: strOrNull(raw.invoiceDate),
    financialYear: strOrNull(raw.financialYear),
    supplierLegalName: strOrNull(raw.supplierLegalName),
    supplierGstin: strOrNull(raw.supplierGstin),
    supplierState: strOrNull(raw.supplierState),
    recipientLegalName: strOrNull(raw.recipientLegalName),
    recipientGstin: strOrNull(raw.recipientGstin),
    recipientState: strOrNull(raw.recipientState),
    placeOfSupply: strOrNull(raw.placeOfSupply),
    hsnSac: strOrNull(raw.hsnSac),
    taxableAmount: num(raw.taxableAmount),
    cgstAmount: num(raw.cgstAmount),
    sgstAmount: num(raw.sgstAmount),
    igstAmount: num(raw.igstAmount),
    totalTax: num(raw.totalTax),
    totalAmount: num(raw.totalAmount ?? raw.invoiceTotal),
    taxSplitType: strOrNull(raw.taxSplitType),
    irn: strOrNull(raw.irn),
    validationStatus:
      (raw.validationStatus as AgentCommissionInvoiceDetail["validationStatus"]) ?? null,
    financeStatus:
      (raw.financeStatus as AgentCommissionInvoiceDetail["financeStatus"]) ?? null,
    gstReconciliationStatus:
      (raw.gstReconciliationStatus as AgentCommissionInvoiceDetail["gstReconciliationStatus"]) ??
      null,
    submissionDeadline: strOrNull(raw.submissionDeadline),
    rejectionReason: strOrNull(raw.rejectionReason),
    uploadedAt: strOrNull(raw.uploadedAt),
    validationMismatches: mismatches,
    draftPdfAvailable: bool(raw.draftPdfAvailable),
    issuedPdfAvailable: bool(raw.issuedPdfAvailable),
  };
}

function normalizeStatementDetail(raw: Record<string, unknown>): AgentCommissionStatementDetail {
  const lines = Array.isArray(raw.lines)
    ? (raw.lines as Record<string, unknown>[]).map((line) => ({
        id: numOrNull(line.id),
        bookingId: numOrNull(line.bookingId),
        bookingReference: strOrNull(line.bookingReference),
        productType: strOrNull(line.productType),
        periodEndDate: strOrNull(line.periodEndDate),
        commissionableAmount: num(line.commissionableAmount),
        commissionAmount: num(line.commissionAmount),
        agentTdsAmount: num(line.agentTdsAmount),
        taxableContribution: num(line.taxableContribution),
      }))
    : [];
  return {
    id: num(raw.id),
    agentOnboardingId: numOrNull(raw.agentOnboardingId),
    agentUserId: numOrNull(raw.agentUserId),
    agencyName: strOrNull(raw.agencyName),
    agencyGstin: strOrNull(raw.agencyGstin),
    statementNumber: strOrNull(raw.statementNumber),
    reportingYearMonth: strOrNull(raw.reportingYearMonth),
    periodStart: strOrNull(raw.periodStart),
    periodEnd: strOrNull(raw.periodEnd),
    currency: strOrNull(raw.currency),
    totalBookings: num(raw.totalBookings),
    grossCommission: num(raw.grossCommission),
    totalTdsWithheld: num(raw.totalTdsWithheld),
    taxableAmount: num(raw.taxableAmount),
    cgstAmount: num(raw.cgstAmount),
    sgstAmount: num(raw.sgstAmount),
    igstAmount: num(raw.igstAmount),
    totalTax: num(raw.totalTax),
    invoiceTotal: num(raw.invoiceTotal),
    gstRatePercent: num(raw.gstRatePercent),
    taxSplitType: strOrNull(raw.taxSplitType),
    statementStatus: strOrNull(raw.statementStatus),
    generatedAt: strOrNull(raw.generatedAt),
    rcmAlertSentAt: strOrNull(raw.rcmAlertSentAt),
    lines,
    invoice: normalizeInvoice(raw.invoice as Record<string, unknown> | null | undefined),
  };
}

function normalizeRow(raw: Record<string, unknown>): AgentCommissionInvoiceDashboardRow {
  const taxable =
    raw.taxableAmount != null
      ? num(raw.taxableAmount)
      : raw.commissionAmount != null
        ? num(raw.commissionAmount)
        : 0;
  const commission =
    raw.commissionAmount != null
      ? num(raw.commissionAmount)
      : raw.grossCommission != null
        ? num(raw.grossCommission)
        : taxable;
  const statementStatus = strOrNull(raw.statementStatus);
  const draftPdfAvailable = bool(raw.draftPdfAvailable);
  const issuedPdfAvailable = bool(raw.issuedPdfAvailable);
  const agentSubmissionStatus =
    (raw.agentSubmissionStatus as AgentCommissionSubmissionStatus | null) ??
    resolveSubmissionStatus(
      statementStatus,
      Boolean(raw.invoiceNumber),
      draftPdfAvailable,
      issuedPdfAvailable,
    );
  return {
    invoiceId: numOrNull(raw.invoiceId),
    statementId: numOrNull(raw.statementId),
    agentOnboardingId: numOrNull(raw.agentOnboardingId),
    agentUserId: numOrNull(raw.agentUserId),
    agencyName: strOrNull(raw.agencyName),
    statementNumber: strOrNull(raw.statementNumber),
    reportingYearMonth: strOrNull(raw.reportingYearMonth),
    gstin:
      strOrNull(raw.agencyGstin) ??
      strOrNull(raw.gstin) ??
      strOrNull(raw.supplierGstin),
    commissionAmount: commission,
    taxableAmount: taxable,
    gstAmount: num(raw.gstAmount ?? raw.totalTax),
    invoiceNumber: strOrNull(raw.invoiceNumber),
    invoiceDate: strOrNull(raw.invoiceDate),
    invoiceTotal: num(raw.invoiceTotal ?? raw.totalAmount),
    uploadedAt: strOrNull(raw.uploadedAt),
    statementStatus,
    agentSubmissionStatus,
    validationStatus:
      (raw.validationStatus as AgentCommissionInvoiceDashboardRow["validationStatus"]) ??
      null,
    financeStatus:
      (raw.financeStatus as AgentCommissionInvoiceDashboardRow["financeStatus"]) ?? null,
    gstReconciliationStatus:
      (raw.gstReconciliationStatus as AgentCommissionInvoiceDashboardRow["gstReconciliationStatus"]) ??
      null,
    submissionDeadline: strOrNull(raw.submissionDeadline),
    overdue: bool(raw.overdue),
    rcmPending: bool(raw.rcmPending),
    rcmAlertSentAt: strOrNull(raw.rcmAlertSentAt),
    rejectionReason: strOrNull(raw.rejectionReason),
    draftPdfAvailable,
    issuedPdfAvailable,
  };
}

function normalizePage(raw: Record<string, unknown>): AgentCommissionInvoiceDashboardPage {
  const content = Array.isArray(raw.content)
    ? (raw.content as Record<string, unknown>[])
    : [];
  return {
    content: content.map(normalizeRow),
    totalElements: num(raw.totalElements),
    totalPages: num(raw.totalPages),
    page: num(raw.page ?? raw.number),
    size: num(raw.size),
  };
}

function normalizeSummary(raw: Record<string, unknown>): AgentCommissionFinanceSummary {
  return {
    reportingYearMonth: strOrNull(raw.reportingYearMonth),
    totalAgencies: num(raw.totalAgencies),
    statementsGenerated: num(raw.statementsGenerated),
    pendingAgentSubmission: num(raw.pendingAgentSubmission),
    underFinanceReview: num(raw.underFinanceReview),
    acceptedInvoices: num(raw.acceptedInvoices),
    overdueInvoices: num(raw.overdueInvoices),
  };
}

function normalizePreviewItem(raw: Record<string, unknown>) {
  return {
    agentOnboardingId: numOrNull(raw.agentOnboardingId),
    agentUserId: numOrNull(raw.agentUserId),
    agencyName: strOrNull(raw.agencyName),
    agencyGstin: strOrNull(raw.agencyGstin),
    existingStatementId: numOrNull(raw.existingStatementId),
    existingStatementNumber: strOrNull(raw.existingStatementNumber),
    existingStatementStatus: strOrNull(raw.existingStatementStatus),
    action: strOrNull(raw.action),
    message: strOrNull(raw.message),
  };
}

function normalizeResultItem(raw: Record<string, unknown>) {
  return {
    agentOnboardingId: numOrNull(raw.agentOnboardingId),
    agentUserId: numOrNull(raw.agentUserId),
    agencyName: strOrNull(raw.agencyName),
    statementId: numOrNull(raw.statementId),
    statementNumber: strOrNull(raw.statementNumber),
    outcome: strOrNull(raw.outcome),
    message: strOrNull(raw.message),
  };
}

export const agentCommissionInvoiceService = {
  async getDashboard(
    params: AgentCommissionInvoiceDashboardParams,
  ): Promise<AgentCommissionInvoiceDashboardPage> {
    const response = await apiClient.get<Envelope>(
      `${API_ENDPOINTS.FINANCE.AGENT_COMMISSION_INVOICES_DASHBOARD}${buildQuery({
        reportingYearMonth: params.reportingYearMonth,
        validationStatus: params.validationStatus || undefined,
        financeStatus: params.financeStatus || undefined,
        gstStatus: params.gstStatus || undefined,
        submissionStatus: params.submissionStatus || undefined,
        overdueOnly: params.overdueOnly ? true : undefined,
        agencyName: params.agencyName?.trim() || undefined,
        page: params.page ?? 0,
        size: params.size ?? 20,
      })}`,
    );
    return normalizePage(unwrapPayload(response) as Record<string, unknown>);
  },

  async getSummary(reportingYearMonth: string): Promise<AgentCommissionFinanceSummary> {
    const response = await apiClient.get<Envelope>(
      `${API_ENDPOINTS.FINANCE.AGENT_COMMISSION_INVOICES_SUMMARY}${buildQuery({
        reportingYearMonth,
      })}`,
    );
    return normalizeSummary(unwrapPayload(response) as Record<string, unknown>);
  },

  async getStatementDetail(statementId: number): Promise<AgentCommissionStatementDetail> {
    const response = await apiClient.get<Envelope>(
      API_ENDPOINTS.FINANCE.AGENT_COMMISSION_INVOICES_DETAIL(statementId),
    );
    return normalizeStatementDetail(unwrapPayload(response) as Record<string, unknown>);
  },

  async listAudit(statementId: number): Promise<AgentCommissionAuditEntry[]> {
    const response = await apiClient.get<Envelope>(
      API_ENDPOINTS.FINANCE.AGENT_COMMISSION_INVOICES_AUDIT(statementId),
    );
    const raw = unwrapPayload(response);
    const list = Array.isArray(raw) ? raw : [];
    return list.map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      return {
        id: num(row.id),
        statementId: numOrNull(row.statementId),
        invoiceId: numOrNull(row.invoiceId),
        action: strOrNull(row.action),
        actorUserId: numOrNull(row.actorUserId),
        detail: strOrNull(row.detail),
        createdAt: strOrNull(row.createdAt),
      };
    });
  },

  async financeAccept(statementId: number): Promise<void> {
    await apiClient.post<Envelope>(
      API_ENDPOINTS.FINANCE.AGENT_COMMISSION_INVOICES_FINANCE_ACCEPT(statementId),
    );
  },

  async financeReject(
    statementId: number,
    payload: AgentCommissionFinanceDecisionPayload,
  ): Promise<void> {
    await apiClient.post<Envelope>(
      API_ENDPOINTS.FINANCE.AGENT_COMMISSION_INVOICES_FINANCE_REJECT(statementId),
      payload,
    );
  },

  async financeRequestCorrection(
    statementId: number,
    payload: AgentCommissionFinanceDecisionPayload,
  ): Promise<void> {
    await apiClient.post<Envelope>(
      API_ENDPOINTS.FINANCE.AGENT_COMMISSION_INVOICES_FINANCE_REQUEST_CORRECTION(statementId),
      payload,
    );
  },

  async updateGstReconciliation(
    statementId: number,
    payload: AgentCommissionGstReconUpdatePayload,
  ): Promise<void> {
    await apiClient.post<Envelope>(
      API_ENDPOINTS.FINANCE.AGENT_COMMISSION_INVOICES_GST_RECONCILIATION(statementId),
      payload,
    );
  },

  async downloadDraftPdf(statementId: number): Promise<void> {
    await downloadReportExportFile(
      API_ENDPOINTS.FINANCE.AGENT_COMMISSION_INVOICES_DRAFT_PDF(statementId),
      `agent-commission-draft-${statementId}.pdf`,
    );
  },

  async downloadIssuedPdf(statementId: number): Promise<void> {
    await downloadReportExportFile(
      API_ENDPOINTS.FINANCE.AGENT_COMMISSION_INVOICES_ISSUED_PDF(statementId),
      `agent-commission-invoice-${statementId}.pdf`,
    );
  },

  /** StayCore commission statement Excel (summary + booking lines). */
  async downloadCommissionReportExcel(statementId: number): Promise<void> {
    await downloadReportExportFile(
      API_ENDPOINTS.FINANCE.AGENT_COMMISSION_STATEMENTS_EXPORT(statementId),
      `agent-commission-report-${statementId}.xlsx`,
    );
  },

  /** Single Excel with every generated statement in the month (summary + bookings). */
  async downloadAllCommissionReports(reportingYearMonth: string): Promise<void> {
    await downloadReportExportFile(
      `${API_ENDPOINTS.FINANCE.AGENT_COMMISSION_STATEMENTS_EXPORT_ALL}${buildQuery({
        reportingYearMonth,
      })}`,
      `agent-commission-statements-${reportingYearMonth}.xlsx`,
    );
  },

  async generateStatement(payload: GenerateAgentCommissionStatementPayload): Promise<void> {
    await apiClient.post<Envelope>(
      API_ENDPOINTS.FINANCE.AGENT_COMMISSION_STATEMENTS_GENERATE,
      {
        ...payload,
        currency: payload.currency ?? "INR",
      },
    );
  },

  async previewGenerateAll(
    reportingYearMonth: string,
  ): Promise<AgentCommissionBatchGeneratePreview> {
    const response = await apiClient.get<Envelope>(
      `${API_ENDPOINTS.FINANCE.AGENT_COMMISSION_STATEMENTS_GENERATE_ALL_PREVIEW}${buildQuery({
        reportingYearMonth,
      })}`,
    );
    const raw = unwrapPayload(response) as Record<string, unknown>;
    const mapList = (key: string) =>
      Array.isArray(raw[key])
        ? (raw[key] as Record<string, unknown>[]).map(normalizePreviewItem)
        : [];
    return {
      reportingYearMonth: strOrNull(raw.reportingYearMonth),
      eligibleAgencies: num(raw.eligibleAgencies),
      existingStatements: num(raw.existingStatements),
      newStatements: num(raw.newStatements),
      statementsRequiringRefresh: num(raw.statementsRequiringRefresh),
      lockedStatements: num(raw.lockedStatements),
      agenciesWithErrors: num(raw.agenciesWithErrors),
      newItems: mapList("newItems"),
      refreshItems: mapList("refreshItems"),
      lockedItems: mapList("lockedItems"),
      errorItems: mapList("errorItems"),
    };
  },

  async generateAll(reportingYearMonth: string): Promise<AgentCommissionBatchGenerateResult> {
    const response = await apiClient.post<Envelope>(
      `${API_ENDPOINTS.FINANCE.AGENT_COMMISSION_STATEMENTS_GENERATE_ALL}${buildQuery({
        reportingYearMonth,
      })}`,
    );
    const raw = unwrapPayload(response) as Record<string, unknown>;
    const mapList = (key: string) =>
      Array.isArray(raw[key])
        ? (raw[key] as Record<string, unknown>[]).map(normalizeResultItem)
        : [];
    return {
      reportingYearMonth: strOrNull(raw.reportingYearMonth),
      eligibleAgencies: num(raw.eligibleAgencies),
      created: num(raw.created),
      refreshed: num(raw.refreshed),
      skippedLocked: num(raw.skippedLocked),
      failed: num(raw.failed),
      createdItems: mapList("createdItems"),
      refreshedItems: mapList("refreshedItems"),
      skippedItems: mapList("skippedItems"),
      failedItems: mapList("failedItems"),
    };
  },

  async listAgencies(): Promise<AgentCommissionAgencyOption[]> {
    const response = await apiClient.get<Envelope>(
      API_ENDPOINTS.FINANCE.AGENT_COMMISSION_STATEMENTS_AGENCIES,
    );
    const raw = unwrapPayload(response);
    const list = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as { content?: unknown[] })?.content)
        ? ((raw as { content: unknown[] }).content)
        : [];
    return list.map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      return {
        agentOnboardingId: num(row.agentOnboardingId ?? row.id),
        agentUserId: numOrNull(row.agentUserId),
        agencyName: strOrNull(row.agencyName),
        email: strOrNull(row.email),
        gstNumber: strOrNull(row.gstNumber ?? row.agencyGstin),
        fullName: strOrNull(row.fullName),
      };
    });
  },

  async listStatements(
    reportingYearMonth: string,
  ): Promise<AgentCommissionStatementSummary[]> {
    const response = await apiClient.get<Envelope>(
      `${API_ENDPOINTS.FINANCE.AGENT_COMMISSION_STATEMENTS_LIST}${buildQuery({
        reportingYearMonth,
      })}`,
    );
    const raw = unwrapPayload(response);
    const list = Array.isArray(raw) ? raw : [];
    return list.map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      const invoice = row.invoice as Record<string, unknown> | null | undefined;
      const statementStatus = strOrNull(row.statementStatus);
      const draftPdfAvailable = bool(invoice?.draftPdfAvailable);
      const issuedPdfAvailable = bool(invoice?.issuedPdfAvailable);
      const hasInvoice = Boolean(invoice);
      return {
        id: num(row.id),
        agentOnboardingId: numOrNull(row.agentOnboardingId),
        agencyName: strOrNull(row.agencyName),
        agencyGstin: strOrNull(row.agencyGstin),
        statementNumber: strOrNull(row.statementNumber),
        reportingYearMonth: strOrNull(row.reportingYearMonth),
        totalBookings: num(row.totalBookings),
        grossCommission: num(row.grossCommission),
        totalTdsWithheld: num(row.totalTdsWithheld),
        netCommissionAfterTds: num(row.netCommissionAfterTds),
        taxableAmount: num(row.taxableAmount),
        totalTax: num(row.totalTax),
        invoiceTotal: num(row.invoiceTotal),
        netPayableAfterTds: num(row.netPayableAfterTds),
        statementStatus,
        agentSubmissionStatus: resolveSubmissionStatus(
          statementStatus,
          hasInvoice,
          draftPdfAvailable,
          issuedPdfAvailable,
        ),
        agentInvoiceNumber: strOrNull(invoice?.invoiceNumber),
        generatedAt: strOrNull(row.generatedAt),
        hasInvoice,
        draftPdfAvailable,
        issuedPdfAvailable,
      };
    });
  },
};
