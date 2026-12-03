import { apiClient } from "@/services/api/client";
import { API_ENDPOINTS } from "@/constants";
import type { ApiSuccessResponse } from "@/services/api/types";
import type { Permission } from "@/features/team/services/teamService";
import {
  runReportExportJob,
  type ExportJobStatus,
  type ReportExportFormat,
} from "@/features/reports/services/reportExportService";

export type HotelReviewBucketStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface HotelReviewStatusSummary {
  pending: number;
  approved: number;
  rejected: number;
  total: number;
}

export interface HotelReviewItem {
  hotelId: string;
  hotelCode: string;
  hotelName: string;
  hotelCity?: string;
  submittedAt: string;
  requestedBy: string;
  reviewStatus?: HotelReviewBucketStatus | string;
  qcRemarks?: ReviewRemark[];
}

export interface ApprovedHotelItem {
  hotelId: string;
  hotelCode: string;
  hotelName: string;
  hotelCity?: string;
  submittedAt: string;
  requestedBy: string;
  reviewStatus?: HotelReviewBucketStatus | string;
  qcRemarks?: ReviewRemark[];
}

export interface RejectedHotelItem {
  hotelId: string;
  hotelCode: string;
  hotelName: string;
  hotelCity?: string;
  submittedAt: string;
  requestedBy: string;
  reviewStatus?: HotelReviewBucketStatus | string;
  qcRemarks?: ReviewRemark[];
}

export interface HotelLookupItem {
  hotelId: string;
  hotelCode?: string;
  hotelName: string;
  city?: string;
}

export interface PackageLookupItem {
  packageId: string;
  packageCode?: string;
  packageName: string;
  destination?: string;
}

export interface ReviewRemark {
  remark: string;
  remarkedAt: string;
  reviewerSource?: string;
  reviewAction?: string;
  actedBy?: string;
}

export interface PaginatedResponse<T> {
  content: T[];
  totalPages: number;
  totalElements: number;
  size: number;
  number: number;
  numberOfElements: number;
  first: boolean;
  last: boolean;
  empty: boolean;
  statusSummary?: HotelReviewStatusSummary;
}

export interface PaginationParams {
  page?: number;
  size?: number;
}

export interface HotelReviewListParams extends PaginationParams {
  city?: string;
  hotelName?: string;
  hotelCode?: string;
  submittedBy?: string;
  submittedAt?: string;
}

function normalizeReviewRemarks<T extends { qcRemarks?: ReviewRemark[] }>(
  items: T[] | undefined,
): T[] {
  return (items || []).map((item) => ({
    ...item,
    qcRemarks:
      item.qcRemarks ??
      ((item as { reviewRemarks?: ReviewRemark[] }).reviewRemarks || []),
  }));
}

export interface ApproveHotelRequest {
  remarks: string;
}

export interface RejectHotelRequest {
  remarks: string;
}

/** Agent onboarding – list item from GET travel-agent/onboarding */
export type TravelAgentOnboardingStatus = "PENDING" | "APPROVED" | "REJECTED";
export type AgencyTier = "DIAMOND" | "PLATINUM" | "GOLD" | "SILVER" | "BRONZE";

export interface TravelAgentOnboardingListItem {
  id: number;
  fullName: string;
  email: string;
  agencyName: string;
  agencyTier?: AgencyTier;
  status: TravelAgentOnboardingStatus;
  rejectionRemarks?: string | null;
  reviewedBy?: number | null;
  reviewedAt?: string | null;
  onboardedByUserId?: number | null;
  onboardedBy?: string | null;
  /** Login user id after approval; booking-list agencyId and Hotel MIS (bookedByUserId). */
  userId?: number | null;
  createdAt: string;
}

export interface TravelAgentOnboardingStatusSummary {
  pending: number;
  approved: number;
  rejected: number;
  total: number;
}

export interface TravelAgentOnboardingListResponse {
  content: TravelAgentOnboardingListItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
  hasNext: boolean;
  hasPrevious: boolean;
  statusSummary?: TravelAgentOnboardingStatusSummary;
}

export interface TravelAgentOnboardingListParams {
  page?: number;
  size?: number;
  /** Omit / leave empty for ALL statuses (same as transport vendors). */
  status?: TravelAgentOnboardingStatus | "";
  email?: string;
  name?: string;
  agencyName?: string;
  agencyTier?: AgencyTier;
  /** yyyy-MM-dd — full IST calendar day (overrides from/to) */
  createdAt?: string;
  createdAtFrom?: string;
  createdAtTo?: string;
}

/** Full item from GET travel-agent/onboarding/:id */
export type GstRegistrationType = "GST_REGISTERED" | "GST_UNREGISTERED";

export interface TravelAgentOnboardingItem {
  id: number;
  title: string;
  fullName: string;
  email: string;
  mobile?: string | null;
  agencyName: string;
  legalName?: string | null;
  agencyTier: AgencyTier;
  panNumber: string;
  panCardDocumentUrl: string;
  gstRegistrationType?: GstRegistrationType | null;
  gstNumber: string;
  gstDocumentUrl?: string | null;
  businessAddress: string;
  city: string;
  state: string;
  pinCode: string;
  operationalAddressSameAsRegistered?: boolean;
  operationalAddress?: string | null;
  operationalCity?: string | null;
  operationalState?: string | null;
  operationalPinCode?: string | null;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  bankName: string;
  cancelledChequeDocumentUrl?: string | null;
  termsAccepted: boolean;
  agreementAccepted?: boolean;
  agreementVersion?: string | null;
  agreementAcceptedAt?: string | null;
  agreementAcceptedByUserId?: number | null;
  status: TravelAgentOnboardingStatus;
  onboardedByUserId?: number | null;
  onboardedBy?: string | null;
  rejectionRemarks: string | null;
  reviewedBy: number | null;
  reviewedAt: string | null;
  userId: number;
  createdAt: string;
  updatedAt: string;
}

export interface ApproveTravelAgentOnboardingRequest {
  remarks: string;
}

export interface RejectTravelAgentOnboardingRequest {
  remarks: string;
}

export interface UpdateAgencyTierPayload {
  agencyTier: AgencyTier;
}

/** POST travel-agent/onboarding – create application */
export interface TravelAgentOnboardingCreatePayload {
  title: string;
  fullName: string;
  email: string;
  mobile: string;
  agencyName: string;
  legalName: string;
  agencyTier: AgencyTier;
  panNumber: string;
  panCardDocumentUrl?: string;
  gstRegistrationType: GstRegistrationType;
  gstNumber?: string;
  gstDocumentUrl?: string;
  businessAddress: string;
  city: string;
  state: string;
  pinCode: string;
  operationalAddressSameAsRegistered: boolean;
  operationalAddress?: string;
  operationalCity?: string;
  operationalState?: string;
  operationalPinCode?: string;
  accountHolderName: string;
  accountNumber: string;
  confirmAccountNumber: string;
  ifscCode: string;
  bankName: string;
  cancelledChequeDocumentUrl: string;
  termsAccepted: boolean;
  agreementAccepted?: boolean;
  agreementVersion?: string;
}

export interface User {
  userId: number;
  email: string;
  accountStatus: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  authProvider: "LOCAL" | "GOOGLE" | "FACEBOOK";
  twoFactorEnabled: boolean;
  firstName: string | null;
  lastName: string | null;
  phoneNumber: string | null;
  avatarUrl: string | null;
  roles: string[];
  /** Some APIs may return `role` instead of `roles`. */
  role?: string[];
  stateIds?: number[];
  states?: Array<{ id: number; name: string }>;
  createdAt: string;
  lastLoginTime: string | null;
  firstLoginRequired: boolean;
  /** Present when API returns module grants (e.g. Hotel BD user-level permissions). */
  permissions?: Permission[];
}

