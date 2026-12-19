import { createBrowserRouter, Navigate, type RouteObject } from "react-router";
import { lazy, type ComponentType } from "react";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { PublicRoute } from "./auth/PublicRoute";
import { BasicInfoStep } from "@/features/properties/components/steps/BasicInfoStep";
import {
  AmenitiesStep,
  DocumentsStep,
  FinanceAndLegalStep,
  LocationStep,
  PhotosAndVideosStep,
  PoliciesStep,
  RoomsPage,
} from "@/features/properties/components/steps";
import Layout from "@/features/inventory/Layout";
import RouteErrorPage from "@/features/common/pages/RouteErrorPage";

function lazyWithChunkRetry<
  TModule extends { default: ComponentType<unknown> },
>(importer: () => Promise<TModule>) {
  return lazy(async () => {
    try {
      return await importer();
    } catch (error) {
      const err = error as Error;
      const shouldRetry =
        typeof window !== "undefined" &&
        /Failed to fetch dynamically imported module|Importing a module script failed/i.test(
          err?.message || "",
        );
      const retryKey = "chunk-reload-attempted";
      if (shouldRetry && !sessionStorage.getItem(retryKey)) {
        sessionStorage.setItem(retryKey, "1");
        window.location.reload();
      }
      throw error;
    }
  });
}

// Lazy load layouts
const MainLayout = lazy(() => import("../components/layout/MainLayout"));
const AuthLayout = lazy(() => import("../components/layout/AuthLayout"));

// Lazy load pages
const HomePage = lazy(() => import("../features/home/pages/HomePage"));
const MyPropertiesPage = lazy(
  () => import("../features/properties/pages/MyPropertiesPage"),
);
const PortalHomePage = lazy(
  () => import("../features/common/pages/PortalHomePage"),
);
const SuperAdminDashboardPage = lazy(
  () => import("../features/admin/pages/SuperAdminDashboardPage"),
);
const CreatePropertyPage = lazy(
  () => import("../features/properties/pages/CreatePropertyPage"),
);
const NotFoundPage = lazy(
  () => import("../features/common/pages/NotFoundPage"),
);
const ComingSoonPage = lazy(
  () => import("../features/common/pages/ComingSoonPage"),
);

// Lazy load auth pages
const OtpVerificationPage = lazy(
  () => import("../features/auth/pages/OtpVerificationPage"),
);
const SuperAdminLoginPage = lazy(
  () => import("../features/auth/pages/SuperAdminLoginPage"),
);
const ForgotPasswordPage = lazy(
  () => import("../features/auth/pages/ForgotPasswordPage"),
);
const ForgotPasswordOtpPage = lazy(
  () => import("../features/auth/pages/ForgotPasswordOtpPage"),
);
const ResetPasswordPage = lazy(
  () => import("../features/auth/pages/ResetPasswordPage"),
);
const ChangePasswordPage = lazy(
  () => import("../features/auth/pages/ChangePasswordPage"),
);

