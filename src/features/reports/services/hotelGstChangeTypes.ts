export type HotelGstChangeRequestStatus = "PENDING" | "PROCESSED" | "REJECTED";

export type HotelGstChangeRequestSource = "HOTEL_OWNER" | "ADMIN";

export type GstChangeVendorType = "HOTEL" | "TRANSPORT";

export type HotelGstChangeRequest = {
  id: number;
  /** Present for hotel rows; empty string for transport-mapped rows. */
  hotelId: string;
  hotelName: string | null;
  /** Normalized entity display name (hotel or transport vendor). */
  entityName?: string | null;
  vendorType?: GstChangeVendorType;
  vendorId?: number | null;
  sourceFinanceId: number | null;
  status: HotelGstChangeRequestStatus;
  oldGstin: string | null;
  oldPan: string | null;
  oldBusinessName: string | null;
  oldBusinessAddress: string | null;
  proposedGstin: string | null;
  proposedPan: string | null;
  proposedBusinessName: string | null;
  proposedBusinessAddress: string | null;
  gstCertificateDocumentKey: string | null;
  gstCertificateDocumentUrl: string | null;
  requestedBy: number | null;
  requestedByName: string | null;
  requestedAt: string | null;
  requestSource: HotelGstChangeRequestSource | null;
  processedBy: number | null;
  processedByName: string | null;
  processedAt: string | null;
  processRemarks: string | null;
  rejectedBy: number | null;
  rejectedByName: string | null;
  rejectedAt: string | null;
  rejectionRemarks: string | null;
  bankReverifyRequired: boolean;
  createdAt: string | null;
  updatedAt: string | null;
};

export type HotelGstChangeMisSummary = {
  pending: number;
  processed: number;
  rejected: number;
  total: number;
};

export type HotelGstChangeMisDashboard = {
  summary: HotelGstChangeMisSummary;
  items: HotelGstChangeRequest[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type HotelGstChangeListParams = {
  page?: number;
  size?: number;
  sort?: string;
  sortDir?: "asc" | "desc";
  status?: HotelGstChangeRequestStatus | "";
  hotelId?: string;
  fromAt?: string;
  toAt?: string;
  search?: string;
  vendorType?: GstChangeVendorType | "ALL" | "";
};

export type HotelGstChangeSubmitPayload = {
  hotelId: string;
  proposedGstin: string;
  proposedBusinessName: string;
  proposedBusinessAddress: string;
  gstCertificateDocumentKey: string;
};
