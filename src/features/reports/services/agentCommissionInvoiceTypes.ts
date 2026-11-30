export type AgentCommissionValidationStatus =
  | "PENDING"
  | "PASSED"
  | "FAILED"
  | "MANUAL_REVIEW";

export type AgentCommissionFinanceStatus =
  | "PENDING"
  | "ACCEPTED"
  | "REJECTED"
  | "CORRECTION_REQUESTED";

export type AgentCommissionGstReconStatus =
  | "NOT_STARTED"
  | "INVOICE_ISSUED"
  | "UPLOADED_TO_STAYCORE"
  | "FILED"
  | "RECONCILED"
  | "MISMATCH";

export type AgentCommissionSubmissionStatus =
  | "PENDING_AGENT"
  | "INVOICE_DETAILS_ENTERED"
  | "DRAFT_READY"
  | "UPLOADED"
  | "CORRECTION_REQUIRED";

export interface AgentCommissionAgencyOption {
  agentOnboardingId: number;
  agentUserId: number | null;
  agencyName: string | null;
  email: string | null;
  gstNumber: string | null;
  fullName: string | null;
}

export interface AgentCommissionValidationMismatch {
  field: string;
  expected?: string | null;
  actual?: string | null;
  message: string;
}

export interface AgentCommissionInvoiceDetail {
  id: number | null;
  statementId: number | null;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  financialYear: string | null;
  supplierLegalName: string | null;
  supplierGstin: string | null;
  supplierState: string | null;
  recipientLegalName: string | null;
  recipientGstin: string | null;
  recipientState: string | null;
  placeOfSupply: string | null;
  hsnSac: string | null;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  totalAmount: number;
  taxSplitType: string | null;
  irn: string | null;
  validationStatus: AgentCommissionValidationStatus | null;
  financeStatus: AgentCommissionFinanceStatus | null;
  gstReconciliationStatus: AgentCommissionGstReconStatus | null;
  submissionDeadline: string | null;
  rejectionReason: string | null;
  uploadedAt: string | null;
  validationMismatches: AgentCommissionValidationMismatch[];
  draftPdfAvailable: boolean;
  issuedPdfAvailable: boolean;
}

export interface AgentCommissionStatementLine {
  id: number | null;
  bookingId: number | null;
  bookingReference: string | null;
  productType: string | null;
  periodEndDate: string | null;
  commissionableAmount: number;
  commissionAmount: number;
  agentTdsAmount: number;
  taxableContribution: number;
}

export interface AgentCommissionStatementDetail {
  id: number;
  agentOnboardingId: number | null;
  agentUserId: number | null;
  agencyName: string | null;
  agencyGstin: string | null;
  statementNumber: string | null;
  reportingYearMonth: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  currency: string | null;
  totalBookings: number;
  grossCommission: number;
  totalTdsWithheld: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  invoiceTotal: number;
  gstRatePercent: number;
  taxSplitType: string | null;
  statementStatus: string | null;
  generatedAt: string | null;
  rcmAlertSentAt: string | null;
  lines: AgentCommissionStatementLine[];
  invoice: AgentCommissionInvoiceDetail | null;
}

export interface AgentCommissionStatementSummary {
  id: number;
  agentOnboardingId: number | null;
  agencyName: string | null;
  agencyGstin: string | null;
  statementNumber: string | null;
  reportingYearMonth: string | null;
  totalBookings: number;
  grossCommission: number;
  totalTdsWithheld: number;
  netCommissionAfterTds: number;
  taxableAmount: number;
  totalTax: number;
  invoiceTotal: number;
  netPayableAfterTds: number;
  statementStatus: string | null;
  agentSubmissionStatus: AgentCommissionSubmissionStatus | null;
  agentInvoiceNumber: string | null;
  generatedAt: string | null;
  hasInvoice: boolean;
  draftPdfAvailable: boolean;
  issuedPdfAvailable: boolean;
}

