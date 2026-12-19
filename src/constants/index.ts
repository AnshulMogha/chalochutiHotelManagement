// App-wide constants
export const APP_NAME = "Hotel Onboard";

/**
 * Sibling portal origins (staging: same-host path prefixes; production: subdomains).
 * Override via VITE_PACKAGE_PORTAL_URL / VITE_TRANSPORT_PORTAL_URL.
 */
function siblingPortalUrl(
  envBase: string | undefined,
  fallbackBase: string,
  ...segments: string[]
): string {
  const root = String(envBase || fallbackBase)
    .trim()
    .replace(/\/+$/, "");
  const path = segments
    .map((part) => String(part || "").replace(/^\/+|\/+$/g, ""))
    .filter(Boolean)
    .join("/");
  return path ? `${root}/${path}` : `${root}/`;
}

const PACKAGE_PORTAL_BASE =
  import.meta.env.VITE_PACKAGE_PORTAL_URL || "/packageManagement";
const TRANSPORT_PORTAL_BASE =
  import.meta.env.VITE_TRANSPORT_PORTAL_URL || "/transferManagement";

export const ROUTES = {
  PROPERTIES: {
    LIST: "/",
    MY_PROPERTY: "/my-property",
    DETAIL: (id: string) => `/properties/${id}`,
    CREATE: "/properties/hotel/basic_info",
    EDIT: (id: string) => `/properties/hotel/basic_info?draftId=${id}`,
  },
  // Keep HOTELS for backward compatibility with API endpoints
  HOTELS: {
    LIST: "/",
    DETAIL: (id: string) => `/hotels/${id}`,
    CREATE: "/hotels/create",
    EDIT: (id: string) => `/hotels/${id}/edit`,
  },
  QC: {
    DASHBOARD: "/qc/dashboard",
  },
  /** Sales manager: agent onboarding (list, create, edit resubmit). */
  AGENTS: {
    LIST: "/agents",
    CREATE: "/agents/create",
    EDIT: (onboardingId: string | number) => `/agents/${onboardingId}/edit`,
  },
  ADMIN: {
    DASHBOARD: "/admin/dashboard",
    HOTEL_REVIEW: "/admin/hotels/review",
    HOTEL_REVIEW_DETAIL: (hotelId: string) => `/admin/hotels/review/${hotelId}`,
    USERS: "/admin/users",
    USER_CREATE: "/admin/users/create",
    USER_EDIT: (userId: string | number) => `/admin/users/${userId}/edit`,
    USER_DETAIL: (userId: string | number) => `/admin/users/${userId}`,
    USER_MANAGE_HOTELS: (userId: string | number) =>
      `/admin/users/${userId}/hotels`,
    COMMISSION_AND_TAX: "/admin/commission-tax",
    DOCUMENT_REVIEW: "/admin/document-review",
    TRAVEL_PARTNERS: "/admin/travel-partners",
    TRAVEL_PARTNER_DETAIL: (partnerId: string | number) =>
      `/admin/travel-partners/${partnerId}`,
    TRANSPORT: siblingPortalUrl(TRANSPORT_PORTAL_BASE, "/transferManagement"),
    TRANSPORT_NET_EARNINGS: siblingPortalUrl(
      TRANSPORT_PORTAL_BASE,
      "/transferManagement",
      "reports/net-earnings",
    ),
    TRANSPORT_BOOKING_MIS: siblingPortalUrl(
      TRANSPORT_PORTAL_BASE,
      "/transferManagement",
      "reports/booking-mis",
    ),
    PACKAGES: siblingPortalUrl(PACKAGE_PORTAL_BASE, "/packageManagement"),
    PACKAGE_BOOKING_FINANCIAL_MIS: siblingPortalUrl(
      PACKAGE_PORTAL_BASE,
      "/packageManagement",
      "reports/package-booking-financial-mis",
    ),
    PACKAGE_TAX_INVOICE_MIS: siblingPortalUrl(
      PACKAGE_PORTAL_BASE,
      "/packageManagement",
      "reports/package-tax-invoice-mis",
    ),
  },
  PROPERTY_INFO: {
    LIST: "/property/information",
    BASIC_INFO: "/property/information/basic-info",
    ROOMS_RATEPLANS: "/property/information/rooms-rateplans",
    PHOTOS_VIDEOS: "/property/information/photos-videos",
    AMENITIES_RESTAURANTS: "/property/information/amenities-restaurants",
    POLICY_RULES: "/property/information/policy-rules",
    INCLUSIONS: "/property/information/inclusions",
    FINANCE: "/property/information/finance",
    DOCUMENT: "/property/information/document",
  },
  ROOM_INVENTORY: {
    LIST: "/inventory/room-types",
    BULK_UPDATE: "/inventory/bulk-update",
    RESTRICTIONS: "/inventory/restrictions",
  },
  RATE_INVENTORY: {
    LIST: "/inventory/rate-plans",
    MISSING_RATES: "/rates/missing",
  },
  /** Single day derived rate form (hotel-scoped path). */
  HOTEL_RATES_ADD_SINGLE_DERIVED: "/hotel/rates/add-single-derived",
  BOOKINGS: {
    LIST: "/bookings",
    DETAIL: (id: string) => `/bookings/${id}`,
  },
  HELPDESK: {
    LOOKUP: "/helpdesk/orders",
    DETAIL: (bookingRef: string) =>
      `/helpdesk/orders/${encodeURIComponent(bookingRef)}`,
    ITINERARY: (bookingRef: string) =>
      `/helpdesk/orders/${encodeURIComponent(bookingRef)}/itinerary`,
    TICKETS: "/helpdesk/tickets",
    TICKET_CREATE: "/helpdesk/tickets/new",
    TICKET_DETAIL: (ticketId: string | number) =>
      `/helpdesk/tickets/${ticketId}`,
  },
  SETTLEMENT: {
    DASHBOARD: "/finance/settlements/dashboard",
    WORKBENCH: "/finance/settlements/workbench",
    PREVIEW: "/finance/settlements/preview",
    PENDING: "/finance/settlements/pending",
    APPROVED: "/finance/settlements/approved",
    REJECTED: "/finance/settlements/rejected",
    MIS: "/finance/settlements/mis",
    DETAIL: (settlementNo: string) =>
      `/finance/settlements/${encodeURIComponent(settlementNo)}`,
  },
  FINANCE: {
    /** Monthly hotel commission: validate, approve, invoice and issue in bulk. */
    MONTHLY_COMMISSION_PROCESSING: "/finance/monthly-commission-processing",
    /** Travel agent commission invoice review for finance. */
    AGENT_COMMISSION_INVOICES: "/finance/agent-commission-invoices",
  },
  REPORTS: {
    LIST: "/reports",
    BOOKING_SUMMARY: "/reports/booking-summary",
    PROMOTIONS: "/reports/promotions",
    PERFORMANCE: "/analytics",
    RATE_HEALTH: "/reports/rate-health",
    INVENTORY_ALLOCATION: "/reports/inventory-allocation",
    NET_EARNINGS: "/reports/net-earnings",
    HOTEL_PAYOUTS: "/reports/hotel-payouts",
    TRANSPORT_PAYOUTS: "/reports/transport-payouts",
    HOTEL_BD_DASHBOARD: "/reports/hotel-bd-dashboard",
    HOTEL_BD_PIPELINE: "/reports/hotel-bd-pipeline",
    SALES_MANAGER_DASHBOARD: "/reports/sales-manager-dashboard",
    SALES_MANAGER_AGENTS: "/reports/sales-manager-agents",
    HOTEL_BOOKING_FINANCIAL_MIS: "/reports/hotel-booking-financial-mis",
    PACKAGE_BOOKING_FINANCIAL_MIS: "/reports/package-booking-financial-mis",
    PACKAGE_TAX_INVOICE_MIS: "/reports/package-tax-invoice-mis",
    HOTEL_BOOKING_FINANCIAL_MIS_DETAIL: (bookingId: string | number) =>
      `/reports/hotel-booking-financial-mis/${bookingId}`,
    REVENUE_DASHBOARD: "/reports/revenue-dashboard",
    VENDOR_BENEFICIARIES: "/reports/vendor-beneficiaries",
    VENDOR_BENEFICIARY_FILE_HISTORY:
      "/reports/vendor-beneficiaries/file-history",
    VENDOR_BENEFICIARY_BATCH_DETAIL: (batchId: number | string) =>
      `/reports/vendor-beneficiaries/file-history/${batchId}`,
    VENDOR_BENEFICIARY_SBI_IMPORT:
      "/reports/vendor-beneficiaries/bank-import",
    /** @deprecated old path; kept for redirects */
    VENDOR_BENEFICIARY_SBI_IMPORT_LEGACY:
      "/reports/vendor-beneficiaries/sbi-import",
    VENDOR_BANK_VERIFICATION: "/reports/vendor-bank-verification",
    VENDOR_BANK_VERIFICATION_DETAIL: (beneficiaryId: string | number) =>
      `/reports/vendor-bank-verification/${encodeURIComponent(String(beneficiaryId))}`,
    HOTEL_GST_CHANGE: "/reports/hotel-gst-change",
    HOTEL_GST_CHANGE_DETAIL: (id: string | number) =>
      `/reports/hotel-gst-change/${encodeURIComponent(String(id))}`,
    HOTEL_COMMISSION: "/reports/hotel-commission",
    HOTEL_TCS_TDS: "/reports/hotel-tcs-tds",
    /** Consolidated hotel commission + TCS/TDS financial reports */
    HOTEL_FINANCIAL_REPORTS: "/reports/hotel-financial",
  },
  RATINGS_REVIEWS: {
    LIST: "/ratings-reviews",
    MIS: "/ratings-reviews/mis",
    DETAIL: (reviewId: string) =>
      `/ratings-reviews/${encodeURIComponent(reviewId)}`,
  },
  HOTEL_REVIEWS: {
    LIST: "/hotel-reviews",
  },
  ANALYTICS: {
    DASHBOARD: "/analytics",
  },
  MORE: {
    LIST: "/more",
  },
  USER: {
    PROFILE: "/profile",
  },
  TEAM: {
    LIST: "/team",
    USER_MANAGE_HOTELS: (userId: string | number) =>
      `/team/users/${userId}/hotels`,
  },
  PROMOTIONS: {
    LIST: "/promotions",
    CREATE: "/promotions/create",
    MY_PROMOTIONS: "/promotions/my-promotions",
  },
} as const;