// Lazy load admin pages
const HotelReviewListPage = lazyWithChunkRetry(
  () => import("../features/admin/pages/HotelReviewListPage"),
);
const HotelReviewDetailPage = lazyWithChunkRetry(
  () => import("../features/admin/pages/HotelReviewDetailPage"),
);
const UsersPage = lazy(() => import("../features/admin/pages/UsersPage"));
const UserFormPage = lazy(() => import("../features/admin/pages/UserFormPage"));
const UserDetailsPage = lazy(
  () => import("../features/admin/pages/UserDetailsPage"),
);
const UserHotelAssignmentsPage = lazy(
  () => import("../features/admin/pages/UserHotelAssignmentsPage"),
);
const BasicInformationPage = lazy(
  () => import("../features/properties/pages/BasicInformationPage"),
);
const RoomsAndRatePlansPage = lazy(
  () => import("../features/properties/pages/RoomsAndRatePlansPage"),
);
const BulkUpdateRatesPage = lazy(
  () => import("../features/inventory/pages/BulkUpdateRatesPage"),
);
const BulkUpdateRestrictionsPage = lazy(
  () => import("../features/inventory/pages/BulkUpdateRestrictionsPage"),
);
const RestrictionsPage = lazy(
  () => import("../features/inventory/pages/RestrictionsPage"),
);
const BulkUpdateInventoryPage = lazy(
  () => import("../features/inventory/pages/BulkUpdateInventoryPage"),
);
const AddSingleDerivedRatePage = lazy(
  () => import("../features/inventory/pages/AddSingleDerivedRatePage"),
);
const MissingRatesPage = lazy(
  () => import("../features/inventory/pages/MissingRatesPage"),
);
const PhotosAndVideosPage = lazy(
  () => import("../features/properties/pages/PhotosAndVideosPage"),
);
const AmenitiesAndRestaurantsPage = lazy(
  () => import("../features/properties/pages/AmenitiesAndRestaurantsPage"),
);
const PolicyAndRulesPage = lazy(
  () => import("../features/properties/pages/PolicyAndRulesPage"),
);
const InclusionsPage = lazy(
  () => import("../features/properties/pages/InclusionsPage"),
);
const FinancePage = lazy(
  () => import("../features/properties/pages/FinancePage"),
);
const DocumentPage = lazy(
  () => import("../features/properties/pages/DocumentPage"),
);
const MyTeamPage = lazy(() => import("../features/team/pages/MyTeamPage"));
const PromotionsPage = lazy(
  () => import("../features/promotions/pages/PromotionsPage"),
);
const CreatePromotionPage = lazy(
  () => import("../features/promotions/pages/CreatePromotionPage"),
);
const EditPromotionPage = lazy(
  () => import("../features/promotions/pages/EditPromotionPage"),
);
const SpecialAudiencePromotionsPage = lazy(
  () => import("../features/promotions/pages/SpecialAudiencePromotionsPage"),
);
const CommissionAndTaxPage = lazy(
  () => import("../features/admin/pages/CommissionAndTaxPage"),
);
// const DocumentReviewPage = lazy(
//   () => import("../features/admin/pages/DocumentReviewPage"),
// );
const TravelPartnersPage = lazy(
  () => import("../features/admin/pages/TravelPartnersPage"),
);
const TravelPartnerDetailPage = lazy(
  () => import("../features/admin/pages/TravelPartnerDetailPage"),
);
const AgentsListPage = lazy(
  () => import("../features/admin/pages/AgentsListPage"),
);
const CreateAgentPage = lazy(
  () => import("../features/admin/pages/CreateAgentPage"),
);
const PricingQuotePage = lazy(
  () => import("../features/pricing/pages/PricingQuotePage"),
);
const BookingListPage = lazy(
  () => import("../features/bookings/pages/BookingListPage"),
);
const BookingDetailPage = lazy(
  () => import("../features/bookings/pages/BookingDetailPage"),
);
const HelpdeskBookingLookupPage = lazy(
  () => import("../features/helpdesk/pages/HelpdeskBookingLookupPage"),
);
const HelpdeskBookingDetailPage = lazy(
  () => import("../features/helpdesk/pages/HelpdeskBookingDetailPage"),
);
const PackageItineraryPage = lazy(
  () => import("../features/helpdesk/pages/PackageItineraryPage"),
);
const HelpdeskTicketsPage = lazy(
  () => import("../features/helpdesk/pages/HelpdeskTicketsPage"),
);
const HelpdeskTicketCreatePage = lazy(
  () => import("../features/helpdesk/pages/HelpdeskTicketCreatePage"),
);
const HelpdeskTicketDetailPage = lazy(
  () => import("../features/helpdesk/pages/HelpdeskTicketDetailPage"),
);
const SettlementWorkbenchPage = lazy(
  () => import("../features/settlement/pages/SettlementWorkbenchPage"),
);
const SettlementDashboardPage = lazy(
  () => import("../features/settlement/pages/SettlementDashboardPage"),
);
const ReviewModerationQueuePage = lazy(
  () => import("../features/reviews/pages/ReviewModerationQueuePage"),
);
const ReviewMisPage = lazy(
  () => import("../features/reviews/pages/ReviewMisPage"),
);
const ReviewModerationDetailPage = lazy(
  () => import("../features/reviews/pages/ReviewModerationDetailPage"),
);
const HotelReviewsPage = lazy(
  () => import("../features/reviews/pages/HotelReviewsPage"),
);
const SettlementPreviewPage = lazy(
  () => import("../features/settlement/pages/SettlementPreviewPage"),
);
const SettlementQueuePage = lazy(
  () => import("../features/settlement/pages/SettlementQueuePage"),
);
const SettlementMisPage = lazy(
  () => import("../features/settlement/pages/SettlementMisPage"),
);
const SettlementDetailPage = lazy(
  () => import("../features/settlement/pages/SettlementDetailPage"),
);
const BookingSummaryPage = lazy(
  () => import("../features/reports/pages/BookingSummaryPage"),
);
const PromotionReportPage = lazy(
  () => import("../features/reports/pages/PromotionReportPage"),
);
const PerformanceDashboardPage = lazy(
  () => import("../features/reports/pages/PerformanceDashboardPage"),
);
const RateHealthReportPage = lazy(
  () => import("../features/reports/pages/RateHealthReportPage"),
);
const InventoryAllocationReportPage = lazy(
  () => import("../features/reports/pages/InventoryAllocationReportPage"),
);
const NetEarningsReportPage = lazy(
  () => import("../features/reports/pages/NetEarningsReportPage"),
);
const HotelPayoutMisPage = lazy(
  () => import("../features/reports/pages/HotelPayoutMisPage"),
);
const VendorBeneficiaryMisPage = lazy(
  () => import("../features/reports/pages/VendorBeneficiaryMisPage"),
);
const VendorBankVerificationMisPage = lazy(
  () => import("../features/reports/pages/VendorBankVerificationMisPage"),
);
const HotelGstChangeMisPage = lazy(
  () => import("../features/reports/pages/HotelGstChangeMisPage"),
);
const HotelCommissionReportPage = lazy(
  () => import("../features/reports/pages/HotelCommissionReportPage"),
);
const MonthlyCommissionProcessingPage = lazy(
  () => import("../features/reports/pages/MonthlyCommissionProcessingPage"),
);
const AgentCommissionInvoiceProcessingPage = lazy(
  () => import("../features/reports/pages/AgentCommissionInvoiceProcessingPage"),
);
const HotelFinancialReportsPage = lazy(
  () => import("../features/reports/pages/HotelFinancialReportsPage"),
);
const HotelTcsTdsReportPage = lazy(
  () => import("../features/reports/pages/HotelTcsTdsReportPage"),
);
const VendorBankVerificationDetailPage = lazy(
  () => import("../features/reports/pages/VendorBankVerificationDetailPage"),
);
const VendorBeneficiaryFileHistoryPage = lazy(
  () => import("../features/reports/pages/VendorBeneficiaryFileHistoryPage"),
);
const VendorBeneficiaryBatchDetailPage = lazy(
  () => import("../features/reports/pages/VendorBeneficiaryBatchDetailPage"),
);
const VendorBeneficiarySbiImportPage = lazy(
  () => import("../features/reports/pages/VendorBeneficiarySbiImportPage"),
);
const HotelBdDashboardPage = lazy(
  () => import("../features/reports/pages/HotelBdDashboardPage"),
);
const HotelBdPipelineReportPage = lazy(
  () => import("../features/reports/pages/HotelBdPipelineReportPage"),
);
const SalesManagerDashboardReportPage = lazy(
  () => import("../features/reports/pages/SalesManagerDashboardReportPage"),
);
const SalesManagerAgentsReportPage = lazy(
  () => import("../features/reports/pages/SalesManagerAgentsReportPage"),
);
const HotelBookingFinancialMisPage = lazy(
  () => import("../features/reports/pages/HotelBookingFinancialMisPage"),
);
const PackageFinanceMisRedirect = lazy(
  () => import("../features/reports/pages/PackageFinanceMisRedirect"),
);
const PackageTaxInvoiceMisRedirect = lazy(
  () => import("../features/reports/pages/PackageTaxInvoiceMisRedirect"),
);
const HotelBookingFinancialMisDetailPage = lazy(
  () => import("../features/reports/pages/HotelBookingFinancialMisDetailPage"),
);
const RevenueDashboardPage = lazy(
  () => import("../features/reports/pages/RevenueDashboardPage"),
);
const MyProfilePage = lazy(
  () => import("../features/user/pages/MyProfilePage"),
);

