import { API_ENDPOINTS } from "@/constants";
import { apiClient } from "@/services/api/client";
import type { ApiSuccessResponse } from "@/services/api/types";
import type {
  HotelCommissionStatement,
  HotelCommissionStatementPage,
  HotelTcsTdsReport,
} from "./hotelCommissionReportTypes";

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

function toNumber(value: unknown): number {
  if (value == null || value === "") return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value == null || value === "") return;
    qs.set(key, String(value));
  });
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : "";
}

function normalizeInvoice(raw: Record<string, unknown> | null | undefined) {
  if (!raw) return null;
  return {
    id: toNumber(raw.id),
    statementId: toNumber(raw.statementId),
    invoiceNumber: String(raw.invoiceNumber ?? ""),
    invoiceDate: (raw.invoiceDate as string) ?? null,
    invoiceStatus: String(raw.invoiceStatus ?? ""),
    taxableAmount: toNumber(raw.taxableAmount),
    cgstAmount: toNumber(raw.cgstAmount),
    sgstAmount: toNumber(raw.sgstAmount),
    igstAmount: toNumber(raw.igstAmount),
    totalTax: toNumber(raw.totalTax),
    invoiceTotal: toNumber(raw.invoiceTotal),
    issuedAt: (raw.issuedAt as string) ?? null,
    hotelName: (raw.hotelName as string) ?? null,
    hotelLegalName: (raw.hotelLegalName as string) ?? null,
  };
}

function normalizeLine(raw: Record<string, unknown>) {
  return {
    id: toNumber(raw.id),
    bookingId: toNumber(raw.bookingId),
    bookingReference: String(raw.bookingReference ?? ""),
    packageBookingReference: (raw.packageBookingReference as string) ?? null,
    bookingType: String(raw.bookingType ?? "HOTEL"),
    hotelId: String(raw.hotelId ?? ""),
    hotelNameSnapshot: (raw.hotelNameSnapshot as string) ?? null,
    guestNameSnapshot: (raw.guestNameSnapshot as string) ?? null,
    bookingDate: (raw.bookingDate as string) ?? null,
    checkInDate: (raw.checkInDate as string) ?? null,
    checkOutDate: (raw.checkOutDate as string) ?? null,
    commissionableAmount: toNumber(raw.commissionableAmount),
    commissionRate: raw.commissionRate == null ? null : toNumber(raw.commissionRate),
    commissionAmount: toNumber(raw.commissionAmount),
    adjustmentAmount: toNumber(raw.adjustmentAmount),
    netCommission: toNumber(raw.netCommission),
    cgstAmount: toNumber(raw.cgstAmount),
    sgstAmount: toNumber(raw.sgstAmount),
    igstAmount: toNumber(raw.igstAmount),
    totalTax: toNumber(raw.totalTax),
    totalAmount: toNumber(raw.totalAmount),
    currency: String(raw.currency ?? "INR"),
  };
}

