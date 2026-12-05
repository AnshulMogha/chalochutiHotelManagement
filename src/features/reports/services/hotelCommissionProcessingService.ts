import { API_ENDPOINTS } from "@/constants";
import { apiClient } from "@/services/api/client";
import type { ApiSuccessResponse } from "@/services/api/types";
import {
  downloadReportExportFile,
  runReportExportJob,
  type ExportJobStatus,
  type ReportExportFormat,
} from "./reportExportService";
import type {
  CommissionBatch,
  CommissionBatchItem,
  CommissionBatchType,
  CommissionBulkActionPayload,
  CommissionItemStatus,
  CommissionProcessingDashboard,
  CommissionProcessingListParams,
  CommissionProcessingPage,
  CommissionProcessingRow,
  CommissionStatementStatus,
} from "./hotelCommissionProcessingTypes";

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

function strOrNull(value: unknown): string | null {
  return value != null && String(value).trim() !== "" ? String(value) : null;
}

function strArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((v) => String(v)) : [];
}

function normalizePage<T>(
  raw: Record<string, unknown>,
  mapper: (row: Record<string, unknown>) => T,
): CommissionProcessingPage<T> {
  const content = Array.isArray(raw.content)
    ? (raw.content as Record<string, unknown>[])
    : [];
  return {
    content: content.map(mapper),
    totalElements: num(raw.totalElements),
    totalPages: num(raw.totalPages),
    page: num(raw.number),
    size: num(raw.size),
  };
}

function normalizeRow(raw: Record<string, unknown>): CommissionProcessingRow {
  return {
    statementId: raw.statementId != null ? num(raw.statementId) : null,
    statementNumber: strOrNull(raw.statementNumber),
    hotelId: String(raw.hotelId ?? ""),
    hotelName: strOrNull(raw.hotelName),
    stateCode: strOrNull(raw.stateCode),
    reportingYearMonth: String(raw.reportingYearMonth ?? ""),
    currency: String(raw.currency ?? "INR"),
    totalBookings: num(raw.totalBookings),
    grossCommission: num(raw.grossCommission),
    netCommission: num(raw.netCommission),
    cgstAmount: num(raw.cgstAmount),
    sgstAmount: num(raw.sgstAmount),
    igstAmount: num(raw.igstAmount),
    totalTax: num(raw.totalTax),
    invoiceTotal: num(raw.invoiceTotal),
    statementStatus:
      (raw.statementStatus as CommissionStatementStatus | null) ?? null,
    invoiceNumber: strOrNull(raw.invoiceNumber),
    invoiceStatus: strOrNull(raw.invoiceStatus),
    generatedAt: strOrNull(raw.generatedAt),
    approvedBy: raw.approvedBy != null ? num(raw.approvedBy) : null,
    approvedByEmail: strOrNull(raw.approvedByEmail),
    approvedAt: strOrNull(raw.approvedAt),
    validationErrors: strArray(raw.validationErrors),
  };
}

function normalizeBatch(raw: Record<string, unknown>): CommissionBatch {
  return {
    id: num(raw.id),
    batchType: raw.batchType as CommissionBatchType,
    effectiveType: (raw.effectiveType as CommissionBatchType | null) ?? null,
    sourceBatchId: raw.sourceBatchId != null ? num(raw.sourceBatchId) : null,
    reportingYearMonth: String(raw.reportingYearMonth ?? ""),
    batchStatus: (raw.batchStatus as CommissionBatch["batchStatus"]) ?? "QUEUED",
    currency: String(raw.currency ?? "INR"),
    totalCount: num(raw.totalCount),
    successCount: num(raw.successCount),
    failedCount: num(raw.failedCount),
    skippedCount: num(raw.skippedCount),
    exceptionCount: num(raw.exceptionCount),
    processedCount: num(raw.processedCount),
    progressPercent: num(raw.progressPercent),
    active: Boolean(raw.active),
    createdBy: raw.createdBy != null ? num(raw.createdBy) : null,
    createdAt: strOrNull(raw.createdAt),
    startedAt: strOrNull(raw.startedAt),
    completedAt: strOrNull(raw.completedAt),
    errorSummary: strOrNull(raw.errorSummary),
  };
}

function normalizeItem(raw: Record<string, unknown>): CommissionBatchItem {
  return {
    id: num(raw.id),
    batchId: num(raw.batchId),
    hotelId: String(raw.hotelId ?? ""),
    hotelName: strOrNull(raw.hotelName),
    stateCode: strOrNull(raw.stateCode),
    statementId: raw.statementId != null ? num(raw.statementId) : null,
    reportingYearMonth: String(raw.reportingYearMonth ?? ""),
    itemStatus: (raw.itemStatus as CommissionItemStatus) ?? "PENDING",
    validationErrors: strArray(raw.validationErrors),
    errorMessage: strOrNull(raw.errorMessage),
    retryCount: num(raw.retryCount),
    updatedAt: strOrNull(raw.updatedAt),
  };
}

type Envelope = ApiSuccessResponse<Record<string, unknown>> | Record<string, unknown>;