// Route configuration

export const routes: RouteObject[] = [
  {
    path: "/",
    errorElement: <RouteErrorPage />,
    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <PortalHomePage />,
      },
      {
        path: "qc/dashboard",
        element: <SuperAdminDashboardPage />,
      },
      {
        path: "home",
        element: <HomePage />,
      },
      {
        path: "my-property",
        element: <MyPropertiesPage />,
      },
      {
        path: "properties/hotel",
        element: <CreatePropertyPage />,
        children: [
          // {
          //   index: true,
          //   element: <Navigate to="basic-info" />,
          // },
          {
            path: "basic_info",
            element: <BasicInfoStep />,
          },
          {
            path: "location",
            element: <LocationStep />,
          },
          {
            path: "amenities",
            element: <AmenitiesStep />,
          },
          {
            path: "rooms",
            element: <RoomsPage />,
          },
          {
            path: "media",
            element: <PhotosAndVideosStep />,
          },
          {
            path: "policies",
            element: <PoliciesStep />,
          },
          {
            path: "documents",
            element: <DocumentsStep />,
          },
          {
            path: "finance",
            element: <FinanceAndLegalStep />,
          },
        ],
      },
      {
        path: "admin/hotels/review",
        element: <HotelReviewListPage />,
      },
      {
        path: "admin/users/:userId/hotels",
        element: <UserHotelAssignmentsPage />,
      },
      {
        path: "admin/users/create",
        element: <UserFormPage />,
      },
      {
        path: "admin/users/:userId/edit",
        element: <UserFormPage />,
      },
      {
        path: "admin/users/:userId",
        element: <UserDetailsPage />,
      },
      {
        path: "admin/users",
        element: <UsersPage />,
      },
      {
        path: "admin/commission-tax",
        element: <CommissionAndTaxPage />,
      },
      // {
      //   path: "admin/document-review",
      //   element: <DocumentReviewPage />,
      // },
      {
        path: "admin/travel-partners",
        element: <TravelPartnersPage />,
      },
      {
        path: "admin/travel-partners/:partnerId",
        element: <TravelPartnerDetailPage />,
      },
      {
        path: "agents/create",
        element: <CreateAgentPage />,
      },
      {
        path: "agents/:onboardingId/edit",
        element: <CreateAgentPage />,
      },
      {
        path: "agents",
        element: <AgentsListPage />,
      },
      {
        path: "admin/hotels/review/:hotelId",
        element: <HotelReviewDetailPage />,
        children: [
          {
            path: "basic_info",
            element: <BasicInfoStep />,
          },
          {
            path: "location",
            element: <LocationStep />,
          },
          {
            path: "amenities",
            element: <AmenitiesStep />,
          },
          {
            path: "rooms",
            element: <RoomsPage />,
          },
          {
            path: "media",
            element: <PhotosAndVideosStep />,
          },
          {
            path: "policies",
            element: <PoliciesStep />,
          },
          {
            path: "documents",
            element: <DocumentsStep />,
          },
          {
            path: "finance",
            element: <FinanceAndLegalStep />,
          },
        ],
      },
      {
        path: "property/information/basic-info",
        element: <BasicInformationPage />,
      },
      {
        path: "property/information/rooms-rateplans",
        element: <RoomsAndRatePlansPage />,
      },
      {
        path: "property/information/photos-videos",
        element: <PhotosAndVideosPage />,
      },
      {
        path: "property/information/amenities-restaurants",
        element: <AmenitiesAndRestaurantsPage />,
      },
      {
        path: "property/information/policy-rules",
        element: <PolicyAndRulesPage />,
      },
      {
        path: "property/information/inclusions",
        element: <InclusionsPage />,
      },
      {
        path: "property/information/finance",
        element: <FinancePage />,
      },
      {
        path: "property/information/document",
        element: <DocumentPage />,
      },
      {
        path: "inventory/room-types",
        element: <Layout />,
      },
      {
        path: "inventory/rate-plans",
        element: <Layout />,
      },
      {
        path: "hotel/rates/add-single-derived",
        element: <AddSingleDerivedRatePage />,
      },
      {
        path: "inventory/bulk-update",
        element: <BulkUpdateInventoryPage />,
      },
      {
        path: "rates/bulk-update",
        element: <BulkUpdateRatesPage />,
      },
      {
        path: "rates/missing",
        element: <MissingRatesPage />,
      },
      {
        path: "restrictions/bulk-update",
        element: <BulkUpdateRestrictionsPage />,
      },
      {
        path: "inventory/restrictions",
        element: <RestrictionsPage />,
      },
      {
        path: "team/users/:userId/hotels",
        element: <UserHotelAssignmentsPage />,
      },
      {
        path: "team",
        element: <MyTeamPage />,
      },
      {
        path: "promotions",
        element: <PromotionsPage />,
      },
      {
        path: "promotions/edit/:promotionId",
        element: <EditPromotionPage />,
      },
      {
        path: "promotions/create/:type",
        element: <CreatePromotionPage />,
      },
      {
        path: "promotions/special-audience",
        element: <SpecialAudiencePromotionsPage />,
      },
      {
        path: "promotions/special-audience/create/:type",
        element: <CreatePromotionPage />,
      },
      {
        path: "bookings",
        element: <BookingListPage />,
      },
      {
        path: "bookings/:id",
        element: <BookingDetailPage />,
      },
      {
        path: "helpdesk/orders",
        element: <HelpdeskBookingLookupPage />,
      },
      {
        path: "helpdesk/orders/:bookingRef/itinerary",
        element: <PackageItineraryPage />,
      },
      {
        path: "helpdesk/orders/:bookingRef",
        element: <HelpdeskBookingDetailPage />,
      },
      {
        path: "helpdesk/tickets",
        element: <HelpdeskTicketsPage />,
      },
      {
        path: "helpdesk/tickets/new",
        element: <HelpdeskTicketCreatePage />,
      },
      {
        path: "helpdesk/tickets/:ticketId",
        element: <HelpdeskTicketDetailPage />,
      },
      {
        path: "finance/settlements/dashboard",
        element: <SettlementDashboardPage />,
      },
      {
        path: "finance/settlements/workbench",
        element: <SettlementWorkbenchPage />,
      },
      {
        path: "finance/settlements/preview",
        element: <SettlementPreviewPage />,
      },
      {
        path: "finance/settlements/pending",
        element: <SettlementQueuePage />,
      },
      {
        path: "finance/settlements/approved",
        element: <SettlementQueuePage />,
      },
      {
        path: "finance/settlements/rejected",
        element: <SettlementQueuePage />,
      },
      {
        path: "finance/settlements/mis",
        element: <SettlementMisPage />,
      },
      {
        path: "finance/settlements/:settlementNo",
        element: <SettlementDetailPage />,
      },
      {
        path: "finance/settlements",
        element: <Navigate to="/finance/settlements/workbench" replace />,
      },
      {
        path: "finance/monthly-commission-processing",
        element: <MonthlyCommissionProcessingPage />,
      },
      {
        path: "finance/agent-commission-invoices",
        element: <AgentCommissionInvoiceProcessingPage />,
      },
      {
        path: "reports/booking-summary",
        element: <BookingSummaryPage />,
      },
      {
        path: "reports/promotions",
        element: <PromotionReportPage />,
      },
      {
        path: "reports/performance",
        element: <Navigate to="/analytics" replace />,
      },
      {
        path: "reports/rate-health",
        element: <RateHealthReportPage />,
      },
      {
        path: "reports/inventory-allocation",
        element: <InventoryAllocationReportPage />,
      },
      {
        path: "reports/net-earnings",
        element: <NetEarningsReportPage />,
      },
      {
        path: "reports/hotel-payouts",
        element: <HotelPayoutMisPage />,
      },
      {
        path: "reports/vendor-beneficiaries/file-history/:batchId",
        element: <VendorBeneficiaryBatchDetailPage />,
      },
      {
        path: "reports/vendor-beneficiaries/file-history",
        element: <VendorBeneficiaryFileHistoryPage />,
      },
      {
        path: "reports/vendor-beneficiaries/bank-import",
        element: <VendorBeneficiarySbiImportPage />,
      },
      {
        path: "reports/vendor-beneficiaries/sbi-import",
        element: (
          <Navigate to="/reports/vendor-beneficiaries/bank-import" replace />
        ),
      },
      {
        path: "reports/vendor-beneficiaries",
        element: <VendorBeneficiaryMisPage />,
      },
      {
        path: "reports/vendor-bank-verification",
        element: <VendorBankVerificationMisPage />,
      },
      {
        path: "reports/vendor-bank-verification/:beneficiaryId",
        element: <VendorBankVerificationDetailPage />,
      },
      {
        path: "reports/hotel-gst-change",
        element: <HotelGstChangeMisPage />,
      },
      {
        path: "reports/hotel-gst-change/:requestId",
        element: <HotelGstChangeMisPage />,
      },
      {
        path: "reports/hotel-financial",
        element: <HotelFinancialReportsPage />,
      },
      {
        path: "reports/hotel-commission",
        element: <HotelCommissionReportPage />,
      },
      {
        path: "reports/hotel-tcs-tds",
        element: <HotelTcsTdsReportPage />,
      },
      {
        path: "reports/hotel-bd-dashboard",
        element: <HotelBdDashboardPage />,
      },
      {
        path: "reports/hotel-bd-pipeline",
        element: <HotelBdPipelineReportPage />,
      },
      {
        path: "reports/sales-manager-dashboard",
        element: <SalesManagerDashboardReportPage />,
      },
      {
        path: "reports/sales-manager-agents",
        element: <SalesManagerAgentsReportPage />,
      },
      {
        path: "reports/hotel-booking-financial-mis",
        element: <HotelBookingFinancialMisPage />,
      },
      {
        path: "reports/package-booking-financial-mis",
        element: <PackageFinanceMisRedirect />,
      },
      {
        path: "reports/package-tax-invoice-mis",
        element: <PackageTaxInvoiceMisRedirect />,
      },
      {
        path: "reports/revenue-dashboard",
        element: <RevenueDashboardPage />,
      },
      {
        path: "reports/hotel-booking-financial-mis/:bookingId",
        element: <HotelBookingFinancialMisDetailPage />,
      },
      {
        path: "profile",
        element: <MyProfilePage />,
      },
      {
        path: "more",
        element: <ComingSoonPage />,
      },
      {
        path: "analytics",
        element: <PerformanceDashboardPage />,
      },
      {
        path: "ratings-reviews",
        element: <ReviewModerationQueuePage />,
      },
      {
        path: "ratings-reviews/mis",
        element: <ReviewMisPage />,
      },
      {
        path: "ratings-reviews/:reviewId",
        element: <ReviewModerationDetailPage />,
      },
      {
        path: "hotel-reviews",
        element: <HotelReviewsPage />,
      },
    ],
  },
  {
    path: "/auth",
    errorElement: <RouteErrorPage />,
    element: <AuthLayout />,
    children: [
      {
        path: "login",
        element: (
          <PublicRoute>
            <SuperAdminLoginPage />
          </PublicRoute>
        ),
      },
      {
        path: "verify-otp",
        element: (
          <PublicRoute>
            <OtpVerificationPage />
          </PublicRoute>
        ),
      },
      {
        path: "change-password",
        element: (
          <PublicRoute>
            <ChangePasswordPage />
          </PublicRoute>
        ),
      },
      {
        path: "forgot-password",
        element: (
          <PublicRoute>
            <ForgotPasswordPage />
          </PublicRoute>
        ),
      },
      {
        path: "forgot-password/verify-otp",
        element: (
          <PublicRoute>
            <ForgotPasswordOtpPage />
          </PublicRoute>
        ),
      },
      {
        path: "forgot-password/reset",
        element: (
          <PublicRoute>
            <ResetPasswordPage />
          </PublicRoute>
        ),
      },
    ],
  },
  {
    path: "/pricing/quote",
    errorElement: <RouteErrorPage />,
    element: <PricingQuotePage />,
  },
  {
    path: "*",
    errorElement: <RouteErrorPage />,
    element: <NotFoundPage />,
  },
];

// Create router instance
const rawBasename = import.meta.env.BASE_URL;
// Vite's BASE_URL often includes a trailing slash (e.g. "/chalochutti/").
// React Router's basename works best without it to avoid "//" when navigating
// to absolute paths like "/auth/login".
const basename = rawBasename === "/" ? "/" : rawBasename.replace(/\/+$/, "");

export const router = createBrowserRouter(routes, {
  basename,
});
