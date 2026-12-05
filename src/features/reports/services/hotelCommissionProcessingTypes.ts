export type CommissionStatementStatus =
  | "DRAFT"
  | "VALIDATED"
  | "PENDING_REVIEW"
  | "APPROVED"
  | "INVOICED"
  | "ISSUED"
  | "VOID";

export type CommissionBatchType =
  | "VALIDATE"
  | "APPROVE"
  | "GENERATE_INVOICE"
  | "ISSUE_INVOICE"
  | "RETRY_FAILED";

export type CommissionBatchStatus =
  | "QUEUED"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type CommissionItemStatus =
  | "PENDING"
  | "RUNNING"
  | "SUCCESS"
  | "FAILED"
  | "SKIPPED"
  | "EXCEPTION";

export interface CommissionProcessingDashboard {
  reportingYearMonth: string;
  currency: string;
  totalHotels: number;
  draftGenerated: number;
  readyForApproval: number;
  exceptions: number;
  approved: number;
  invoiced: number;
  issued: number;
  approvedByMe: number;
}

export interface CommissionProcessingRow {
  statementId: number | null;
  statementNumber: string | null;
  hotelId: string;
  hotelName: string | null;
  stateCode: string | null;
  reportingYearMonth: string;
  currency: string;
  totalBookings: number;
  grossCommission: number;
  netCommission: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  invoiceTotal: number;
  statementStatus: CommissionStatementStatus | null;
  invoiceNumber: string | null;
  invoiceStatus: string | null;
  generatedAt: string | null;
  approvedBy: number | null;
  approvedByEmail: string | null;
  approvedAt: string | null;
  validationErrors: string[];
}

export interface CommissionProcessingPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
}

export interface CommissionProcessingListParams {
  reportingYearMonth: string;
  currency?: string;
  statementStatus?: CommissionStatementStatus | "";
  approvedByMe?: boolean;
  stateCode?: string;
  transactionType?: "B2B" | "B2C" | "";
  page?: number;
  size?: number;
}

export interface CommissionBulkActionPayload {
  batchType: CommissionBatchType;
  reportingYearMonth: string;
  currency?: string;
  selectAllEligible?: boolean;
  statementIds?: number[];
  hotelIds?: string[];
  stateCode?: string;
  statementStatus?: CommissionStatementStatus | "";
  transactionType?: "B2B" | "B2C" | "";
  sourceBatchId?: number;
}

export interface CommissionBatch {
  id: number;
  batchType: CommissionBatchType;
  effectiveType: CommissionBatchType | null;
  sourceBatchId: number | null;
  reportingYearMonth: string;
  batchStatus: CommissionBatchStatus;
  currency: string;
  totalCount: number;
  successCount: number;
  failedCount: number;
  skippedCount: number;
  exceptionCount: number;
  processedCount: number;
  progressPercent: number;
  active: boolean;
  createdBy: number | null;
  createdAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  errorSummary: string | null;
}

export interface CommissionBatchItem {
  id: number;
  batchId: number;
  hotelId: string;
  hotelName: string | null;
  stateCode: string | null;
  statementId: number | null;
  reportingYearMonth: string;
  itemStatus: CommissionItemStatus;
  validationErrors: string[];
  errorMessage: string | null;
  retryCount: number;
  updatedAt: string | null;
}
