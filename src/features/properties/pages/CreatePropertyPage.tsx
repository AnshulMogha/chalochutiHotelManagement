import { MultiStepForm } from "@/components/ui";

import { useCallback, useEffect, useState } from "react";
import { FormContextProvider } from "../context/FormContextProvider";
import { useFormContext } from "../context/useFormContext";
import {
  useLocation,
  useNavigate,
  Outlet,
  useSearchParams,
} from "react-router";
import type { Errors } from "../types";
import { useAuth } from "@/hooks/useAuth";
import {
  canOnboardHotel,
  isQcReviewerRole,
  isZonalHotelReviewerRole,
} from "@/constants/roles";
import { ROUTES } from "@/constants";
import { adminService } from "@/features/admin/services/adminService";
import { ApproveRejectModal } from "@/features/admin/components/ApproveRejectModal";
import { LocationCityConfirmModal } from "../components/steps/LocationCityConfirmModal";
import { Button } from "@/components/ui";
import { ArrowLeft, CheckCircle, XCircle } from "lucide-react";
import { Toast, useToast } from "@/components/ui/Toast";

import {
  submitBasicInfoStep,
  submitLocationInfoStep,
  submitAmenitiesInfoStep,
  submitPoliciesStep,
  submitFinanceAndLegalStep,
} from "../submitter/stepSubmitters";

import {
  amenitiesValidator,
  basicInfoValidator,
  financeAndLegalValidator,
  locationValidator,
  policiesValidator,
  documentsValidator,
} from "../submitter/stepValidators";

import { propertyService } from "../services/propertyService";
import type { ApiFailureResponse } from "@/services/api/types/api";

export default function CreatePropertyPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <FormContextProvider>
        <Container />
      </FormContextProvider>
    </div>
  );
}

const stepRoutes = [
  { id: "basic_info", title: "Basic Info" },
  { id: "location", title: "Location" },
  { id: "amenities", title: "Amenities" },
  { id: "rooms", title: "Rooms" },
  { id: "media", title: "Media" },
  { id: "policies", title: "Policies" },
  { id: "documents", title: "Documents" },
  { id: "finance", title: "Finance and Legal" },
];
const LOCATION_STEP_INDEX = stepRoutes.findIndex((step) => step.id === "location");
const REVIEW_CONTEXT_KEY = "hotel-review-context";
type ReviewTab = "pending" | "approved" | "rejected";
type StoredReviewContext = {
  tab?: ReviewTab;
  hotelId?: string | null;
  updatedAt?: number;
};