export const API_ENDPOINTS = {
  AUTH: {
    GET_ACCESS_TOKEN: "/auth/refreshToken",
    LOGIN: "/auth/login",
    CHANGE_PASSWORD: "/auth/change-password",
    FORGOT_PASSWORD: "/auth/forgot-password",
    VERIFY_RESET_OTP: "/auth/verify-reset-otp",
    RESEND_PASSWORD_RESET_OTP: "/auth/resend-password-reset-otp",
    RESET_PASSWORD: "/auth/reset-password",
    LOGIN_WITH_EMAIL: "/auth/login/email",
    VERIFY_OTP: "auth/login/email/verify-otp",
    RESEND_OTP: "/auth/login/otp/resend",
    VERIFY_OTP_ADMIN: "/auth/verify-otp",
    RESEND_OTP_ADMIN: "/auth/resend-otp",
    REGISTER: "/auth/register",
    LOGOUT: "/auth/logout",
    ME: "/auth/me",
  },
  /**
   * Agent onboarding (sales pipeline): list + create share ROOT; detail + update use BY_ID.
   * Paths are relative to API base (e.g. /api/v1/…).
   */
  TRAVEL_AGENT_ONBOARDING: {
    /** GET list, POST create */
    ROOT: "travel-agent/onboarding",
    EXPORT: "travel-agent/onboarding/export",
    EXPORT_JOB: (jobId: string) => `travel-agent/onboarding/export/${jobId}`,
    EXPORT_DOWNLOAD: (jobId: string) =>
      `travel-agent/onboarding/export/${jobId}/download`,
    /** GET one, PUT full payload (e.g. resubmit after reject) */
    BY_ID: (id: string | number) => `travel-agent/onboarding/${id}`,
    /** PATCH agency tier for approved agents */
    AGENCY_TIER: (id: string | number) =>
      `travel-agent/onboarding/${id}/agency-tier`,
  },
  ADMIN: {
    GET_HOTELS_FOR_REVIEW: "/admin/hotels/review",
    GET_APPROVED_HOTELS: "/admin/hotels/review/approved",
    GET_REJECTED_HOTELS: "/admin/hotels/review/rejected",
    GET_ALL_HOTELS_FOR_REVIEW: "/admin/hotels/review/all",
    GET_QC_PENDING_HOTELS: "/admin/hotels/review/qc/pending",
    GET_QC_APPROVED_HOTELS: "/admin/hotels/review/qc/approved",
    GET_QC_REJECTED_HOTELS: "/admin/hotels/review/qc/rejected",
    GET_QC_ALL_HOTELS: "/admin/hotels/review/qc/all",
    GET_ZONAL_PENDING_HOTELS: "/admin/hotels/review/zonal/pending",
    GET_ZONAL_APPROVED_HOTELS: "/admin/hotels/review/zonal/approved",
    GET_ZONAL_REJECTED_HOTELS: "/admin/hotels/review/zonal/rejected",
    GET_ZONAL_ALL_HOTELS: "/admin/hotels/review/zonal/all",
    APPROVE_HOTEL: (hotelId: string) => `/admin/hotels/${hotelId}/approve`,
    REJECT_HOTEL: (hotelId: string) => `/admin/hotels/${hotelId}/reject`,
    QC_APPROVE_HOTEL: (hotelId: string) =>
      `/admin/hotels/review/${hotelId}/qc-approve`,
    QC_REJECT_HOTEL: (hotelId: string) =>
      `/admin/hotels/review/${hotelId}/qc-reject`,
    ZONAL_APPROVE_HOTEL: (hotelId: string) =>
      `/admin/hotels/review/${hotelId}/zonal-approve`,
    ZONAL_REJECT_HOTEL: (hotelId: string) =>
      `/admin/hotels/review/${hotelId}/zonal-reject`,
    GET_HOTEL_BASIC_INFO: (hotelId: string) =>
      `/admin/hotel/${hotelId}/basic-info`,
    UPDATE_HOTEL_PROFILE: (hotelId: string) =>
      `/admin/hotel/${hotelId}/profile`,
    UPDATE_HOTEL_STATUS: (hotelId: string) => `/admin/hotel/${hotelId}/status`,
    GET_HOTEL_CONTACT: (hotelId: string) => `/admin/hotel/${hotelId}/contact`,
    UPDATE_HOTEL_CONTACT: (hotelId: string) =>
      `/admin/hotel/${hotelId}/contact`,
    GET_HOTEL_LOCATION: (hotelId: string) => `/admin/hotel/${hotelId}/location`,
    UPDATE_HOTEL_LOCATION: (hotelId: string) =>
      `/admin/hotel/${hotelId}/location`,
    GET_HOTEL_ADDRESS: (hotelId: string) => `/admin/hotel/${hotelId}/address`,
    UPDATE_HOTEL_ADDRESS: (hotelId: string) =>
      `/admin/hotel/${hotelId}/address`,
    RESEND_OWNER_CREDENTIALS: (userId: string | number) =>
      `/admin/hotels/owners/${userId}/credentials/resend`,
    GET_USERS: "/admin/users",
    GET_USER_BY_ID: (userId: string | number) => `/admin/users/${userId}`,
    CREATE_USER: "/admin/users",
    UPDATE_USER: (userId: string | number) => `/admin/users/${userId}`,
    USERS_EXPORT: "/admin/users/export",
    USERS_EXPORT_JOB: (jobId: string) => `/admin/users/export/${jobId}`,
    USERS_EXPORT_DOWNLOAD: (jobId: string) =>
      `/admin/users/export/${jobId}/download`,
    GET_STATES: "/masters/states",
    GET_CITIES: "/masters/cities",
    // Commission APIs
    CREATE_COMMISSION: "/admin/commission",
    GET_COMMISSIONS: "/admin/commission/list",
    GET_ACTIVE_COMMISSIONS: "/admin/commission/active",
    GET_COMMISSION_BY_ID: (id: string | number) => `/admin/commission/${id}`,
    // Agent incentive (agency commission) APIs
    CREATE_AGENT_INCENTIVE: "/admin/finance/agent-incentives",
    GET_AGENT_INCENTIVES: "/admin/finance/agent-incentives",
    GET_ACTIVE_AGENT_INCENTIVES: "/admin/finance/agent-incentives/active",
    GET_AGENT_INCENTIVE_BY_ID: (id: string | number) =>
      `/admin/finance/agent-incentives/${id}`,
    // Tax APIs
    CREATE_TAX: "/admin/tax",
    GET_TAXES: "/admin/tax/list",
    GET_ACTIVE_TAXES: "/admin/tax/active",
    GET_TAX_BY_ID: (id: string | number) => `/admin/tax/${id}`,
    // Service Fee APIs
    CREATE_SERVICE_FEE: "/admin/service-fee",
    GET_SERVICE_FEES: "/admin/service-fee/list",
    GET_SERVICE_FEE_BY_ID: (id: string | number) => `/admin/service-fee/${id}`,
    // Document Review APIs
    GET_PENDING_DOCUMENTS: "/admin/hotel/finance/documents/pending",
    GET_HOTEL_DOCUMENTS: (hotelId: string) =>
      `/admin/hotel/finance/${hotelId}/documents`,
    APPROVE_DOCUMENT: (docId: string | number) =>
      `/admin/hotel/finance/documents/${docId}/approve`,
    REJECT_DOCUMENT: (docId: string | number) =>
      `/admin/hotel/finance/documents/${docId}/reject`,
    /** Production: signed S3 URL for admin document preview. */
    GET_DOCUMENT_DOWNLOAD_URL: (docId: string | number) =>
      `/admin/documents/${docId}/download-url`,
    // Admin-only agent onboarding review (separate from GET/POST/PUT on TRAVEL_AGENT_ONBOARDING.*)
    TRAVEL_AGENT_ONBOARDING_APPROVE: (id: string | number) =>
      `admin/travel-agent/onboarding/${id}/approve`,
    TRAVEL_AGENT_ONBOARDING_REJECT: (id: string | number) =>
      `admin/travel-agent/onboarding/${id}/reject`,
  },
  PRICING: {
    GET_QUOTE: "/pricing/quote",
  },
  HOTELS: {
    MEDIA_ONBOARDING: (hotelId: string) =>
      `/onboarding/hotels/${hotelId}/media`,
    DEATTACH_MEDIA: (mediaId: number, entityType: string, entityId: string) =>
      `/media/${mediaId}/detach?entityType=${entityType}&entityId=${entityId}`,
    ASSIGN_MEDIA: (mediaId: number) => `/media/${mediaId}/attach`,
    GET_MEDIA: (entityId: string) => `/media/${entityId}`,
    UPLOAD_MEDIA: "/media/upload",
    UPLOAD_HOTEL_MEDIA_ONBOARDING: (hotelId: string) =>
      `/media/hotel/${hotelId}/upload`,
    ASSIGN_MEDIA_TAG: (mediaId: string) => `/media/${mediaId}/tags`,
    GET_ALL_HOTELS: "/onboarding/hotels",
    EXPORT_HOTELS: "/onboarding/hotels/export",
    EXPORT_HOTELS_JOB: (jobId: string) =>
      `/onboarding/hotels/export/${jobId}`,
    EXPORT_HOTELS_DOWNLOAD: (jobId: string) =>
      `/onboarding/hotels/export/${jobId}/download`,
    GET_LOCATION_DETAILS: (hotelId: string) =>
      `/onboarding/hotels/${hotelId}/location`,
    GET_ROOM_DETAILS: (hotelId: string, roomKey: string) =>
      `/onboarding/hotels/${hotelId}/rooms/${roomKey}`,
    GENERATE_DRAFT_HOTEL: "/onboarding/hotels/draft",
    GET_ALL_BASIC_INFO: (hotelId: string) =>
      `/onboarding/hotels/${hotelId}/basic-info`,
    GET_ONBOARDING_STATUS: (hotelId: string) =>
      `/onboarding/hotels/${hotelId}/onboarding-status`,
    SUBMIT_BASIC_INFO: (hotelId: string) =>
      `/onboarding/hotels/${hotelId}/basic-info`,
    SUBMIT_LOCATION_INFO: (hotelId: string) =>
      `/onboarding/hotels/${hotelId}/location`,
    GET_AVAILABLE_HOTEL_AMENITIES: "/masters/amenities?appliesTo=HOTEL",
    GET_SELECTED_HOTEL_AMENITIES: (hotelId: string) =>
      `/onboarding/hotels/${hotelId}/amenities`,
    SUBMIT_AMENITIES_INFO: (hotelId: string) =>
      `/onboarding/hotels/${hotelId}/amenities`,
    SUBMIT_ROOM_DETAILS: (hotelId: string) =>
      `/onboarding/hotels/${hotelId}/rooms`,
    GET_AVAILABLE_ROOM_AMENITIES: "/masters/amenities?appliesTo=ROOM",
    SUBMIT_POLICIES: (hotelId: string) =>
      `/onboarding/hotels/${hotelId}/policies`,
    SUBMIT_FINANCE_AND_LEGAL: (hotelId: string) =>
      `/onboarding/hotels/${hotelId}/finance`,
    GET_FINANCE_AND_LEGAL: (hotelId: string) =>
      `/onboarding/hotels/${hotelId}/finance`,
    GET_ONBOARDING_DOCUMENTS: (hotelId: string) =>
      `/onboarding/hotels/${hotelId}/documents`,
    UPLOAD_ONBOARDING_DOCUMENT: (hotelId: string) =>
      `/onboarding/hotels/${hotelId}/documents/upload`,
    UPDATE_ONBOARDING_DOCUMENT: (
      hotelId: string,
      documentId: string | number,
    ) => `/onboarding/hotels/${hotelId}/documents/${documentId}`,
    GET_ONBOARDING_DOCUMENT_DOWNLOAD_URL: (
      hotelId: string,
      documentId: string | number,
    ) => `/onboarding/hotels/${hotelId}/documents/${documentId}/download-url`,
    GET_ALL_ROOMS: (hotelId: string) => `onboarding/hotels/${hotelId}/rooms`,
  },

  MASTERS: {
    INCLUSIONS: "/masters/inclusions",
    INCLUSION_DETAIL: (inclusionCode: string) =>
      `/masters/inclusions/${encodeURIComponent(inclusionCode)}`,
    INCLUSION_CONFIGURATION_SCHEMA: (inclusionCode: string) =>
      `/masters/inclusions/${encodeURIComponent(inclusionCode)}/configuration-schema`,
  },

  USER: {
    GET_USER: "/users/me/profile",
    UPDATE_PROFILE: "/users/me/profile",
    UPDATE_PICTURE: "/users/me/picture",
  },
  HOTEL_ADMIN: {
    GET_HOTEL_BASIC_INFO: (hotelId: string) => `/hotel/${hotelId}/basic-info`,
    UPDATE_HOTEL_PROFILE: (hotelId: string) => `/hotel/${hotelId}/profile`,
    GET_HOTEL_CONTACT: (hotelId: string) => `/hotel/${hotelId}/contact`,
    UPDATE_HOTEL_CONTACT: (hotelId: string) => `/hotel/${hotelId}/contact`,
    GET_HOTEL_LOCATION: (hotelId: string) => `/hotel/${hotelId}/location`,
    GET_HOTEL_ADDRESS: (hotelId: string) => `/hotel/${hotelId}/address`,
    GET_HOTEL_ROOMS: (hotelId: string) => `/hotel/${hotelId}/rooms`,
    CREATE_OR_UPDATE_ROOM: (hotelId: string) => `/hotel/${hotelId}/rooms`,
    GET_ROOM_DETAILS: (hotelId: string, roomId: string) =>
      `/hotel/${hotelId}/rooms/${roomId}`,
    UPDATE_ROOM_ACTIVE_STATUS: (hotelId: string, roomId: string) =>
      `/hotel/${hotelId}/rooms/${roomId}/active-status`,
    GET_ROOM_RATE_PLANS: (hotelId: string, roomId: string) =>
      `/hotel/${hotelId}/rooms/${roomId}/rate-plans`,
    CREATE_HOTEL_INCLUSION: (hotelId: string) => `/hotel/${hotelId}/inclusions`,
    CREATE_ROOM_RATE_PLAN_INCLUSION: (
      hotelId: string,
      roomKey: string,
      ratePlanId: string | number,
    ) =>
      `/hotel/${hotelId}/rooms/${encodeURIComponent(roomKey)}/rate-plans/${ratePlanId}/inclusions`,
    LIST_ROOM_RATE_PLAN_INCLUSIONS: (
      hotelId: string,
      roomKey: string,
      ratePlanId: string | number,
    ) =>
      `/hotel/${hotelId}/rooms/${encodeURIComponent(roomKey)}/rate-plans/${ratePlanId}/inclusions`,
    UPDATE_ROOM_RATE_PLAN_INCLUSION: (
      hotelId: string,
      roomKey: string,
      ratePlanId: string | number,
      inclusionId: string | number,
    ) =>
      `/hotel/${hotelId}/rooms/${encodeURIComponent(roomKey)}/rate-plans/${ratePlanId}/inclusions/${inclusionId}`,
    UPDATE_ROOM_RATE_PLAN_INCLUSION_ACTIVE_STATUS: (
      hotelId: string,
      roomKey: string,
      ratePlanId: string | number,
      inclusionId: string | number,
    ) =>
      `/hotel/${hotelId}/rooms/${encodeURIComponent(roomKey)}/rate-plans/${ratePlanId}/inclusions/${inclusionId}/active-status`,
    GET_RATE_PLAN_EDIT: (hotelId: string, roomId: string, ratePlanId: number) =>
      `/hotel/${hotelId}/rooms/${roomId}/rate-plans/${ratePlanId}/edit`,
    CREATE_RATE_PLAN: (hotelId: string, roomId: string) =>
      `/hotel/${hotelId}/rooms/${roomId}/rate-plans`,
    UPDATE_RATE_PLAN: (hotelId: string, roomId: string, ratePlanId: number) =>
      `/hotel/${hotelId}/rooms/${roomId}/rate-plans/${ratePlanId}`,
    UPDATE_RATE_PLAN_ACTIVE_STATUS: (
      hotelId: string,
      roomId: string,
      ratePlanId: number,
    ) =>
      `/hotel/${hotelId}/rooms/${roomId}/rate-plans/${ratePlanId}/active-status`,
    GET_HOTEL_MEDIA: (hotelId: string) => `/hotel/${hotelId}/media`,
    GET_ROOM_MEDIA: (hotelId: string, roomId: string) =>
      `/hotel/${hotelId}/rooms/${roomId}/media`,
    UPLOAD_HOTEL_MEDIA: (hotelId: string) => `/hotel/${hotelId}/media/upload`,
    UPLOAD_ROOM_MEDIA: (hotelId: string, roomKey: string) =>
      `/hotel/${hotelId}/rooms/${roomKey}/media/upload`,
    ASSIGN_MEDIA_TAG: (hotelId: string, imageId: number) =>
      `/hotel/${hotelId}/media/${imageId}/tag`,
    ASSIGN_MEDIA_TAG_BULK: (hotelId: string) =>
      `/hotel/${hotelId}/media/tag-bulk`,
    ASSIGN_MEDIA_TO_ROOM: (hotelId: string, imageId: number) =>
      `/hotel/${hotelId}/media/${imageId}/assign-room`,
    ASSIGN_MEDIA_TO_HOTEL: (hotelId: string, imageId: number) =>
      `/hotel/${hotelId}/media/${imageId}/assign-hotel`,
    DETACH_MEDIA: (hotelId: string, imageId: number) =>
      `/hotel/${hotelId}/media/${imageId}/detach`,
    REORDER_MEDIA: (hotelId: string) => `/hotel/${hotelId}/media/reorder`,
    SET_MEDIA_COVER: (hotelId: string, mediaId: number) =>
      `/hotel/${hotelId}/media/${mediaId}/cover`,
    GET_HOTEL_FINANCE: (hotelId: string) => `/hotel/${hotelId}/finance`,
    UPDATE_HOTEL_FINANCE: (hotelId: string) => `/hotel/${hotelId}/finance`,
    VERIFY_HOTEL_BANK: (hotelId: string) =>
      `/hotel/${hotelId}/finance/verify-bank`,
    GET_HOTEL_FOOD_SERVICES: (hotelId: string) =>
      `/hotel/${hotelId}/food-services`,
    UPDATE_HOTEL_FOOD_SERVICES: (hotelId: string) =>
      `/hotel/${hotelId}/food-services`,
    GET_HOTEL_AMENITIES: (hotelId: string) => `/hotel/${hotelId}/amenities`,
    UPDATE_HOTEL_AMENITIES: (hotelId: string) => `/hotel/${hotelId}/amenities`,
    GET_ROOM_AMENITIES: (hotelId: string, roomId: string) =>
      `/hotel/${hotelId}/rooms/${roomId}/amenities`,
    UPDATE_ROOM_AMENITIES: (hotelId: string, roomId: string) =>
      `/hotel/${hotelId}/rooms/${roomId}/amenities`,
    HOTEL_POLICIES: (hotelId: string) => `/hotel/${hotelId}/policies`,
    CANCELLATION_POLICIES: (hotelId: string) =>
      `/hotel/${hotelId}/cancellation-policies`,
    CANCELLATION_POLICY_DETAIL: (hotelId: string, policyId: number | string) =>
      `/hotel/${hotelId}/cancellation-policies/${policyId}`,
    CHILD_AGE_POLICY: (hotelId: string) => `/hotel/${hotelId}/child-age-policy`,
    PAYMENT_RULES: (hotelId: string) => `/hotel/${hotelId}/payment-rules`,
    CREATE_PROMOTION: (hotelId: string) => `/hotel/${hotelId}/promotions`,
    GET_PROMOTIONS: (hotelId: string) => `/hotel/${hotelId}/promotions`,
    GET_PROMOTION_EDIT: (hotelId: string, promotionId: string) =>
      `/hotel/${hotelId}/promotions/${promotionId}/edit`,
    UPDATE_PROMOTION_STATUS: (hotelId: string, promotionId: string) =>
      `/hotel/${hotelId}/promotions/${promotionId}/status`,
    GET_DOCUMENTS: (hotelId: string) => `/hotel/${hotelId}/documents`,
    UPLOAD_DOCUMENT: (hotelId: string) => `/hotel/${hotelId}/document/upload`,
    UPDATE_DOCUMENT: (hotelId: string, documentId: string | number) =>
      `/hotel/${hotelId}/document/${documentId}`,
    /** Production: signed S3 URL for hotel/owner document preview. */
    GET_DOCUMENT_DOWNLOAD_URL: (
      hotelId: string,
      documentId: string | number,
    ) => `/hotel/${hotelId}/documents/${documentId}/download-url`,
    GET_TRANSPORT_VENDOR_DOCUMENTS: (vendorId: string | number) =>
      `/admin/transport/vendors/${vendorId}/documents`,
    GET_TEAM_MEMBERS: (hotelId: string) => `/hotel/${hotelId}/users`,
    CREATE_TEAM_MEMBER: (hotelId: string) => `/hotel/${hotelId}/users`,
    ASSIGN_HOTEL_TO_USER: (hotelId: string, userId: string | number) =>
      `/hotel/${hotelId}/users/${userId}`,
    GET_USER_HOTEL_ASSIGNMENTS: (userId: string | number) =>
      `/hotel/users/${userId}/assignments`,
    /** Path id: user-access record or user id (as per backend contract). */
    ASSIGN_PERMISSIONS: (accessIdOrUserId: string | number) =>
      `/user-access/${accessIdOrUserId}/permissions`,
    /** Revokes a single hotel access record (hotel-wise) by its access id. */
    REVOKE_ACCESS: (accessId: string | number) => `/hotel-access/${accessId}`,
  },
  INVENTORY: {
    GET_CALENDAR: (hotelId: string, fromDate: string, toDate: string) =>
      `/hotel/inventory/${hotelId}/calendar?from=${fromDate}&to=${toDate}`,
    UPDATE_SINGLE: "/hotel/inventory/single",
    UPDATE_BULK_ROOMS: "/hotel/inventory/bulk/rooms",
    /** Scope breakdown for View Restriction (HOTEL / ROOM / ROOM_RATE_PLAN per night). */
    GET_RESTRICTIONS_BREAKDOWN: (
      hotelId: string,
      fromDate: string,
      toDate: string,
      roomId?: number,
      ratePlanId?: number,
    ) => {
      const params = new URLSearchParams({ from: fromDate, to: toDate });
      if (roomId != null) params.set("roomId", String(roomId));
      if (ratePlanId != null) params.set("ratePlanId", String(ratePlanId));
      return `/hotel/inventory/${hotelId}/restrictions?${params.toString()}`;
    },
    /** Hotel-level commercial restrictions (backward-compatible). */
    UPDATE_BULK_RESTRICTIONS: (hotelId: string) =>
      `/hotel/inventory/${hotelId}/restrictions/bulk`,
    /** Room-level commercial restrictions. */
    UPDATE_BULK_RESTRICTIONS_ROOM: (hotelId: string, roomId: number) =>
      `/hotel/inventory/${hotelId}/rooms/${roomId}/restrictions/bulk`,
    /** Room + rate-plan commercial restrictions. */
    UPDATE_BULK_RESTRICTIONS_ROOM_RATE_PLAN: (
      hotelId: string,
      roomId: number,
      ratePlanId: number,
    ) =>
      `/hotel/inventory/${hotelId}/rooms/${roomId}/rate-plans/${ratePlanId}/restrictions/bulk`,
    WALKIN_ADD: "/hotel/inventory/walkin/add",
    WALKIN_REMOVE: "/hotel/inventory/walkin/remove",
  },
  REPORTS: {
    BOOKING_LIST: "/reports/booking-list",
    BOOKING_LIST_EXPORT: "/reports/booking-list/export",
    BOOKING_LIST_EXPORT_JOB: (jobId: string) =>
      `/reports/booking-list/export/${jobId}`,
    BOOKING_LIST_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/booking-list/export/${jobId}/download`,
    BOOKING_DETAIL: (id: string) => `/reports/booking-list/${id}`,
    /** Super Admin only — full booking details; path param is list item id (numeric) */
    ADMIN_BOOKING_FULL_DETAILS: (id: string) =>
      `/reports/admin/booking-list/${id}/full-details`,
    BOOKING_VOUCHER: (
      id: string,
      opts?: { audience?: string; documentType?: string },
    ) => {
      const search = new URLSearchParams();
      if (opts?.audience) search.set("audience", opts.audience);
      if (opts?.documentType) search.set("documentType", opts.documentType);
      const query = search.toString();
      return query
        ? `/reports/booking-list/${id}/voucher?${query}`
        : `/reports/booking-list/${id}/voucher`;
    },
    BOOKING_SUMMARY: "/reports/dashboard/booking-summary",
    BOOKING_SUMMARY_EXPORT: "/reports/dashboard/booking-summary/export",
    BOOKING_SUMMARY_EXPORT_JOB: (jobId: string) =>
      `/reports/dashboard/booking-summary/export/${jobId}`,
    BOOKING_SUMMARY_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/dashboard/booking-summary/export/${jobId}/download`,
    PROMOTION_SUMMARY: "/reports/dashboard/booking-summary/promotions",
    PROMOTION_SUMMARY_EXPORT:
      "/reports/dashboard/booking-summary/promotions/export",
    PROMOTION_SUMMARY_EXPORT_JOB: (jobId: string) =>
      `/reports/dashboard/booking-summary/promotions/export/${jobId}`,
    PROMOTION_SUMMARY_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/dashboard/booking-summary/promotions/export/${jobId}/download`,
    PERFORMANCE_OVERVIEW: "/reports/dashboard/performance/overview",
    PERFORMANCE_BREAKDOWNS: "/reports/dashboard/performance/breakdowns",
    PERFORMANCE_COMPETITORS: "/reports/dashboard/performance/competitors",
    PERFORMANCE_COMPETITORS_SEARCH:
      "/reports/dashboard/performance/competitors/search",
    RATE_HEALTH: "/reports/rate-health",
    RATE_HEALTH_EXPORT: "/reports/rate-health/export",
    RATE_HEALTH_EXPORT_JOB: (jobId: string) =>
      `/reports/rate-health/export/${jobId}`,
    RATE_HEALTH_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/rate-health/export/${jobId}/download`,
    INVENTORY_ALLOCATION: "/reports/inventory-allocation",
    INVENTORY_ALLOCATION_EXPORT: "/reports/inventory-allocation/export",
    INVENTORY_ALLOCATION_EXPORT_JOB: (jobId: string) =>
      `/reports/inventory-allocation/export/${jobId}`,
    INVENTORY_ALLOCATION_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/inventory-allocation/export/${jobId}/download`,
    NET_EARNINGS: "/reports/net-earnings",
    NET_EARNINGS_DETAIL: (bookingRef: string) =>
      `/reports/net-earnings/${encodeURIComponent(bookingRef)}`,
    NET_EARNINGS_EXPORT: "/reports/net-earnings/export",
    NET_EARNINGS_EXPORT_JOB: (jobId: string) =>
      `/reports/net-earnings/export/${jobId}`,
    NET_EARNINGS_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/net-earnings/export/${jobId}/download`,
    HOTEL_PAYOUTS: "/reports/hotel-payouts",
    HOTEL_PAYOUTS_DETAIL: (paymentReference: string) =>
      `/reports/hotel-payouts/${encodeURIComponent(paymentReference)}`,
    HOTEL_PAYOUTS_EXPORT: "/reports/hotel-payouts/export",
    HOTEL_PAYOUTS_EXPORT_JOB: (jobId: string) =>
      `/reports/hotel-payouts/export/${jobId}`,
    HOTEL_PAYOUTS_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/hotel-payouts/export/${jobId}/download`,
    TRANSPORT_PAYOUTS: "/reports/transport-payouts",
    TRANSPORT_PAYOUTS_DETAIL: (paymentReference: string) =>
      `/reports/transport-payouts/${encodeURIComponent(paymentReference)}`,
    TRANSPORT_PAYOUTS_EXPORT: "/reports/transport-payouts/export",
    TRANSPORT_PAYOUTS_EXPORT_JOB: (jobId: string) =>
      `/reports/transport-payouts/export/${jobId}`,
    TRANSPORT_PAYOUTS_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/transport-payouts/export/${jobId}/download`,
    HOTEL_BD_DASHBOARD: "/reports/hotel-bd-dashboard",
    HOTEL_BD_USERS: "/reports/hotel-bd-dashboard/bd-users",
    HOTEL_BD_PIPELINE: "/reports/hotel-bd-pipeline",
    HOTEL_BD_PIPELINE_EXPORT: "/reports/hotel-bd-pipeline/export",
    HOTEL_BD_PIPELINE_EXPORT_JOB: (jobId: string) =>
      `/reports/hotel-bd-pipeline/export/${jobId}`,
    HOTEL_BD_PIPELINE_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/hotel-bd-pipeline/export/${jobId}/download`,
    SALES_MANAGER_DASHBOARD: "/reports/sales-manager-dashboard",
    SALES_MANAGER_DASHBOARD_SALES_MANAGERS:
      "/reports/sales-manager-dashboard/sales-managers",
    SALES_MANAGER_DASHBOARD_EXPORT:
      "/reports/sales-manager-dashboard/export",
    SALES_MANAGER_DASHBOARD_EXPORT_JOB: (jobId: string) =>
      `/reports/sales-manager-dashboard/export/${jobId}`,
    SALES_MANAGER_DASHBOARD_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/sales-manager-dashboard/export/${jobId}/download`,
    SALES_MANAGER_AGENTS: "/reports/sales-manager-agents",
    SALES_MANAGER_AGENTS_EXPORT: "/reports/sales-manager-agents/export",
    SALES_MANAGER_AGENTS_EXPORT_JOB: (jobId: string) =>
      `/reports/sales-manager-agents/export/${jobId}`,
    SALES_MANAGER_AGENTS_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/sales-manager-agents/export/${jobId}/download`,
    HOTEL_BOOKING_FINANCIAL_MIS: "/reports/hotel-booking-financial-mis",
    HOTEL_BOOKING_FINANCIAL_MIS_EXPORT:
      "/reports/hotel-booking-financial-mis/export",
    HOTEL_BOOKING_FINANCIAL_MIS_EXPORT_JOB: (jobId: string) =>
      `/reports/hotel-booking-financial-mis/export/${jobId}`,
    HOTEL_BOOKING_FINANCIAL_MIS_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/hotel-booking-financial-mis/export/${jobId}/download`,
    REVENUE_DASHBOARD: "/reports/revenue/chalochutti-dashboard",
    REVENUE_DASHBOARD_EXPORT:
      "/reports/revenue/chalochutti-dashboard/export",
    REVENUE_DASHBOARD_EXPORT_JOB: (jobId: string) =>
      `/reports/revenue/chalochutti-dashboard/export/${jobId}`,
    REVENUE_DASHBOARD_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/revenue/chalochutti-dashboard/export/${jobId}/download`,
    VENDOR_BENEFICIARIES: "/finance/vendor-beneficiaries",
    VENDOR_BENEFICIARIES_EXPORT: "/finance/vendor-beneficiaries/export",
    VENDOR_BENEFICIARIES_EXPORT_JOB: (jobId: string) =>
      `/finance/vendor-beneficiaries/export/${jobId}`,
    VENDOR_BENEFICIARIES_EXPORT_DOWNLOAD: (jobId: string) =>
      `/finance/vendor-beneficiaries/export/${jobId}/download`,
    VENDOR_BANK_CHANGE_REQUESTS: "/finance/vendor-bank-change-requests",
    VENDOR_BANK_CHANGE_EXPORT: "/finance/vendor-bank-change-requests/export",
    VENDOR_BANK_CHANGE_EXPORT_JOB: (jobId: string) =>
      `/finance/vendor-bank-change-requests/export/${jobId}`,
    VENDOR_BANK_CHANGE_EXPORT_DOWNLOAD: (jobId: string) =>
      `/finance/vendor-bank-change-requests/export/${jobId}/download`,
    HOTEL_GST_CHANGE_REQUESTS: "/finance/hotel-gst-change-requests",
    HOTEL_GST_CHANGE_EXPORT: "/finance/hotel-gst-change-requests/export",
    HOTEL_GST_CHANGE_EXPORT_JOB: (jobId: string) =>
      `/finance/hotel-gst-change-requests/export/${jobId}`,
    HOTEL_GST_CHANGE_EXPORT_DOWNLOAD: (jobId: string) =>
      `/finance/hotel-gst-change-requests/export/${jobId}/download`,
    TRANSPORT_GST_CHANGE_REQUESTS: "/finance/transport-gst-change-requests",
    TRANSPORT_GST_CHANGE_EXPORT: "/finance/transport-gst-change-requests/export",
    TRANSPORT_GST_CHANGE_EXPORT_JOB: (jobId: string) =>
      `/finance/transport-gst-change-requests/export/${jobId}`,
    TRANSPORT_GST_CHANGE_EXPORT_DOWNLOAD: (jobId: string) =>
      `/finance/transport-gst-change-requests/export/${jobId}/download`,
    HOTEL_COMMISSION_STATEMENTS: "/finance/hotel-commission-statements",
    HOTEL_COMMISSION_PROCESSING_DASHBOARD:
      "/finance/hotel-commission-processing/dashboard",
    HOTEL_COMMISSION_PROCESSING_STATEMENTS:
      "/finance/hotel-commission-processing/statements",
    HOTEL_COMMISSION_PROCESSING_EXCEPTIONS:
      "/finance/hotel-commission-processing/exceptions",
    HOTEL_COMMISSION_PROCESSING_EXPORT:
      "/finance/hotel-commission-processing/export",
    HOTEL_COMMISSION_PROCESSING_EXPORT_JOB: (jobId: string) =>
      `/finance/hotel-commission-processing/export/${jobId}`,
    HOTEL_COMMISSION_PROCESSING_EXPORT_DOWNLOAD: (jobId: string) =>
      `/finance/hotel-commission-processing/export/${jobId}/download`,
    HOTEL_COMMISSION_PROCESSING_BATCHES:
      "/finance/hotel-commission-processing/batches",
    HOTEL_COMMISSION_PROCESSING_BATCH: (batchId: number | string) =>
      `/finance/hotel-commission-processing/batches/${batchId}`,
    HOTEL_COMMISSION_PROCESSING_BATCH_ITEMS: (batchId: number | string) =>
      `/finance/hotel-commission-processing/batches/${batchId}/items`,
    HOTEL_COMMISSION_PROCESSING_BATCH_RESULTS_CSV: (batchId: number | string) =>
      `/finance/hotel-commission-processing/batches/${batchId}/results.csv`,
    HOTEL_COMMISSION_PROCESSING_BATCH_RETRY: (batchId: number | string) =>
      `/finance/hotel-commission-processing/batches/${batchId}/retry-failed`,
    HOTEL_COMMISSION_INCOME_EXCEL:
      "/finance/hotel-commission-statements/income-excel",
    HOTEL_COMMISSION_TCS_TDS: "/finance/hotel-commission-statements/tcs-tds",
    HOTEL_COMMISSION_TCS_TDS_EXCEL:
      "/finance/hotel-commission-statements/tcs-tds-excel",
    HOTEL_COMMISSION_COMPLETE_FINANCIAL_EXCEL:
      "/finance/hotel-commission-statements/complete-financial-excel",
    VENDOR_BANK_CHANGE_LATEST: "/finance/vendor-bank-change-requests/latest",
    VENDOR_BENEFICIARIES_REBUILD: "/finance/vendor-beneficiaries/rebuild",
    VENDOR_BENEFICIARY_GENERATED_FILE: (beneficiaryId: number | string) =>
      `/finance/vendor-beneficiaries/${beneficiaryId}/generated-file`,
    VENDOR_BENEFICIARY_VENDOR_CORRECTION: (beneficiaryId: number | string) =>
      `/finance/vendor-beneficiaries/${beneficiaryId}/vendor-correction-required`,
    VENDOR_BENEFICIARY_RETRY_SBI: (beneficiaryId: number | string) =>
      `/finance/vendor-beneficiaries/${beneficiaryId}/retry-sbi-registration`,
    VENDOR_BENEFICIARY_BATCHES: "/finance/vendor-beneficiaries/batches",
    VENDOR_BENEFICIARY_BATCH_GENERATE:
      "/finance/vendor-beneficiaries/batches/generate",
    VENDOR_BENEFICIARY_BATCH_DOWNLOAD: (batchId: number | string) =>
      `/finance/vendor-beneficiaries/batches/${batchId}/download`,
    VENDOR_BENEFICIARY_BATCH_SUBMIT: (batchId: number | string) =>
      `/finance/vendor-beneficiaries/batches/${batchId}/submit-to-bank`,
    VENDOR_BENEFICIARY_BATCH_PENDING: (batchId: number | string) =>
      `/finance/vendor-beneficiaries/batches/${batchId}/mark-pending-approval`,
    VENDOR_BENEFICIARY_SBI_IMPORTS:
      "/finance/vendor-beneficiaries/sbi-imports",
    VENDOR_BENEFICIARY_SBI_IMPORT_UPLOAD:
      "/finance/vendor-beneficiaries/sbi-imports/upload",
    VENDOR_BENEFICIARY_SBI_IMPORT_DETAIL: (importId: number | string) =>
      `/finance/vendor-beneficiaries/sbi-imports/${importId}`,
    VENDOR_BENEFICIARY_SBI_IMPORT_CONFIRM: (importId: number | string) =>
      `/finance/vendor-beneficiaries/sbi-imports/${importId}/confirm`,
    VENDOR_BENEFICIARY_SBI_IMPORT_RECORDS: (importId: number | string) =>
      `/finance/vendor-beneficiaries/sbi-imports/${importId}/records`,
    VENDOR_BENEFICIARY_SBI_IMPORT_DOWNLOAD: (importId: number | string) =>
      `/finance/vendor-beneficiaries/sbi-imports/${importId}/download`,
    SETTLEMENT_DASHBOARD: "/reports/settlement-dashboard",
    SETTLEMENT_DASHBOARD_EXPORT: "/reports/settlement-dashboard/export",
    SETTLEMENT_DASHBOARD_EXPORT_JOB: (jobId: string) =>
      `/reports/settlement-dashboard/export/${jobId}`,
    SETTLEMENT_DASHBOARD_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/settlement-dashboard/export/${jobId}/download`,
    SETTLEMENT_DASHBOARD_BOOKINGS: "/reports/settlement-dashboard/bookings",
    SETTLEMENT_DASHBOARD_BOOKINGS_EXPORT:
      "/reports/settlement-dashboard/bookings/export",
    SETTLEMENT_DASHBOARD_BOOKINGS_EXPORT_JOB: (jobId: string) =>
      `/reports/settlement-dashboard/bookings/export/${jobId}`,
    SETTLEMENT_DASHBOARD_BOOKINGS_EXPORT_DOWNLOAD: (jobId: string) =>
      `/reports/settlement-dashboard/bookings/export/${jobId}/download`,
  },
  FINANCE: {
    AGENT_COMMISSION_INVOICES_DASHBOARD:
      "/finance/agent-commission-invoices/dashboard",
    AGENT_COMMISSION_INVOICES_SUMMARY:
      "/finance/agent-commission-invoices/summary",
    AGENT_COMMISSION_INVOICES_DETAIL: (statementId: number | string) =>
      `/finance/agent-commission-invoices/statements/${statementId}`,
    AGENT_COMMISSION_INVOICES_AUDIT: (statementId: number | string) =>
      `/finance/agent-commission-invoices/statements/${statementId}/audit`,
    AGENT_COMMISSION_INVOICES_FINANCE_ACCEPT: (statementId: number | string) =>
      `/finance/agent-commission-invoices/statements/${statementId}/finance/accept`,
    AGENT_COMMISSION_INVOICES_FINANCE_REJECT: (statementId: number | string) =>
      `/finance/agent-commission-invoices/statements/${statementId}/finance/reject`,
    AGENT_COMMISSION_INVOICES_FINANCE_REQUEST_CORRECTION: (
      statementId: number | string,
    ) =>
      `/finance/agent-commission-invoices/statements/${statementId}/finance/request-correction`,
    AGENT_COMMISSION_INVOICES_GST_RECONCILIATION: (statementId: number | string) =>
      `/finance/agent-commission-invoices/statements/${statementId}/gst-reconciliation`,
    AGENT_COMMISSION_INVOICES_DRAFT_PDF: (statementId: number | string) =>
      `/finance/agent-commission-invoices/statements/${statementId}/draft-pdf`,
    AGENT_COMMISSION_INVOICES_ISSUED_PDF: (statementId: number | string) =>
      `/finance/agent-commission-invoices/statements/${statementId}/issued-pdf`,
    AGENT_COMMISSION_STATEMENTS_GENERATE:
      "/finance/agent-commission-statements/generate",
    AGENT_COMMISSION_STATEMENTS_GENERATE_ALL:
      "/finance/agent-commission-statements/generate-all",
    AGENT_COMMISSION_STATEMENTS_GENERATE_ALL_PREVIEW:
      "/finance/agent-commission-statements/generate-all/preview",
    AGENT_COMMISSION_STATEMENTS_SUMMARY:
      "/finance/agent-commission-statements/summary",
    AGENT_COMMISSION_STATEMENTS_AGENCIES:
      "/finance/agent-commission-statements/agencies",
    AGENT_COMMISSION_STATEMENTS_LIST:
      "/finance/agent-commission-statements",
    AGENT_COMMISSION_STATEMENTS_BY_ID: (id: number | string) =>
      `/finance/agent-commission-statements/${id}`,
    AGENT_COMMISSION_STATEMENTS_EXPORT: (id: number | string) =>
      `/finance/agent-commission-statements/${id}/export.xlsx`,
    AGENT_COMMISSION_STATEMENTS_EXPORT_ALL:
      "/finance/agent-commission-statements/export-all.xlsx",
  },
  CUSTOMER: {
    HOTEL_LOOKUP: "/customer/packages/hotel/lookup",
    PACKAGE_LOOKUP: "/customer/packages/lookup",
    PACKAGE_ITINERARY_SUMMARY: (packageBookingId: string | number) =>
      `/customer/packages/bookings/${packageBookingId}/itinerary-summary`,
  },
  HELPDESK: {
    BOOKINGS: "/helpdesk/bookings",
    BOOKING_BY_ID: (bookingRef: string) =>
      `/helpdesk/bookings/${encodeURIComponent(bookingRef)}`,
    BOOKING_VOUCHER: (
      bookingRef: string,
      audience: string,
      documentType: string,
    ) => {
      const search = new URLSearchParams({
        audience,
        documentType,
      });
      return `/helpdesk/bookings/${encodeURIComponent(bookingRef)}/voucher?${search.toString()}`;
    },
    TICKETS: "/helpdesk/tickets",
    TICKETS_EXPORT: "/helpdesk/tickets/export",
    TICKETS_EXPORT_JOB: (jobId: string) =>
      `/helpdesk/tickets/export/${jobId}`,
    TICKETS_EXPORT_DOWNLOAD: (jobId: string) =>
      `/helpdesk/tickets/export/${jobId}/download`,
    TICKET_BY_ID: (ticketId: string | number) =>
      `/helpdesk/tickets/${ticketId}`,
    TICKET_ASSIGN: (ticketId: string | number) =>
      `/helpdesk/tickets/${ticketId}/assign`,
    TICKET_STATUS: (ticketId: string | number) =>
      `/helpdesk/tickets/${ticketId}/status`,
    TICKET_NOTES: (ticketId: string | number) =>
      `/helpdesk/tickets/${ticketId}/notes`,
    TICKET_CLOSE: (ticketId: string | number) =>
      `/helpdesk/tickets/${ticketId}/close`,
    TICKET_REOPEN: (ticketId: string | number) =>
      `/helpdesk/tickets/${ticketId}/reopen`,
    TICKET_REFERENCES: (ticketId: string | number) =>
      `/helpdesk/tickets/${ticketId}/references`,
    DASHBOARD: "/helpdesk/dashboard",
    DASHBOARD_SLA: "/helpdesk/dashboard/sla",
  },
  SETTLEMENT: {
    WORKBENCH: "/admin/settlements/workbench",
    WORKBENCH_EXPORT: "/admin/settlements/workbench/export",
    WORKBENCH_EXPORT_JOB: (jobId: string) =>
      `/admin/settlements/workbench/export/${jobId}`,
    WORKBENCH_EXPORT_DOWNLOAD: (jobId: string) =>
      `/admin/settlements/workbench/export/${jobId}/download`,
    PREVIEW: "/admin/settlements/preview",
    PREVIEW_EXPORT: "/admin/settlements/preview/export",
    PREVIEW_EXPORT_JOB: (jobId: string) =>
      `/admin/settlements/preview/export/${jobId}`,
    PREVIEW_EXPORT_DOWNLOAD: (jobId: string) =>
      `/admin/settlements/preview/export/${jobId}/download`,
    GENERATE: "/admin/settlements",
    PENDING: "/admin/settlements/pending",
    PENDING_EXPORT: "/admin/settlements/pending/export",
    PENDING_EXPORT_JOB: (jobId: string) =>
      `/admin/settlements/pending/export/${jobId}`,
    PENDING_EXPORT_DOWNLOAD: (jobId: string) =>
      `/admin/settlements/pending/export/${jobId}/download`,
    APPROVED: "/admin/settlements/approved",
    APPROVED_EXPORT: "/admin/settlements/approved/export",
    APPROVED_EXPORT_JOB: (jobId: string) =>
      `/admin/settlements/approved/export/${jobId}`,
    APPROVED_EXPORT_DOWNLOAD: (jobId: string) =>
      `/admin/settlements/approved/export/${jobId}/download`,
    REJECTED: "/admin/settlements/rejected",
    REJECTED_EXPORT: "/admin/settlements/rejected/export",
    REJECTED_EXPORT_JOB: (jobId: string) =>
      `/admin/settlements/rejected/export/${jobId}`,
    REJECTED_EXPORT_DOWNLOAD: (jobId: string) =>
      `/admin/settlements/rejected/export/${jobId}/download`,
    MIS: "/admin/reports/settlement-mis",
    MIS_EXPORT: "/admin/reports/settlement-mis/export",
    MIS_EXPORT_JOB: (jobId: string) =>
      `/admin/reports/settlement-mis/export/${jobId}`,
    MIS_EXPORT_DOWNLOAD: (jobId: string) =>
      `/admin/reports/settlement-mis/export/${jobId}/download`,
    BY_ID: (settlementNo: string) =>
      `/admin/settlements/${encodeURIComponent(settlementNo)}`,
    APPROVE: (settlementNo: string) =>
      `/admin/settlements/${encodeURIComponent(settlementNo)}/approve`,
    APPROVE_BULK: "/admin/settlements/approve/bulk",
    REJECT: (settlementNo: string) =>
      `/admin/settlements/${encodeURIComponent(settlementNo)}/reject`,
    RELEASE_PAYMENT: (settlementNo: string) =>
      `/admin/settlements/${encodeURIComponent(settlementNo)}/release-payment`,
    RELEASE_PAYMENT_BULK: "/admin/settlements/release-payment/bulk",
    RETRY_PAYMENT: (settlementNo: string) =>
      `/admin/settlements/${encodeURIComponent(settlementNo)}/retry-payment`,
    STATUS_HISTORY: (settlementNo: string) =>
      `/admin/settlements/${encodeURIComponent(settlementNo)}/status-history`,
  },
  REVIEW_MODERATION: {
    FLAG_QUEUE: "/admin/reviews/moderation/flag-queue",
    FLAG_QUEUE_EXPORT: "/admin/reviews/moderation/flag-queue/export",
    FLAG_QUEUE_EXPORT_JOB: (jobId: string) =>
      `/admin/reviews/moderation/flag-queue/export/${jobId}`,
    FLAG_QUEUE_EXPORT_DOWNLOAD: (jobId: string) =>
      `/admin/reviews/moderation/flag-queue/export/${jobId}/download`,
    MIS: "/admin/reviews/mis",
    MIS_EXPORT: "/admin/reviews/mis/export",
    MIS_EXPORT_JOB: (jobId: string) =>
      `/admin/reviews/mis/export/${jobId}`,
    MIS_EXPORT_DOWNLOAD: (jobId: string) =>
      `/admin/reviews/mis/export/${jobId}/download`,
    AUDIT: (reviewId: string) =>
      `/admin/reviews/moderation/${encodeURIComponent(reviewId)}/audit`,
    APPROVE: (reviewId: string) =>
      `/admin/reviews/moderation/${encodeURIComponent(reviewId)}/approve`,
    REJECT: (reviewId: string) =>
      `/admin/reviews/moderation/${encodeURIComponent(reviewId)}/reject`,
    FLAG: (reviewId: string) =>
      `/admin/reviews/moderation/${encodeURIComponent(reviewId)}/flag`,
    UNFLAG: (reviewId: string) =>
      `/admin/reviews/moderation/${encodeURIComponent(reviewId)}/unflag`,
  },
  HOTEL_REVIEWS: {
    LIST: "/hotel/reviews",
    EXPORT: "/hotel/reviews/export",
    EXPORT_JOB: (jobId: string) => `/hotel/reviews/export/${jobId}`,
    EXPORT_DOWNLOAD: (jobId: string) =>
      `/hotel/reviews/export/${jobId}/download`,
    REPLY: (reviewId: string) =>
      `/hotel/reviews/${encodeURIComponent(reviewId)}/reply`,
    REPORT: (reviewId: string) =>
      `/hotel/reviews/${encodeURIComponent(reviewId)}/report`,
  },
  RATES: {
    GET_CALENDAR: (
      hotelId: string,
      fromDate: string,
      toDate: string,
      customerType: string = "RETAIL",
    ) =>
      `/hotel/${hotelId}/rates/calendar?from=${fromDate}&to=${toDate}&customerType=${customerType}`,
    UPDATE_SINGLE: "/hotel/rates/single",
    UPDATE_SINGLE_DERIVED: "/hotel/rates/single-derived",
    UPDATE_BULK: "/hotel/rates/bulk",
    UPDATE_BULK_DERIVED: "/hotel/rates/bulk-update-derived",
    CREATE_SINGLE_DERIVED: "/hotel/rates/single-derived",
    GET_RATE_PLANS: (hotelId: string) => `/hotel/${hotelId}/rate-plans`,
    LINK_RATE_PLANS: "/hotel/rate-plan/link",
    GET_RATE_PLAN_LINKS_BY_MASTER: (
      masterRatePlanId: number,
      customerType?: string,
    ) => {
      const params = new URLSearchParams({
        masterRatePlanId: String(masterRatePlanId),
      });
      if (customerType) params.set("customerType", customerType);
      return `/hotel/rate-plan/link?${params.toString()}`;
    },
    UPDATE_RATE_PLAN_LINK: (linkId: number) =>
      `/hotel/rate-plan/link/${linkId}`,
    MISSING_RATES: "/hotel/missing-rates",
  },
} as const;

// Export role and status constants
export * from "./roles";
export * from "./status";
