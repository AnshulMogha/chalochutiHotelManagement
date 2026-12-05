import { API_ENDPOINTS } from "@/constants";
import { apiClient } from "@/services/api/client";
import type { ApiSuccessResponse } from "@/services/api/types";
import {
  runReportExportJob,
  type ExportJobStatus,
  type ReportExportFormat,
} from "./reportExportService";
import type {
  HotelGstChangeListParams,
  HotelGstChangeMisDashboard,
  HotelGstChangeMisSummary,
  HotelGstChangeRequest,
  HotelGstChangeSubmitPayload,
} from "./hotelGstChangeTypes";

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

function strOrNull(value: unknown): string | null {
  return value != null && String(value).trim() !== "" ? String(value) : null;
}

function normalizeRequest(raw: Record<string, unknown>): HotelGstChangeRequest {
  const hotelName = strOrNull(raw.hotelName);
  return {
    id: Number(raw.id),
    hotelId: String(raw.hotelId ?? ""),
    hotelName,
    entityName: hotelName,
    vendorType: "HOTEL",
    vendorId: null,
    sourceFinanceId:
      raw.sourceFinanceId != null ? Number(raw.sourceFinanceId) : null,
    status: (raw.status as HotelGstChangeRequest["status"]) ?? "PENDING",
    oldGstin: strOrNull(raw.oldGstin),
    oldPan: strOrNull(raw.oldPan),
    oldBusinessName: strOrNull(raw.oldBusinessName),
    oldBusinessAddress: strOrNull(raw.oldBusinessAddress),
    proposedGstin: strOrNull(raw.proposedGstin),
    proposedPan: strOrNull(raw.proposedPan),
    proposedBusinessName: strOrNull(raw.proposedBusinessName),
    proposedBusinessAddress: strOrNull(raw.proposedBusinessAddress),
    gstCertificateDocumentKey: strOrNull(raw.gstCertificateDocumentKey),
    gstCertificateDocumentUrl: strOrNull(raw.gstCertificateDocumentUrl),
    requestedBy: raw.requestedBy != null ? Number(raw.requestedBy) : null,
    requestedByName: strOrNull(raw.requestedByName),
    requestedAt: strOrNull(raw.requestedAt),
    requestSource:
      (raw.requestSource as HotelGstChangeRequest["requestSource"]) ?? null,
    processedBy: raw.processedBy != null ? Number(raw.processedBy) : null,
    processedByName: strOrNull(raw.processedByName),
    processedAt: strOrNull(raw.processedAt),
    processRemarks: strOrNull(raw.processRemarks),
    rejectedBy: raw.rejectedBy != null ? Number(raw.rejectedBy) : null,
    rejectedByName: strOrNull(raw.rejectedByName),
    rejectedAt: strOrNull(raw.rejectedAt),
    rejectionRemarks: strOrNull(raw.rejectionRemarks),
    bankReverifyRequired: Boolean(raw.bankReverifyRequired),
    createdAt: strOrNull(raw.createdAt),
    updatedAt: strOrNull(raw.updatedAt),
  };
}

function normalizeSummary(raw: Record<string, unknown>): HotelGstChangeMisSummary {
  return {
    pending: Number(raw.pending ?? 0),
    processed: Number(raw.processed ?? 0),
    rejected: Number(raw.rejected ?? 0),
    total: Number(raw.total ?? 0),
  };
}

