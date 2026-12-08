export type HotelCommissionStatementStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "APPROVED"
  | "INVOICED"
  | "ISSUED"
  | "VOID"
  | string;

export type HotelCommissionInvoiceStatus =
  | "DRAFT"
  | "ISSUED"
  | "CANCELLED"
  | string;

export type HotelCommissionBookingType = "HOTEL" | "PACKAGE" | string;

export interface HotelCommissionInvoice {
  id: number;
  statementId: number;
  invoiceNumber: string;
  invoiceDate: string | null;
  invoiceStatus: HotelCommissionInvoiceStatus;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  invoiceTotal: number;
  issuedAt: string | null;
  hotelName?: string | null;
  hotelLegalName?: string | null;
}

export interface HotelCommissionStatementLine {
  id: number;
  bookingId: number;
  bookingReference: string;
  packageBookingReference: string | null;
  bookingType: HotelCommissionBookingType;
  hotelId: string;
  hotelNameSnapshot: string | null;
  guestNameSnapshot: string | null;
  bookingDate: string | null;
  checkInDate: string | null;
  checkOutDate: string | null;
  commissionableAmount: number;
  commissionRate: number | null;
  commissionAmount: number;
  adjustmentAmount: number;
  netCommission: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  totalAmount: number;
  currency: string;
}

export interface HotelCommissionStatement {
  id: number;
  hotelId: string;
  statementNumber: string;
  reportingYearMonth: string;
  periodStart: string;
  periodEnd: string;
  currency: string;
  totalBookings: number;
  grossCommission: number;
  adjustmentAmount: number;
  netCommission: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  invoiceTotal: number;
  gstRatePercent: number | null;
  taxSplitType: string | null;
  statementStatus: HotelCommissionStatementStatus;
  generatedAt: string | null;
  approvedAt: string | null;
  issuedAt: string | null;
  lines: HotelCommissionStatementLine[];
  invoice: HotelCommissionInvoice | null;
}

export interface HotelCommissionStatementPage {
  content: HotelCommissionStatement[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface HotelTcsTdsLine {
  bookingReference: string;
  guestName: string | null;
  bookingDate: string | null;
  checkInDate: string | null;
  checkOutDate: string | null;
  bookingType: string | null;
  tcsBaseAmount: number;
  tcsRate: number | null;
  igstTcsAmount: number;
  cgstTcsAmount: number;
  sgstTcsAmount: number;
  totalTcs: number;
  tdsBaseAmount: number;
  tdsRate: number | null;
  totalTds: number;
}

export interface HotelTcsTdsReport {
  reportingYearMonth: string;
  hotelId: string;
  hotelName: string;
  periodStart: string;
  periodEnd: string;
  totalBookings: number;
  totalTcsBaseAmount: number;
  totalIgstTcs: number;
  totalCgstTcs: number;
  totalSgstTcs: number;
  totalTcs: number;
  totalTdsBaseAmount: number;
  totalTds: number;
  lines: HotelTcsTdsLine[];
}

export type HotelFinancialReportTab = "commission" | "tcs" | "tds";

export type InvoiceStatusFilter =
  | "ALL"
  | "NONE"
  | HotelCommissionInvoiceStatus;