export interface UsersResponse {
  content: User[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface GetUsersParams {
  page?: number;
  size?: number;
  status?: string;
  role?: string;
  email?: string;
}

/** Item from GET /hotel/users/{userId}/assignments (shape may include extra fields from API). */
export interface UserHotelAssignment {
  hotelId?: string;
  hotelName?: string;
  hotelCode?: string;
  accessId?: number;
  role?: string;
  [key: string]: unknown;
}

export type UserRole =
  | "HOTEL_OWNER"
  | "HOTEL_MANAGER"
  | "HOTEL_BD"
  | "PACKAGE_CREATOR"
  | "PACKAGE_BD"
  | "TRANSPORT_BD"
  | "TRAVEL_AGENT_ADMIN"
  | "TRAVEL_AGENT_USER"
  | "TRANSPORT_AGENT_ADMIN"
  | "TRANSPORT_AGENT_USER"
  | "SALES_MANAGER"
  | "ZONAL_MANAGER_HOTEL"
  | "ZontalHotelManager"
  | "ZONAL_MANAGER_SALES"
  | "FINANCE_MANAGER"
  | "QC"
  | "HELPDESK_AGENT"
  | "AUDITOR"
  | "HOTEL_ACCOUNTANT"
  | "ACCOUNTANT"
  | "FRONT_DESK_EXEC";

export interface CreateUserRequest {
  email: string;
  roles: UserRole[];
  firstName: string;
  lastName: string;
  phoneNumber: string;
  stateIds: number[];
}

export interface UpdateUserRequest {
  email: string;
  roles: UserRole[];
  firstName: string;
  lastName: string;
  phoneNumber: string;
  stateIds: number[];
  accountStatus: "ACTIVE" | "INACTIVE" | "SUSPENDED";
}

export interface StateMasterItem {
  id: number;
  name: string;
  code: string;
  country: string;
  active: boolean;
}

export interface CityMasterItem {
  id: number;
  name: string;
  stateId?: number;
  stateName?: string;
  active?: boolean;
}

export interface HotelBasicInfoResponse {
  hotelId: string;
  hotelCode: string;
  name: string;
  displayName: string;
  description: string | null;
  starRating: number;
  propertyType: string;
  yearOfConstruction: string;
  currency: string;
  status: string;
  statusReason: string | null;
  statusChangedAt: string | null;
  createdBy: number;
  createdByEmail: string;
  updatedBy: number;
  updatedByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateHotelProfileRequest {
  name: string;
  displayName: string;
  propertyType: string;
  starRating: number;
  yearOfConstruction: number;
  currency: string;
  description?: string;
}

export interface UpdateHotelStatusRequest {
  status: string;
  reason: string;
}

export interface HotelContactResponse {
  hotelId: string;
  hotelPhone: string;
  hotelMobile: string;
  hotelEmail: string;
  phoneList: string;
  websiteList: string;
  emailList: string;
  customerCareNumber: string;
  ownerEmail?: string | null;
  ownerFirstname?: string | null;
  ownerLastname?: string | null;
  ownerPhone?: string | null;
  createdBy: number;
  createdByEmail: string;
  updatedBy: number;
  updatedByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateHotelContactRequest {
  hotelPhone: string;
  hotelMobile: string;
  hotelEmail: string;
  phoneList: string;
  websiteList: string;
  emailList: string;
  customerCareNumber: string;
  ownerEmail?: string | null;
  ownerFirstname?: string | null;
  ownerLastname?: string | null;
  ownerPhone?: string | null;
}

export interface HotelLocationResponse {
  hotelId: string;
  country: string;
  state: string;
  city: string;
  pincode: string;
  latitude: number;
  longitude: number;
  createdBy: number;
  createdByEmail: string;
  updatedBy: number;
  updatedByEmail: string;
  createdAt: string;
  updatedAt: string | null;
}

export interface UpdateHotelLocationRequest {
  country: string;
  state: string;
  city: string;
  pincode: string;
  latitude: number;
  longitude: number;
}

export interface HotelAddressResponse {
  hotelId: string;
  houseBuildingApartmentNo: string;
  localityAreaStreetSector: string;
  landmark: string;
  createdBy: number;
  createdByEmail: string;
  updatedBy: number;
  updatedByEmail: string;
  createdAt: string;
  updatedAt: string | null;
}

export interface UpdateHotelAddressRequest {
  houseBuildingApartmentNo: string;
  localityAreaStreetSector: string;
  landmark: string;
}

export type CancellationCreationType = "DEFAULT" | "CUSTOM";
export type CancellationApplyChannel = "B2C" | "B2B" | "PACKAGE";

export interface CancellationPolicyPayload {
  policyName: string;
  creationType?: CancellationCreationType;
  noShowPenaltyType: "NONE" | "PERCENTAGE" | "FIXED";
  noShowPenaltyValue?: number | null;
  applyChannel?: CancellationApplyChannel;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  slabs: {
    fromHours: number;
    toHours: number;
    penaltyType: "PERCENTAGE" | "FIXED";
    penaltyValue: number;
  }[];
}

export interface CancellationPolicySlab {
  id?: number;
  fromHours: number;
  toHours: number;
  penaltyValue?: number | null;
  refundPercent?: number;
  penaltyAmount?: number | null;
  penaltyType: string | null;
  active?: boolean;
}

export interface CancellationPolicy {
  id: number;
  hotelId: string;
  policyName: string;
  creationType?: CancellationCreationType;
  noShowPenaltyType?: "NONE" | "PERCENTAGE" | "FIXED";
  noShowPenaltyValue?: number | null;
  applyChannel?: CancellationApplyChannel;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  version: number;
  isLatest: boolean;
  status: string;
  slabs: CancellationPolicySlab[];
  createdBy: number;
  createdByEmail: string;
  createdAt: string;
}

export interface CancellationPolicyListResponse {
  total: number;
  policies: CancellationPolicy[];
}

export interface ChildAgePolicyPayload {
  childrenAllowed: boolean;
  freeStayMaxAge: number;
  paidStayMaxAge: number;
}

export interface ChildAgePolicyResponse extends ChildAgePolicyPayload {
  hotelId: string;
  createdBy?: number;
  createdByEmail?: string;
  updatedBy?: number;
  updatedByEmail?: string;
  createdAt: string;
  updatedAt?: string;
}

/** Body for create/update payment rules (minimal fields sent to API). */
export interface PaymentRulePayload {
  paymentType: "FULL_PREPAID" | "PARTIAL_PREPAID" | "PAY_AT_HOTEL";
  status: "ACTIVE" | "INACTIVE";
  advancePercent: number;
  allowedModes: string[];
}

export type PaymentRuleUpdatePayload = PaymentRulePayload & { id: number };

export interface PaymentRule extends PaymentRulePayload {
  id: number;
  hotelId: string;
  /** Legacy fields; may still appear in list/detail responses until backend removes them. */
  refundable?: boolean;
  refundBeforeHours?: number | null;
  effectiveFrom?: string;
  effectiveTo?: string;
  createdBy?: number;
  createdByEmail?: string;
  updatedBy?: number;
  updatedByEmail?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PaymentRuleListResponse {
  total: number;
  paymentRules: PaymentRule[];
}

export interface CreatePromotionPayload {
  promotionType:
    | "BASIC"
    | "LAST_MINUTE"
    | "EARLY_BIRD"
    | "LONG_STAY"
    | "SPECIAL_AUDIENCE";
  offerType: "PERCENTAGE" | "FIXED";
  discountAllUsers: number;
  discountLoggedUsers: number;
  extraLoggedDiscount?: number;
  applicableDateType:
    | "BOOKING_AND_STAY"
    | "BOOKING_ONLY"
    | "STAY_ONLY"
    | "STAY";
  stayStartDate?: string;
  stayEndDate?: string;
  bookingStartDate?: string;
  bookingEndDate?: string;
  noEndDateStay?: boolean;
  noEndDateBooking?: boolean;
  blackoutEnabled?: boolean;
  blackoutDates?: string[];
  nonRefundable?: boolean;
  payAtHotel?: boolean;
  applyAllRooms?: boolean;
  applyAllRateplans?: boolean;
  applyChannel?: string;
  contractsJson?: string[];
  promotionName: string;
  // Last Minute specific
  bookablePeriod?: "SAME_DAY" | "ONE_DAY" | "TWO_DAYS";
  minDaysBeforeCheckin?: number;
  // Early Bird specific
  advanceDays?: number;
  maxDaysBeforeCheckin?: number;
  // Long Stay specific
  offerFreeNights?: boolean;
  freeNightsCount?: number;
  minimumStayDays?: number;
  minStayNights?: number;
  roomIds?: string[];
  rateplanIds?: string[];
  audienceType?: string;
}

export interface PromotionListItem {
  id: string;
  promotionName: string;
  promotionType: string;
  status: string;
  offerType: string;
  discountAllUsers: number;
  extraLoggedDiscount: number;
  bookingStartDate: string | null;
  bookingEndDate: string | null;
  stayStartDate: string | null;
  stayEndDate: string | null;
  noEndDate: boolean | null;
  expiringLabel: string | null;
  roomNights: number | null;
  revenue: number | null;
  lastModified: string;
  applyChannel?: string;
}

export interface PromotionListResponse {
  data: PromotionListItem[];
  content: PromotionListItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface DropdownOption {
  code: string;
  label: string;
}

export interface PromotionDetail {
  id: string;
  hotelId: string;
  promotionType: string;
  offerType: string;
  discountAllUsers: number;
  discountLoggedUsers: number;
  extraLoggedDiscount: number;
  applicableDateType: string;
  stayStartDate: string | null;
  stayEndDate: string | null;
  bookingStartDate: string | null;
  bookingEndDate: string | null;
  noEndDateStay: boolean;
  noEndDateBooking: boolean;
  blackoutEnabled: boolean;
  nonRefundable: boolean;
  payAtHotel: boolean;
  applyAllRooms: boolean;
  applyAllRateplans: boolean;
  applyChannel: string;
  contractsJson: string[];
  promotionName: string;
  status: string;
  maxDaysBeforeCheckin: number | null;
  minDaysBeforeCheckin: number | null;
  offerMode: string | null;
  freeNights: number | null;
  minStayNights: number | null;
  audienceType: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PromotionEditResponse {
  data: {
    promotion: PromotionDetail;
    roomIds: string[];
    rateplanIds: string[];
    blackoutDates: string[];
    promotionTypes: DropdownOption[];
    offerTypes: DropdownOption[];
    applicableDateTypes: DropdownOption[];
    channelTypes: DropdownOption[];
    offerModes: DropdownOption[];
    audienceTypes: DropdownOption[];
    promotionStatuses: DropdownOption[];
  };
}

export interface UpdatePromotionStatusPayload {
  status: "DRAFT" | "ACTIVE" | "PAUSED" | "EXPIRED";
}

export interface UpdatePromotionPayload extends CreatePromotionPayload {
  status: "DRAFT" | "ACTIVE" | "PAUSED" | "EXPIRED";
}

export interface HotelPolicyRule {
  category: string;
  ruleCode: string;
  value: string | number | boolean | string[];
  active: boolean;
}

export interface HotelPolicyRecord {
  policyId: number;
  hotelId: string;
  version: number;
  isLatest: boolean;
  draft: boolean;
  status: string;
  policies: Record<string, HotelPolicyRule[]>;
  createdBy: string;
  createdByEmail: string;
  updatedBy: string;
  updatedByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface HotelPoliciesResponse {
  total: number;
  policies: HotelPolicyRecord[];
}

export interface UpdateHotelPoliciesRequest {
  draft: boolean;
  rules: HotelPolicyRule[];
}

// Hotel Admin specific interfaces
export interface UpdateHotelAdminProfileRequest {
  description: string;
}

export interface UpdateHotelAdminContactRequest {
  hotelPhone: string;
  hotelMobile: string;
  hotelEmail: string;
  phoneList: string;
  websiteList: string;
  emailList: string;
  customerCareNumber: string;
  ownerEmail?: string | null;
  ownerFirstname?: string | null;
  ownerLastname?: string | null;
  ownerPhone?: string | null;
}

export interface HotelRoomRatePlanSummary {
  ratePlanId: number;
  ratePlanName: string;
  plan_code?: string | null;
  ratePlanActive?: boolean;
}

export interface HotelRoom {
  roomId: string;
  roomKey?: string;
  roomName: string;
  room_type_code?: string | null;
  description: string;
  active: boolean;
  ratePlans: Array<string | HotelRoomRatePlanSummary>;
}

export interface HotelRoomsResponse {
  totalRooms: number;
  rooms: HotelRoom[];
}

export interface UpdateRoomActiveStatusRequest {
  active: boolean;
}

export interface UpdateRatePlanActiveStatusRequest {
  active: boolean;
}

export interface CreateRatePlanRequest {
  ratePlanName: string;
  mealPlan: string;
  active: boolean;
}

export interface MealPlanOption {
  code: string;
  label: string;
}

export interface RatePlanEditResponse {
  ratePlan: {
    id: number;
    name: string;
    mealPlan: string;
    active: boolean;
    cancellationPolicyId?: number | null;
  };
  mealPlans: MealPlanOption[];
}

export interface UpdateRatePlanRequest {
  ratePlanName: string;
  mealPlan: string;
  cancellationPolicyId: number | null;
}

export interface RatePlan {
  ratePlanId: number;
  ratePlanName: string;
  mealPlan: string;
  paymentMode: string | null;
  active: boolean;
  ratePlanActive?: boolean;
}

export interface RoomRatePlansResponse {
  roomName: string;
  total: number;
  /** Room-level active flag; suspended rooms return false. */
  active?: boolean;
  ratePlans: RatePlan[];
}

export interface HotelRoomDetailsRequest {
  roomKey?: string;
  draft: boolean;
  roomDetails: {
    roomName: string;
    roomType: string;
    roomView: string;
    roomSize: number;
    roomSizeUnit: "SQFT" | "SQM";
    totalRooms?: number;
    numberOfBathrooms: number;
    description: string;
  };
  occupancy: {
    baseAdults: number;
    maxAdults: number;
    baseChildren: number;
    maxChildren: number;
    maxOccupancy: number;
    extraBedAllowed: boolean;
    numberOfExtraBeds?: number;
    alternateArrangement: boolean;
  };
  beds: {
    bedType: string;
    numberOfBeds: number;
    standard: boolean;
  }[];
  amenities: {
    amenityCode: string;
    categoryCode?: string;
  }[];
}

export interface HotelRoomDetailsResponse {
  roomKey: string;
  draft: boolean;
  roomDetails: {
    roomName: string;
    roomType: string;
    roomView: string;
    roomSize: number;
    roomSizeUnit: "SQFT" | "SQM";
    totalRooms: number;
    description: string;
    numberOfBathrooms: number;
  };
  occupancy: {
    baseAdults: number;
    maxAdults: number;
    baseChildren: number;
    maxChildren: number;
    maxOccupancy: number;
    extraBedAllowed: boolean;
    numberOfExtraBeds?: number;
    alternateArrangement: boolean;
  };
  beds: {
    bedType: string;
    numberOfBeds: number;
    standard: boolean;
  }[];
  amenities: {
    amenityCode: string;
    categoryCode?: string;
  }[];
}

export interface HotelMediaItem {
  imageId: number;
  imageUrl: string;
  thumbnailUrl: string;
  category: string;
  sortOrder: number;
  roomId: string | null;
  roomKey: string | null;
  roomName: string | null;
  cover: boolean;
}

export interface AssignMediaTagRequest {
  category: string;
}

export interface AssignMediaTagBulkRequest {
  imageIds: number[];
  category: string;
}

export interface AssignMediaToRoomRequest {
  roomKey: string;
}

export interface ReorderMediaItem {
  imageId: number;
  sortOrder: number;
}

export interface ReorderMediaRequest {
  items: ReorderMediaItem[];
}

export type DocumentType =
  | "GST_CERTIFICATE"
  | "PAN_CARD"
  | "CANCELLED_CHEQUE"
  | "HOTEL_REGISTRATION"
  | "BANK_STATEMENT"
  | "AGREEMENT"
  | "ADDRESS_PROOF"
  | "OTHER";

export interface Document {
  /** Prefer `documentId` from list APIs; `id` kept for older payloads. */
  id?: number;
  documentId?: number;
  hotelId?: string;
  docType: DocumentType;
  fileUrl?: string;
  documentUrl?: string;
  /** Present on upload/update responses; used as bank change proof key. */
  storageKey?: string | null;
  fileName: string;
  fileSize: number;
  contentType: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  remarks: string | null;
  uploadedAt: string;
  verifiedAt: string | null;
  uploadedBy?: number;
  verifiedBy?: number | null;
}

export interface DocumentDownloadUrlData {
  downloadUrl: string;
  expiresInSeconds: number;
}

export interface FinanceData {
  gstin: string;
  pan: string;
  businessName: string;
  businessAddress: string;
  bankAccountHolderName: string;
  bankAccountNumber: string;
  bankName: string;
  bankIfsc: string;
  bankBranch: string;
  /** Cancelled cheque / bank proof storage key when bank details change. */
  bankProofDocumentKey?: string;
  /** GST certificate storage key when platform finance roles change GSTIN. */
  gstCertificateDocumentKey?: string;
}

export type BankVerificationStatus =
  | "VERIFIED"
  | "PENDING"
  | "FAILED"
  | "NOT_VERIFIED"
  | "UNVERIFIED"
  | (string & {});

export function isFinanceBankVerified(
  status: BankVerificationStatus | null | undefined,
): boolean {
  return String(status || "").toUpperCase() === "VERIFIED";
}

export interface FinanceItem {
  financeId: number;
  hotelId: string;
  version: number;
  isLatest: boolean;
  gstin: string | null;
  pan: string | null;
  businessName: string | null;
  businessAddress: string | null;
  bankAccountHolderName: string | null;
  bankAccountNumber: string | null;
  bankName: string | null;
  bankIfsc: string | null;
  bankBranch: string | null;
  bankVerificationStatus?: BankVerificationStatus | null;
  bankVerifiedName?: string | null;
  bankVerifiedAt?: string | null;
  bankVerificationReference?: string | null;
  alreadyVerified?: boolean | null;
  /** Finance asked owner to correct bank details for beneficiary registration. */
  bankCorrectionRequired?: boolean | null;
  bankCorrectionRemarks?: string | null;
  bankCorrectionReason?: string | null;
  bankCorrectionAt?: string | null;
  createdBy: number;
  createdByEmail: string;
  updatedBy: number;
  updatedByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceResponse {
  total: number;
  finances: FinanceItem[];
}

export interface HotelAmenityItem {
  amenityCode: string;
  createdBy: number;
  createdByEmail: string;
  updatedBy: number;
  updatedByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface AmenitiesResponse {
  total: number;
  amenities: HotelAmenityItem[];
}

export interface UpdateAmenitiesRequest {
  amenityCodes: string[];
}

export interface FoodServicesResponse {
  restaurantAvailable: boolean;
  inRoomDining: boolean;
  nonVegAllowed: boolean;
  outsideFoodAllowed: boolean;
  foodDeliveryAvailable: boolean;
  alcoholAllowed: boolean;
}

export const adminService = {
  getSuperAdminHotelLookup: async (
    search: string = "",
  ): Promise<HotelLookupItem[]> => {
    const response = await apiClient.get<unknown>(
      API_ENDPOINTS.CUSTOMER.HOTEL_LOOKUP,
      {
        params: { search },
      },
    );
    const rows = Array.isArray(response)
      ? response
      : Array.isArray((response as { content?: unknown[] })?.content)
        ? ((response as { content: unknown[] }).content ?? [])
        : Array.isArray((response as { data?: unknown[] })?.data)
          ? ((response as { data: unknown[] }).data ?? [])
          : [];

    return rows
      .map((item) => {
        const row = item as Record<string, unknown>;
        const rawHotelId =
          row.hotelId ?? row.id ?? row.hotel_id ?? row.value ?? "";
        const hotelId = String(rawHotelId || "").trim();
        const hotelName = String(
          row.hotelName ?? row.name ?? row.hotel_name ?? row.label ?? "",
        ).trim();
        const hotelCode = String(
          row.hotelCode ?? row.code ?? row.hotel_code ?? "",
        ).trim();
        const city = String(
          row.city ?? row.hotelCity ?? row.hotel_city ?? "",
        ).trim();
        if (!hotelId || !hotelName) {
          return null;
        }
        return {
          hotelId,
          hotelName,
          hotelCode: hotelCode || undefined,
          city: city || undefined,
        } satisfies HotelLookupItem;
      })
      .filter((hotel): hotel is HotelLookupItem => hotel !== null);
  },
  getPackageLookup: async (
    search: string = "",
  ): Promise<PackageLookupItem[]> => {
    const response = await apiClient.get<unknown>(
      API_ENDPOINTS.CUSTOMER.PACKAGE_LOOKUP,
      {
        params: { search },
      },
    );
    const rows = Array.isArray(response)
      ? response
      : Array.isArray((response as { content?: unknown[] })?.content)
        ? ((response as { content: unknown[] }).content ?? [])
        : Array.isArray((response as { data?: unknown[] })?.data)
          ? ((response as { data: unknown[] }).data ?? [])
          : [];

    return rows
      .map((item) => {
        const row = item as Record<string, unknown>;
        const packageId = String(
          row.packageId ?? row.id ?? row.package_id ?? "",
        ).trim();
        const packageName = String(
          row.packageName ?? row.name ?? row.package_name ?? "",
        ).trim();
        const packageCode = String(
          row.packageCode ?? row.code ?? row.package_code ?? "",
        ).trim();
        const destination = String(
          row.destination ?? row.city ?? "",
        ).trim();
        if (!packageId || !packageName) {
          return null;
        }
        return {
          packageId,
          packageName,
          packageCode: packageCode || undefined,
          destination: destination || undefined,
        } satisfies PackageLookupItem;
      })
      .filter((pkg): pkg is PackageLookupItem => pkg !== null);
  },
  getStates: async (): Promise<StateMasterItem[]> => {
    const response = await apiClient.get<ApiSuccessResponse<StateMasterItem[]>>(
      API_ENDPOINTS.ADMIN.GET_STATES,
    );
    return response.data || [];
  },
  getCities: async (stateId?: number): Promise<CityMasterItem[]> => {
    const response = await apiClient.get<ApiSuccessResponse<CityMasterItem[]>>(
      API_ENDPOINTS.ADMIN.GET_CITIES,
      stateId != null ? { params: { stateId } } : undefined,
    );
    return response.data || [];
  },
  getHotelsForReviewPaginated: async (
    params?: HotelReviewListParams,
  ): Promise<PaginatedResponse<HotelReviewItem>> => {
    const response = await apiClient.get<
      ApiSuccessResponse<PaginatedResponse<HotelReviewItem>>
    >(API_ENDPOINTS.ADMIN.GET_HOTELS_FOR_REVIEW, { params });
    const payload = response.data;
    return {
      ...payload,
      content: normalizeReviewRemarks(payload.content),
    };
  },
  getApprovedHotelsPaginated: async (
    params?: HotelReviewListParams,
  ): Promise<PaginatedResponse<ApprovedHotelItem>> => {
    const response = await apiClient.get<
      ApiSuccessResponse<PaginatedResponse<ApprovedHotelItem>>
    >(API_ENDPOINTS.ADMIN.GET_APPROVED_HOTELS, { params });
    const payload = response.data;
    return {
      ...payload,
      content: normalizeReviewRemarks(payload.content),
    };
  },
  getRejectedHotelsPaginated: async (
    params?: HotelReviewListParams,
  ): Promise<PaginatedResponse<RejectedHotelItem>> => {
    const response = await apiClient.get<
      ApiSuccessResponse<PaginatedResponse<RejectedHotelItem>>
    >(API_ENDPOINTS.ADMIN.GET_REJECTED_HOTELS, { params });
    const payload = response.data;
    return {
      ...payload,
      content: normalizeReviewRemarks(payload.content),
    };
  },
  getAllHotelsForReviewPaginated: async (
    params?: HotelReviewListParams,
  ): Promise<PaginatedResponse<HotelReviewItem>> => {
    const response = await apiClient.get<
      ApiSuccessResponse<PaginatedResponse<HotelReviewItem>>
    >(API_ENDPOINTS.ADMIN.GET_ALL_HOTELS_FOR_REVIEW, { params });
    const payload = response.data;
    return {
      ...payload,
      content: normalizeReviewRemarks(payload.content),
    };
  },
  getQcPendingHotelsPaginated: async (
    params?: HotelReviewListParams,
  ): Promise<PaginatedResponse<HotelReviewItem>> => {
    const response = await apiClient.get<
      ApiSuccessResponse<PaginatedResponse<HotelReviewItem>>
    >(API_ENDPOINTS.ADMIN.GET_QC_PENDING_HOTELS, { params });
    const payload = response.data;
    return {
      ...payload,
      content: normalizeReviewRemarks(payload.content),
    };
  },
  getQcApprovedHotelsPaginated: async (
    params?: HotelReviewListParams,
  ): Promise<PaginatedResponse<ApprovedHotelItem>> => {
    const response = await apiClient.get<
      ApiSuccessResponse<PaginatedResponse<ApprovedHotelItem>>
    >(API_ENDPOINTS.ADMIN.GET_QC_APPROVED_HOTELS, { params });
    const payload = response.data;
    return {
      ...payload,
      content: normalizeReviewRemarks(payload.content),
    };
  },
  getQcRejectedHotelsPaginated: async (
    params?: HotelReviewListParams,
  ): Promise<PaginatedResponse<RejectedHotelItem>> => {
    const response = await apiClient.get<
      ApiSuccessResponse<PaginatedResponse<RejectedHotelItem>>
    >(API_ENDPOINTS.ADMIN.GET_QC_REJECTED_HOTELS, { params });
    const payload = response.data;
    return {
      ...payload,
      content: normalizeReviewRemarks(payload.content),
    };
  },
  getQcAllHotelsPaginated: async (
    params?: HotelReviewListParams,
  ): Promise<PaginatedResponse<HotelReviewItem>> => {
    const response = await apiClient.get<
      ApiSuccessResponse<PaginatedResponse<HotelReviewItem>>
    >(API_ENDPOINTS.ADMIN.GET_QC_ALL_HOTELS, { params });
    const payload = response.data;
    return {
      ...payload,
      content: normalizeReviewRemarks(payload.content),
    };
  },
  getZonalPendingHotelsPaginated: async (
    params?: HotelReviewListParams,
  ): Promise<PaginatedResponse<HotelReviewItem>> => {
    const response = await apiClient.get<
      ApiSuccessResponse<PaginatedResponse<HotelReviewItem>>
    >(API_ENDPOINTS.ADMIN.GET_ZONAL_PENDING_HOTELS, { params });
    const payload = response.data;
    return {
      ...payload,
      content: normalizeReviewRemarks(payload.content),
    };
  },
  getZonalApprovedHotelsPaginated: async (
    params?: HotelReviewListParams,
  ): Promise<PaginatedResponse<ApprovedHotelItem>> => {
    const response = await apiClient.get<
      ApiSuccessResponse<PaginatedResponse<ApprovedHotelItem>>
    >(API_ENDPOINTS.ADMIN.GET_ZONAL_APPROVED_HOTELS, { params });
    const payload = response.data;
    return {
      ...payload,
      content: normalizeReviewRemarks(payload.content),
    };
  },
  getZonalRejectedHotelsPaginated: async (
    params?: HotelReviewListParams,
  ): Promise<PaginatedResponse<RejectedHotelItem>> => {
    const response = await apiClient.get<
      ApiSuccessResponse<PaginatedResponse<RejectedHotelItem>>
    >(API_ENDPOINTS.ADMIN.GET_ZONAL_REJECTED_HOTELS, { params });
    const payload = response.data;
    return {
      ...payload,
      content: normalizeReviewRemarks(payload.content),
    };
  },
  getZonalAllHotelsPaginated: async (
    params?: HotelReviewListParams,
  ): Promise<PaginatedResponse<HotelReviewItem>> => {
    const response = await apiClient.get<
      ApiSuccessResponse<PaginatedResponse<HotelReviewItem>>
    >(API_ENDPOINTS.ADMIN.GET_ZONAL_ALL_HOTELS, { params });
    const payload = response.data;
    return {
      ...payload,
      content: normalizeReviewRemarks(payload.content),
    };
  },
  getHotelsForReview: async (): Promise<HotelReviewItem[]> => {
    const response = await adminService.getHotelsForReviewPaginated();
    return response.content || [];
  },
  getApprovedHotels: async (): Promise<ApprovedHotelItem[]> => {
    const response = await adminService.getApprovedHotelsPaginated();
    return response.content || [];
  },
  getRejectedHotels: async (): Promise<RejectedHotelItem[]> => {
    const response = await adminService.getRejectedHotelsPaginated();
    return response.content || [];
  },
  getQcPendingHotels: async (): Promise<HotelReviewItem[]> => {
    const response = await adminService.getQcPendingHotelsPaginated();
    return response.content || [];
  },
  getQcApprovedHotels: async (): Promise<ApprovedHotelItem[]> => {
    const response = await adminService.getQcApprovedHotelsPaginated();
    return response.content || [];
  },
  getQcRejectedHotels: async (): Promise<RejectedHotelItem[]> => {
    const response = await adminService.getQcRejectedHotelsPaginated();
    return response.content || [];
  },
  getZonalPendingHotels: async (): Promise<HotelReviewItem[]> => {
    const response = await adminService.getZonalPendingHotelsPaginated();
    return response.content || [];
  },
  getZonalApprovedHotels: async (): Promise<ApprovedHotelItem[]> => {
    const response = await adminService.getZonalApprovedHotelsPaginated();
    return response.content || [];
  },
  getZonalRejectedHotels: async (): Promise<RejectedHotelItem[]> => {
    const response = await adminService.getZonalRejectedHotelsPaginated();
    return response.content || [];
  },
  approveHotel: async (
    hotelId: string,
    data: ApproveHotelRequest,
  ): Promise<null> => {
    const response = await apiClient.post<ApiSuccessResponse<null>>(
      API_ENDPOINTS.ADMIN.APPROVE_HOTEL(hotelId),
      data,
    );
    return response.data;
  },
  rejectHotel: async (
    hotelId: string,
    data: RejectHotelRequest,
  ): Promise<null> => {
    const response = await apiClient.post<ApiSuccessResponse<null>>(
      API_ENDPOINTS.ADMIN.REJECT_HOTEL(hotelId),
      data,
    );
    return response.data;
  },
  qcApproveHotel: async (
    hotelId: string,
    data: ApproveHotelRequest,
  ): Promise<null> => {
    const response = await apiClient.post<ApiSuccessResponse<null>>(
      API_ENDPOINTS.ADMIN.QC_APPROVE_HOTEL(hotelId),
      data,
    );
    return response.data;
  },
  qcRejectHotel: async (
    hotelId: string,
    data: RejectHotelRequest,
  ): Promise<null> => {
    const response = await apiClient.post<ApiSuccessResponse<null>>(
      API_ENDPOINTS.ADMIN.QC_REJECT_HOTEL(hotelId),
      data,
    );
    return response.data;
  },
  zonalApproveHotel: async (
    hotelId: string,
    data: ApproveHotelRequest,
  ): Promise<null> => {
    const response = await apiClient.post<ApiSuccessResponse<null>>(
      API_ENDPOINTS.ADMIN.ZONAL_APPROVE_HOTEL(hotelId),
      data,
    );
    return response.data;
  },
  zonalRejectHotel: async (
    hotelId: string,
    data: RejectHotelRequest,
  ): Promise<null> => {
    const response = await apiClient.post<ApiSuccessResponse<null>>(
      API_ENDPOINTS.ADMIN.ZONAL_REJECT_HOTEL(hotelId),
      data,
    );
    return response.data;
  },
  // User Management
  getUsers: async (params?: GetUsersParams): Promise<UsersResponse> => {
    const response = await apiClient.get<ApiSuccessResponse<UsersResponse>>(
      API_ENDPOINTS.ADMIN.GET_USERS,
      { params },
    );
    const payload = response.data;
    return {
      ...payload,
      content: (payload.content || []).map((u) => ({
        ...u,
        roles: u.roles || u.role || [],
        stateIds: Array.isArray(u.stateIds)
          ? u.stateIds
          : Array.isArray(u.states)
            ? u.states.map((s) => s.id)
            : [],
      })),
    };
  },
  /** Queue users export (optional status/role/email), poll, then download. */
  exportUsers: async (options: {
    params?: Pick<GetUsersParams, "status" | "role" | "email">;
    format?: ReportExportFormat;
    defaultFileName: string;
    onStatus?: (status: ExportJobStatus) => void;
  }): Promise<void> => {
    const format = options.format ?? "EXCEL";
    const search = new URLSearchParams();
    search.set("format", format);
    if (options.params?.status?.trim()) {
      search.set("status", options.params.status.trim());
    }
    if (options.params?.role?.trim()) {
      search.set("role", options.params.role.trim());
    }
    if (options.params?.email?.trim()) {
      search.set("email", options.params.email.trim());
    }

    await runReportExportJob({
      startUrl: `${API_ENDPOINTS.ADMIN.USERS_EXPORT}?${search.toString()}`,
      statusUrl: API_ENDPOINTS.ADMIN.USERS_EXPORT_JOB,
      downloadUrl: API_ENDPOINTS.ADMIN.USERS_EXPORT_DOWNLOAD,
      defaultFileName: options.defaultFileName,
      format,
      onStatus: options.onStatus,
    });
  },
  getUserById: async (userId: string | number): Promise<User> => {
    const response = await apiClient.get<ApiSuccessResponse<User>>(
      API_ENDPOINTS.ADMIN.GET_USER_BY_ID(userId),
    );
    const user = response.data;
    return {
      ...user,
      roles: user.roles || user.role || [],
      stateIds: Array.isArray(user.stateIds)
        ? user.stateIds
        : Array.isArray(user.states)
          ? user.states.map((s) => s.id)
          : [],
    };
  },
  createUser: async (data: CreateUserRequest): Promise<User> => {
    const response = await apiClient.post<ApiSuccessResponse<User>>(
      API_ENDPOINTS.ADMIN.CREATE_USER,
      {
        email: data.email,
        roles: data.roles,
        firstName: data.firstName,
        lastName: data.lastName,
        phoneNumber: data.phoneNumber,
        stateIds: data.stateIds,
      },
    );
    return response.data;
  },
  updateUser: async (
    userId: string | number,
    data: UpdateUserRequest,
  ): Promise<User> => {
    const response = await apiClient.put<ApiSuccessResponse<User>>(
      API_ENDPOINTS.ADMIN.UPDATE_USER(userId),
      {
        email: data.email,
        roles: data.roles,
        firstName: data.firstName,
        lastName: data.lastName,
        phoneNumber: data.phoneNumber,
        stateIds: data.stateIds,
        accountStatus: data.accountStatus,
      },
    );
    return response.data;
  },
  /**
   * User-level module permissions (e.g. Hotel BD). API expects the user id in the path
   * (same `/hotel-access/{id}/permissions` route as hotel-access records use for staff).
   */
  assignUserPermissions: async (
    userId: string | number,
    permissions: Permission[],
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.ASSIGN_PERMISSIONS(userId),
      permissions,
    );
    return response.data;
  },
  assignHotelToUser: async (
    hotelId: string,
    userId: string | number,
  ): Promise<null> => {
    const response = await apiClient.post<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.ASSIGN_HOTEL_TO_USER(hotelId, userId),
    );
    return response.data;
  },

  getUserHotelAssignments: async (
    userId: string | number,
  ): Promise<UserHotelAssignment[]> => {
    const response = await apiClient.get<
      ApiSuccessResponse<
        UserHotelAssignment[] | { content: UserHotelAssignment[] }
      >
    >(API_ENDPOINTS.HOTEL_ADMIN.GET_USER_HOTEL_ASSIGNMENTS(userId));
    const payload = response.data;
    if (Array.isArray(payload)) return payload;
    if (
      payload &&
      typeof payload === "object" &&
      "content" in payload &&
      Array.isArray((payload as { content: UserHotelAssignment[] }).content)
    ) {
      return (payload as { content: UserHotelAssignment[] }).content;
    }
    return [];
  },
  resendOwnerCredentials: async (userId: string | number): Promise<void> => {
    await apiClient.post<ApiSuccessResponse<unknown>>(
      API_ENDPOINTS.ADMIN.RESEND_OWNER_CREDENTIALS(userId),
    );
  },
  // Hotel Management
  getHotelBasicInfo: async (
    hotelId: string,
  ): Promise<HotelBasicInfoResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<HotelBasicInfoResponse>
    >(API_ENDPOINTS.ADMIN.GET_HOTEL_BASIC_INFO(hotelId));
    return response.data;
  },
  updateHotelProfile: async (
    hotelId: string,
    data: UpdateHotelProfileRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.ADMIN.UPDATE_HOTEL_PROFILE(hotelId),
      data,
    );
    return response.data;
  },
  updateHotelStatus: async (
    hotelId: string,
    data: UpdateHotelStatusRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.ADMIN.UPDATE_HOTEL_STATUS(hotelId),
      data,
    );
    return response.data;
  },
  // Hotel Contact Management
  getHotelContact: async (hotelId: string): Promise<HotelContactResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<HotelContactResponse>
    >(API_ENDPOINTS.ADMIN.GET_HOTEL_CONTACT(hotelId));
    return response.data;
  },
  updateHotelContact: async (
    hotelId: string,
    data: UpdateHotelContactRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.ADMIN.UPDATE_HOTEL_CONTACT(hotelId),
      data,
    );
    return response.data;
  },
  // Hotel Location Management
  getHotelLocation: async (hotelId: string): Promise<HotelLocationResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<HotelLocationResponse>
    >(API_ENDPOINTS.ADMIN.GET_HOTEL_LOCATION(hotelId));
    return response.data;
  },
  updateHotelLocation: async (
    hotelId: string,
    data: UpdateHotelLocationRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.ADMIN.UPDATE_HOTEL_LOCATION(hotelId),
      data,
    );
    return response.data;
  },
  // Hotel Address Management
  getHotelAddress: async (hotelId: string): Promise<HotelAddressResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<HotelAddressResponse>
    >(API_ENDPOINTS.ADMIN.GET_HOTEL_ADDRESS(hotelId));
    return response.data;
  },
  updateHotelAddress: async (
    hotelId: string,
    data: UpdateHotelAddressRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.ADMIN.UPDATE_HOTEL_ADDRESS(hotelId),
      data,
    );
    return response.data;
  },
  // Hotel Admin specific methods (without /admin prefix)
  getHotelAdminBasicInfo: async (
    hotelId: string,
  ): Promise<HotelBasicInfoResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<HotelBasicInfoResponse>
    >(API_ENDPOINTS.HOTEL_ADMIN.GET_HOTEL_BASIC_INFO(hotelId));
    return response.data;
  },
  updateHotelAdminProfile: async (
    hotelId: string,
    data: UpdateHotelAdminProfileRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.UPDATE_HOTEL_PROFILE(hotelId),
      data,
    );
    return response.data;
  },
  getHotelAdminContact: async (
    hotelId: string,
  ): Promise<HotelContactResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<HotelContactResponse>
    >(API_ENDPOINTS.HOTEL_ADMIN.GET_HOTEL_CONTACT(hotelId));
    return response.data;
  },
  updateHotelAdminContact: async (
    hotelId: string,
    data: UpdateHotelAdminContactRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.UPDATE_HOTEL_CONTACT(hotelId),
      data,
    );
    return response.data;
  },
  getHotelAdminLocation: async (
    hotelId: string,
  ): Promise<HotelLocationResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<HotelLocationResponse>
    >(API_ENDPOINTS.HOTEL_ADMIN.GET_HOTEL_LOCATION(hotelId));
    return response.data;
  },
  getHotelAdminAddress: async (
    hotelId: string,
  ): Promise<HotelAddressResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<HotelAddressResponse>
    >(API_ENDPOINTS.HOTEL_ADMIN.GET_HOTEL_ADDRESS(hotelId));
    return response.data;
  },
  getHotelPolicies: async (hotelId: string): Promise<HotelPoliciesResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<HotelPoliciesResponse>
    >(API_ENDPOINTS.HOTEL_ADMIN.HOTEL_POLICIES(hotelId));
    return response.data;
  },
  createHotelPolicies: async (
    hotelId: string,
    data: UpdateHotelPoliciesRequest,
  ): Promise<null> => {
    const response = await apiClient.post<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.HOTEL_POLICIES(hotelId),
      data,
    );
    return response.data;
  },
  updateHotelPolicies: async (
    hotelId: string,
    data: UpdateHotelPoliciesRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.HOTEL_POLICIES(hotelId),
      data,
    );
    return response.data;
  },
  getCancellationPolicies: async (
    hotelId: string,
  ): Promise<CancellationPolicyListResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<CancellationPolicyListResponse>
    >(API_ENDPOINTS.HOTEL_ADMIN.CANCELLATION_POLICIES(hotelId));
    return response.data;
  },
  getCancellationPolicy: async (
    hotelId: string,
    policyId: number,
  ): Promise<CancellationPolicy> => {
    const response = await apiClient.get<
      ApiSuccessResponse<CancellationPolicy>
    >(API_ENDPOINTS.HOTEL_ADMIN.CANCELLATION_POLICY_DETAIL(hotelId, policyId));
    return response.data;
  },
  createCancellationPolicy: async (
    hotelId: string,
    data: CancellationPolicyPayload,
  ): Promise<null> => {
    const response = await apiClient.post<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.CANCELLATION_POLICIES(hotelId),
      data,
    );
    return response.data;
  },
  updateCancellationPolicy: async (
    hotelId: string,
    policyId: number,
    data: CancellationPolicyPayload,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.CANCELLATION_POLICY_DETAIL(hotelId, policyId),
      data,
    );
    return response.data;
  },
  getChildAgePolicy: async (
    hotelId: string,
  ): Promise<ChildAgePolicyResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<ChildAgePolicyResponse>
    >(API_ENDPOINTS.HOTEL_ADMIN.CHILD_AGE_POLICY(hotelId));
    return response.data;
  },
  createChildAgePolicy: async (
    hotelId: string,
    data: ChildAgePolicyPayload,
  ): Promise<null> => {
    const response = await apiClient.post<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.CHILD_AGE_POLICY(hotelId),
      data,
    );
    return response.data;
  },
  updateChildAgePolicy: async (
    hotelId: string,
    data: ChildAgePolicyPayload,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.CHILD_AGE_POLICY(hotelId),
      data,
    );
    return response.data;
  },
  // Payment Rules Management
  getPaymentRules: async (
    hotelId: string,
  ): Promise<PaymentRuleListResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<PaymentRuleListResponse>
    >(API_ENDPOINTS.HOTEL_ADMIN.PAYMENT_RULES(hotelId));
    return response.data;
  },
  createPaymentRule: async (
    hotelId: string,
    data: PaymentRulePayload,
  ): Promise<null> => {
    const response = await apiClient.post<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.PAYMENT_RULES(hotelId),
      data,
    );
    return response.data;
  },
  updatePaymentRule: async (
    hotelId: string,
    data: PaymentRuleUpdatePayload,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.PAYMENT_RULES(hotelId),
      data,
    );
    return response.data;
  },
  // Promotions Management
  createPromotion: async (
    hotelId: string,
    data: CreatePromotionPayload,
  ): Promise<null> => {
    const response = await apiClient.post<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.CREATE_PROMOTION(hotelId),
      data,
    );
    return response.data;
  },
  getPromotions: async (
    hotelId: string,
    params?: {
      page?: number;
      size?: number;
      status?: "DRAFT" | "ACTIVE" | "PAUSED" | "EXPIRED";
      applyChannel?: string;
    },
  ): Promise<PromotionListResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<
        | PromotionListItem[]
        | {
            content?: PromotionListItem[];
            page?: number;
            size?: number;
            totalElements?: number;
            totalPages?: number;
            first?: boolean;
            last?: boolean;
            hasNext?: boolean;
            hasPrevious?: boolean;
            data?: PromotionListItem[];
          }
      >
    >(API_ENDPOINTS.HOTEL_ADMIN.GET_PROMOTIONS(hotelId), { params });
    if (Array.isArray(response.data)) {
      const content = response.data;
      return {
        data: content,
        content,
        page: params?.page ?? 0,
        size: params?.size ?? content.length,
        totalElements: content.length,
        totalPages: 1,
        first: true,
        last: true,
        hasNext: false,
        hasPrevious: false,
      };
    }
    if (
      response.data &&
      typeof response.data === "object" &&
      "content" in response.data
    ) {
      const paged = response.data as {
        content?: PromotionListItem[];
        page?: number;
        size?: number;
        totalElements?: number;
        totalPages?: number;
        first?: boolean;
        last?: boolean;
        hasNext?: boolean;
        hasPrevious?: boolean;
      };
      const content = paged.content || [];
      return {
        data: content,
        content,
        page: paged.page ?? params?.page ?? 0,
        size: paged.size ?? params?.size ?? content.length,
        totalElements: paged.totalElements ?? content.length,
        totalPages: paged.totalPages ?? 1,
        first: paged.first ?? true,
        last: paged.last ?? true,
        hasNext: paged.hasNext ?? false,
        hasPrevious: paged.hasPrevious ?? false,
      };
    }
    if (
      response.data &&
      typeof response.data === "object" &&
      "data" in response.data
    ) {
      const data = (response.data as { data?: PromotionListItem[] }).data || [];
      return {
        data,
        content: data,
        page: params?.page ?? 0,
        size: params?.size ?? data.length,
        totalElements: data.length,
        totalPages: 1,
        first: true,
        last: true,
        hasNext: false,
        hasPrevious: false,
      };
    }
    return {
      data: [],
      content: [],
      page: params?.page ?? 0,
      size: params?.size ?? 0,
      totalElements: 0,
      totalPages: 0,
      first: true,
      last: true,
      hasNext: false,
      hasPrevious: false,
    };
  },
  getPromotionEdit: async (
    hotelId: string,
    promotionId: string,
  ): Promise<PromotionEditResponse> => {
    // The API returns { data: { promotion: {...}, ... } } wrapped in ApiSuccessResponse
    const response = await apiClient.get<
      ApiSuccessResponse<PromotionEditResponse["data"]>
    >(API_ENDPOINTS.HOTEL_ADMIN.GET_PROMOTION_EDIT(hotelId, promotionId));
    // response.data is the PromotionEditResponse["data"] (the inner data object)
    // We need to wrap it in PromotionEditResponse format
    return { data: response.data };
  },
  updatePromotionStatus: async (
    hotelId: string,
    promotionId: string,
    data: UpdatePromotionStatusPayload,
  ): Promise<null> => {
    const response = await apiClient.patch<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.UPDATE_PROMOTION_STATUS(hotelId, promotionId),
      data,
    );
    return response.data;
  },
  updatePromotion: async (
    hotelId: string,
    promotionId: string,
    data: UpdatePromotionPayload,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.UPDATE_PROMOTION_STATUS(hotelId, promotionId),
      data,
    );
    return response.data;
  },
  // Hotel Rooms Management
  getHotelAdminRooms: async (hotelId: string): Promise<HotelRoomsResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<HotelRoomsResponse>
    >(API_ENDPOINTS.HOTEL_ADMIN.GET_HOTEL_ROOMS(hotelId));
    return response.data;
  },
  updateRoomActiveStatus: async (
    hotelId: string,
    roomId: string,
    data: UpdateRoomActiveStatusRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.UPDATE_ROOM_ACTIVE_STATUS(hotelId, roomId),
      data,
    );
    return response.data;
  },
  getRoomRatePlans: async (
    hotelId: string,
    roomId: string,
  ): Promise<RoomRatePlansResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<RoomRatePlansResponse>
    >(API_ENDPOINTS.HOTEL_ADMIN.GET_ROOM_RATE_PLANS(hotelId, roomId));
    return response.data;
  },
  getRatePlanForEdit: async (
    hotelId: string,
    roomId: string,
    ratePlanId: number,
  ): Promise<RatePlanEditResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<RatePlanEditResponse>
    >(
      API_ENDPOINTS.HOTEL_ADMIN.GET_RATE_PLAN_EDIT(hotelId, roomId, ratePlanId),
    );
    return response.data;
  },
  createRatePlan: async (
    hotelId: string,
    roomId: string,
    data: CreateRatePlanRequest,
  ): Promise<RatePlan> => {
    const response = await apiClient.post<ApiSuccessResponse<RatePlan>>(
      API_ENDPOINTS.HOTEL_ADMIN.CREATE_RATE_PLAN(hotelId, roomId),
      data,
    );
    return response.data;
  },
  updateRatePlan: async (
    hotelId: string,
    roomId: string,
    ratePlanId: number,
    data: UpdateRatePlanRequest,
  ): Promise<RatePlan> => {
    const response = await apiClient.put<ApiSuccessResponse<RatePlan>>(
      API_ENDPOINTS.HOTEL_ADMIN.UPDATE_RATE_PLAN(hotelId, roomId, ratePlanId),
      data,
    );
    return response.data;
  },
  updateRatePlanActiveStatus: async (
    hotelId: string,
    roomId: string,
    ratePlanId: number,
    data: UpdateRatePlanActiveStatusRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.UPDATE_RATE_PLAN_ACTIVE_STATUS(
        hotelId,
        roomId,
        ratePlanId,
      ),
      data,
    );
    return response.data;
  },
  // Hotel Room Create/Update
  createOrUpdateRoom: async (
    hotelId: string,
    data: HotelRoomDetailsRequest,
  ): Promise<{ roomKey: string }> => {
    const response = data.roomKey
      ? await apiClient.put<ApiSuccessResponse<{ roomKey: string }>>(
          API_ENDPOINTS.HOTEL_ADMIN.CREATE_OR_UPDATE_ROOM(hotelId),
          data,
        )
      : await apiClient.post<ApiSuccessResponse<{ roomKey: string }>>(
          API_ENDPOINTS.HOTEL_ADMIN.CREATE_OR_UPDATE_ROOM(hotelId),
          data,
        );
    return response.data;
  },
  getRoomDetails: async (
    hotelId: string,
    roomId: string,
  ): Promise<HotelRoomDetailsResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<HotelRoomDetailsResponse>
    >(API_ENDPOINTS.HOTEL_ADMIN.GET_ROOM_DETAILS(hotelId, roomId));
    return response.data;
  },
  // Media APIs
  getHotelMedia: async (hotelId: string): Promise<HotelMediaItem[]> => {
    const response = await apiClient.get<ApiSuccessResponse<HotelMediaItem[]>>(
      API_ENDPOINTS.HOTEL_ADMIN.GET_HOTEL_MEDIA(hotelId),
    );
    return response.data;
  },
  getRoomMedia: async (
    hotelId: string,
    roomId: string,
  ): Promise<HotelMediaItem[]> => {
    const response = await apiClient.get<ApiSuccessResponse<HotelMediaItem[]>>(
      API_ENDPOINTS.HOTEL_ADMIN.GET_ROOM_MEDIA(hotelId, roomId),
    );
    return response.data;
  },
  uploadHotelMedia: async (
    hotelId: string,
    files: File[],
  ): Promise<
    {
      imageId: number;
      imageUrl: string;
      fileType?: "IMAGE" | "VIDEO";
      duplicate?: boolean;
    }[]
  > => {
    const formData = new FormData();
    // Append all files with the parameter name "files"
    files.forEach((file) => {
      formData.append("files", file);
    });
    const response = await apiClient.post<
      ApiSuccessResponse<
        {
          imageId: number;
          imageUrl: string;
          fileType?: "IMAGE" | "VIDEO";
          duplicate?: boolean;
        }[]
      >
    >(API_ENDPOINTS.HOTEL_ADMIN.UPLOAD_HOTEL_MEDIA(hotelId), formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },
  uploadRoomMedia: async (
    hotelId: string,
    roomKey: string,
    files: File[],
  ): Promise<
    {
      imageId: number;
      imageUrl: string;
      fileType?: "IMAGE" | "VIDEO";
      duplicate?: boolean;
    }[]
  > => {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append("files", file);
    });
    const response = await apiClient.post<
      ApiSuccessResponse<
        {
          imageId: number;
          imageUrl: string;
          fileType?: "IMAGE" | "VIDEO";
          duplicate?: boolean;
        }[]
      >
    >(API_ENDPOINTS.HOTEL_ADMIN.UPLOAD_ROOM_MEDIA(hotelId, roomKey), formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },
  assignMediaTag: async (
    hotelId: string,
    imageId: number,
    data: AssignMediaTagRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.ASSIGN_MEDIA_TAG(hotelId, imageId),
      data,
    );
    return response.data;
  },
  assignMediaTagBulk: async (
    hotelId: string,
    data: AssignMediaTagBulkRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.ASSIGN_MEDIA_TAG_BULK(hotelId),
      data,
    );
    return response.data;
  },
  assignMediaToRoom: async (
    hotelId: string,
    imageId: number,
    data: AssignMediaToRoomRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.ASSIGN_MEDIA_TO_ROOM(hotelId, imageId),
      data,
    );
    return response.data;
  },
  assignMediaToHotel: async (
    hotelId: string,
    imageId: number,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.ASSIGN_MEDIA_TO_HOTEL(hotelId, imageId),
    );
    return response.data;
  },
  detachMedia: async (hotelId: string, imageId: number): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.DETACH_MEDIA(hotelId, imageId),
    );
    return response.data;
  },
  reorderMedia: async (
    hotelId: string,
    data: ReorderMediaRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.REORDER_MEDIA(hotelId),
      data,
    );
    return response.data;
  },
  setMediaCover: async (hotelId: string, mediaId: number): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.SET_MEDIA_COVER(hotelId, mediaId),
    );
    return response.data;
  },
  // Finance APIs
  getHotelFinance: async (hotelId: string): Promise<FinanceResponse> => {
    const response = await apiClient.get<ApiSuccessResponse<FinanceResponse>>(
      API_ENDPOINTS.HOTEL_ADMIN.GET_HOTEL_FINANCE(hotelId),
    );
    return response.data;
  },
  updateHotelFinance: async (
    hotelId: string,
    data: FinanceData,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.UPDATE_HOTEL_FINANCE(hotelId),
      data,
    );
    return response.data;
  },
  verifyHotelBank: async (hotelId: string): Promise<FinanceItem | null> => {
    const response = await apiClient.post<ApiSuccessResponse<FinanceItem | null>>(
      API_ENDPOINTS.HOTEL_ADMIN.VERIFY_HOTEL_BANK(hotelId),
    );
    return response.data;
  },
  getHotelFoodServices: async (
    hotelId: string,
  ): Promise<FoodServicesResponse> => {
    const response = await apiClient.get<
      ApiSuccessResponse<FoodServicesResponse>
    >(API_ENDPOINTS.HOTEL_ADMIN.GET_HOTEL_FOOD_SERVICES(hotelId));
    return response.data;
  },
  updateHotelFoodServices: async (
    hotelId: string,
    data: FoodServicesResponse,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.UPDATE_HOTEL_FOOD_SERVICES(hotelId),
      data,
    );
    return response.data;
  },
  // Amenities APIs
  getHotelAmenities: async (hotelId: string): Promise<AmenitiesResponse> => {
    const response = await apiClient.get<ApiSuccessResponse<AmenitiesResponse>>(
      API_ENDPOINTS.HOTEL_ADMIN.GET_HOTEL_AMENITIES(hotelId),
    );
    return response.data;
  },
  getRoomAmenities: async (
    hotelId: string,
    roomId: string,
  ): Promise<AmenitiesResponse> => {
    const response = await apiClient.get<ApiSuccessResponse<AmenitiesResponse>>(
      API_ENDPOINTS.HOTEL_ADMIN.GET_ROOM_AMENITIES(hotelId, roomId),
    );
    return response.data;
  },
  updateHotelAmenities: async (
    hotelId: string,
    data: UpdateAmenitiesRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.UPDATE_HOTEL_AMENITIES(hotelId),
      data,
    );
    return response.data;
  },
  updateRoomAmenities: async (
    hotelId: string,
    roomId: string,
    data: UpdateAmenitiesRequest,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.HOTEL_ADMIN.UPDATE_ROOM_AMENITIES(hotelId, roomId),
      data,
    );
    return response.data;
  },
  // Document APIs
  getDocuments: async (hotelId: string): Promise<Document[]> => {
    const response = await apiClient.get<ApiSuccessResponse<Document[]>>(
      API_ENDPOINTS.HOTEL_ADMIN.GET_DOCUMENTS(hotelId),
    );
    return response.data;
  },
  /** Transport vendor KYC docs (GST / PAN / cheque / address). Uses fileUrl. */
  getTransportVendorDocuments: async (
    vendorId: string | number,
  ): Promise<Document[]> => {
    const response = await apiClient.get<
      ApiSuccessResponse<
        Array<{
          id?: number;
          documentType?: string;
          fileUrl?: string | null;
          verificationStatus?: string | null;
          uploadedAt?: string | null;
          uploadedBy?: number | null;
        }>
      >
    >(API_ENDPOINTS.HOTEL_ADMIN.GET_TRANSPORT_VENDOR_DOCUMENTS(vendorId));
    const rows = Array.isArray(response.data) ? response.data : [];
    return rows
      .filter((row) => row.documentType)
      .map((row) => {
        const docType = String(row.documentType) as DocumentType;
        const statusRaw = String(row.verificationStatus || "PENDING").toUpperCase();
        const status =
          statusRaw === "APPROVED" || statusRaw === "REJECTED"
            ? statusRaw
            : "PENDING";
        return {
          id: row.id,
          documentId: row.id,
          docType,
          fileUrl: row.fileUrl || undefined,
          documentUrl: row.fileUrl || undefined,
          fileName: docType.replaceAll("_", " "),
          fileSize: 0,
          contentType: "",
          status,
          remarks: null,
          uploadedAt: row.uploadedAt || "",
          verifiedAt: null,
          uploadedBy: row.uploadedBy ?? undefined,
        } satisfies Document;
      });
  },
  /** Production signed URL for hotel/owner (and admin via hotel context) document view. */
  getHotelDocumentDownloadUrl: async (
    hotelId: string,
    documentId: string | number,
  ): Promise<DocumentDownloadUrlData> => {
    const response = await apiClient.get<
      ApiSuccessResponse<DocumentDownloadUrlData>
    >(API_ENDPOINTS.HOTEL_ADMIN.GET_DOCUMENT_DOWNLOAD_URL(hotelId, documentId));
    return response.data;
  },
  uploadDocument: async (
    hotelId: string,
    file: File,
    docType: DocumentType,
  ): Promise<Document> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("docType", docType);
    const response = await apiClient.post<ApiSuccessResponse<Document>>(
      API_ENDPOINTS.HOTEL_ADMIN.UPLOAD_DOCUMENT(hotelId),
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );
    return response.data;
  },
  updateDocument: async (
    hotelId: string,
    documentId: string | number,
    file: File,
    docType: DocumentType,
  ): Promise<Document> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("docType", docType);
    const response = await apiClient.put<ApiSuccessResponse<Document>>(
      API_ENDPOINTS.HOTEL_ADMIN.UPDATE_DOCUMENT(hotelId, documentId),
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );
    return response.data;
  },
  // Document Review APIs (Super Admin)
  getPendingDocuments: async (): Promise<Document[]> => {
    const response = await apiClient.get<ApiSuccessResponse<Document[]>>(
      API_ENDPOINTS.ADMIN.GET_PENDING_DOCUMENTS,
    );
    return response.data;
  },
  getHotelDocuments: async (hotelId: string): Promise<Document[]> => {
    const response = await apiClient.get<ApiSuccessResponse<Document[]>>(
      API_ENDPOINTS.ADMIN.GET_HOTEL_DOCUMENTS(hotelId),
    );
    return response.data;
  },
  /** Production signed URL for admin document review preview. */
  getAdminDocumentDownloadUrl: async (
    documentId: string | number,
  ): Promise<DocumentDownloadUrlData> => {
    const response = await apiClient.get<
      ApiSuccessResponse<DocumentDownloadUrlData>
    >(API_ENDPOINTS.ADMIN.GET_DOCUMENT_DOWNLOAD_URL(documentId));
    return response.data;
  },
  approveDocument: async (
    docId: string | number,
    remarks: string,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      API_ENDPOINTS.ADMIN.APPROVE_DOCUMENT(docId),
      { remarks },
    );
    return response.data;
  },
  rejectDocument: async (
    docId: string | number,
    remarks: string,
  ): Promise<null> => {
    const response = await apiClient.put<ApiSuccessResponse<null>>(
      `${API_ENDPOINTS.ADMIN.REJECT_DOCUMENT(docId)}?remarks=${encodeURIComponent(remarks)}`,
    );
    return response.data;
  },

  // Agent onboarding – list/detail/create/update (TRAVEL_AGENT_ONBOARDING.*)
  getTravelAgentOnboardingList: async (
    params?: TravelAgentOnboardingListParams,
  ): Promise<TravelAgentOnboardingListResponse> => {
    const page = params?.page ?? 0;
    const size = params?.size ?? 20;
    const query: Record<string, string | number> = { page, size };
    const trim = (value?: string) => value?.trim() || undefined;
    const status = trim(params?.status);
    const email = trim(params?.email);
    const name = trim(params?.name);
    const agencyName = trim(params?.agencyName);
    const agencyTier = trim(params?.agencyTier);
    const createdAt = trim(params?.createdAt);
    const createdAtFrom = trim(params?.createdAtFrom);
    const createdAtTo = trim(params?.createdAtTo);
    if (status) query.status = status;
    if (email) query.email = email;
    if (name) query.name = name;
    if (agencyName) query.agencyName = agencyName;
    if (agencyTier) query.agencyTier = agencyTier;
    if (createdAt) {
      query.createdAt = createdAt;
    } else {
      if (createdAtFrom) query.createdAtFrom = createdAtFrom;
      if (createdAtTo) query.createdAtTo = createdAtTo;
    }
    const response = await apiClient.get<
      ApiSuccessResponse<TravelAgentOnboardingListResponse>
    >(API_ENDPOINTS.TRAVEL_AGENT_ONBOARDING.ROOT, { params: query });
    return response.data;
  },
  exportTravelAgentOnboarding: async (options: {
    params?: Omit<TravelAgentOnboardingListParams, "page" | "size">;
    format?: ReportExportFormat;
    defaultFileName?: string;
    onStatus?: (status: ExportJobStatus) => void;
  }): Promise<void> => {
    const format = options.format ?? "EXCEL";
    const search = new URLSearchParams();
    search.set("format", format);
    const trim = (value?: string) => value?.trim() || undefined;
    const params = options.params;
    const entries: Array<[string, string | undefined]> = [
      ["status", trim(params?.status)],
      ["email", trim(params?.email)],
      ["name", trim(params?.name)],
      ["agencyName", trim(params?.agencyName)],
      ["agencyTier", trim(params?.agencyTier)],
      ["createdAt", trim(params?.createdAt)],
      ["createdAtFrom", trim(params?.createdAtFrom)],
      ["createdAtTo", trim(params?.createdAtTo)],
    ];
    for (const [key, value] of entries) {
      if (value) search.set(key, value);
    }

    await runReportExportJob({
      startUrl: `${API_ENDPOINTS.TRAVEL_AGENT_ONBOARDING.EXPORT}?${search.toString()}`,
      statusUrl: API_ENDPOINTS.TRAVEL_AGENT_ONBOARDING.EXPORT_JOB,
      downloadUrl: API_ENDPOINTS.TRAVEL_AGENT_ONBOARDING.EXPORT_DOWNLOAD,
      defaultFileName: options.defaultFileName ?? "travel-agent-onboarding",
      format,
      onStatus: options.onStatus,
    });
  },
  createTravelAgentOnboarding: async (
    data: TravelAgentOnboardingCreatePayload,
  ): Promise<void> => {
    await apiClient.post<ApiSuccessResponse<unknown>>(
      API_ENDPOINTS.TRAVEL_AGENT_ONBOARDING.ROOT,
      data,
    );
  },
  updateTravelAgentOnboarding: async (
    id: string | number,
    data: TravelAgentOnboardingCreatePayload,
  ): Promise<void> => {
    await apiClient.put<ApiSuccessResponse<unknown>>(
      API_ENDPOINTS.TRAVEL_AGENT_ONBOARDING.BY_ID(id),
      data,
    );
  },
  getTravelAgentOnboardingById: async (
    id: string | number,
  ): Promise<TravelAgentOnboardingItem> => {
    const response = await apiClient.get<
      ApiSuccessResponse<TravelAgentOnboardingItem>
    >(API_ENDPOINTS.TRAVEL_AGENT_ONBOARDING.BY_ID(id));
    return response.data;
  },
  approveTravelAgentOnboarding: async (
    id: string | number,
    data: ApproveTravelAgentOnboardingRequest,
  ): Promise<void> => {
    await apiClient.post(
      API_ENDPOINTS.ADMIN.TRAVEL_AGENT_ONBOARDING_APPROVE(id),
      data,
    );
  },
  rejectTravelAgentOnboarding: async (
    id: string | number,
    data: RejectTravelAgentOnboardingRequest,
  ): Promise<void> => {
    await apiClient.post(
      API_ENDPOINTS.ADMIN.TRAVEL_AGENT_ONBOARDING_REJECT(id),
      data,
    );
  },
  updateTravelAgentAgencyTier: async (
    id: string | number,
    data: UpdateAgencyTierPayload,
  ): Promise<void> => {
    await apiClient.patch(
      API_ENDPOINTS.TRAVEL_AGENT_ONBOARDING.AGENCY_TIER(id),
      data,
    );
  },
};