export interface AgentCommissionInvoiceDashboardRow {
  invoiceId: number | null;
  statementId: number | null;
  agentOnboardingId: number | null;
  agentUserId: number | null;
  agencyName: string | null;
  statementNumber: string | null;
  reportingYearMonth: string | null;
  gstin: string | null;
  commissionAmount: number;
  taxableAmount: number;
  gstAmount: number;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  invoiceTotal: number;
  uploadedAt: string | null;
  statementStatus: string | null;
  agentSubmissionStatus: AgentCommissionSubmissionStatus | null;
  validationStatus: AgentCommissionValidationStatus | null;
  financeStatus: AgentCommissionFinanceStatus | null;
  gstReconciliationStatus: AgentCommissionGstReconStatus | null;
  submissionDeadline: string | null;
  overdue: boolean;
  rcmPending: boolean;
  rcmAlertSentAt: string | null;
  rejectionReason: string | null;
  draftPdfAvailable: boolean;
  issuedPdfAvailable: boolean;
}

export interface AgentCommissionInvoiceDashboardPage {
  content: AgentCommissionInvoiceDashboardRow[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
}

export interface AgentCommissionInvoiceDashboardParams {
  reportingYearMonth?: string;
  validationStatus?: AgentCommissionValidationStatus | "";
  financeStatus?: AgentCommissionFinanceStatus | "";
  gstStatus?: AgentCommissionGstReconStatus | "";
  submissionStatus?: AgentCommissionSubmissionStatus | "";
  overdueOnly?: boolean;
  agencyName?: string;
  page?: number;
  size?: number;
}

export interface AgentCommissionFinanceSummary {
  reportingYearMonth: string | null;
  totalAgencies: number;
  statementsGenerated: number;
  pendingAgentSubmission: number;
  underFinanceReview: number;
  acceptedInvoices: number;
  overdueInvoices: number;
}

export interface AgentCommissionBatchAgencyPreviewItem {
  agentOnboardingId: number | null;
  agentUserId: number | null;
  agencyName: string | null;
  agencyGstin: string | null;
  existingStatementId: number | null;
  existingStatementNumber: string | null;
  existingStatementStatus: string | null;
  action: string | null;
  message: string | null;
}

export interface AgentCommissionBatchGeneratePreview {
  reportingYearMonth: string | null;
  eligibleAgencies: number;
  existingStatements: number;
  newStatements: number;
  statementsRequiringRefresh: number;
  lockedStatements: number;
  agenciesWithErrors: number;
  newItems: AgentCommissionBatchAgencyPreviewItem[];
  refreshItems: AgentCommissionBatchAgencyPreviewItem[];
  lockedItems: AgentCommissionBatchAgencyPreviewItem[];
  errorItems: AgentCommissionBatchAgencyPreviewItem[];
}

export interface AgentCommissionBatchAgencyResultItem {
  agentOnboardingId: number | null;
  agentUserId: number | null;
  agencyName: string | null;
  statementId: number | null;
  statementNumber: string | null;
  outcome: string | null;
  message: string | null;
}

export interface AgentCommissionBatchGenerateResult {
  reportingYearMonth: string | null;
  eligibleAgencies: number;
  created: number;
  refreshed: number;
  skippedLocked: number;
  failed: number;
  createdItems: AgentCommissionBatchAgencyResultItem[];
  refreshedItems: AgentCommissionBatchAgencyResultItem[];
  skippedItems: AgentCommissionBatchAgencyResultItem[];
  failedItems: AgentCommissionBatchAgencyResultItem[];
}

export interface AgentCommissionAuditEntry {
  id: number;
  statementId: number | null;
  invoiceId: number | null;
  action: string | null;
  actorUserId: number | null;
  detail: string | null;
  createdAt: string | null;
}

export interface GenerateAgentCommissionStatementPayload {
  agentOnboardingId?: number;
  agentUserId?: number;
  reportingYearMonth: string;
  currency?: string;
}

export interface AgentCommissionFinanceDecisionPayload {
  reason?: string;
}

export interface AgentCommissionGstReconUpdatePayload {
  status: AgentCommissionGstReconStatus;
  note?: string;
}