function normalizeStatement(raw: Record<string, unknown>): HotelCommissionStatement {
  const linesRaw = Array.isArray(raw.lines) ? raw.lines : [];
  return {
    id: toNumber(raw.id),
    hotelId: String(raw.hotelId ?? ""),
    statementNumber: String(raw.statementNumber ?? ""),
    reportingYearMonth: String(raw.reportingYearMonth ?? ""),
    periodStart: String(raw.periodStart ?? ""),
    periodEnd: String(raw.periodEnd ?? ""),
    currency: String(raw.currency ?? "INR"),
    totalBookings: toNumber(raw.totalBookings),
    grossCommission: toNumber(raw.grossCommission),
    adjustmentAmount: toNumber(raw.adjustmentAmount),
    netCommission: toNumber(raw.netCommission),
    cgstAmount: toNumber(raw.cgstAmount),
    sgstAmount: toNumber(raw.sgstAmount),
    igstAmount: toNumber(raw.igstAmount),
    totalTax: toNumber(raw.totalTax),
    invoiceTotal: toNumber(raw.invoiceTotal),
    gstRatePercent: raw.gstRatePercent == null ? null : toNumber(raw.gstRatePercent),
    taxSplitType: (raw.taxSplitType as string) ?? null,
    statementStatus: String(raw.statementStatus ?? ""),
    generatedAt: (raw.generatedAt as string) ?? null,
    approvedAt: (raw.approvedAt as string) ?? null,
    issuedAt: (raw.issuedAt as string) ?? null,
    lines: linesRaw.map((row) => normalizeLine(row as Record<string, unknown>)),
    invoice: normalizeInvoice(raw.invoice as Record<string, unknown> | null),
  };
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export const hotelCommissionReportService = {
  async listStatements(
    hotelId: string,
    page = 0,
    size = 50,
  ): Promise<HotelCommissionStatementPage> {
    const response = await apiClient.get<
      ApiSuccessResponse<Record<string, unknown>>
    >(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_STATEMENTS}${buildQuery({
        hotelId,
        page,
        size,
      })}`,
    );
    const raw = unwrapPayload(response) as Record<string, unknown>;
    const contentRaw = Array.isArray(raw.content) ? raw.content : [];
    return {
      content: contentRaw.map((row) =>
        normalizeStatement(row as Record<string, unknown>),
      ),
      totalElements: toNumber(raw.totalElements),
      totalPages: toNumber(raw.totalPages),
      number: toNumber(raw.number),
      size: toNumber(raw.size),
    };
  },

  async getStatement(id: number): Promise<HotelCommissionStatement> {
    const response = await apiClient.get<
      ApiSuccessResponse<Record<string, unknown>>
    >(`${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_STATEMENTS}/${id}`);
    return normalizeStatement(unwrapPayload(response) as Record<string, unknown>);
  },

  async generateDraft(
    hotelId: string,
    reportingYearMonth: string,
    currency = "INR",
  ): Promise<HotelCommissionStatement> {
    const response = await apiClient.post<
      ApiSuccessResponse<Record<string, unknown>>
    >(`${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_STATEMENTS}/generate`, {
      hotelId,
      reportingYearMonth,
      currency,
    });
    return normalizeStatement(
      unwrapPayload(response) as Record<string, unknown>,
    );
  },

  async submitForReview(statementId: number): Promise<HotelCommissionStatement> {
    const response = await apiClient.post<
      ApiSuccessResponse<Record<string, unknown>>
    >(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_STATEMENTS}/${statementId}/submit-review`,
    );
    return normalizeStatement(
      unwrapPayload(response) as Record<string, unknown>,
    );
  },

  async approve(statementId: number): Promise<HotelCommissionStatement> {
    const response = await apiClient.post<
      ApiSuccessResponse<Record<string, unknown>>
    >(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_STATEMENTS}/${statementId}/approve`,
    );
    return normalizeStatement(
      unwrapPayload(response) as Record<string, unknown>,
    );
  },

  async generateInvoice(statementId: number): Promise<HotelCommissionStatement> {
    await apiClient.post(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_STATEMENTS}/${statementId}/invoice`,
    );
    return this.getStatement(statementId);
  },

  async issueInvoice(statementId: number): Promise<HotelCommissionStatement> {
    await apiClient.post(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_STATEMENTS}/${statementId}/invoice/issue`,
    );
    return this.getStatement(statementId);
  },

  async getTcsTdsReport(
    hotelId: string,
    reportingYearMonth: string,
  ): Promise<HotelTcsTdsReport> {
    const response = await apiClient.get<
      ApiSuccessResponse<Record<string, unknown>>
    >(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_TCS_TDS}${buildQuery({
        hotelId,
        reportingYearMonth,
      })}`,
    );
    const raw = unwrapPayload(response) as Record<string, unknown>;
    const linesRaw = Array.isArray(raw.lines) ? raw.lines : [];
    return {
      reportingYearMonth: String(raw.reportingYearMonth ?? reportingYearMonth),
      hotelId: String(raw.hotelId ?? hotelId),
      hotelName: String(raw.hotelName ?? ""),
      periodStart: String(raw.periodStart ?? ""),
      periodEnd: String(raw.periodEnd ?? ""),
      totalBookings: toNumber(raw.totalBookings),
      totalTcsBaseAmount: toNumber(raw.totalTcsBaseAmount),
      totalIgstTcs: toNumber(raw.totalIgstTcs),
      totalCgstTcs: toNumber(raw.totalCgstTcs),
      totalSgstTcs: toNumber(raw.totalSgstTcs),
      totalTcs: toNumber(raw.totalTcs),
      totalTdsBaseAmount: toNumber(raw.totalTdsBaseAmount),
      totalTds: toNumber(raw.totalTds),
      lines: linesRaw.map((row) => {
        const line = (row ?? {}) as Record<string, unknown>;
        return {
          bookingReference: String(line.bookingReference ?? ""),
          guestName: line.guestName == null ? null : String(line.guestName),
          bookingDate: line.bookingDate == null ? null : String(line.bookingDate),
          checkInDate: line.checkInDate == null ? null : String(line.checkInDate),
          checkOutDate:
            line.checkOutDate == null ? null : String(line.checkOutDate),
          bookingType:
            line.bookingType == null ? null : String(line.bookingType),
          tcsBaseAmount: toNumber(line.tcsBaseAmount),
          tcsRate: line.tcsRate == null ? null : toNumber(line.tcsRate),
          igstTcsAmount: toNumber(line.igstTcsAmount),
          cgstTcsAmount: toNumber(line.cgstTcsAmount),
          sgstTcsAmount: toNumber(line.sgstTcsAmount),
          totalTcs: toNumber(line.totalTcs),
          tdsBaseAmount: toNumber(line.tdsBaseAmount),
          tdsRate: line.tdsRate == null ? null : toNumber(line.tdsRate),
          totalTds: toNumber(line.totalTds),
        };
      }),
    };
  },

  async downloadIncomeExcelByStatement(statementId: number): Promise<void> {
    const blob = await apiClient.get<Blob>(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_STATEMENTS}/${statementId}/income-excel`,
      { responseType: "blob" },
    );
    triggerBlobDownload(blob, `hotel-commission-income-${statementId}.xlsx`);
  },

  async downloadIncomeExcel(
    hotelId: string,
    reportingYearMonth: string,
    currency = "INR",
  ): Promise<void> {
    const blob = await apiClient.get<Blob>(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_INCOME_EXCEL}${buildQuery({
        hotelId,
        reportingYearMonth,
        currency,
      })}`,
      { responseType: "blob" },
    );
    triggerBlobDownload(
      blob,
      `hotel-commission-income-${reportingYearMonth}.xlsx`,
    );
  },

  async downloadInvoicePdf(statementId: number): Promise<void> {
    const blob = await apiClient.get<Blob>(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_STATEMENTS}/${statementId}/invoice/pdf`,
      { responseType: "blob" },
    );
    triggerBlobDownload(blob, `hotel-commission-tax-invoice-${statementId}.pdf`);
  },

  async downloadTcsTdsExcel(
    hotelId: string,
    reportingYearMonth: string,
  ): Promise<void> {
    const blob = await apiClient.get<Blob>(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_TCS_TDS_EXCEL}${buildQuery({
        hotelId,
        reportingYearMonth,
      })}`,
      { responseType: "blob" },
    );
    triggerBlobDownload(blob, `hotel-tcs-tds-${reportingYearMonth}.xlsx`);
  },

  async downloadCompleteFinancialExcel(
    hotelId: string,
    reportingYearMonth: string,
    currency = "INR",
  ): Promise<void> {
    const blob = await apiClient.get<Blob>(
      `${API_ENDPOINTS.REPORTS.HOTEL_COMMISSION_COMPLETE_FINANCIAL_EXCEL}${buildQuery(
        {
          hotelId,
          reportingYearMonth,
          currency,
        },
      )}`,
      { responseType: "blob" },
    );
    triggerBlobDownload(
      blob,
      `hotel-financial-report-${reportingYearMonth}.xlsx`,
    );
  },
};