function Container() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const draftId = searchParams.get("draftId");
  const isForcedReadOnly = searchParams.get("readOnly") === "true";
  const fromMyProperty = searchParams.get("from") === "my-property";
  const fromPipeline = searchParams.get("from") === "pipeline";
  const reviewTabFromQuery = searchParams.get("reviewTab");
  const reviewTabFromState =
    (location.state as { reviewTab?: string } | null)?.reviewTab ?? null;
  const storedReviewContext: StoredReviewContext | null =
    typeof window !== "undefined"
      ? (() => {
          try {
            const raw = sessionStorage.getItem(REVIEW_CONTEXT_KEY);
            return raw ? (JSON.parse(raw) as StoredReviewContext) : null;
          } catch {
            return null;
          }
        })()
      : null;
  const reviewTabFromClientState =
    storedReviewContext?.hotelId &&
    draftId &&
    String(storedReviewContext.hotelId) === String(draftId)
      ? storedReviewContext.tab || null
      : null;
  const normalizedReviewTab = (
    reviewTabFromQuery ||
    reviewTabFromState ||
    reviewTabFromClientState ||
    ""
  )
    .trim()
    .toLowerCase();
  const reviewTab: ReviewTab | null =
    normalizedReviewTab === "pending" ||
    normalizedReviewTab === "approved" ||
    normalizedReviewTab === "rejected"
      ? normalizedReviewTab
      : null;

  const currentStep = stepRoutes.findIndex((step) =>
    location.pathname.endsWith(step.id),
  );

  const [ongoingStep, setOngoingStep] = useState<string | null>(null);
  const [hotelStatus, setHotelStatus] = useState<string | null>(null);
  const [onboardingHotelName, setOnboardingHotelName] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [isReadOnly, setIsReadOnly] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [approveError, setApproveError] = useState<string | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showCityConfirmModal, setShowCityConfirmModal] = useState(false);
  const [isConfirmingLocation, setIsConfirmingLocation] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const { formDataState } = useFormContext();
  const { user } = useAuth();
  const { toast, showToast, hideToast } = useToast();

  const isSuperAdmin = user?.roles?.includes("SUPER_ADMIN") ?? false;
  const isQcUser = isQcReviewerRole(user?.roles);
  const isZonalUser = isZonalHotelReviewerRole(user?.roles);
  const isOnboardingReviewer =
    user?.roles?.includes("ONBOARDING_REVIEWER") ?? false;
  const isReviewActor =
    isSuperAdmin || isQcUser || isZonalUser || isOnboardingReviewer;
  const formReadOnly =
    isForcedReadOnly ||
    isReadOnly ||
    (isSuperAdmin && !!draftId) ||
    (isQcUser && !!draftId) ||
    (isZonalUser && !!draftId);
  const canAccessOnboardingWizard =
    canOnboardHotel(user?.roles) || (isForcedReadOnly && !!draftId);

  const lastStepIndex = stepRoutes.length - 1;
  const onFinanceStep = currentStep >= 0 && currentStep === lastStepIndex;
  const isFinalReviewStatus =
    hotelStatus === "APPROVED" ||
    hotelStatus === "REJECTED" ||
    hotelStatus === "LIVE";
  const isPendingReviewContext =
    reviewTab === "pending" ||
    (reviewTab === null && !!draftId && isReviewActor && !isFinalReviewStatus);
  const showApproveRejectActions =
    !!draftId &&
    isPendingReviewContext &&
    onFinanceStep &&
    isReviewActor &&
    !isSuperAdmin;

  // Forced view mode (hotel-owner Active View / super-admin pipeline View):
  // unlock all steps for browsing, same as hotel owner read-only.
  const allowedStep = isForcedReadOnly
    ? lastStepIndex
    : ongoingStep
      ? stepRoutes.findIndex((step) => step.id === ongoingStep)
      : 0;
  const navigateWithParams = useCallback(
    (path: string) => {
      const nextParams = new URLSearchParams();
      if (draftId) nextParams.set("draftId", draftId);
      if (isForcedReadOnly) nextParams.set("readOnly", "true");
      if (reviewTab) nextParams.set("reviewTab", reviewTab);
      if (fromMyProperty) nextParams.set("from", "my-property");
      if (fromPipeline) nextParams.set("from", "pipeline");
      navigate({
        pathname: path,
        search: nextParams.toString() ? `?${nextParams.toString()}` : "",
      });
    },
    [draftId, fromMyProperty, fromPipeline, isForcedReadOnly, navigate, reviewTab],
  );

  useEffect(() => {
    if (typeof window === "undefined" || !draftId || !reviewTab) return;
    sessionStorage.setItem(
      REVIEW_CONTEXT_KEY,
      JSON.stringify({
        tab: reviewTab,
        hotelId: draftId,
        updatedAt: Date.now(),
      }),
    );
  }, [draftId, reviewTab]);
  useEffect(() => {
    async function getCurrentStep() {
      if (!draftId) return;
      if (!canOnboardHotel(user?.roles) && !isForcedReadOnly) return;
      const response = await propertyService.getOnboardingStatus(draftId);
      setOngoingStep(response.currentStep.toLowerCase());
      setHotelStatus((response.status || "").toUpperCase());
      setOnboardingHotelName(response.hotelName?.trim() ?? "");
      setIsReadOnly(
        isForcedReadOnly ||
          response.status === "SUBMITTED" ||
          response.status === "APPROVED" ||
          response.status === "LIVE",
      );
    }
    getCurrentStep();
  }, [draftId, isForcedReadOnly, user?.roles]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [location.pathname, location.search]);

  // 🔹 derived error count
  const errorCount = Object.values(errors).flatMap((e) =>
    Object.values(e ?? {}),
  ).length;

  // 🔹 step submit handlers (UNCHANGED)
  const stepSubmit = [
    async () => {
      const stepErrors = basicInfoValidator(formDataState.basicInfo);
      if (stepErrors) {
        setErrors((prev) => ({ ...prev, basicInfo: stepErrors }));
        return false;
      }
      await submitBasicInfoStep(formDataState.basicInfo, { hotelId: draftId! });
      return true;
    },

    async () => {
      const stepErrors = locationValidator(formDataState.locationInfo);
      if (stepErrors) {
        setErrors((prev) => ({ ...prev, locationInfo: stepErrors }));
        return false;
      }
      await submitLocationInfoStep(formDataState.locationInfo, {
        hotelId: draftId!,
      });
      return true;
    },

    async () => {
      const stepErrors = amenitiesValidator(formDataState.amenitiesInfo);
      if (stepErrors) {
        setErrors((prev) => ({ ...prev, amenitiesInfo: stepErrors }));
        return false;
      }
      await submitAmenitiesInfoStep(
        formDataState.amenitiesInfo.selectedAmenities,
        { hotelId: draftId! },
      );
      return true;
    },

    async () => {
      const rooms = await propertyService.getAllRooms(draftId!);
      if (!rooms || rooms.length === 0) {
        showToast("Please add at least one room before proceeding.", "error");
        return false;
      }
      await propertyService.mediaOnboarding(false, draftId!);
      return true;
    },
    async () => {
      await propertyService.mediaOnboarding(true, draftId!);
      return true;
    },

    async () => {
      const stepErrors = policiesValidator(formDataState.policiesInfo);
      if (stepErrors) {
        setErrors((prev) => ({ ...prev, policiesInfo: stepErrors }));
        return false;
      }
      await submitPoliciesStep(formDataState.policiesInfo, {
        hotelId: draftId!,
      });
      return true;
    },

    async () => {
      const list = await propertyService.getOnboardingDocuments(draftId!);
      const stepErrors = documentsValidator(Array.isArray(list) ? list : []);
      if (stepErrors) {
        setErrors((prev) => ({ ...prev, documentsInfo: stepErrors }));
        showToast(
          "Please upload GST Certificate, Cancelled Cheque, and Agreement before continuing.",
          "error",
        );
        return false;
      }
      return true;
    },
  ];

  // 🔹 safe field error reset (UNCHANGED)
  const resetFieldError = <S extends keyof Errors, F extends string>(
    step: S,
    field: F,
  ) => {
    setErrors((prev) => {
      const stepErrors = prev[step];
      if (!stepErrors || !stepErrors[field]) return prev;

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [field]: _, ...rest } = stepErrors;

      return {
        ...prev,
        [step]: Object.keys(rest).length ? rest : undefined,
      };
    });
  };

  // ✅ UPDATED: block forward navigation beyond allowedStep
  const extractApiErrorMessage = (
    error: unknown,
    fallback: string = "Unable to proceed. Please review the form and try again.",
  ): string => {
    const apiError = error as ApiFailureResponse<Record<string, string>>;
    const fieldErrors = apiError?.data || {};
    if (fieldErrors && typeof fieldErrors === "object") {
      const firstFieldMessage = Object.values(fieldErrors).find(
        (value) => typeof value === "string" && value.trim().length > 0,
      );
      if (firstFieldMessage) return firstFieldMessage;
    }
    if (apiError?.message) return apiError.message;
    return fallback;
  };

  const proceedToNextStep = async () => {
    const isValid = await stepSubmit[currentStep]();
    if (!isValid) return false;
    navigateWithParams(stepRoutes[currentStep + 1].id);
    setOngoingStep(stepRoutes[currentStep + 1].id);
    return true;
  };

  const handleNext = async () => {
    try {
      if (currentStep === LOCATION_STEP_INDEX && !formReadOnly) {
        const stepErrors = locationValidator(formDataState.locationInfo);
        if (stepErrors) {
          setErrors((prev) => ({ ...prev, locationInfo: stepErrors }));
          return;
        }
        setShowCityConfirmModal(true);
        return;
      }

      await proceedToNextStep();
    } catch (error: unknown) {
      showToast(extractApiErrorMessage(error), "error");
    }
  };

  const handleCityConfirm = async () => {
    setIsConfirmingLocation(true);
    try {
      const advanced = await proceedToNextStep();
      if (advanced) {
        setShowCityConfirmModal(false);
      }
    } catch (error: unknown) {
      showToast(extractApiErrorMessage(error), "error");
    } finally {
      setIsConfirmingLocation(false);
    }
  };

  const handlePrev = () => {
    navigateWithParams(stepRoutes[currentStep - 1].id);
  };

  const handleSubmitFinanceAndLegal = async () => {
    const stepErrors = financeAndLegalValidator(
      formDataState.financeAndLegalInfo,
    );

    if (stepErrors) {
      setErrors((prev) => ({ ...prev, financeAndLegalInfo: stepErrors }));
      return;
    }

    try {
      await submitFinanceAndLegalStep(formDataState.financeAndLegalInfo, {
        hotelId: draftId!,
      });
      navigate("/", { replace: true });
    } catch (error: any) {
      const apiError = error as ApiFailureResponse<Record<string, string>>;
      const data = apiError?.data || {};
      if (data.gstin || data.businessName || data.businessAddress || data.pan) {
        setErrors((prev) => ({
          ...prev,
          financeAndLegalInfo: {
            ...(data.gstin || data.pan
              ? { gstin: data.gstin || data.pan }
              : {}),
            ...(data.businessName ? { businessName: data.businessName } : {}),
            ...(data.businessAddress
              ? { businessAddress: data.businessAddress }
              : {}),
          },
        }));
        return;
      }
      if (data.rooms) {
        showToast(data.rooms, "error");
        return;
      }
      const message =
        data.propertyName ||
        apiError?.message ||
        "Failed to submit finance and legal information. Please try again.";
      showToast(message, "error");
    }
  };

  const handleApprove = async (remarks: string) => {
    if (!draftId) return;
    setApproveError(null);
    setIsProcessing(true);
    try {
      if (!isSuperAdmin) {
        if (isZonalUser) {
          await adminService.zonalApproveHotel(draftId, { remarks });
        } else if (isQcUser) {
          await adminService.qcApproveHotel(draftId, { remarks });
        } else {
          await adminService.approveHotel(draftId, { remarks });
        }
      } else {
        await adminService.approveHotel(draftId, { remarks });
      }
      navigate("/admin/hotels/review", { replace: true });
    } catch (error) {
      console.error("Error approving hotel:", error);
      const message = extractApiErrorMessage(
        error,
        "Failed to approve hotel. Please try again.",
      );
      setApproveError(message);
      showToast(message, "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async (remarks: string) => {
    if (!draftId) return;
    setIsProcessing(true);
    try {
      if (!isSuperAdmin) {
        if (isZonalUser) {
          await adminService.zonalRejectHotel(draftId, { remarks });
        } else if (isQcUser) {
          await adminService.qcRejectHotel(draftId, { remarks });
        } else {
          await adminService.rejectHotel(draftId, { remarks });
        }
      } else {
        await adminService.rejectHotel(draftId, { remarks });
      }
      navigate("/admin/hotels/review", { replace: true });
    } catch (error) {
      console.error("Error rejecting hotel:", error);
      alert("Failed to reject hotel. Please try again.");
    } finally {
      setIsProcessing(false);
      setShowRejectModal(false);
    }
  };

  if (!canAccessOnboardingWizard) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <p className="text-gray-900 font-medium mb-2">
          You cannot onboard hotels with this account
        </p>
        <p className="text-gray-600 text-sm mb-6">
          Hotel onboarding is limited to Super Admins, Onboarding Reviewers,
          Hotel Owners, and Hotel BD. Ask a Super Admin to assign the correct
          role on <span className="font-medium">Admin → Users</span>.
        </p>
        <Button
          type="button"
          variant="primary"
          onClick={() => navigate(ROUTES.PROPERTIES.MY_PROPERTY)}
        >
          Back to properties
        </Button>
      </div>
    );
  }

  const displayHotelName =
    formDataState.basicInfo.name?.trim() ||
    onboardingHotelName.trim() ||
    undefined;

  const backLabel = fromMyProperty ? "Back to Property" : "Back";

  return (
    <>
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
      <div className="mb-4 flex justify-start">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            if (fromMyProperty) {
              navigate(ROUTES.PROPERTIES.MY_PROPERTY);
              return;
            }
            if (reviewTab) {
              navigate(ROUTES.ADMIN.HOTEL_REVIEW);
              return;
            }
            if (fromPipeline || isForcedReadOnly) {
              navigate(ROUTES.REPORTS.HOTEL_BD_PIPELINE);
              return;
            }
            navigate("/");
          }}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          {backLabel}
        </Button>
      </div>
      {showApproveRejectActions && !isFinalReviewStatus && (
        <div className="mb-6 flex justify-end items-center gap-3">
          <Button
            variant="outline"
            onClick={() => setShowRejectModal(true)}
            disabled={isProcessing}
            className="gap-2"
          >
            <XCircle className="w-4 h-4" />
            Reject
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setApproveError(null);
              setShowApproveModal(true);
            }}
            disabled={isProcessing}
            className="gap-2"
          >
            <CheckCircle className="w-4 h-4" />
            Approve
          </Button>
        </div>
      )}
      <MultiStepForm
        errorCount={errorCount}
        steps={stepRoutes}
        currentStep={currentStep}
        allowedStep={allowedStep} // ✅ NEW
        onNext={handleNext}
        onPrev={handlePrev}
        onSubmit={handleSubmitFinanceAndLegal}
        draftId={draftId!}
        readOnly={formReadOnly}
        hotelName={displayHotelName}
      >
        <Outlet
          context={{
            errors,
            resetFieldError,
            readOnly: formReadOnly,
          }}
        />
      </MultiStepForm>

      {showApproveModal && (
        <ApproveRejectModal
          isOpen={showApproveModal}
          onClose={() => {
            setShowApproveModal(false);
            setApproveError(null);
          }}
          onConfirm={handleApprove}
          type="approve"
          isLoading={isProcessing}
          error={approveError}
        />
      )}

      {showRejectModal && (
        <ApproveRejectModal
          isOpen={showRejectModal}
          onClose={() => setShowRejectModal(false)}
          onConfirm={handleReject}
          type="reject"
          isLoading={isProcessing}
        />
      )}

      <LocationCityConfirmModal
        isOpen={showCityConfirmModal}
        city={formDataState.locationInfo.city || ""}
        state={formDataState.locationInfo.state}
        locality={formDataState.locationInfo.locality}
        onClose={() => {
          if (isConfirmingLocation) return;
          setShowCityConfirmModal(false);
        }}
        onConfirm={handleCityConfirm}
        isLoading={isConfirmingLocation}
      />
    </>
  );
}
