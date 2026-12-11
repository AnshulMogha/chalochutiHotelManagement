import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  CheckCircle,
  Clock,
  Loader2,
  Pencil,
  XCircle,
} from "lucide-react";
import { Button, LoadingSpinner } from "@/components/ui";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import { ApproveRejectModal } from "../components/ApproveRejectModal";
import {
  TravelAgentOnboardingDetailView,
  type AgentDetailStep,
} from "../components/TravelAgentOnboardingDetailView";
import { adminService } from "../services/adminService";
import type { AgencyTier } from "../services/adminService";
import {
  mapOnboardingToPartner,
  type TravelPartner,
  type TravelPartnerRowStatus,
} from "../travelPartnerMapping";

const AGENCY_TIER_OPTIONS: Array<{ value: AgencyTier; label: string }> = [
  { value: "DIAMOND", label: "Diamond" },
  { value: "PLATINUM", label: "Platinum" },
  { value: "GOLD", label: "Gold" },
  { value: "SILVER", label: "Silver" },
  { value: "BRONZE", label: "Bronze" },
];

const STATUS_META: Record<
  TravelPartnerRowStatus,
  { label: string; icon: typeof Clock; chip: string }
> = {
  PENDING: {
    label: "Pending",
    icon: Clock,
    chip: "bg-amber-100 text-amber-800",
  },
  APPROVED: {
    label: "Approved",
    icon: CheckCircle,
    chip: "bg-emerald-100 text-emerald-800",
  },
  REJECTED: {
    label: "Rejected",
    icon: XCircle,
    chip: "bg-rose-100 text-rose-800",
  },
};

function formatAgencyTier(tier?: AgencyTier) {
  if (!tier) return "—";
  return AGENCY_TIER_OPTIONS.find((option) => option.value === tier)?.label ?? tier;
}

type LocationState = {
  returnTo?: string;
  fromTab?: string;
  listPartner?: TravelPartner;
};

