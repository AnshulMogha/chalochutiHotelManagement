import {
  useState,
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Button, Input, Label, Select } from "@/components/ui";
import { FormFieldLabel } from "@/components/ui/FormFieldLabel";
import { Toast, useToast } from "@/components/ui/Toast";
import { ROUTES } from "@/constants";
import { adminService } from "../services/adminService";
import type {
  GstRegistrationType,
  StateMasterItem,
} from "../services/adminService";
import { propertyService } from "@/features/properties/services/propertyService";
import type { ApiFailureResponse } from "@/services/api/types/api";
import {
  ArrowLeft,
  User,
  Building2,
  Landmark,
  Upload,
  FileCheck,
  Loader2,
  ShieldCheck,
  CheckCircle2,
  Lock,
  RefreshCw,
  FileText,
  ChevronLeft,
  ChevronRight,
  MapPin,
  IdCard,
  Mail,
  Phone,
  UserRound,
  Hash,
  CreditCard,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { extractPanFromGstin } from "@/lib/gstinPanConsistency";
import {
  BANK_HOLDER_LEGAL_NAME_MISSING_MESSAGE,
  hasVerifiedLegalName,
} from "@/lib/legalNameMatch";
import { useAuth } from "@/hooks/useAuth";

const TITLE_OPTIONS = [
  { value: "Mr", label: "Mr" },
  { value: "Mrs", label: "Mrs" },
  { value: "Ms", label: "Ms" },
  { value: "Miss", label: "Miss" },
  { value: "Dr", label: "Dr" },
];
const AGENCY_TIER_OPTIONS = [
  { value: "DIAMOND", label: "Diamond" },
  { value: "PLATINUM", label: "Platinum" },
  { value: "GOLD", label: "Gold" },
  { value: "SILVER", label: "Silver" },
  { value: "BRONZE", label: "Bronze" },
];
const GST_TYPE_OPTIONS = [
  { value: "GST_REGISTERED", label: "GST registered" },
  { value: "GST_UNREGISTERED", label: "GST unregistered" },
];
const STEPS: Array<{ id: 1 | 2 | 3; label: string; icon: LucideIcon }> = [
  { id: 1, label: "Personal", icon: User },
  { id: 2, label: "Agency & GST", icon: Building2 },
  { id: 3, label: "Bank & review", icon: Landmark },
];
const NAME_REGEX = /^[A-Za-z ]+$/;
const MIN_NAME_LENGTH = 3;
const MAX_NAME_LENGTH = 50;
const MAX_EMAIL_LENGTH = 120;
const MAX_AGENCY_NAME_LENGTH = 50;
const MAX_LEGAL_NAME_LENGTH = 100;
const MAX_BUSINESS_ADDRESS_LENGTH = 250;
const MAX_CITY_LENGTH = 60;
const MAX_BANK_NAME_LENGTH = 50;
const MAX_ACCOUNT_HOLDER_NAME_LENGTH = 100;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GST_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const MOBILE_REGEX = /^[6-9]\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_DOCUMENT_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024;

const FIELD_LABEL_CLASS =
  "mb-0.5 min-h-[1.375rem] text-[11px] font-medium leading-tight text-slate-600";
const FIELD_INPUT_CLASS =
  "mt-0.5 h-8 rounded-md border-slate-200 px-2.5 py-1 text-sm placeholder:text-slate-400 shadow-none focus:border-[#2f3d95]/40 focus:ring-2 focus:ring-[#2f3d95]/15";

function isApiFailure(err: unknown): err is ApiFailureResponse {
  return (
    typeof err === "object" &&
    err !== null &&
    "message" in err &&
    typeof (err as ApiFailureResponse).message === "string"
  );
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (isApiFailure(err)) {
    const details = (
      err as ApiFailureResponse & { data?: Record<string, unknown> }
    ).data;
    if (details && typeof details === "object") {
      const firstFieldError = Object.values(details).find(
        (value) => typeof value === "string" && value.trim() !== "",
      );
      if (typeof firstFieldError === "string") {
        return firstFieldError;
      }
    }
    if (typeof err.message === "string" && err.message.trim() !== "") {
      return err.message;
    }
  }
  return fallback;
}

function normalizeMobileDigits(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

type AgencyTierValue =
  | "DIAMOND"
  | "PLATINUM"
  | "GOLD"
  | "SILVER"
  | "BRONZE"
  | "";

function StepHeader({
  icon: Icon,
  title,
  subtitle,
  stepNum,
  compact,
  minimal,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  stepNum: number;
  compact?: boolean;
  minimal?: boolean;
}) {
  if (minimal) {
    return (
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#2f3d95]/10 text-[#2f3d95]">
          <Icon className="h-3.5 w-3.5" />
        </span>
        <h2 className="text-sm font-semibold text-slate-900">
          <span className="font-medium text-slate-400">Step {stepNum} · </span>
          {title}
        </h2>
      </div>
    );
  }
  return (
    <div
      className={cn(
        "flex shrink-0 items-start gap-2",
        compact ? "mb-2" : "mb-3",
      )}
    >
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-lg bg-[#2f3d95]/10 text-[#2f3d95]",
          compact ? "h-7 w-7" : "h-9 w-9",
        )}
      >
        <Icon className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Step {stepNum} of 3
        </p>
        <h2
          className={cn(
            "font-semibold text-slate-900",
            compact ? "text-sm" : "text-base",
          )}
        >
          {title}
        </h2>
        {!compact && subtitle ? (
          <p className="text-[11px] text-slate-500">{subtitle}</p>
        ) : null}
      </div>
    </div>
  );
}

function AgencyPanel({
  icon: Icon,
  title,
  description,
  children,
  className,
  dense,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  dense?: boolean;
}) {
  return (
    <section
      className={cn(
        "flex min-h-0 flex-col rounded-lg border border-slate-200 bg-slate-50/30",
        dense ? "p-2.5" : "rounded-2xl border-slate-200/80 bg-linear-to-b from-slate-50/90 to-white p-3 shadow-sm",
        className,
      )}
    >
      {dense ? (
        <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#2f3d95]/10 text-[#2f3d95]">
            <Icon className="h-3 w-3" strokeWidth={2.25} />
          </span>
          {title}
        </h4>
      ) : (
        <div className="mb-2 flex items-start gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#2f3d95]/10 text-[#2f3d95]">
            <Icon className="h-3.5 w-3.5" strokeWidth={2.25} />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
            {description ? (
              <p className="text-[11px] leading-snug text-slate-500">
                {description}
              </p>
            ) : null}
          </div>
        </div>
      )}
      <div className="flex flex-col gap-1.5">{children}</div>
    </section>
  );
}

export default function CreateAgentPage() {
  const navigate = useNavigate();
  const { onboardingId } = useParams<{ onboardingId: string }>();
  const isEditMode = Boolean(onboardingId);
  const { toast, showToast, hideToast } = useToast();
  const { user } = useAuth();
  const isSalesManager = (user?.roles ?? []).some(
    (role) => role === "SALES_MANAGER",
  );
  const assignedStates = user?.states ?? [];

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingRecord, setLoadingRecord] = useState(isEditMode);
  const [fullNameError, setFullNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [mobileError, setMobileError] = useState<string | null>(null);
  const [agencyNameError, setAgencyNameError] = useState<string | null>(null);
  const [legalNameError, setLegalNameError] = useState<string | null>(null);
  const [accountHolderNameError, setAccountHolderNameError] = useState<
    string | null
  >(null);
  const [bankNameError, setBankNameError] = useState<string | null>(null);
  const [panError, setPanError] = useState<string | null>(null);
  const [gstError, setGstError] = useState<string | null>(null);
  const [gstDocumentError, setGstDocumentError] = useState<string | null>(null);
  const [panDocumentError, setPanDocumentError] = useState<string | null>(null);
  const [chequeDocumentError, setChequeDocumentError] = useState<string | null>(
    null,
  );
  const [pinCodeError, setPinCodeError] = useState<string | null>(null);
  const [accountNumberError, setAccountNumberError] = useState<string | null>(
    null,
  );
  const [confirmAccountError, setConfirmAccountError] = useState<string | null>(
    null,
  );
  const [ifscError, setIfscError] = useState<string | null>(null);
  const [statesError, setStatesError] = useState<string | null>(null);

  const [title, setTitle] = useState("Mr");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [agencyName, setAgencyName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [agencyTier, setAgencyTier] = useState<AgencyTierValue>("");
  const [gstRegistrationType, setGstRegistrationType] =
    useState<GstRegistrationType>("GST_REGISTERED");
  const [panNumber, setPanNumber] = useState("");
  const [gstDocumentUrl, setGstDocumentUrl] = useState("");
  const [gstFileLabel, setGstFileLabel] = useState<string | null>(null);
  const [panCardDocumentUrl, setPanCardDocumentUrl] = useState("");
  const [panFileLabel, setPanFileLabel] = useState<string | null>(null);
  const [gstNumber, setGstNumber] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [opsSameAsRegistered, setOpsSameAsRegistered] = useState(true);
  const [operationalAddress, setOperationalAddress] = useState("");
  const [operationalCity, setOperationalCity] = useState("");
  const [operationalState, setOperationalState] = useState("");
  const [operationalPinCode, setOperationalPinCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [bankName, setBankName] = useState("");
  const [cancelledChequeDocumentUrl, setCancelledChequeDocumentUrl] =
    useState("");
  const [chequeFileLabel, setChequeFileLabel] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [uploadingGst, setUploadingGst] = useState(false);
  const [uploadingPan, setUploadingPan] = useState(false);
  const [uploadingCheque, setUploadingCheque] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showSubmitSuccessModal, setShowSubmitSuccessModal] = useState(false);
  const [submitSuccessMessage, setSubmitSuccessMessage] = useState("");
  const [states, setStates] = useState<StateMasterItem[]>([]);
  const [loadingStates, setLoadingStates] = useState(false);
  const [statesReloadKey, setStatesReloadKey] = useState(0);
  const latestGstUrlRef = useRef("");
  const latestPanUrlRef = useRef("");
  const latestChequeUrlRef = useRef("");

  useEffect(() => {
    latestGstUrlRef.current = gstDocumentUrl;
  }, [gstDocumentUrl]);
  useEffect(() => {
    latestPanUrlRef.current = panCardDocumentUrl;
  }, [panCardDocumentUrl]);
  useEffect(() => {
    latestChequeUrlRef.current = cancelledChequeDocumentUrl;
  }, [cancelledChequeDocumentUrl]);

  useEffect(() => {
    if (gstRegistrationType !== "GST_REGISTERED") return;
    const derived = extractPanFromGstin(gstNumber);
    setPanNumber(derived && derived.length === 10 ? derived : "");
    if (panError) setPanError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gstNumber, gstRegistrationType]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingStates(true);
      setStatesError(null);
      try {
        const stateList = await adminService.getStates();
        if (cancelled) return;
        let next = (stateList || []).filter((item) => item.active !== false);
        if (isSalesManager && assignedStates.length > 0) {
          const allowed = new Set(
            assignedStates.map((s) => s.name.trim().toLowerCase()),
          );
          const scoped = next.filter((item) =>
            allowed.has(item.name.trim().toLowerCase()),
          );
          next = scoped.length > 0 ? scoped : next;
        }
        if (next.length === 0 && assignedStates.length > 0) {
          next = assignedStates.map((s) => ({
            id: s.id,
            name: s.name,
            code: "",
            country: "IN",
            active: true,
          }));
        }
        setStates(next);
        if (next.length === 1 && !state) setState(next[0].name);
        if (next.length === 0) {
          setStatesError("Could not load states. Retry to continue.");
        }
      } catch {
        if (!cancelled) {
          if (assignedStates.length > 0) {
            setStates(
              assignedStates.map((s) => ({
                id: s.id,
                name: s.name,
                code: "",
                country: "IN",
                active: true,
              })),
            );
            if (assignedStates.length === 1) setState(assignedStates[0].name);
            setStatesError(null);
          } else {
            setStates([]);
            setStatesError(
              "States could not be loaded. Check your connection and retry.",
            );
          }
        }
      } finally {
        if (!cancelled) setLoadingStates(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSalesManager, assignedStates.length, statesReloadKey]);

  useEffect(() => {
    if (!onboardingId) {
      setLoadingRecord(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoadingRecord(true);
      setLoadError(null);
      try {
        const item =
          await adminService.getTravelAgentOnboardingById(onboardingId);
        if (cancelled) return;
        if (item.status !== "REJECTED") {
          setLoadError(
            "Only rejected applications can be updated here. Open the Agents list and use Update on a rejected row.",
          );
          return;
        }
        setTitle(item.title || "Mr");
        setFullName(item.fullName);
        setEmail(item.email);
        setMobile(normalizeMobileDigits(item.mobile || ""));
        setAgencyName(item.agencyName || "");
        setLegalName(item.legalName || item.agencyName || "");
        setAgencyTier(item.agencyTier || "");
        setGstRegistrationType(
          item.gstRegistrationType ||
            (item.gstNumber ? "GST_REGISTERED" : "GST_UNREGISTERED"),
        );
        setGstNumber(item.gstNumber || "");
        setPanNumber(
          extractPanFromGstin(item.gstNumber || "") || item.panNumber || "",
        );
        setGstDocumentUrl(item.gstDocumentUrl || "");
        setGstFileLabel(item.gstDocumentUrl ? "Document on file" : null);
        setPanCardDocumentUrl(item.panCardDocumentUrl || "");
        setPanFileLabel(item.panCardDocumentUrl ? "Document on file" : null);
        setBusinessAddress(item.businessAddress || "");
        setCity(item.city || "");
        setState(item.state || "");
        setPinCode(item.pinCode || "");
        setOpsSameAsRegistered(
          item.operationalAddressSameAsRegistered !== false,
        );
        setOperationalAddress(item.operationalAddress || "");
        setOperationalCity(item.operationalCity || "");
        setOperationalState(item.operationalState || "");
        setOperationalPinCode(item.operationalPinCode || "");
        setAccountNumber(item.accountNumber || "");
        setConfirmAccountNumber(item.accountNumber || "");
        setIfscCode(item.ifscCode || "");
        setBankName(item.bankName || "");
        setCancelledChequeDocumentUrl(item.cancelledChequeDocumentUrl || "");
        setChequeFileLabel(
          item.cancelledChequeDocumentUrl ? "Document on file" : null,
        );
        setTermsAccepted(Boolean(item.termsAccepted));
        setStep(1);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            getApiErrorMessage(err, "Could not load this application."),
          );
        }
      } finally {
        if (!cancelled) setLoadingRecord(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [onboardingId]);

  const uploadDocument = useCallback(
    async (file: File | null, kind: "gst" | "pan" | "cheque") => {
      if (!file) return;
      if (!ALLOWED_DOCUMENT_TYPES.has(file.type)) {
        showToast("Only PDF, JPG, PNG, or WEBP files are allowed.", "error");
        return;
      }
      if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
        showToast("File size must be 5MB or less.", "error");
        return;
      }
      if (kind === "gst") {
        setGstFileLabel(file.name);
        setUploadingGst(true);
      } else if (kind === "pan") {
        setPanFileLabel(file.name);
        setUploadingPan(true);
      } else {
        setChequeFileLabel(file.name);
        setUploadingCheque(true);
      }
      try {
        const res = await propertyService.uploadMedia({ media: file });
        if (kind === "gst") {
          setGstDocumentUrl(res.fileUrl);
          setGstDocumentError(null);
          showToast("GST document uploaded.", "success");
        } else if (kind === "pan") {
          setPanCardDocumentUrl(res.fileUrl);
          setPanDocumentError(null);
          showToast("PAN document uploaded.", "success");
        } else {
          setCancelledChequeDocumentUrl(res.fileUrl);
          setChequeDocumentError(null);
          showToast("Cancelled cheque uploaded.", "success");
        }
      } catch (err) {
        showToast(
          getApiErrorMessage(err, "Upload failed. Try again."),
          "error",
        );
        if (kind === "gst") {
          setGstFileLabel(latestGstUrlRef.current ? "Document on file" : null);
        } else if (kind === "pan") {
          setPanFileLabel(latestPanUrlRef.current ? "Document on file" : null);
        } else {
          setChequeFileLabel(
            latestChequeUrlRef.current ? "Document on file" : null,
          );
        }
      } finally {
        if (kind === "gst") setUploadingGst(false);
        else if (kind === "pan") setUploadingPan(false);
        else setUploadingCheque(false);
      }
    },
    [showToast],
  );

  const fieldError = (message: string | null) =>
    message ? (
      <p className="mt-0.5 text-[11px] font-medium leading-tight text-rose-600">
        {message}
      </p>
    ) : null;

  const uploadRow = (
    kind: "gst" | "pan" | "cheque",
    opts: {
      label: string;
      url: string;
      fileLabel: string | null;
      uploading: boolean;
      error: string | null;
      compact?: boolean;
    },
  ) => (
    <div>
      <Label className={FIELD_LABEL_CLASS}>
        {opts.label}
        <span className="ml-0.5 text-red-500">*</span>
      </Label>
      <div
        className={cn(
          "mt-1 flex items-center gap-2 rounded-lg border border-dashed px-2 py-1",
          opts.compact ? "min-h-8" : "min-h-9 px-2.5 py-1.5",
          opts.url
            ? "border-emerald-300 bg-emerald-50/60"
            : "border-slate-200 bg-slate-50/80",
          opts.error && "border-rose-300 bg-rose-50/50",
        )}
      >
        <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-teal-800 ring-1 ring-teal-200 hover:bg-teal-50">
          <Upload className="h-3 w-3" />
          {opts.uploading ? "…" : opts.url ? "Replace" : "Upload"}
          <input
            type="file"
            className="sr-only"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            disabled={opts.uploading}
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              void uploadDocument(f ?? null, kind);
              ev.target.value = "";
            }}
          />
        </label>
        {opts.uploading ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-teal-600" />
        ) : opts.fileLabel ? (
          <span className="flex min-w-0 items-center gap-1 truncate text-[11px] text-slate-600">
            <FileCheck className="h-3 w-3 shrink-0 text-emerald-600" />
            <span className="truncate">{opts.fileLabel}</span>
          </span>
        ) : (
          <span className="truncate text-[11px] text-slate-400">
            PDF / JPG / PNG · max 5MB
          </span>
        )}
        {opts.url && !opts.uploading ? (
          <a
            href={opts.url}
            target="_blank"
            rel="noreferrer"
            className="ml-auto shrink-0 text-[11px] font-medium text-teal-700 hover:underline"
          >
            Preview
          </a>
        ) : null}
      </div>
      {fieldError(opts.error)}
    </div>
  );

  const validateStep1 = (): boolean => {
    const trimmedFullName = fullName.trim();
    if (
      trimmedFullName.length < MIN_NAME_LENGTH ||
      trimmedFullName.length > MAX_NAME_LENGTH ||
      !NAME_REGEX.test(trimmedFullName)
    ) {
      const message = "Enter a valid full name (letters/spaces, 3–50 chars).";
      setFullNameError(message);
      showToast(message, "error");
      return false;
    }
    setFullNameError(null);
    if (!email.trim() || !EMAIL_REGEX.test(email.trim())) {
      const message = "Enter a valid email address.";
      setEmailError(message);
      showToast(message, "error");
      return false;
    }
    setEmailError(null);
    const normalizedMobile = normalizeMobileDigits(mobile);
    if (!MOBILE_REGEX.test(normalizedMobile)) {
      const message = "Enter a valid 10-digit Indian mobile number.";
      setMobileError(message);
      showToast(message, "error");
      return false;
    }
    setMobileError(null);
    return true;
  };

  const validateStep2 = (): boolean => {
    if (states.length === 0) {
      showToast("States are unavailable. Retry loading states first.", "error");
      return false;
    }
    if (!agencyTier) {
      showToast("Select an agency tier.", "error");
      return false;
    }
    const trimmedTrade = agencyName.trim();
    if (!trimmedTrade) {
      const message = "Trade / agency name is required.";
      setAgencyNameError(message);
      showToast(message, "error");
      return false;
    }
    setAgencyNameError(null);
    const trimmedLegal = legalName.trim();
    if (!hasVerifiedLegalName(trimmedLegal)) {
      const message = BANK_HOLDER_LEGAL_NAME_MISSING_MESSAGE;
      setLegalNameError(message);
      showToast(message, "error");
      return false;
    }
    setLegalNameError(null);

    let normalizedPan = panNumber.trim().toUpperCase();
    let normalizedGst = gstNumber.trim().toUpperCase();
    if (gstRegistrationType === "GST_REGISTERED") {
      if (!GST_REGEX.test(normalizedGst)) {
        const message = "Enter a valid 15-character GSTIN.";
        setGstError(message);
        showToast(message, "error");
        return false;
      }
      setGstError(null);
      normalizedPan = extractPanFromGstin(normalizedGst)?.toUpperCase() || "";
      if (!PAN_REGEX.test(normalizedPan)) {
        const message = "Could not derive a valid PAN from GSTIN.";
        setPanError(message);
        showToast(message, "error");
        return false;
      }
      setPanError(null);
      if (!gstDocumentUrl) {
        const message = "Upload GST documents first.";
        setGstDocumentError(message);
        showToast(message, "error");
        return false;
      }
      setGstDocumentError(null);
      setPanDocumentError(null);
    } else {
      normalizedGst = "";
      if (!PAN_REGEX.test(normalizedPan)) {
        const message = "Enter a valid PAN (e.g. ABCDE1234F).";
        setPanError(message);
        showToast(message, "error");
        return false;
      }
      setPanError(null);
      setGstError(null);
      setGstDocumentError(null);
      if (!panCardDocumentUrl) {
        const message = "Upload PAN card document first.";
        setPanDocumentError(message);
        showToast(message, "error");
        return false;
      }
      setPanDocumentError(null);
    }

    if (!businessAddress.trim() || !city.trim() || !state.trim()) {
      showToast("Registered address, city and state are required.", "error");
      return false;
    }
    if (!/^\d{6}$/.test(pinCode.trim())) {
      const message = "PIN code must be exactly 6 digits.";
      setPinCodeError(message);
      showToast(message, "error");
      return false;
    }
    setPinCodeError(null);

    if (!opsSameAsRegistered) {
      if (
        !operationalAddress.trim() ||
        !operationalCity.trim() ||
        !operationalState.trim() ||
        !/^\d{6}$/.test(operationalPinCode.trim())
      ) {
        showToast(
          "Complete operational address or mark it same as registered.",
          "error",
        );
        return false;
      }
    }
    return true;
  };

  const validateStep3 = (): boolean => {
    if (!hasVerifiedLegalName(legalName)) {
      const message = BANK_HOLDER_LEGAL_NAME_MISSING_MESSAGE;
      setAccountHolderNameError(message);
      showToast(message, "error");
      return false;
    }
    setAccountHolderNameError(null);
    const normalizedAccount = accountNumber.trim();
    if (!/^\d{9,18}$/.test(normalizedAccount)) {
      const message = "Account number must be 9 to 18 digits.";
      setAccountNumberError(message);
      showToast(message, "error");
      return false;
    }
    setAccountNumberError(null);
    if (confirmAccountNumber.trim() !== normalizedAccount) {
      const message = "Account number and confirmation do not match.";
      setConfirmAccountError(message);
      showToast(message, "error");
      return false;
    }
    setConfirmAccountError(null);
    const normalizedIfsc = ifscCode.trim().toUpperCase();
    if (!IFSC_REGEX.test(normalizedIfsc)) {
      const message =
        "IFSC must be 11 characters: 4 letters + 0 + 6 alphanumeric.";
      setIfscError(message);
      showToast(message, "error");
      return false;
    }
    setIfscError(null);
    const trimmedBankName = bankName.trim();
    if (
      !trimmedBankName ||
      trimmedBankName.length > MAX_BANK_NAME_LENGTH ||
      !NAME_REGEX.test(trimmedBankName)
    ) {
      const message = "Enter a valid bank name (letters/spaces).";
      setBankNameError(message);
      showToast(message, "error");
      return false;
    }
    setBankNameError(null);
    if (!cancelledChequeDocumentUrl) {
      const message = "Upload a cancelled cheque first.";
      setChequeDocumentError(message);
      showToast(message, "error");
      return false;
    }
    setChequeDocumentError(null);
    if (!termsAccepted) {
      showToast("Confirm the information is accurate before submitting.", "error");
      return false;
    }
    return true;
  };

  const goNext = () => {
    if (step === 1) {
      if (!validateStep1()) return;
      setStep(2);
      return;
    }
    if (step === 2) {
      if (uploadingGst || uploadingPan) {
        showToast("Wait for document upload to finish.", "error");
        return;
      }
      if (!validateStep2()) return;
      setStep(3);
    }
  };

  const goPrev = () => {
    if (step > 1) setStep((step - 1) as 1 | 2 | 3);
  };

  const canSubmit =
    termsAccepted &&
    !loadingStates &&
    states.length > 0 &&
    !uploadingGst &&
    !uploadingPan &&
    !uploadingCheque &&
    !submitting &&
    !loadingRecord;

  const handleSubmit = async () => {
    if (submitting) return;
    if (!validateStep1()) {
      setStep(1);
      return;
    }
    if (!validateStep2()) {
      setStep(2);
      return;
    }
    if (!validateStep3()) return;

    const trimmedFullName = fullName.trim();
    const normalizedMobile = normalizeMobileDigits(mobile);
    const trimmedTrade = agencyName.trim();
    const trimmedLegal = legalName.trim();
    let normalizedPan = panNumber.trim().toUpperCase();
    let normalizedGst = gstNumber.trim().toUpperCase();
    if (gstRegistrationType === "GST_REGISTERED") {
      normalizedPan = extractPanFromGstin(normalizedGst)?.toUpperCase() || "";
    } else {
      normalizedGst = "";
    }
    const normalizedAccount = accountNumber.trim();
    const normalizedIfsc = ifscCode.trim().toUpperCase();
    const trimmedBankName = bankName.trim();

    setSubmitting(true);
    const payload = {
      title,
      fullName: trimmedFullName,
      email: email.trim(),
      mobile: normalizedMobile,
      agencyName: trimmedTrade,
      legalName: trimmedLegal,
      agencyTier: agencyTier as
        | "DIAMOND"
        | "PLATINUM"
        | "GOLD"
        | "SILVER"
        | "BRONZE",
      panNumber: normalizedPan,
      panCardDocumentUrl:
        gstRegistrationType === "GST_UNREGISTERED"
          ? panCardDocumentUrl
          : undefined,
      gstRegistrationType,
      gstNumber:
        gstRegistrationType === "GST_REGISTERED" ? normalizedGst : undefined,
      gstDocumentUrl:
        gstRegistrationType === "GST_REGISTERED" ? gstDocumentUrl : undefined,
      businessAddress: businessAddress.trim(),
      city: city.trim(),
      state: state.trim(),
      pinCode: pinCode.trim(),
      operationalAddressSameAsRegistered: opsSameAsRegistered,
      operationalAddress: opsSameAsRegistered
        ? businessAddress.trim()
        : operationalAddress.trim(),
      operationalCity: opsSameAsRegistered ? city.trim() : operationalCity.trim(),
      operationalState: opsSameAsRegistered
        ? state.trim()
        : operationalState.trim(),
      operationalPinCode: opsSameAsRegistered
        ? pinCode.trim()
        : operationalPinCode.trim(),
      accountHolderName: trimmedLegal,
      accountNumber: normalizedAccount,
      confirmAccountNumber: normalizedAccount,
      ifscCode: normalizedIfsc,
      bankName: trimmedBankName,
      cancelledChequeDocumentUrl,
      termsAccepted: true,
    };

    try {
      if (isEditMode && onboardingId) {
        await adminService.updateTravelAgentOnboarding(onboardingId, payload);
        setSubmitSuccessMessage("Application updated and resubmitted.");
      } else {
        await adminService.createTravelAgentOnboarding(payload);
        setSubmitSuccessMessage("Agent onboarding submitted successfully.");
      }
      setShowSubmitSuccessModal(true);
    } catch (err) {
      showToast(getApiErrorMessage(err, "Could not submit onboarding."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-0 bg-slate-50/60 pb-4">
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />

      <div className="mx-auto w-full max-w-4xl px-3 py-2 sm:px-4">
        <header className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to={ROUTES.AGENTS.LIST}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Agents
            </Link>
            <h1 className="text-sm font-semibold text-slate-900">
              {isEditMode ? "Update agent onboarding" : "Add travel agent"}
            </h1>
          </div>
        </header>

        {loadingRecord && (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading application…
          </div>
        )}

        {!loadingRecord && loadError && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-medium">{loadError}</p>
            <Link
              to={ROUTES.AGENTS.LIST}
              className="mt-2 inline-block font-medium text-emerald-700 hover:underline"
            >
              Return to agents list
            </Link>
          </div>
        )}

        {!loadingRecord && !loadError && (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <nav
              className="flex gap-1 border-b border-slate-100 bg-slate-100/80 p-0.5"
              aria-label="Onboarding steps"
            >
              {STEPS.map((s) => {
                const Icon = s.icon;
                const active = step === s.id;
                const done = step > s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      if (done || active) setStep(s.id);
                    }}
                    className={cn(
                      "inline-flex min-h-8 flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium leading-none transition-colors",
                      active && "bg-white text-[#2f3d95] shadow-sm",
                      done &&
                        !active &&
                        "text-emerald-800 hover:bg-white/80",
                      !active && !done && "cursor-default text-slate-400",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-3.5 w-3.5 shrink-0",
                        active && "text-[#2f3d95]",
                        done && !active && "text-emerald-600",
                        !active && !done && "text-slate-400",
                      )}
                    />
                    {s.label}
                  </button>
                );
              })}
            </nav>
            <div
              className={cn(
                "px-3 py-2.5 sm:px-4",
                step === 2 && "flex flex-col",
              )}
            >
              {step === 1 && (
                <div className="mx-auto w-full max-w-lg">
                  <StepHeader
                    icon={User}
                    title="Personal details"
                    stepNum={1}
                    minimal
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Select
                      id="agentTitle"
                      label="Title"
                      required
                      labelSize="compact"
                      labelIcon={UserRound}
                      labelIconTheme="violet"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      options={TITLE_OPTIONS}
                      placeholder="Title"
                      className="h-8 py-1 text-sm"
                    />
                    <div>
                      <FormFieldLabel
                        icon={User}
                        theme="indigo"
                        htmlFor="fullName"
                        required
                        size="compact"
                      >
                        Full name
                      </FormFieldLabel>
                      <Input
                        id="fullName"
                        required
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          if (fullNameError) setFullNameError(null);
                        }}
                        maxLength={MAX_NAME_LENGTH}
                        className={cn(
                          FIELD_INPUT_CLASS,
                          fullNameError && "border-rose-400",
                        )}
                      />
                      {fieldError(fullNameError)}
                    </div>
                    <div className="sm:col-span-2">
                      <FormFieldLabel
                        icon={Mail}
                        theme="blue"
                        htmlFor="email"
                        required
                        size="compact"
                      >
                        Email
                      </FormFieldLabel>
                      <Input
                        id="email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (emailError) setEmailError(null);
                        }}
                        maxLength={MAX_EMAIL_LENGTH}
                        className={cn(
                          FIELD_INPUT_CLASS,
                          emailError && "border-rose-400",
                        )}
                      />
                      {fieldError(emailError)}
                    </div>
                    <div className="sm:col-span-2">
                      <FormFieldLabel
                        icon={Phone}
                        theme="emerald"
                        htmlFor="mobile"
                        required
                        size="compact"
                      >
                        Mobile (+91)
                      </FormFieldLabel>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-600">
                          +91
                        </span>
                        <Input
                          id="mobile"
                          required
                          value={mobile}
                          onChange={(e) => {
                            setMobile(normalizeMobileDigits(e.target.value));
                            if (mobileError) setMobileError(null);
                          }}
                          placeholder="9876543210"
                          maxLength={10}
                          className={cn(
                            "h-8 font-mono",
                            mobileError && "border-rose-400",
                          )}
                        />
                      </div>
                      {fieldError(mobileError)}
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="flex flex-col">
                  <StepHeader
                    icon={Building2}
                    title="Agency & GST"
                    stepNum={2}
                    minimal
                  />
                  <div className="grid gap-2 lg:grid-cols-2 lg:items-start">
                    <AgencyPanel
                      icon={IdCard}
                      title="Identity & tax"
                      dense
                    >
                      <div>
                        <FormFieldLabel
                          icon={FileCheck}
                          theme="amber"
                          required
                          size="compact"
                        >
                          GST registration
                        </FormFieldLabel>
                        <div className="mt-0.5 flex gap-0.5 rounded-md border border-slate-200 bg-slate-100 p-0.5">
                          {GST_TYPE_OPTIONS.map((opt) => {
                            const active = gstRegistrationType === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                  const next =
                                    opt.value as GstRegistrationType;
                                  setGstRegistrationType(next);
                                  setGstError(null);
                                  setPanError(null);
                                  setGstDocumentError(null);
                                  setPanDocumentError(null);
                                  if (next === "GST_UNREGISTERED") {
                                    setGstNumber("");
                                    setGstDocumentUrl("");
                                    setGstFileLabel(null);
                                  } else {
                                    setPanCardDocumentUrl("");
                                    setPanFileLabel(null);
                                  }
                                }}
                                className={cn(
                                  "flex min-h-8 flex-1 items-center justify-center rounded px-2 text-center text-[11px] font-semibold leading-tight transition-colors",
                                  active
                                    ? "bg-white text-[#2f3d95] shadow-sm"
                                    : "text-slate-500 hover:bg-white/60 hover:text-slate-700",
                                )}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <FormFieldLabel
                          icon={IdCard}
                          theme="indigo"
                          htmlFor="legalName"
                          required
                          size="compact"
                        >
                          Legal name
                        </FormFieldLabel>
                        <Input
                          id="legalName"
                          required
                          value={legalName}
                          onChange={(e) => {
                            setLegalName(e.target.value);
                            if (legalNameError) setLegalNameError(null);
                            if (accountHolderNameError)
                              setAccountHolderNameError(null);
                          }}
                          placeholder="Verified legal / bank holder name"
                          maxLength={MAX_LEGAL_NAME_LENGTH}
                            className={cn(
                              FIELD_INPUT_CLASS,
                              legalNameError && "border-rose-400",
                            )}
                        />
                        {fieldError(legalNameError)}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <FormFieldLabel
                            icon={Building2}
                            theme="purple"
                            htmlFor="agencyName"
                            required
                            size="compact"
                          >
                            Trade name
                          </FormFieldLabel>
                          <Input
                            id="agencyName"
                            required
                            value={agencyName}
                            onChange={(e) => {
                              setAgencyName(e.target.value);
                              if (agencyNameError) setAgencyNameError(null);
                            }}
                            maxLength={MAX_AGENCY_NAME_LENGTH}
                            className={cn(
                              FIELD_INPUT_CLASS,
                              agencyNameError && "border-rose-400",
                            )}
                          />
                          {fieldError(agencyNameError)}
                        </div>
                        <div>
                          <Select
                            label="Tier"
                            required
                            labelSize="compact"
                            labelIcon={Building2}
                            labelIconTheme="indigo"
                            value={agencyTier}
                            onChange={(e) =>
                              setAgencyTier(e.target.value as AgencyTierValue)
                            }
                            options={AGENCY_TIER_OPTIONS}
                            placeholder="Tier"
                          />
                        </div>
                      </div>
                      {gstRegistrationType === "GST_REGISTERED" ? (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label htmlFor="gstNumber" className={FIELD_LABEL_CLASS}>
                              GSTIN
                              <span className="ml-0.5 text-red-500">*</span>
                            </Label>
                            <Input
                              id="gstNumber"
                              required
                              value={gstNumber}
                              onChange={(e) => {
                                setGstNumber(e.target.value.toUpperCase());
                                if (gstError) setGstError(null);
                              }}
                              maxLength={15}
                              className={cn(
                                FIELD_INPUT_CLASS,
                                "font-mono uppercase",
                                gstError && "border-rose-400",
                              )}
                            />
                            {fieldError(gstError)}
                          </div>
                          <div>
                            <Label htmlFor="panFromGst" className={FIELD_LABEL_CLASS}>
                              PAN (from GSTIN)
                            </Label>
                            <div className="relative mt-0.5">
                              <Input
                                id="panFromGst"
                                value={panNumber}
                                readOnly
                                disabled
                                className={cn(
                                  FIELD_INPUT_CLASS,
                                  "bg-slate-50 pr-7 font-mono uppercase text-slate-600",
                                )}
                              />
                              <Lock className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                            </div>
                            {fieldError(panError)}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <Label htmlFor="panNumber" className={FIELD_LABEL_CLASS}>
                            PAN<span className="ml-0.5 text-red-500">*</span>
                          </Label>
                          <Input
                            id="panNumber"
                            required
                            value={panNumber}
                            onChange={(e) => {
                              setPanNumber(
                                e.target.value
                                  .toUpperCase()
                                  .replace(/[^A-Z0-9]/g, "")
                                  .slice(0, 10),
                              );
                              if (panError) setPanError(null);
                            }}
                            maxLength={10}
                            className={cn(
                              FIELD_INPUT_CLASS,
                              "font-mono uppercase",
                              panError && "border-rose-400",
                            )}
                          />
                          {fieldError(panError)}
                        </div>
                      )}
                      <div>
                        {gstRegistrationType === "GST_REGISTERED"
                          ? uploadRow("gst", {
                              label: "GST documents",
                              url: gstDocumentUrl,
                              fileLabel: gstFileLabel,
                              uploading: uploadingGst,
                              error: gstDocumentError,
                              compact: true,
                            })
                          : uploadRow("pan", {
                              label: "PAN card document",
                              url: panCardDocumentUrl,
                              fileLabel: panFileLabel,
                              uploading: uploadingPan,
                              error: panDocumentError,
                              compact: true,
                            })}
                      </div>
                    </AgencyPanel>

                    <AgencyPanel
                      icon={MapPin}
                      title="Addresses"
                      dense
                      className={
                        !opsSameAsRegistered
                          ? "overflow-y-auto"
                          : undefined
                      }
                    >
                      <div>
                        <Label htmlFor="businessAddress" className={FIELD_LABEL_CLASS}>
                          Registered address
                          <span className="ml-0.5 text-red-500">*</span>
                        </Label>
                        <Input
                          id="businessAddress"
                          required
                          value={businessAddress}
                          onChange={(e) => setBusinessAddress(e.target.value)}
                          maxLength={MAX_BUSINESS_ADDRESS_LENGTH}
                          className={FIELD_INPUT_CLASS}
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <Select
                            label="State"
                            required
                            labelSize="compact"
                            labelIcon={MapPin}
                            labelIconTheme="rose"
                            value={state}
                            onChange={(e) => setState(e.target.value)}
                            options={
                              loadingStates
                                ? [{ value: "", label: "Loading…" }]
                                : states.length > 0
                                  ? states.map((item) => ({
                                      value: item.name,
                                      label: item.name,
                                    }))
                                  : [{ value: "", label: "Unavailable" }]
                            }
                            placeholder="State"
                            disabled={loadingStates || states.length === 0}
                          />
                          {statesError ? (
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <p className="truncate text-[10px] font-medium text-amber-700">
                                Load failed
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  setStatesReloadKey((k) => k + 1)
                                }
                                className="inline-flex items-center gap-1 text-[10px] font-medium text-teal-700 hover:underline"
                              >
                                <RefreshCw className="h-2.5 w-2.5" />
                                Retry
                              </button>
                            </div>
                          ) : null}
                        </div>
                        <div>
                          <FormFieldLabel
                            icon={MapPin}
                            theme="cyan"
                            htmlFor="city"
                            required
                            size="compact"
                          >
                            City
                          </FormFieldLabel>
                          <Input
                            id="city"
                            required
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            maxLength={MAX_CITY_LENGTH}
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <FormFieldLabel
                            icon={Hash}
                            theme="amber"
                            htmlFor="pinCode"
                            required
                            size="compact"
                          >
                            PIN
                          </FormFieldLabel>
                          <Input
                            id="pinCode"
                            required
                            value={pinCode}
                            onChange={(e) => {
                              setPinCode(
                                e.target.value.replace(/\D/g, "").slice(0, 6),
                              );
                              if (pinCodeError) setPinCodeError(null);
                            }}
                            className={cn(
                              FIELD_INPUT_CLASS,
                              pinCodeError && "border-rose-400",
                            )}
                          />
                          {fieldError(pinCodeError)}
                        </div>
                      </div>
                      <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={opsSameAsRegistered}
                          onChange={(e) =>
                            setOpsSameAsRegistered(e.target.checked)
                          }
                          className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-600"
                        />
                        Operational address same as registered
                      </label>
                      {!opsSameAsRegistered ? (
                        <div className="space-y-2 rounded-lg border border-dashed border-slate-200 bg-white/70 p-2">
                          <div>
                            <Label htmlFor="opsAddress" className={FIELD_LABEL_CLASS}>
                              Operational address
                              <span className="ml-0.5 text-red-500">*</span>
                            </Label>
                            <Input
                              id="opsAddress"
                              required
                              value={operationalAddress}
                              onChange={(e) =>
                                setOperationalAddress(e.target.value)
                              }
                              maxLength={MAX_BUSINESS_ADDRESS_LENGTH}
                              className={FIELD_INPUT_CLASS}
                            />
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <Label htmlFor="opsCity" className={FIELD_LABEL_CLASS}>
                                City
                                <span className="ml-0.5 text-red-500">*</span>
                              </Label>
                              <Input
                                id="opsCity"
                                required
                                value={operationalCity}
                                onChange={(e) =>
                                  setOperationalCity(e.target.value)
                                }
                                maxLength={MAX_CITY_LENGTH}
                                className={FIELD_INPUT_CLASS}
                              />
                            </div>
                            <div>
                              <Label htmlFor="opsState" className={FIELD_LABEL_CLASS}>
                                State
                                <span className="ml-0.5 text-red-500">*</span>
                              </Label>
                              <Input
                                id="opsState"
                                required
                                value={operationalState}
                                onChange={(e) =>
                                  setOperationalState(e.target.value)
                                }
                                className={FIELD_INPUT_CLASS}
                              />
                            </div>
                            <div>
                              <Label htmlFor="opsPin" className={FIELD_LABEL_CLASS}>
                                PIN
                                <span className="ml-0.5 text-red-500">*</span>
                              </Label>
                              <Input
                                id="opsPin"
                                required
                                value={operationalPinCode}
                                onChange={(e) =>
                                  setOperationalPinCode(
                                    e.target.value
                                      .replace(/\D/g, "")
                                      .slice(0, 6),
                                  )
                                }
                                className={FIELD_INPUT_CLASS}
                              />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-1 rounded-md border border-emerald-100 bg-emerald-50/70 px-2 py-1.5 text-[11px] leading-snug text-emerald-800">
                          Operational location will use the registered address.
                        </p>
                      )}
                    </AgencyPanel>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="mx-auto w-full max-w-2xl space-y-2.5">
                  <StepHeader
                    icon={Landmark}
                    title="Bank & review"
                    stepNum={3}
                    minimal
                  />
                  <section className="rounded-lg border border-slate-200 bg-slate-50/40 p-2.5">
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
                        <Landmark className="h-3 w-3" />
                      </span>
                      Bank details
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <FormFieldLabel
                          icon={User}
                          theme="indigo"
                          htmlFor="accountHolderName"
                          required
                          size="compact"
                        >
                          Account holder
                        </FormFieldLabel>
                        <div className="relative mt-1">
                          <Input
                            id="accountHolderName"
                            required
                            value={
                              hasVerifiedLegalName(legalName) ? legalName : ""
                            }
                            readOnly
                            disabled
                            maxLength={MAX_ACCOUNT_HOLDER_NAME_LENGTH}
                            className={cn(
                              FIELD_INPUT_CLASS,
                              "bg-slate-50 pr-8 text-slate-700",
                              (accountHolderNameError ||
                                !hasVerifiedLegalName(legalName)) &&
                                "border-rose-400",
                            )}
                          />
                          <Lock className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                        </div>
                        {fieldError(
                          accountHolderNameError ||
                            (!hasVerifiedLegalName(legalName)
                              ? BANK_HOLDER_LEGAL_NAME_MISSING_MESSAGE
                              : null),
                        )}
                      </div>
                      <div>
                        <FormFieldLabel
                          icon={Hash}
                          theme="cyan"
                          htmlFor="accountNumber"
                          required
                          size="compact"
                        >
                          Account number
                        </FormFieldLabel>
                        <Input
                          id="accountNumber"
                          required
                          value={accountNumber}
                          onChange={(e) => {
                            setAccountNumber(
                              e.target.value.replace(/\D/g, "").slice(0, 18),
                            );
                            if (accountNumberError) setAccountNumberError(null);
                          }}
                          className={cn(
                            FIELD_INPUT_CLASS,
                            "font-mono",
                            accountNumberError && "border-rose-400",
                          )}
                        />
                        {fieldError(accountNumberError)}
                      </div>
                      <div>
                        <FormFieldLabel
                          icon={CreditCard}
                          theme="blue"
                          htmlFor="confirmAccountNumber"
                          required
                          size="compact"
                        >
                          Confirm account
                        </FormFieldLabel>
                        <Input
                          id="confirmAccountNumber"
                          required
                          value={confirmAccountNumber}
                          onChange={(e) => {
                            setConfirmAccountNumber(
                              e.target.value.replace(/\D/g, "").slice(0, 18),
                            );
                            if (confirmAccountError)
                              setConfirmAccountError(null);
                          }}
                          className={cn(
                            FIELD_INPUT_CLASS,
                            "font-mono",
                            confirmAccountError && "border-rose-400",
                          )}
                        />
                        {fieldError(confirmAccountError)}
                      </div>
                      <div>
                        <FormFieldLabel
                          icon={Landmark}
                          theme="amber"
                          htmlFor="ifscCode"
                          required
                          size="compact"
                        >
                          IFSC
                        </FormFieldLabel>
                        <Input
                          id="ifscCode"
                          required
                          value={ifscCode}
                          onChange={(e) => {
                            const formatted = e.target.value
                              .toUpperCase()
                              .replace(/[^A-Z0-9]/g, "")
                              .slice(0, 11);
                            let next = formatted
                              .slice(0, 4)
                              .replace(/[^A-Z]/g, "");
                            if (formatted.length > 4) next += "0";
                            if (formatted.length > 5) {
                              next += formatted
                                .slice(5)
                                .replace(/[^A-Z0-9]/g, "");
                            }
                            setIfscCode(next.slice(0, 11));
                            if (ifscError) setIfscError(null);
                          }}
                          maxLength={11}
                          className={cn(
                            FIELD_INPUT_CLASS,
                            "font-mono uppercase",
                            ifscError && "border-rose-400",
                          )}
                        />
                        {fieldError(ifscError)}
                      </div>
                      <div>
                        <FormFieldLabel
                          icon={Building2}
                          theme="emerald"
                          htmlFor="bankName"
                          required
                          size="compact"
                        >
                          Bank name
                        </FormFieldLabel>
                        <Input
                          id="bankName"
                          required
                          value={bankName}
                          onChange={(e) => {
                            setBankName(e.target.value);
                            if (bankNameError) setBankNameError(null);
                          }}
                          maxLength={MAX_BANK_NAME_LENGTH}
                          className={cn(
                            FIELD_INPUT_CLASS,
                            bankNameError && "border-rose-400",
                          )}
                        />
                        {fieldError(bankNameError)}
                      </div>
                      <div className="sm:col-span-2">
                        {uploadRow("cheque", {
                          label: "Cancelled cheque",
                          url: cancelledChequeDocumentUrl,
                          fileLabel: chequeFileLabel,
                          uploading: uploadingCheque,
                          error: chequeDocumentError,
                        })}
                      </div>
                    </div>
                  </section>

                  <section className="rounded-lg border border-slate-200 bg-slate-50/30 p-2.5">
                    <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-100 text-slate-600 ring-1 ring-slate-200">
                        <FileText className="h-3 w-3" />
                      </span>
                      Quick review
                    </h3>
                    <div className="grid gap-2 text-[11px] leading-snug text-slate-600 sm:grid-cols-3">
                      <div>
                        <p className="font-semibold text-slate-800">Personal</p>
                        <p>
                          {title} {fullName || "—"}
                        </p>
                        <p>{email || "—"}</p>
                        <p>{mobile ? `+91 ${mobile}` : "—"}</p>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800">
                          Agency / GST
                        </p>
                        <p>{gstRegistrationType.replace("_", " ")}</p>
                        <p>Legal: {legalName || "—"}</p>
                        <p>Trade: {agencyName || "—"}</p>
                        <p>
                          {gstRegistrationType === "GST_REGISTERED"
                            ? `GSTIN: ${gstNumber || "—"}`
                            : `PAN: ${panNumber || "—"}`}
                        </p>
                        <p>
                          Docs:{" "}
                          {gstRegistrationType === "GST_REGISTERED"
                            ? gstDocumentUrl
                              ? "GST uploaded"
                              : "GST missing"
                            : panCardDocumentUrl
                              ? "PAN uploaded"
                              : "PAN missing"}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800">Bank</p>
                        <p>Holder: {legalName || "—"}</p>
                        <p>A/C: {accountNumber || "—"}</p>
                        <p>IFSC: {ifscCode || "—"}</p>
                        <p>
                          Cheque:{" "}
                          {cancelledChequeDocumentUrl ? "Uploaded" : "Missing"}
                        </p>
                      </div>
                    </div>
                  </section>

                  <section className="rounded-lg border border-[#2f3d95]/15 bg-[#eef2ff]/40 p-2.5">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#2f3d95]" />
                      Declarations
                    </div>
                    <div className="text-xs text-slate-700">
                      <label className="flex cursor-pointer items-start gap-2">
                        <input
                          type="checkbox"
                          checked={termsAccepted}
                          onChange={(e) => setTermsAccepted(e.target.checked)}
                          className="mt-1 h-4 w-4 rounded border-gray-300 text-emerald-600"
                        />
                        <span>
                          I confirm the information provided is accurate.
                        </span>
                      </label>
                    </div>
                  </section>
                </div>
              )}
            </div>

            <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-3 py-2.5 sm:px-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={goPrev}
                disabled={step === 1 || submitting}
                className="h-8 gap-1"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </Button>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(ROUTES.AGENTS.LIST)}
                  className="h-8 px-2.5"
                >
                  Cancel
                </Button>
                {step < 3 ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={goNext}
                    disabled={
                      submitting ||
                      (step === 2 && (uploadingGst || uploadingPan))
                    }
                    className="h-8 gap-1 border-0 bg-[#2f3d95] px-4 hover:bg-[#263278]"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => void handleSubmit()}
                    disabled={!canSubmit || uploadingCheque}
                    isLoading={submitting}
                    className="h-8 min-w-[120px] border-0 bg-emerald-700 hover:bg-emerald-800"
                  >
                    {isEditMode ? "Save & resubmit" : "Submit"}
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {showSubmitSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-2xl border border-emerald-100 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Form submitted
                </h3>
                <p className="mt-1 text-sm text-gray-600">
                  {submitSuccessMessage}
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  setShowSubmitSuccessModal(false);
                  navigate(ROUTES.AGENTS.LIST);
                }}
                className="min-w-24"
              >
                OK
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