export const hotelGstChangeService = {
  async submit(
    payload: HotelGstChangeSubmitPayload,
  ): Promise<HotelGstChangeRequest> {
    const response = await apiClient.post<
      ApiSuccessResponse<Record<string, unknown>>
    >(API_ENDPOINTS.REPORTS.HOTEL_GST_CHANGE_REQUESTS, payload);
    return normalizeRequest(unwrapPayload(response) as Record<string, unknown>);
  },

  async getLatest(hotelId: string): Promise<HotelGstChangeRequest | null> {
    const response = await apiClient.get<
      ApiSuccessResponse<Record<string, unknown> | null>
    >(
      `${API_ENDPOINTS.REPORTS.HOTEL_GST_CHANGE_REQUESTS}/latest${buildQuery({
        hotelId,
      })}`,
    );
    const data = unwrapPayload(response);
    if (!data || typeof data !== "object" || !("id" in data)) return null;
    return normalizeRequest(data as Record<string, unknown>);
  },

  async listHistory(hotelId: string): Promise<HotelGstChangeRequest[]> {
    const response = await apiClient.get<
      ApiSuccessResponse<Record<string, unknown>[] | Record<string, unknown>>
    >(
      `${API_ENDPOINTS.REPORTS.HOTEL_GST_CHANGE_REQUESTS}/history${buildQuery({
        hotelId,
      })}`,
    );
    const data = unwrapPayload(response);
    const items = Array.isArray(data)
      ? data
      : data && typeof data === "object" && Array.isArray((data as { items?: unknown }).items)
        ? ((data as { items: unknown[] }).items)
        : [];
    return items.map((item) =>
      normalizeRequest(item as Record<string, unknown>),
    );
  },

  async getById(id: number): Promise<HotelGstChangeRequest> {
    const response = await apiClient.get<
      ApiSuccessResponse<Record<string, unknown>>
    >(`${API_ENDPOINTS.REPORTS.HOTEL_GST_CHANGE_REQUESTS}/${id}`);
    return normalizeRequest(unwrapPayload(response) as Record<string, unknown>);
  },

  async getDashboard(
    params: HotelGstChangeListParams = {},
  ): Promise<HotelGstChangeMisDashboard> {
    const response = await apiClient.get<
      ApiSuccessResponse<Record<string, unknown>>
    >(
      `${API_ENDPOINTS.REPORTS.HOTEL_GST_CHANGE_REQUESTS}${buildQuery({
        page: params.page ?? 0,
        size: params.size ?? 20,
        sort: params.sort ?? "requestedAt",
        sortDir: params.sortDir ?? "desc",
        status: params.status || undefined,
        hotelId: params.hotelId || undefined,
        fromAt: params.fromAt || undefined,
        toAt: params.toAt || undefined,
        search: params.search || undefined,
      })}`,
    );
    const raw = unwrapPayload(response) as Record<string, unknown>;
    const summaryRaw = (raw.summary || {}) as Record<string, unknown>;
    const itemsRaw = Array.isArray(raw.items) ? raw.items : [];
    return {
      summary: normalizeSummary(summaryRaw),
      items: itemsRaw.map((item) =>
        normalizeRequest(item as Record<string, unknown>),
      ),
      page: Number(raw.page ?? 0),
      size: Number(raw.size ?? 20),
      totalElements: Number(raw.totalElements ?? 0),
      totalPages: Number(raw.totalPages ?? 0),
    };
  },

  async process(id: number, remarks?: string): Promise<HotelGstChangeRequest> {
    const response = await apiClient.post<
      ApiSuccessResponse<Record<string, unknown>>
    >(`${API_ENDPOINTS.REPORTS.HOTEL_GST_CHANGE_REQUESTS}/${id}/process`, {
      remarks: remarks || undefined,
    });
    return normalizeRequest(unwrapPayload(response) as Record<string, unknown>);
  },

  async reject(id: number, remarks: string): Promise<HotelGstChangeRequest> {
    const response = await apiClient.post<
      ApiSuccessResponse<Record<string, unknown>>
    >(`${API_ENDPOINTS.REPORTS.HOTEL_GST_CHANGE_REQUESTS}/${id}/reject`, {
      remarks,
    });
    return normalizeRequest(unwrapPayload(response) as Record<string, unknown>);
  },

  async exportDashboard(
    params: Omit<HotelGstChangeListParams, "page" | "size"> = {},
    format: ReportExportFormat = "EXCEL",
    onStatus?: (status: ExportJobStatus) => void,
  ): Promise<void> {
    await runReportExportJob({
      startUrl: `${API_ENDPOINTS.REPORTS.HOTEL_GST_CHANGE_EXPORT}${buildQuery({
        format,
        sort: params.sort ?? "requestedAt",
        sortDir: params.sortDir ?? "desc",
        status: params.status || undefined,
        hotelId: params.hotelId || undefined,
        fromAt: params.fromAt || undefined,
        toAt: params.toAt || undefined,
        search: params.search || undefined,
      })}`,
      statusUrl: API_ENDPOINTS.REPORTS.HOTEL_GST_CHANGE_EXPORT_JOB,
      downloadUrl: API_ENDPOINTS.REPORTS.HOTEL_GST_CHANGE_EXPORT_DOWNLOAD,
      defaultFileName: "hotel-gst-change-mis",
      format,
      onStatus,
      maxWaitMs: 300_000,
    });
  },
};