export default function TravelPartnerDetailPage() {
  const { partnerId } = useParams<{ partnerId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = (location.state ?? {}) as LocationState;

  const [partner, setPartner] = useState<TravelPartner | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detailStep, setDetailStep] = useState<AgentDetailStep>(1);
  const [maxUnlockedStep, setMaxUnlockedStep] = useState<AgentDetailStep>(1);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const returnTo =
    locationState.returnTo ?? ROUTES.ADMIN.TRAVEL_PARTNERS;

  const loadPartner = useCallback(async () => {
    if (!partnerId) {
      setError("Invalid application id");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const seed = locationState.listPartner;
    if (seed && String(seed.id) === String(partnerId)) {
      setPartner(seed);
    }
    try {
      const item = await adminService.getTravelAgentOnboardingById(partnerId);
      const mapped = mapOnboardingToPartner(item);
      setPartner({
        ...mapped,
        onboardedBy:
          mapped.onboardedBy ?? seed?.onboardedBy ?? null,
        onboardedByUserId:
          mapped.onboardedByUserId ?? seed?.onboardedByUserId ?? null,
      });
    } catch (e) {
      const message =
        e && typeof e === "object" && "message" in e
          ? String((e as { message: string }).message)
          : "Failed to load application";
      if (!seed || String(seed.id) !== String(partnerId)) {
        setError(message);
        setPartner(null);
      }
    } finally {
      setLoading(false);
    }
  }, [locationState.listPartner, partnerId]);

  useEffect(() => {
    void loadPartner();
  }, [loadPartner]);

  useEffect(() => {
    setDetailStep(1);
    setMaxUnlockedStep(1);
  }, [partnerId]);

  const sequentialReview = partner?.status === "PENDING";

  const handleDetailStepChange = (next: AgentDetailStep) => {
    if (sequentialReview && next > maxUnlockedStep) return;
    setDetailStep(next);
  };

  const handleReviewContinue = () => {
    if (!sequentialReview) return;
    if (detailStep === 1) {
      setMaxUnlockedStep(2);
      setDetailStep(2);
      return;
    }
    if (detailStep === 2) {
      setMaxUnlockedStep(3);
      setDetailStep(3);
    }
  };

  const showApproveRejectActions =
    partner?.status === "PENDING" && detailStep === 3;

  const goBack = () => navigate(returnTo);

  const handleApprove = async (remarks: string) => {
    if (!partner) return;
    setIsProcessing(true);
    try {
      await adminService.approveTravelAgentOnboarding(partner.id, { remarks });
      setShowApproveModal(false);
      navigate(returnTo);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async (remarks: string) => {
    if (!partner) return;
    setIsProcessing(true);
    try {
      await adminService.rejectTravelAgentOnboarding(partner.id, { remarks });
      setShowRejectModal(false);
      navigate(returnTo);
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading && !partner) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (error || !partner) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-5">
        <Button variant="outline" size="sm" className="mb-4 gap-1.5" onClick={goBack}>
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Button>
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error ?? "Application not found"}
        </p>
      </div>
    );
  }

  const statusMeta = STATUS_META[partner.status];
  const StatusIcon = statusMeta.icon;
  const displayName = `${partner.title ? `${partner.title} ` : ""}${partner.name}`;

  return (
    <div className="min-h-full bg-white">
      <div className="mx-auto max-w-4xl px-4 py-2 sm:px-5">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <div className="flex flex-wrap items-center gap-1.5">
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
            ) : null}
            {partner.status === "REJECTED" ? (
              <Link
                to={ROUTES.AGENTS.EDIT(partner.id)}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-rose-200 px-2 text-[11px] font-semibold text-rose-800 hover:bg-rose-50"
              >
                <Pencil className="h-3 w-3" />
                Update
              </Link>
            ) : null}
          </div>
        </header>

        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2.5">
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold text-slate-900">
              {displayName}
            </h1>
            <p className="truncate text-xs text-slate-500">
              {[partner.email, partner.agencyNumber].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold",
                statusMeta.chip,
              )}
            >
              <StatusIcon className="h-3 w-3" />
              {statusMeta.label}
            </span>
            {partner.agencyTier ? (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                {formatAgencyTier(partner.agencyTier)}
              </span>
            ) : null}
          </div>
        </div>

        <TravelAgentOnboardingDetailView
          partner={partner}
          step={detailStep}
          onStepChange={handleDetailStepChange}
          formatAgencyTier={formatAgencyTier}
          variant="page"
          maxUnlockedStep={sequentialReview ? maxUnlockedStep : 3}
          sequentialTabs={sequentialReview}
          onReviewContinue={
            sequentialReview ? handleReviewContinue : undefined
          }
        />

        {showApproveRejectActions ? (
          <footer className="sticky bottom-0 mt-3 flex justify-end gap-2 border-t border-slate-200 bg-white pt-3 pb-2">
            <Button
              type="button"
              variant="danger"
              size="sm"
              className="gap-1.5"
              onClick={() => setShowRejectModal(true)}
            >
              <XCircle className="h-3.5 w-3.5" />
              Reject
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="gap-1.5 bg-emerald-700 hover:bg-emerald-800"
              onClick={() => setShowApproveModal(true)}
            >
              <CheckCircle className="h-3.5 w-3.5" />
              Approve
            </Button>
          </footer>
        ) : null}
      </div>

      <ApproveRejectModal
        isOpen={showApproveModal}
        onClose={() => setShowApproveModal(false)}
        onConfirm={handleApprove}
        type="approve"
        isLoading={isProcessing}
        title="Approve partner"
      />
      <ApproveRejectModal
        isOpen={showRejectModal}
        onClose={() => setShowRejectModal(false)}
        onConfirm={handleReject}
        type="reject"
        isLoading={isProcessing}
        title="Reject partner"
      />
    </div>
  );
}