export const hotelCommissionProcessingService = {
  async getDashboard(
    reportingYearMonth: string,
    currency = "INR",
  ): Promise<CommissionProcessingDashboard> {
    const response = await apiClient.get<Envelope>(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_PROCESSING_DASHBOARD}${buildQuery(
        { reportingYearMonth, currency },
      )}`,
    );
    const raw = unwrapPayload(response) as Record<string, unknown>;
    return {
      reportingYearMonth: String(raw.reportingYearMonth ?? reportingYearMonth),
      currency: String(raw.currency ?? currency),
      totalHotels: num(raw.totalHotels),
      draftGenerated: num(raw.draftGenerated),
      readyForApproval: num(raw.readyForApproval),
      exceptions: num(raw.exceptions),
      approved: num(raw.approved),
      invoiced: num(raw.invoiced),
      issued: num(raw.issued),
      approvedByMe: num(raw.approvedByMe),
    };
  },

  async listStatements(
    params: CommissionProcessingListParams,
  ): Promise<CommissionProcessingPage<CommissionProcessingRow>> {
    const response = await apiClient.get<Envelope>(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_PROCESSING_STATEMENTS}${buildQuery(
        {
          reportingYearMonth: params.reportingYearMonth,
          currency: params.currency ?? "INR",
          statementStatus: params.statementStatus || undefined,
          approvedByMe: params.approvedByMe ? true : undefined,
          stateCode: params.stateCode?.trim() || undefined,
          transactionType: params.transactionType || undefined,
          page: params.page ?? 0,
          size: params.size ?? 20,
        },
      )}`,
    );
    return normalizePage(unwrapPayload(response) as Record<string, unknown>, normalizeRow);
  },

  async listExceptions(
    reportingYearMonth: string,
    page = 0,
    size = 20,
  ): Promise<CommissionProcessingPage<CommissionProcessingRow>> {
    const response = await apiClient.get<Envelope>(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_PROCESSING_EXCEPTIONS}${buildQuery(
        { reportingYearMonth, page, size },
      )}`,
    );
    return normalizePage(unwrapPayload(response) as Record<string, unknown>, normalizeRow);
  },

  async startBatch(payload: CommissionBulkActionPayload): Promise<CommissionBatch> {
    const response = await apiClient.post<Envelope>(
      API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_PROCESSING_BATCHES,
      {
        ...payload,
        currency: payload.currency ?? "INR",
        statementStatus: payload.statementStatus || undefined,
        transactionType: payload.transactionType || undefined,
        stateCode: payload.stateCode?.trim() || undefined,
      },
    );
    return normalizeBatch(unwrapPayload(response) as Record<string, unknown>);
  },

  async retryFailed(batchId: number): Promise<CommissionBatch> {
    const response = await apiClient.post<Envelope>(
      API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_PROCESSING_BATCH_RETRY(batchId),
    );
    return normalizeBatch(unwrapPayload(response) as Record<string, unknown>);
  },

  async getBatch(batchId: number): Promise<CommissionBatch> {
    const response = await apiClient.get<Envelope>(
      API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_PROCESSING_BATCH(batchId),
    );
    return normalizeBatch(unwrapPayload(response) as Record<string, unknown>);
  },

  async listBatches(
    reportingYearMonth: string,
    page = 0,
    size = 20,
  ): Promise<CommissionProcessingPage<CommissionBatch>> {
    const response = await apiClient.get<Envelope>(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_PROCESSING_BATCHES}${buildQuery({
        reportingYearMonth,
        page,
        size,
      })}`,
    );
    return normalizePage(unwrapPayload(response) as Record<string, unknown>, normalizeBatch);
  },

  async listBatchItems(
    batchId: number,
    params: { status?: CommissionItemStatus | ""; page?: number; size?: number } = {},
  ): Promise<CommissionProcessingPage<CommissionBatchItem>> {
    const response = await apiClient.get<Envelope>(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_PROCESSING_BATCH_ITEMS(batchId)}${buildQuery(
        {
          status: params.status || undefined,
          page: params.page ?? 0,
          size: params.size ?? 50,
        },
      )}`,
    );
    return normalizePage(unwrapPayload(response) as Record<string, unknown>, normalizeItem);
  },

  async downloadResults(batchId: number): Promise<void> {
    await downloadReportExportFile(
      API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_PROCESSING_BATCH_RESULTS_CSV(batchId),
      `hotel-commission-batch-${batchId}-results.csv`,
    );
  },

  async exportQueue(
    params: {
      reportingYearMonth: string;
      currency?: string;
      statementStatus?: CommissionStatementStatus | "";
      approvedByMe?: boolean;
      stateCode?: string;
      exportScope?: "QUEUE" | "EXCEPTIONS";
    },
    format: ReportExportFormat = "EXCEL",
    onStatus?: (status: ExportJobStatus) => void,
  ): Promise<void> {
    const scope = params.exportScope ?? "QUEUE";
    await runReportExportJob({
      startUrl: `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_PROCESSING_EXPORT}${buildQuery(
        {
          format,
          exportScope: scope,
          reportingYearMonth: params.reportingYearMonth,
          currency: params.currency || "INR",
          statementStatus: params.statementStatus || undefined,
          approvedByMe:
            scope === "QUEUE" && params.approvedByMe ? true : undefined,
          stateCode: params.stateCode || undefined,
        },
      )}`,
      statusUrl: API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_PROCESSING_EXPORT_JOB,
      downloadUrl:
        API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_PROCESSING_EXPORT_DOWNLOAD,
      defaultFileName:
        scope === "EXCEPTIONS"
          ? `hotel-commission-exceptions-${params.reportingYearMonth}`
          : `hotel-commission-processing-${params.reportingYearMonth}`,
      format,
      onStatus,
    });
  },
};
