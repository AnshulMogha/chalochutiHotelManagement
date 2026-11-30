import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Link } from "react-router";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Landmark,
  Loader2,
  Lock,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Toast, useToast } from "@/components/ui/Toast";
import { Input } from "@/components/ui/Input";
import {
  adminService,
  type Document,
  type DocumentType,
  type FinanceData,
  isFinanceBankVerified,
} from "@/features/admin/services/adminService";
import {
  getDocumentId,
  getStoredDocumentUrl,
  usesSignedDocumentDownloadUrls,
} from "@/features/admin/services/documentDownloadUrl";
import { cn } from "@/lib/utils";
import {
  GSTIN_PAN_MISMATCH_MESSAGE,
  gstinMatchesPan,
} from "@/lib/gstinPanConsistency";
import {
  BANK_HOLDER_LEGAL_NAME_MISSING_MESSAGE,
  hasVerifiedLegalName,
} from "@/lib/legalNameMatch";
import { useAuth } from "@/hooks";
import { canEditHotelFinanceDetails } from "@/lib/permissions";
import {
  canVerifyHotelBank,
  canViewHotelGstChangeMis,
  canViewVendorBankVerificationMis,
  isHotelOwner,
} from "@/constants/roles";
import { ROUTES } from "@/constants";
import { extractErrorMessage, extractFieldErrors } from "@/features/reports/components/ReportJsonPanel";
import { formatStatusLabel } from "@/features/reports/components/reportUiHelpers";
import { vendorBankChangeService } from "@/features/reports/services/vendorBankChangeService";
import type { VendorBankChangeRequest } from "@/features/reports/services/vendorBankChangeTypes";
import { hotelGstChangeService } from "@/features/reports/services/hotelGstChangeService";
import type { HotelGstChangeRequest } from "@/features/reports/services/hotelGstChangeTypes";
import { VendorBeneficiaryStatusPill } from "@/features/reports/components/vendorBeneficiaryUi";
import {
  FinanceBankBadge,
  FinanceFieldHint,
  FinanceFieldLabel,
  FinanceFieldWrap,
  FinancePageLoader,
  FinanceSectionCard,
  FinanceSectionHeader,
  FinanceTextarea,
} from "./financeTabUi";

interface FinanceTabProps {
  hotelId: string;
}

const BUSINESS_FIELDS: (keyof FinanceData)[] = [
  "gstin",
  "pan",
  "businessName",
  "businessAddress",
];

const FINANCE_REVIEW_DOC_TYPES: Array<{
  type: DocumentType;
  label: string;
}> = [
  { type: "GST_CERTIFICATE", label: "GST Certificate" },
  { type: "CANCELLED_CHEQUE", label: "Cancelled Cheque" },
  { type: "AGREEMENT", label: "Agreement" },
];

const BANK_FIELDS: (keyof FinanceData)[] = [
  "bankAccountHolderName",
  "bankAccountNumber",
  "bankName",
  "bankIfsc",
  "bankBranch",
];

const MAX_CHEQUE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_CHEQUE_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const EMPTY_FINANCE: FinanceData = {
  gstin: "",
  pan: "",
  businessName: "",
  businessAddress: "",
  bankAccountHolderName: "",
  bankAccountNumber: "",
  bankName: "",
  bankIfsc: "",
  bankBranch: "",
};

function financeSnapshot(data: FinanceData): string {
  const {
    bankProofDocumentKey: _proof,
    gstCertificateDocumentKey: _gstProof,
    ...rest
  } = data;
  return JSON.stringify(rest);
}

function parseSavedSnapshot(snapshot: string): FinanceData {
  if (!snapshot) return { ...EMPTY_FINANCE };
  try {
    return { ...EMPTY_FINANCE, ...(JSON.parse(snapshot) as FinanceData) };
  } catch {
    return { ...EMPTY_FINANCE };
  }
}

function pickFields(
  source: FinanceData,
  fields: (keyof FinanceData)[],
): Partial<FinanceData> {
  const out: Partial<FinanceData> = {};
  for (const field of fields) {
    out[field] = source[field];
  }
  return out;
}

function sectionDirty(
  formData: FinanceData,
  lastSavedSnapshot: string,
  fields: (keyof FinanceData)[],
): boolean {
  const hasInput = fields.some(
    (field) => String(formData[field] || "").trim().length > 0,
  );
  if (!lastSavedSnapshot) return hasInput;
  const saved = parseSavedSnapshot(lastSavedSnapshot);
  return fields.some(
    (field) =>
      String(formData[field] || "").trim() !== String(saved[field] || "").trim(),
  );
}

function isAllowedChequeFile(file: File) {
  const lower = file.name.toLowerCase();
  const hasExt =
    lower.endsWith(".pdf") ||
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".png") ||
    lower.endsWith(".webp");
  return ALLOWED_CHEQUE_MIME.has(file.type) || hasExt;
}

export function FinanceTab({ hotelId }: FinanceTabProps) {
  const { user } = useAuth();
  const canEditFinance = canEditHotelFinanceDetails(user);
  const hotelOwnerLocksTaxIds = isHotelOwner(user?.roles);
  const canEditGstinPan = canEditFinance && !hotelOwnerLocksTaxIds;
  /** Compact two-column finance layout + change-history strips for all finance roles. */
  const compactFinanceUi = true;
  const canViewFinanceDocuments = canVerifyHotelBank(user?.roles);
  const { toast, showToast, hideToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [savingBusiness, setSavingBusiness] = useState(false);
  const [savingBank, setSavingBank] = useState(false);
  const [reviewDocuments, setReviewDocuments] = useState<Document[]>([]);
  const [viewingDocId, setViewingDocId] = useState<number | null>(null);
  const [bankVerificationStatus, setBankVerificationStatus] = useState<
    string | null
  >(null);
  const [bankVerifiedAt, setBankVerifiedAt] = useState<string | null>(null);
  const [bankVerifiedName, setBankVerifiedName] = useState<string | null>(null);
  const [bankCorrectionRequired, setBankCorrectionRequired] = useState(false);
  const [bankCorrectionRemarks, setBankCorrectionRemarks] = useState<
    string | null
  >(null);
  const [bankCorrectionReason, setBankCorrectionReason] = useState<
    string | null
  >(null);
  const [bankCorrectionAt, setBankCorrectionAt] = useState<string | null>(null);
  const [saveFieldErrors, setSaveFieldErrors] = useState<
    Partial<Record<keyof FinanceData, string>>
  >({});
  const [lastSavedSnapshot, setLastSavedSnapshot] = useState("");
  const [bankChangeRequest, setBankChangeRequest] =
    useState<VendorBankChangeRequest | null>(null);
  const [existingCheque, setExistingCheque] = useState<Document | null>(null);
  const [chequeFile, setChequeFile] = useState<File | null>(null);
  const [chequeError, setChequeError] = useState<string | null>(null);
  const [existingGstCert, setExistingGstCert] = useState<Document | null>(null);
  const [gstCertFile, setGstCertFile] = useState<File | null>(null);
  const [gstCertError, setGstCertError] = useState<string | null>(null);
  const [gstChangeRequest, setGstChangeRequest] =
    useState<HotelGstChangeRequest | null>(null);
  const [gstRequestGstin, setGstRequestGstin] = useState("");
  const [gstRequestBusinessName, setGstRequestBusinessName] = useState("");
  const [gstRequestBusinessAddress, setGstRequestBusinessAddress] =
    useState("");
  const [gstRequestFile, setGstRequestFile] = useState<File | null>(null);
  const [gstRequestError, setGstRequestError] = useState<string | null>(null);
  const [submittingGstRequest, setSubmittingGstRequest] = useState(false);
  const [showGstChangeForm, setShowGstChangeForm] = useState(false);
  const [historyKind, setHistoryKind] = useState<"bank" | "gst" | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [bankHistory, setBankHistory] = useState<VendorBankChangeRequest[]>([]);
  const [gstHistory, setGstHistory] = useState<HotelGstChangeRequest[]>([]);
  const chequeInputRef = useRef<HTMLInputElement>(null);
  const gstCertInputRef = useRef<HTMLInputElement>(null);
  const gstRequestInputRef = useRef<HTMLInputElement>(null);
  const canViewBankVerificationMis = canViewVendorBankVerificationMis(
    user?.roles,
  );
  const canViewGstChangeMis = canViewHotelGstChangeMis(user?.roles);
  const isBankVerified = isFinanceBankVerified(bankVerificationStatus);
  const isFinanceViewer = !canEditFinance;
  const [formData, setFormData] = useState<FinanceData>({ ...EMPTY_FINANCE });
  const businessDirty = useMemo(
    () => sectionDirty(formData, lastSavedSnapshot, BUSINESS_FIELDS),
    [formData, lastSavedSnapshot],
  );
  const bankDirty = useMemo(
    () => sectionDirty(formData, lastSavedSnapshot, BANK_FIELDS),
    [formData, lastSavedSnapshot],
  );
  const gstinDirty = useMemo(() => {
    if (!lastSavedSnapshot) {
      return String(formData.gstin || "").trim().length > 0;
    }
    const saved = parseSavedSnapshot(lastSavedSnapshot);
    return (
      String(formData.gstin || "").trim().toUpperCase() !==
      String(saved.gstin || "").trim().toUpperCase()
    );
  }, [formData.gstin, lastSavedSnapshot]);
  const gstCertRequired = canEditGstinPan && gstinDirty;
  const saving = savingBusiness || savingBank;

  const fetchGstChange = useCallback(async () => {
    try {
      const latest = await hotelGstChangeService.getLatest(hotelId);
      setGstChangeRequest(latest);
    } catch {
      setGstChangeRequest(null);
    }
  }, [hotelId]);

  const openBankHistory = useCallback(async () => {
    setHistoryKind("bank");
    setHistoryLoading(true);
    try {
      const rows = await vendorBankChangeService.listHistory("HOTEL", hotelId);
      setBankHistory(rows);
    } catch (error) {
      setBankHistory(bankChangeRequest ? [bankChangeRequest] : []);
      showToast(extractErrorMessage(error), "error");
    } finally {
      setHistoryLoading(false);
    }
  }, [bankChangeRequest, hotelId, showToast]);

  const openGstHistory = useCallback(async () => {
    setHistoryKind("gst");
    setHistoryLoading(true);
    try {
      const rows = await hotelGstChangeService.listHistory(hotelId);
      setGstHistory(rows);
    } catch (error) {
      setGstHistory(gstChangeRequest ? [gstChangeRequest] : []);
      showToast(extractErrorMessage(error), "error");
    } finally {
      setHistoryLoading(false);
    }
  }, [gstChangeRequest, hotelId, showToast]);

  const fetchBankChange = useCallback(async () => {
    try {
      const latest = await vendorBankChangeService.getLatest("HOTEL", hotelId);
      if (
        latest &&
        canViewBankVerificationMis &&
        (latest.status === "PENDING_APPROVAL" || latest.status === "REJECTED")
      ) {
        try {
          // Finance viewers get full account numbers via getById (getLatest is masked).
          const full = await vendorBankChangeService.getById(latest.id);
          setBankChangeRequest(full);
          return;
        } catch {
          // Fall back to masked latest.
        }
      }
      setBankChangeRequest(latest);
    } catch {
      setBankChangeRequest(null);
    }
  }, [canViewBankVerificationMis, hotelId]);

  const fetchCancelledCheque = useCallback(async () => {
    try {
      const docs = await adminService.getDocuments(hotelId);
      const cheque =
        docs.find((doc) => doc.docType === "CANCELLED_CHEQUE") ?? null;
      const gstCert =
        docs.find((doc) => doc.docType === "GST_CERTIFICATE") ?? null;
      setExistingCheque(cheque);
      setExistingGstCert(gstCert);
      if (canViewFinanceDocuments) {
        setReviewDocuments(Array.isArray(docs) ? docs : []);
      } else {
        setReviewDocuments([]);
      }
    } catch {
      setExistingCheque(null);
      setExistingGstCert(null);
      setReviewDocuments([]);
    }
  }, [canViewFinanceDocuments, hotelId]);

  const handleViewFinanceDocument = async (document: Document) => {
    const docId = getDocumentId(document);
    setViewingDocId(docId);
    try {
      let url = "";
      if (usesSignedDocumentDownloadUrls()) {
        if (docId == null) {
          showToast("Document id missing", "error");
          return;
        }
        const data = await adminService.getHotelDocumentDownloadUrl(
          hotelId,
          docId,
        );
        url = String(data.downloadUrl || "").trim();
      } else {
        url = getStoredDocumentUrl(document);
      }
      if (!url) {
        showToast("Document URL not available", "error");
        return;
      }
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      console.error("Error opening finance document:", error);
      showToast("Failed to open document", "error");
    } finally {
      setViewingDocId(null);
    }
  };

  const fetchFinance = useCallback(async () => {
    setLoading(true);
    setFormData({ ...EMPTY_FINANCE });
    setBankVerificationStatus(null);
    setBankVerifiedAt(null);
    setBankVerifiedName(null);
    setBankCorrectionRequired(false);
    setBankCorrectionRemarks(null);
    setBankCorrectionReason(null);
    setBankCorrectionAt(null);
    setLastSavedSnapshot("");
    setChequeFile(null);
    setChequeError(null);
    setGstCertFile(null);
    setGstCertError(null);
    setGstRequestFile(null);
    setGstRequestError(null);
    if (chequeInputRef.current) chequeInputRef.current.value = "";
    if (gstCertInputRef.current) gstCertInputRef.current.value = "";
    if (gstRequestInputRef.current) gstRequestInputRef.current.value = "";

    try {
      const response = await adminService.getHotelFinance(hotelId);
      if (response.finances && response.finances.length > 0) {
        const financeData = response.finances[0];
        const businessName = financeData.businessName || "";
        const nextFormData: FinanceData = {
          ...EMPTY_FINANCE,
          gstin: financeData.gstin || "",
          pan: financeData.pan || "",
          businessName,
          businessAddress: financeData.businessAddress || "",
          // Holder is always verified GST legal name (businessName) — ignore stored/FE edits.
          bankAccountHolderName: businessName,
          bankAccountNumber: financeData.bankAccountNumber || "",
          bankName: financeData.bankName || "",
          bankIfsc: financeData.bankIfsc || "",
          bankBranch: financeData.bankBranch || "",
        };
        setFormData(nextFormData);
        setLastSavedSnapshot(financeSnapshot(nextFormData));
        setGstRequestGstin(nextFormData.gstin);
        setGstRequestBusinessName(nextFormData.businessName);
        setGstRequestBusinessAddress(nextFormData.businessAddress);
        setBankVerificationStatus(
          financeData.bankVerificationStatus ?? "NOT_VERIFIED",
        );
        setBankVerifiedAt(financeData.bankVerifiedAt ?? null);
        setBankVerifiedName(financeData.bankVerifiedName ?? null);
        setBankCorrectionRequired(Boolean(financeData.bankCorrectionRequired));
        setBankCorrectionRemarks(financeData.bankCorrectionRemarks ?? null);
        setBankCorrectionReason(financeData.bankCorrectionReason ?? null);
        setBankCorrectionAt(financeData.bankCorrectionAt ?? null);
      }
      await Promise.all([
        fetchBankChange(),
        fetchCancelledCheque(),
        fetchGstChange(),
      ]);
    } catch (error) {
      console.error("Error fetching finance data:", error);
    } finally {
      setLoading(false);
    }
  }, [hotelId, fetchBankChange, fetchCancelledCheque, fetchGstChange]);

  useEffect(() => {
    if (hotelId) {
      void fetchFinance();
    }
  }, [hotelId, fetchFinance]);

  const handleChange = (field: keyof FinanceData, value: string) => {
    setSaveFieldErrors((prev) => {
      if (!prev[field] && !(field === "businessName" && prev.bankAccountHolderName)) {
        return prev;
      }
      const next = { ...prev };
      delete next[field];
      if (field === "businessName") {
        delete next.bankAccountHolderName;
      }
      return next;
    });
    setFormData((prev) => {
      if (field === "businessName") {
        return {
          ...prev,
          businessName: value,
          bankAccountHolderName: value,
        };
      }
      // Account holder is system-owned — never accept manual edits.
      if (field === "bankAccountHolderName") {
        return prev;
      }
      return {
        ...prev,
        [field]: value,
      };
    });
  };

  const handleGstinChange = (value: string) => {
    const formatted = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (formatted.length <= 15) {
      handleChange("gstin", formatted);
    }
  };

  const handlePanChange = (value: string) => {
    const formatted = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (formatted.length <= 10) {
      handleChange("pan", formatted);
    }
  };

  const handleIfscChange = (value: string) => {
    const formatted = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (formatted.length <= 11) {
      let validFormat = "";
      const firstFour = formatted.substring(0, 4).replace(/[^A-Z]/g, "");
      validFormat = firstFour;
      if (formatted.length > 4) {
        if (formatted[4] === "0") {
          validFormat += "0";
        } else if (!/[A-Z]/.test(formatted[4])) {
          validFormat += "0";
        }
      }
      if (formatted.length > 5) {
        const rest = formatted.substring(5).replace(/[^0-9]/g, "");
        validFormat += rest;
      }
      if (validFormat.length > 11) {
        validFormat = validFormat.substring(0, 11);
      }
      handleChange("bankIfsc", validFormat);
    }
  };

  const validatePan = (pan: string): boolean => {
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
    return panRegex.test(pan);
  };

  const validateIfsc = (ifsc: string): boolean => {
    const ifscRegex = /^[A-Z]{4}0[0-9]{6}$/;
    return ifscRegex.test(ifsc);
  };

  const validateBusiness = (): boolean => {
    if (!formData.gstin || formData.gstin.length !== 15) {
      showToast("Please enter a valid 15-character GSTIN", "error");
      return false;
    }
    if (!formData.pan || formData.pan.length !== 10) {
      showToast("Please enter a valid 10-character PAN", "error");
      return false;
    }
    if (!validatePan(formData.pan)) {
      showToast(
        "PAN format is invalid. Format: 5 letters + 4 digits + 1 letter (e.g., ABCDE1234F)",
        "error",
      );
      return false;
    }
    if (!gstinMatchesPan(formData.gstin, formData.pan)) {
      showToast(GSTIN_PAN_MISMATCH_MESSAGE, "error");
      return false;
    }
    if (!formData.businessName.trim()) {
      showToast("Please enter business name", "error");
      return false;
    }
    if (!formData.businessAddress.trim()) {
      showToast("Please enter business address", "error");
      return false;
    }
    if (gstCertRequired && !gstCertFile) {
      setGstCertError(
        existingGstCert
          ? "Upload a new GST certificate when updating GSTIN."
          : "Upload a GST certificate when updating GSTIN.",
      );
      showToast("GST certificate is required when updating GSTIN", "error");
      return false;
    }
    return true;
  };

  const validateBank = (): boolean => {
    if (!hasVerifiedLegalName(formData.businessName)) {
      showToast(BANK_HOLDER_LEGAL_NAME_MISSING_MESSAGE, "error");
      return false;
    }
    if (!formData.gstin || formData.gstin.length !== 15) {
      showToast("Complete and verify GSTIN before submitting bank details", "error");
      return false;
    }
    if (!gstinMatchesPan(formData.gstin, formData.pan)) {
      showToast(GSTIN_PAN_MISMATCH_MESSAGE, "error");
      return false;
    }
    if (!formData.bankAccountNumber.trim()) {
      showToast("Please enter bank account number", "error");
      return false;
    }
    if (!formData.bankName.trim()) {
      showToast("Please enter bank name", "error");
      return false;
    }
    if (!formData.bankIfsc || formData.bankIfsc.length !== 11) {
      showToast("Please enter a valid 11-character IFSC code", "error");
      return false;
    }
    if (!validateIfsc(formData.bankIfsc)) {
      showToast(
        "IFSC format is invalid. Format: 4 letters + 0 + 6 digits (e.g., HDFC0001234)",
        "error",
      );
      return false;
    }
    if (!formData.bankBranch.trim()) {
      showToast("Please enter bank branch", "error");
      return false;
    }
    if (!chequeFile) {
      setChequeError(
        existingCheque
          ? "Upload a new cancelled cheque for the changed bank account."
          : "Upload a cancelled cheque to submit bank detail changes.",
      );
      showToast("Cancelled cheque is required for bank changes", "error");
      return false;
    }
    return true;
  };

  const handleChequeSelected = (file: File | null) => {
    setChequeError(null);
    if (!file) {
      setChequeFile(null);
      return;
    }
    if (!isAllowedChequeFile(file)) {
      setChequeFile(null);
      setChequeError("Use PDF, JPG, or PNG (max 5 MB).");
      return;
    }
    if (file.size > MAX_CHEQUE_SIZE_BYTES) {
      setChequeFile(null);
      setChequeError("File must be 5 MB or less.");
      return;
    }
    setChequeFile(file);
  };

  const handleGstCertSelected = (file: File | null) => {
    setGstCertError(null);
    if (!file) {
      setGstCertFile(null);
      return;
    }
    if (!isAllowedChequeFile(file)) {
      setGstCertFile(null);
      setGstCertError("Use PDF, JPG, or PNG (max 5 MB).");
      return;
    }
    if (file.size > MAX_CHEQUE_SIZE_BYTES) {
      setGstCertFile(null);
      setGstCertError("File must be 5 MB or less.");
      return;
    }
    setGstCertFile(file);
  };

  const ensureBankProofUploaded = async (): Promise<string | undefined> => {
    if (!chequeFile) return undefined;

    const existingId = existingCheque ? getDocumentId(existingCheque) : null;
    const uploaded = existingId
      ? await adminService.updateDocument(
          hotelId,
          existingId,
          chequeFile,
          "CANCELLED_CHEQUE",
        )
      : await adminService.uploadDocument(
          hotelId,
          chequeFile,
          "CANCELLED_CHEQUE",
        );

    return uploaded.storageKey?.trim() || undefined;
  };

  const ensureGstCertificateUploaded = async (): Promise<string | undefined> => {
    if (!gstCertFile) return undefined;

    const existingId = existingGstCert ? getDocumentId(existingGstCert) : null;
    const uploaded = existingId
      ? await adminService.updateDocument(
          hotelId,
          existingId,
          gstCertFile,
          "GST_CERTIFICATE",
        )
      : await adminService.uploadDocument(
          hotelId,
          gstCertFile,
          "GST_CERTIFICATE",
        );

    return uploaded.storageKey?.trim() || undefined;
  };

  const uploadGstRequestCertificate = async (): Promise<string | undefined> => {
    if (!gstRequestFile) return undefined;
    const existingId = existingGstCert ? getDocumentId(existingGstCert) : null;
    const uploaded = existingId
      ? await adminService.updateDocument(
          hotelId,
          existingId,
          gstRequestFile,
          "GST_CERTIFICATE",
        )
      : await adminService.uploadDocument(
          hotelId,
          gstRequestFile,
          "GST_CERTIFICATE",
        );
    return uploaded.storageKey?.trim() || undefined;
  };

  const handleSubmitGstChangeRequest = async () => {
    if (gstChangeRequest?.status === "PENDING") {
      showToast(
        "A GST change request is already pending. Wait for it to be processed or rejected.",
        "error",
      );
      return;
    }
    const gstin = gstRequestGstin.trim().toUpperCase();
    const businessName = gstRequestBusinessName.trim();
    const businessAddress = gstRequestBusinessAddress.trim();
    if (gstin.length !== 15) {
      showToast("Enter a valid 15-character GSTIN", "error");
      return;
    }
    if (!businessName) {
      showToast("Enter legal / business name", "error");
      return;
    }
    if (!businessAddress) {
      showToast("Enter business address", "error");
      return;
    }
    if (!gstRequestFile) {
      setGstRequestError("Upload the GST certificate for this change request.");
      showToast("GST certificate is required", "error");
      return;
    }

    setSubmittingGstRequest(true);
    setGstRequestError(null);
    try {
      const proofKey = await uploadGstRequestCertificate();
      if (!proofKey) {
        throw new Error("GST certificate upload failed");
      }
      const saved = await hotelGstChangeService.submit({
        hotelId,
        proposedGstin: gstin,
        proposedBusinessName: businessName,
        proposedBusinessAddress: businessAddress,
        gstCertificateDocumentKey: proofKey,
      });
      setGstChangeRequest(saved);
      setGstRequestFile(null);
      if (gstRequestInputRef.current) gstRequestInputRef.current.value = "";
      setShowGstChangeForm(false);
      showToast(
        "GST change request submitted for finance approval",
        "success",
      );
      await fetchCancelledCheque();
    } catch (error) {
      console.error("Error submitting GST change request:", error);
      const fieldErrors = extractFieldErrors(error);
      setGstRequestError(
        fieldErrors.gstCertificateDocumentKey ||
          fieldErrors.proposedGstin ||
          extractErrorMessage(error),
      );
      showToast(extractErrorMessage(error), "error");
    } finally {
      setSubmittingGstRequest(false);
    }
  };

  const handleSaveBusiness = async () => {
    if (!validateBusiness()) return;

    setSavingBusiness(true);
    setSaveFieldErrors({});
    setGstCertError(null);
    try {
      // Business-only payload — do not send empty bank fields (same API as bank save).
      const proofKey = gstCertRequired
        ? await ensureGstCertificateUploaded()
        : undefined;
      const payload = {
        ...pickFields(formData, BUSINESS_FIELDS),
        ...(proofKey ? { gstCertificateDocumentKey: proofKey } : {}),
      } as FinanceData;
      await adminService.updateHotelFinance(hotelId, payload);
      setGstCertFile(null);
      if (gstCertInputRef.current) gstCertInputRef.current.value = "";
      showToast("Business information saved", "success");
      await fetchFinance();
    } catch (error) {
      console.error("Error saving business information:", error);
      const fieldErrors = extractFieldErrors(error);
      setSaveFieldErrors(fieldErrors as Partial<Record<keyof FinanceData, string>>);
      if (fieldErrors.gstCertificateDocumentKey) {
        setGstCertError(fieldErrors.gstCertificateDocumentKey);
      }
      showToast(extractErrorMessage(error), "error");
    } finally {
      setSavingBusiness(false);
    }
  };

  const handleSaveBank = async () => {
    if (!validateBank()) return;

    setSavingBank(true);
    setSaveFieldErrors({});
    setChequeError(null);
    try {
      const saved = parseSavedSnapshot(lastSavedSnapshot);
      const proofKey = await ensureBankProofUploaded();
      const payload: FinanceData = {
        ...saved,
        ...pickFields(formData, BANK_FIELDS),
        // Backend also forces this; send legal name so client never overrides with stale holder.
        bankAccountHolderName: formData.businessName.trim(),
        ...(proofKey ? { bankProofDocumentKey: proofKey } : {}),
      } as FinanceData;
      await adminService.updateHotelFinance(hotelId, payload);
      setChequeFile(null);
      if (chequeInputRef.current) chequeInputRef.current.value = "";
      showToast(
        "Bank change submitted for finance approval. Live account stays unchanged until approved.",
        "success",
      );
      await fetchFinance();
    } catch (error) {
      console.error("Error saving bank information:", error);
      const fieldErrors = extractFieldErrors(error);
      setSaveFieldErrors(fieldErrors as Partial<Record<keyof FinanceData, string>>);
      if (fieldErrors.bankProofDocumentKey) {
        setChequeError(fieldErrors.bankProofDocumentKey);
      }
      showToast(extractErrorMessage(error), "error");
    } finally {
      setSavingBank(false);
    }
  };

  const gstinInvalid =
    formData.gstin.length > 0 && formData.gstin.length !== 15;
  const panLengthInvalid = formData.pan.length > 0 && formData.pan.length !== 10;
  const panFormatInvalid =
    formData.pan.length === 10 && !validatePan(formData.pan);
  const panGstinMismatch =
    formData.gstin.length === 15 &&
    formData.pan.length === 10 &&
    validatePan(formData.pan) &&
    !gstinMatchesPan(formData.gstin, formData.pan);
  const ifscLengthInvalid =
    formData.bankIfsc.length > 0 && formData.bankIfsc.length !== 11;
  const ifscFormatInvalid =
    formData.bankIfsc.length === 11 && !validateIfsc(formData.bankIfsc);

  if (loading) {
    return <FinancePageLoader message="Loading finance information..." />;
  }

  return (
    <>
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
      <div className="w-full min-w-0 space-y-2 overflow-x-hidden">
        <div className="sticky top-0 z-20 mb-0.5 border-b border-slate-200/70 bg-gray-50 py-1.5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h1 className="text-base font-bold tracking-tight text-gray-900">
                Finance
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {canViewBankVerificationMis ? (
                <Link
                  to={ROUTES.REPORTS.VENDOR_BANK_VERIFICATION}
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2f3d95] underline underline-offset-2"
                >
                  Vendor bank verification
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              ) : null}
              {canViewGstChangeMis ? (
                <Link
                  to={ROUTES.REPORTS.HOTEL_GST_CHANGE}
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2f3d95] underline underline-offset-2"
                >
                  GST change requests
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              ) : null}
            </div>
          </div>
        </div>

        <div
          className={cn(
            "grid w-full min-w-0 grid-cols-1 items-start gap-3",
            compactFinanceUi ? "lg:grid-cols-2 lg:gap-3" : "xl:grid-cols-2",
          )}
        >
        <FinanceSectionCard
          theme="emerald"
          className={cn(
            "min-w-0 overflow-hidden",
            compactFinanceUi ? "!p-2.5 sm:!p-3" : "!p-3 sm:!p-4",
          )}
        >
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <FinanceSectionHeader
              icon={Building2}
              title="Business Information"
              theme="emerald"
              className="!mb-0"
            />
            {formData.gstin ? (
              <span
                className={cn(
                  "mt-0.5 inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                  gstChangeRequest?.status === "PENDING"
                    ? "bg-amber-50 text-amber-800 ring-amber-200"
                    : gstChangeRequest?.status === "REJECTED"
                      ? "bg-rose-50 text-rose-800 ring-rose-200"
                      : "bg-emerald-50 text-emerald-800 ring-emerald-200",
                )}
              >
                {gstChangeRequest?.status === "PENDING"
                  ? "GST change pending"
                  : gstChangeRequest?.status === "REJECTED"
                    ? "GST change rejected"
                    : "GST on file"}
              </span>
            ) : null}
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <FinanceFieldWrap theme="emerald">
                <FinanceFieldLabel htmlFor="gstin" required={canEditGstinPan} theme="emerald">
                  GSTIN
                </FinanceFieldLabel>
                <Input
                  id="gstin"
                  type="text"
                  placeholder="29ABCDE1234F1Z5"
                  value={formData.gstin}
                  readOnly={!canEditGstinPan}
                  onChange={(e) => handleGstinChange(e.target.value)}
                  maxLength={15}
                  className={cn(
                    "h-9 font-mono uppercase",
                    !canEditGstinPan ? "bg-slate-50 text-slate-700" : "bg-white",
                    canEditGstinPan &&
                      (gstinInvalid ||
                        panGstinMismatch ||
                        saveFieldErrors.gstin) &&
                      "border-red-500",
                  )}
                />
                {saveFieldErrors.gstin ? (
                  <FinanceFieldHint error>{saveFieldErrors.gstin}</FinanceFieldHint>
                ) : canEditGstinPan && gstinInvalid ? (
                  <FinanceFieldHint error>
                    GSTIN must be exactly 15 characters
                  </FinanceFieldHint>
                ) : canEditGstinPan && panGstinMismatch ? (
                  <FinanceFieldHint error>
                    {GSTIN_PAN_MISMATCH_MESSAGE}
                  </FinanceFieldHint>
                ) : null}
              </FinanceFieldWrap>

              <FinanceFieldWrap theme="emerald">
                <FinanceFieldLabel htmlFor="pan" required={canEditGstinPan} theme="emerald">
                  PAN
                </FinanceFieldLabel>
                <Input
                  id="pan"
                  type="text"
                  placeholder="ABCDE1234F"
                  value={formData.pan}
                  readOnly={!canEditGstinPan}
                  onChange={(e) => handlePanChange(e.target.value)}
                  maxLength={10}
                  className={cn(
                    "h-9 font-mono uppercase",
                    !canEditGstinPan ? "bg-slate-50 text-slate-700" : "bg-white",
                    canEditGstinPan &&
                      (panLengthInvalid ||
                        panFormatInvalid ||
                        panGstinMismatch ||
                        saveFieldErrors.pan) &&
                      "border-red-500",
                  )}
                />
                {saveFieldErrors.pan ? (
                  <FinanceFieldHint error>{saveFieldErrors.pan}</FinanceFieldHint>
                ) : canEditGstinPan && panLengthInvalid ? (
                  <FinanceFieldHint error>
                    PAN must be exactly 10 characters
                  </FinanceFieldHint>
                ) : canEditGstinPan && panFormatInvalid ? (
                  <FinanceFieldHint error>
                    Invalid PAN format (5 letters + 4 digits + 1 letter)
                  </FinanceFieldHint>
                ) : canEditGstinPan && panGstinMismatch ? (
                  <FinanceFieldHint error>
                    {GSTIN_PAN_MISMATCH_MESSAGE}
                  </FinanceFieldHint>
                ) : null}
              </FinanceFieldWrap>
            </div>

            {canEditGstinPan ? (
              <FinanceFieldWrap theme="emerald">
                <FinanceFieldLabel
                  htmlFor="gstCertificate"
                  required={gstCertRequired}
                  theme="emerald"
                >
                  GST certificate
                </FinanceFieldLabel>
                <p className="mt-0.5 text-[11px] leading-snug text-emerald-700/90">
                  {gstCertRequired
                    ? "Required for GSTIN change"
                    : "Optional until GSTIN changes"}{" "}
                  · PDF, JPG or PNG · Maximum 5 MB
                </p>

                {gstCertFile ? (
                  <div className="mt-1.5 rounded-lg border border-emerald-200 bg-emerald-50/80 px-2.5 py-2">
                    <div className="flex items-start gap-2">
                      <Upload className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-emerald-950">
                          {gstCertFile.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-emerald-700">
                          New file selected
                        </p>
                      </div>
                      <button
                        type="button"
                        className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
                        aria-label="Remove selected GST certificate"
                        onClick={() => {
                          handleGstCertSelected(null);
                          if (gstCertInputRef.current) {
                            gstCertInputRef.current.value = "";
                          }
                        }}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="mt-1.5 h-7 border-emerald-300 px-2.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
                      onClick={() => gstCertInputRef.current?.click()}
                    >
                      Replace document
                    </Button>
                  </div>
                ) : existingGstCert ? (
                  <div className="mt-1.5 rounded-lg border border-emerald-100 bg-white px-2.5 py-2">
                    <div className="flex items-start gap-2">
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-slate-900">
                            {existingGstCert.fileName || "GST certificate"}
                          </p>
                          <button
                            type="button"
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                            title="Preview"
                            aria-label="Preview GST certificate"
                            onClick={() =>
                              void handleViewFinanceDocument(existingGstCert)
                            }
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                            title="Download"
                            aria-label="Download GST certificate"
                            onClick={() =>
                              void handleViewFinanceDocument(existingGstCert)
                            }
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Existing uploaded document
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="mt-1.5 h-7 border-emerald-300 px-2.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
                      onClick={() => gstCertInputRef.current?.click()}
                    >
                      Replace document
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="mt-1.5 inline-flex h-8 items-center gap-2 rounded-lg border border-dashed border-emerald-300 bg-white px-3 text-[12px] font-semibold text-emerald-800 hover:bg-emerald-50"
                    onClick={() => gstCertInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload GST certificate
                  </button>
                )}

                <input
                  ref={gstCertInputRef}
                  id="gstCertificate"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
                  className="sr-only"
                  onChange={(e) =>
                    handleGstCertSelected(e.target.files?.[0] ?? null)
                  }
                />
                {gstCertError || saveFieldErrors.gstCertificateDocumentKey ? (
                  <FinanceFieldHint error>
                    {gstCertError || saveFieldErrors.gstCertificateDocumentKey}
                  </FinanceFieldHint>
                ) : null}
              </FinanceFieldWrap>
            ) : null}

            <div className="grid grid-cols-1 gap-2">
              <FinanceFieldWrap theme="emerald">
                <FinanceFieldLabel
                  htmlFor="businessName"
                  required={!isFinanceViewer && !hotelOwnerLocksTaxIds}
                  theme="emerald"
                >
                  Business Name
                </FinanceFieldLabel>
                <Input
                  id="businessName"
                  type="text"
                  placeholder="Enter business name"
                  value={formData.businessName}
                  readOnly={isFinanceViewer || hotelOwnerLocksTaxIds}
                  onChange={(e) => handleChange("businessName", e.target.value)}
                  className={cn(
                    "h-9",
                    isFinanceViewer || hotelOwnerLocksTaxIds
                      ? "bg-slate-50 text-slate-700"
                      : "bg-white",
                    saveFieldErrors.businessName && "border-red-500",
                  )}
                />
                {saveFieldErrors.businessName ? (
                  <FinanceFieldHint error>
                    {saveFieldErrors.businessName}
                  </FinanceFieldHint>
                ) : null}
              </FinanceFieldWrap>

              <FinanceFieldWrap theme="emerald">
                <FinanceFieldLabel
                  htmlFor="businessAddress"
                  required={!isFinanceViewer && !hotelOwnerLocksTaxIds}
                  theme="emerald"
                >
                  Business Address
                </FinanceFieldLabel>
                <FinanceTextarea
                  id="businessAddress"
                  rows={2}
                  placeholder="Enter complete business address"
                  value={formData.businessAddress}
                  readOnly={isFinanceViewer || hotelOwnerLocksTaxIds}
                  onChange={(e) =>
                    handleChange("businessAddress", e.target.value)
                  }
                  className={cn(
                    "min-h-[2.5rem] resize-none py-2",
                    (isFinanceViewer || hotelOwnerLocksTaxIds) &&
                      "bg-slate-50 text-slate-700",
                    saveFieldErrors.businessAddress && "border-red-500",
                  )}
                />
                {saveFieldErrors.businessAddress ? (
                  <FinanceFieldHint error>
                    {saveFieldErrors.businessAddress}
                  </FinanceFieldHint>
                ) : null}
              </FinanceFieldWrap>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/80 px-2 py-1.5">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                <span className="font-semibold text-slate-700">
                  GST change history
                </span>
                {gstChangeRequest ? (
                  <>
                    <span className="text-slate-300">|</span>
                    <span className="font-semibold text-slate-800">
                      Request #{gstChangeRequest.id}
                    </span>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      data-readonly-allow="true"
                      onClick={() => void openGstHistory()}
                      className="font-semibold text-[#2f3d95] hover:underline"
                    >
                      View details
                    </button>
                    {gstChangeRequest.status === "PROCESSED" &&
                    gstChangeRequest.bankReverifyRequired ? (
                      <>
                        <span className="text-slate-300">|</span>
                        <span className="font-medium text-amber-800">
                          Bank update required
                        </span>
                      </>
                    ) : null}
                  </>
                ) : (
                  <>
                    <span className="text-slate-300">|</span>
                    <span className="text-slate-500">No requests yet</span>
                  </>
                )}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {canEditFinance && !hotelOwnerLocksTaxIds ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleSaveBusiness()}
                    disabled={
                      savingBusiness ||
                      savingBank ||
                      !businessDirty ||
                      panGstinMismatch ||
                      (gstCertRequired && !gstCertFile)
                    }
                    className="h-7 bg-emerald-700 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {savingBusiness ? "Saving..." : "Save business"}
                  </Button>
                ) : null}
                {hotelOwnerLocksTaxIds && formData.gstin ? (
                  <div className="flex flex-col items-end gap-0.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        submittingGstRequest ||
                        savingBank ||
                        gstChangeRequest?.status === "PENDING"
                      }
                      title={
                        gstChangeRequest?.status === "PENDING"
                          ? "A GST change request is already pending"
                          : undefined
                      }
                      onClick={() => {
                        if (gstChangeRequest?.status === "PENDING") {
                          showToast(
                            "A GST change request is already pending. Wait for it to be processed or rejected.",
                            "error",
                          );
                          return;
                        }
                        setGstRequestGstin(formData.gstin);
                        setGstRequestBusinessName(formData.businessName);
                        setGstRequestBusinessAddress(formData.businessAddress);
                        setGstRequestFile(null);
                        setGstRequestError(null);
                        if (gstRequestInputRef.current) {
                          gstRequestInputRef.current.value = "";
                        }
                        setShowGstChangeForm(true);
                      }}
                      className="h-7 shrink-0 border-amber-300 bg-white px-2.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-50 disabled:opacity-60"
                    >
                      Request GST change
                    </Button>
                    {gstChangeRequest?.status === "PENDING" ? (
                      <p className="text-[10px] font-medium text-amber-800">
                        Pending request #{gstChangeRequest.id} — new request
                        blocked
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </FinanceSectionCard>

        <FinanceSectionCard
          theme="teal"
          className={cn(
            "min-w-0 overflow-hidden",
            compactFinanceUi ? "!p-2.5 sm:!p-3" : "!p-3 sm:!p-4",
          )}
        >
          <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
            <FinanceSectionHeader
              icon={Landmark}
              title="Bank Account Information"
              theme="teal"
              className="!mb-0"
            />
            {bankChangeRequest || bankVerificationStatus ? (
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                {bankVerificationStatus ? (
                  <FinanceBankBadge status={bankVerificationStatus} />
                ) : null}
                {bankChangeRequest ? (
                  <span
                    className={cn(
                      "inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                      bankChangeRequest.status === "PENDING_APPROVAL"
                        ? "bg-amber-50 text-amber-800 ring-amber-200"
                        : bankChangeRequest.status === "REJECTED"
                          ? "bg-rose-50 text-rose-800 ring-rose-200"
                          : bankChangeRequest.status === "APPROVED"
                            ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
                            : "bg-slate-50 text-slate-700 ring-slate-200",
                    )}
                  >
                    {bankChangeRequest.status === "PENDING_APPROVAL"
                      ? "Pending Approval"
                      : bankChangeRequest.status === "REJECTED"
                        ? "Bank change rejected"
                        : bankChangeRequest.status === "APPROVED"
                          ? "Bank change approved"
                          : String(bankChangeRequest.status || "")
                              .replace(/_/g, " ")
                              .toLowerCase()
                              .replace(/^\w/, (c) => c.toUpperCase())}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="mb-2 flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50/80 px-2 py-1.5">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
              <span className="font-semibold text-slate-700">
                Bank change history
              </span>
              {bankChangeRequest ? (
                <>
                  <span className="text-slate-300">|</span>
                  <span className="font-semibold text-slate-800">
                    Request #{bankChangeRequest.id}
                  </span>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    data-readonly-allow="true"
                    onClick={() => void openBankHistory()}
                    className="font-semibold text-[#2f3d95] hover:underline"
                  >
                    View details
                  </button>
                </>
              ) : (
                <>
                  <span className="text-slate-300">|</span>
                  <span className="text-slate-500">No requests yet</span>
                </>
              )}
            </div>
          </div>

          {bankCorrectionRequired ? (
            <div className="mb-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-sm text-amber-950">
              <p className="font-semibold text-[13px]">Bank details update required</p>
              <p className="mt-0.5 text-[12px]">
                {isFinanceViewer
                  ? "Owner must update bank details before beneficiary registration can continue."
                  : "Update your bank details so beneficiary registration can continue. Verification may stay Verified until the new details are approved."}
              </p>
              {bankCorrectionReason ? (
                <div className="mt-2 rounded-md bg-white/70 px-3 py-2 ring-1 ring-amber-100">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                    Reason
                  </p>
                  <p className="mt-1 text-[13px] font-medium">
                    {bankCorrectionReason}
                  </p>
                </div>
              ) : null}
              {bankCorrectionRemarks ? (
                <div className="mt-2 rounded-md bg-white/70 px-3 py-2 ring-1 ring-amber-100">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                    Finance remarks
                  </p>
                  <p className="mt-1 text-[13px] font-medium">
                    {bankCorrectionRemarks}
                  </p>
                </div>
              ) : null}
              {!isFinanceViewer ? (
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-[12px]">
                  <li>Update account holder / account number / IFSC as needed.</li>
                  <li>Upload a cancelled cheque that matches the new account.</li>
                  <li>
                    Click <strong>Submit Bank Change Request</strong>.
                  </li>
                </ol>
              ) : null}
              {bankCorrectionAt ? (
                <p className="mt-2 text-[11px] text-amber-800">
                  Requested on{" "}
                  {new Date(bankCorrectionAt).toLocaleString("en-IN")}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="min-w-0 space-y-2">
            {isFinanceViewer ? (
              <p className="text-[10px] font-semibold uppercase tracking-wide text-teal-700">
                Currently approved
              </p>
            ) : null}

            {!hotelOwnerLocksTaxIds ? (
              <FinanceFieldWrap theme="teal">
                <FinanceFieldLabel htmlFor="verifiedLegalName" theme="teal">
                  Verified legal name
                </FinanceFieldLabel>
                <Input
                  id="verifiedLegalName"
                  type="text"
                  value={formData.businessName}
                  readOnly
                  className="h-9 bg-slate-50 text-slate-700"
                />
                <FinanceFieldHint>
                  From business name / GST-PAN details (read-only)
                </FinanceFieldHint>
              </FinanceFieldWrap>
            ) : null}

            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <FinanceFieldWrap theme="teal">
                <FinanceFieldLabel
                  htmlFor="bankAccountHolderName"
                  required={!isFinanceViewer}
                  theme="teal"
                >
                  Account Holder Name
                </FinanceFieldLabel>
                <div className="relative">
                  <Input
                    id="bankAccountHolderName"
                    type="text"
                    placeholder={
                      hasVerifiedLegalName(formData.businessName)
                        ? undefined
                        : "Complete verified GST legal name first"
                    }
                    value={formData.bankAccountHolderName || formData.businessName}
                    readOnly
                    disabled
                    className="h-9 bg-slate-50 pr-9 text-slate-700"
                    aria-readonly="true"
                  />
                  <Lock
                    className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden
                  />
                </div>
                {!hasVerifiedLegalName(formData.businessName) ? (
                  <p className="mt-1 flex items-start gap-1 text-[10px] font-medium leading-snug text-red-600">
                    <AlertCircle className="mt-px h-3 w-3 shrink-0" aria-hidden />
                    <span>{BANK_HOLDER_LEGAL_NAME_MISSING_MESSAGE}</span>
                  </p>
                ) : (
                  <FinanceFieldHint>
                    <span className="inline-flex items-start gap-1 text-[10px] font-medium text-slate-600">
                      <Lock className="mt-px h-3 w-3 shrink-0" aria-hidden />
                      Automatically populated from verified GST Legal Name.
                      Editing is not allowed.
                    </span>
                  </FinanceFieldHint>
                )}
              </FinanceFieldWrap>

              <FinanceFieldWrap theme="teal">
                <FinanceFieldLabel
                  htmlFor="bankAccountNumber"
                  required={!isFinanceViewer}
                  theme="teal"
                >
                  Bank Account Number
                </FinanceFieldLabel>
                <Input
                  id="bankAccountNumber"
                  type="text"
                  placeholder={
                    isFinanceViewer ? "—" : "Enter bank account number"
                  }
                  value={formData.bankAccountNumber}
                  readOnly={isFinanceViewer}
                  onChange={(e) =>
                    handleChange("bankAccountNumber", e.target.value)
                  }
                  className={cn(
                    "h-9 font-mono",
                    isFinanceViewer ? "bg-slate-50 text-slate-700" : "bg-white",
                  )}
                />
              </FinanceFieldWrap>
            </div>

            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <FinanceFieldWrap theme="teal">
                <FinanceFieldLabel
                  htmlFor="bankName"
                  required={!isFinanceViewer}
                  theme="teal"
                >
                  Bank Name
                </FinanceFieldLabel>
                <Input
                  id="bankName"
                  type="text"
                  placeholder={isFinanceViewer ? "—" : "HDFC Bank"}
                  value={formData.bankName}
                  readOnly={isFinanceViewer}
                  onChange={(e) => handleChange("bankName", e.target.value)}
                  className={cn(
                    "h-9",
                    isFinanceViewer ? "bg-slate-50 text-slate-700" : "bg-white",
                  )}
                />
              </FinanceFieldWrap>

              <FinanceFieldWrap theme="teal">
                <FinanceFieldLabel
                  htmlFor="bankIfsc"
                  required={!isFinanceViewer}
                  theme="teal"
                >
                  IFSC Code
                </FinanceFieldLabel>
                <Input
                  id="bankIfsc"
                  type="text"
                  placeholder={isFinanceViewer ? "—" : "HDFC0001234"}
                  value={formData.bankIfsc}
                  readOnly={isFinanceViewer}
                  onChange={(e) => handleIfscChange(e.target.value)}
                  maxLength={11}
                  className={cn(
                    "h-9 font-mono uppercase",
                    isFinanceViewer ? "bg-slate-50 text-slate-700" : "bg-white",
                    !isFinanceViewer &&
                      (ifscLengthInvalid || ifscFormatInvalid) &&
                      "border-red-500",
                  )}
                />
                {isFinanceViewer ? null : ifscLengthInvalid ? (
                  <FinanceFieldHint error>
                    IFSC code must be exactly 11 characters
                  </FinanceFieldHint>
                ) : ifscFormatInvalid ? (
                  <FinanceFieldHint error>
                    Invalid IFSC format (4 letters + 0 + 6 digits)
                  </FinanceFieldHint>
                ) : null}
              </FinanceFieldWrap>

              <FinanceFieldWrap theme="teal" className="md:col-span-2">
                <FinanceFieldLabel
                  htmlFor="bankBranch"
                  required={!isFinanceViewer}
                  theme="teal"
                >
                  Bank Branch
                </FinanceFieldLabel>
                <Input
                  id="bankBranch"
                  type="text"
                  placeholder={isFinanceViewer ? "—" : "Enter bank branch name"}
                  value={formData.bankBranch}
                  readOnly={isFinanceViewer}
                  onChange={(e) => handleChange("bankBranch", e.target.value)}
                  className={cn(
                    "h-9",
                    isFinanceViewer ? "bg-slate-50 text-slate-700" : "bg-white",
                  )}
                />
              </FinanceFieldWrap>
            </div>

            {canEditFinance ? (
              <FinanceFieldWrap theme="teal">
                <FinanceFieldLabel
                  htmlFor="cancelledCheque"
                  required={bankDirty}
                  theme="teal"
                >
                  Cancelled cheque
                </FinanceFieldLabel>
                <p className="mt-0.5 text-[11px] leading-snug text-teal-700/90">
                  {bankDirty ? "Required document" : "Optional until bank details change"}{" "}
                  · PDF, JPG or PNG · Maximum 5 MB
                </p>

                {chequeFile ? (
                  <div className="mt-1.5 rounded-lg border border-teal-200 bg-teal-50/80 px-2.5 py-2">
                    <div className="flex items-start gap-2">
                      <Upload className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-teal-950">
                          {chequeFile.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-teal-700">
                          New file selected
                        </p>
                      </div>
                      <button
                        type="button"
                        className="rounded p-1 text-teal-700 hover:bg-teal-100"
                        aria-label="Remove selected cheque"
                        onClick={() => {
                          handleChequeSelected(null);
                          if (chequeInputRef.current) {
                            chequeInputRef.current.value = "";
                          }
                        }}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="mt-1.5 h-7 border-teal-300 px-2.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-50"
                      onClick={() => chequeInputRef.current?.click()}
                    >
                      Replace document
                    </Button>
                  </div>
                ) : existingCheque ? (
                  <div className="mt-1.5 rounded-lg border border-teal-100 bg-white px-2.5 py-2">
                    <div className="flex items-start gap-2">
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-slate-900">
                            {existingCheque.fileName || "Cancelled cheque"}
                          </p>
                          <button
                            type="button"
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                            title="Preview"
                            aria-label="Preview cancelled cheque"
                            onClick={() =>
                              void handleViewFinanceDocument(existingCheque)
                            }
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                            title="Download"
                            aria-label="Download cancelled cheque"
                            onClick={() =>
                              void handleViewFinanceDocument(existingCheque)
                            }
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Existing uploaded document
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="mt-1.5 h-7 border-teal-300 px-2.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-50"
                      onClick={() => chequeInputRef.current?.click()}
                    >
                      Replace document
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="mt-1.5 inline-flex h-8 items-center gap-2 rounded-lg border border-dashed border-teal-300 bg-white px-3 text-[12px] font-semibold text-teal-800 hover:bg-teal-50"
                    onClick={() => chequeInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload cancelled cheque
                  </button>
                )}

                <input
                  ref={chequeInputRef}
                  id="cancelledCheque"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
                  className="sr-only"
                  onChange={(e) =>
                    handleChequeSelected(e.target.files?.[0] ?? null)
                  }
                />
                {chequeError || saveFieldErrors.bankProofDocumentKey ? (
                  <FinanceFieldHint error>
                    {chequeError || saveFieldErrors.bankProofDocumentKey}
                  </FinanceFieldHint>
                ) : null}
              </FinanceFieldWrap>
            ) : null}

            {bankVerificationStatus ? (
              <div className="rounded-md border border-teal-100 bg-teal-50/50 px-2.5 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] font-medium text-teal-900">
                    {isBankVerified
                      ? "Verified for settlements"
                      : "Not verified yet"}
                  </p>
                  {isBankVerified && (bankVerifiedName || bankVerifiedAt) ? (
                    <p className="text-[11px] text-teal-600">
                      {bankVerifiedName ? bankVerifiedName : null}
                      {bankVerifiedName && bankVerifiedAt ? " · " : null}
                      {bankVerifiedAt
                        ? new Date(bankVerifiedAt).toLocaleString("en-IN")
                        : null}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {canEditFinance ? (
              <div className="flex min-w-0 justify-end pt-0.5">
                <Button
                  type="button"
                  onClick={() => void handleSaveBank()}
                  disabled={
                    savingBank ||
                    savingBusiness ||
                    !bankDirty ||
                    !hasVerifiedLegalName(formData.businessName) ||
                    gstinInvalid ||
                    panGstinMismatch
                  }
                  className="max-w-full bg-teal-700 px-3 text-[13px] text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60 sm:px-4"
                >
                  {savingBank ? "Submitting..." : "Submit Bank Change Request"}
                </Button>
              </div>
            ) : null}
          </div>
        </FinanceSectionCard>
        </div>

        {canViewFinanceDocuments ? (
          <FinanceSectionCard theme="emerald" className="!p-3 sm:!p-4">
            <FinanceSectionHeader
              icon={FileText}
              title="Finance documents"
              subtitle="GST certificate, cancelled cheque, and agreement"
              theme="emerald"
            />
            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              {FINANCE_REVIEW_DOC_TYPES.map(({ type, label }) => {
                const doc =
                  reviewDocuments.find((item) => item.docType === type) ?? null;
                const docId = doc ? getDocumentId(doc) : null;
                const isOpening = docId != null && viewingDocId === docId;
                return (
                  <div
                    key={type}
                    className="rounded-lg border border-emerald-100 bg-emerald-50/40 px-3 py-2.5"
                  >
                    <p className="text-[12px] font-semibold text-emerald-900">
                      {label}
                    </p>
                    {doc ? (
                      <>
                        <p className="mt-1 truncate text-[11px] text-slate-600">
                          {doc.fileName || "Uploaded document"}
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          data-readonly-allow="true"
                          className="mt-2 h-8 gap-1.5 border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50"
                          disabled={isOpening}
                          onClick={() => void handleViewFinanceDocument(doc)}
                        >
                          {isOpening ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                          View
                        </Button>
                      </>
                    ) : (
                      <p className="mt-1 text-[11px] text-slate-500">
                        Not uploaded
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </FinanceSectionCard>
        ) : null}
      </div>

      {historyKind ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 sm:items-center">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
              <div>
                <h3 className="text-[15px] font-bold text-slate-900">
                  {historyKind === "bank"
                    ? "Bank change requests"
                    : "GST change requests"}
                </h3>
                <p className="mt-0.5 text-[12px] text-slate-500">
                  Full details of every change you submitted
                </p>
              </div>
              <button
                type="button"
                data-readonly-allow="true"
                className="rounded-lg border border-slate-200 px-2 py-1 text-[12px] font-semibold text-slate-600"
                onClick={() => setHistoryKind(null)}
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3">
              {historyLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-[13px] text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading history…
                </div>
              ) : historyKind === "bank" ? (
                bankHistory.length === 0 ? (
                  <p className="py-8 text-center text-[13px] text-slate-500">
                    No bank change requests yet.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {bankHistory.map((row) => (
                      <li
                        key={row.id}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-3 shadow-sm"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-semibold text-slate-900">
                            Request #{row.id}
                          </span>
                          <VendorBeneficiaryStatusPill value={row.status} />
                          {row.requestSource ? (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                              {formatStatusLabel(row.requestSource)}
                            </span>
                          ) : null}
                        </div>

                        <dl className="mt-2 grid gap-1.5 text-[12px] sm:grid-cols-2">
                          <div>
                            <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                              Requested
                            </dt>
                            <dd className="font-medium text-slate-800">
                              {row.requestedAt
                                ? new Date(row.requestedAt).toLocaleString(
                                    "en-IN",
                                  )
                                : "—"}
                              {row.requestedByName
                                ? ` · ${row.requestedByName}`
                                : ""}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                              Response
                            </dt>
                            <dd className="font-medium text-slate-800">
                              {row.approvedAt
                                ? `Approved ${new Date(row.approvedAt).toLocaleString("en-IN")}${row.approvedByName ? ` · ${row.approvedByName}` : ""}`
                                : row.rejectedAt
                                  ? `Rejected ${new Date(row.rejectedAt).toLocaleString("en-IN")}${row.rejectedByName ? ` · ${row.rejectedByName}` : ""}`
                                  : row.cancelledAt
                                    ? `Cancelled ${new Date(row.cancelledAt).toLocaleString("en-IN")}`
                                    : formatStatusLabel(row.status)}
                            </dd>
                          </div>
                        </dl>

                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          <HistoryCompareBlock
                            title="Previous (live at request)"
                            tone="slate"
                            rows={[
                              ["Holder", row.oldAccountHolderName],
                              ["Account", row.oldAccountNumber],
                              ["IFSC", row.oldIfsc],
                              ["Bank", row.oldBankName],
                              ["Branch", row.oldBankBranch],
                            ]}
                          />
                          <HistoryCompareBlock
                            title="Proposed"
                            tone="teal"
                            rows={[
                              ["Holder", row.proposedAccountHolderName],
                              ["Account", row.proposedAccountNumber],
                              ["IFSC", row.proposedIfsc],
                              ["Bank", row.proposedBankName],
                              ["Branch", row.proposedBankBranch],
                            ]}
                          />
                        </div>

                        {row.bankProofDocumentUrl ? (
                          <a
                            href={row.bankProofDocumentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2f3d95] hover:underline"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            View cancelled cheque / bank proof
                          </a>
                        ) : null}

                        {row.rejectionRemarks ? (
                          <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[12px] text-rose-900 ring-1 ring-rose-100">
                            <span className="font-semibold">Rejection: </span>
                            {row.rejectionRemarks}
                          </p>
                        ) : row.approvalRemarks ? (
                          <p className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[12px] text-emerald-900 ring-1 ring-emerald-100">
                            <span className="font-semibold">Approval remarks: </span>
                            {row.approvalRemarks}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )
              ) : gstHistory.length === 0 ? (
                <p className="py-8 text-center text-[13px] text-slate-500">
                  No GST change requests yet.
                </p>
              ) : (
                <ul className="space-y-3">
                  {gstHistory.map((row) => (
                    <li
                      key={row.id}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-3 shadow-sm"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-semibold text-slate-900">
                          Request #{row.id}
                        </span>
                        <VendorBeneficiaryStatusPill value={row.status} />
                        {row.requestSource ? (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                            {formatStatusLabel(row.requestSource)}
                          </span>
                        ) : null}
                        {row.bankReverifyRequired ? (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 ring-1 ring-amber-200">
                            Bank reverify required
                          </span>
                        ) : null}
                      </div>

                      <dl className="mt-2 grid gap-1.5 text-[12px] sm:grid-cols-2">
                        <div>
                          <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            Requested
                          </dt>
                          <dd className="font-medium text-slate-800">
                            {row.requestedAt
                              ? new Date(row.requestedAt).toLocaleString(
                                  "en-IN",
                                )
                              : "—"}
                            {row.requestedByName
                              ? ` · ${row.requestedByName}`
                              : ""}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            Response
                          </dt>
                          <dd className="font-medium text-slate-800">
                            {row.processedAt
                              ? `Processed ${new Date(row.processedAt).toLocaleString("en-IN")}${row.processedByName ? ` · ${row.processedByName}` : ""}`
                              : row.rejectedAt
                                ? `Rejected ${new Date(row.rejectedAt).toLocaleString("en-IN")}${row.rejectedByName ? ` · ${row.rejectedByName}` : ""}`
                                : formatStatusLabel(row.status)}
                          </dd>
                        </div>
                      </dl>

                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <HistoryCompareBlock
                          title="Previous (live at request)"
                          tone="slate"
                          rows={[
                            ["GSTIN", row.oldGstin],
                            ["PAN", row.oldPan],
                            ["Legal name", row.oldBusinessName],
                            ["Address", row.oldBusinessAddress],
                          ]}
                        />
                        <HistoryCompareBlock
                          title="Proposed"
                          tone="amber"
                          rows={[
                            ["GSTIN", row.proposedGstin],
                            ["PAN", row.proposedPan],
                            ["Legal name", row.proposedBusinessName],
                            ["Address", row.proposedBusinessAddress],
                          ]}
                        />
                      </div>

                      {row.gstCertificateDocumentUrl ? (
                        <a
                          href={row.gstCertificateDocumentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2f3d95] hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          View GST certificate
                        </a>
                      ) : null}

                      {row.rejectionRemarks ? (
                        <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[12px] text-rose-900 ring-1 ring-rose-100">
                          <span className="font-semibold">Rejection: </span>
                          {row.rejectionRemarks}
                        </p>
                      ) : row.processRemarks ? (
                        <p className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[12px] text-emerald-900 ring-1 ring-emerald-100">
                          <span className="font-semibold">Process remarks: </span>
                          {row.processRemarks}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {showGstChangeForm ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 sm:items-center">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
              <div>
                <h3 className="text-[15px] font-bold text-slate-900">
                  Request GST change
                </h3>
                <p className="mt-0.5 text-[12px] text-slate-500">
                  Submit proposed GSTIN, legal name, address and GST certificate
                  for finance approval. Live details stay unchanged until
                  processed.
                </p>
              </div>
              <button
                type="button"
                className="rounded-lg border border-slate-200 px-2 py-1 text-[12px] font-semibold text-slate-600"
                onClick={() => {
                  if (submittingGstRequest) return;
                  setShowGstChangeForm(false);
                  setGstRequestError(null);
                }}
              >
                Close
              </button>
            </div>

            <div className="space-y-3 px-4 py-3">
              <FinanceFieldWrap theme="emerald">
                <FinanceFieldLabel htmlFor="gstRequestGstin" required theme="emerald">
                  Proposed GSTIN
                </FinanceFieldLabel>
                <Input
                  id="gstRequestGstin"
                  value={gstRequestGstin}
                  maxLength={15}
                  className="font-mono uppercase"
                  onChange={(e) =>
                    setGstRequestGstin(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                    )
                  }
                />
              </FinanceFieldWrap>

              <FinanceFieldWrap theme="emerald">
                <FinanceFieldLabel
                  htmlFor="gstRequestBusinessName"
                  required
                  theme="emerald"
                >
                  Proposed legal / business name
                </FinanceFieldLabel>
                <Input
                  id="gstRequestBusinessName"
                  value={gstRequestBusinessName}
                  onChange={(e) => setGstRequestBusinessName(e.target.value)}
                />
              </FinanceFieldWrap>

              <FinanceFieldWrap theme="emerald">
                <FinanceFieldLabel
                  htmlFor="gstRequestBusinessAddress"
                  required
                  theme="emerald"
                >
                  Proposed business address
                </FinanceFieldLabel>
                <FinanceTextarea
                  id="gstRequestBusinessAddress"
                  rows={3}
                  value={gstRequestBusinessAddress}
                  onChange={(e) => setGstRequestBusinessAddress(e.target.value)}
                />
              </FinanceFieldWrap>

              <FinanceFieldWrap theme="emerald">
                <FinanceFieldLabel
                  htmlFor="gstRequestCertificate"
                  required
                  theme="emerald"
                >
                  GST certificate
                </FinanceFieldLabel>
                <p className="mt-0.5 text-[11px] leading-snug text-emerald-700/90">
                  Required · PDF, JPG or PNG · Maximum 5 MB
                </p>
                {gstRequestFile ? (
                  <div className="mt-1.5 rounded-lg border border-emerald-200 bg-emerald-50/80 px-2.5 py-2">
                    <div className="flex items-start gap-2">
                      <Upload className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-emerald-950">
                          {gstRequestFile.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-emerald-700">
                          New file selected
                        </p>
                      </div>
                      <button
                        type="button"
                        className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
                        aria-label="Remove selected GST certificate"
                        onClick={() => {
                          setGstRequestFile(null);
                          setGstRequestError(null);
                          if (gstRequestInputRef.current) {
                            gstRequestInputRef.current.value = "";
                          }
                        }}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="mt-1.5 h-7 border-emerald-300 px-2.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
                      onClick={() => gstRequestInputRef.current?.click()}
                    >
                      Replace document
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="mt-1.5 inline-flex h-8 items-center gap-2 rounded-lg border border-dashed border-emerald-300 bg-white px-3 text-[12px] font-semibold text-emerald-800 hover:bg-emerald-50"
                    onClick={() => gstRequestInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload GST certificate
                  </button>
                )}
                <input
                  ref={gstRequestInputRef}
                  id="gstRequestCertificate"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setGstRequestError(null);
                    if (!file) {
                      setGstRequestFile(null);
                      return;
                    }
                    if (!isAllowedChequeFile(file)) {
                      setGstRequestFile(null);
                      setGstRequestError("Use PDF, JPG, or PNG (max 5 MB).");
                      return;
                    }
                    if (file.size > MAX_CHEQUE_SIZE_BYTES) {
                      setGstRequestFile(null);
                      setGstRequestError("File must be 5 MB or less.");
                      return;
                    }
                    setGstRequestFile(file);
                  }}
                />
                {gstRequestError ? (
                  <FinanceFieldHint error>{gstRequestError}</FinanceFieldHint>
                ) : null}
              </FinanceFieldWrap>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-4 py-3">
              <Button
                type="button"
                variant="outline"
                disabled={submittingGstRequest}
                onClick={() => {
                  setShowGstChangeForm(false);
                  setGstRequestError(null);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={
                  submittingGstRequest || gstChangeRequest?.status === "PENDING"
                }
                onClick={() => void handleSubmitGstChangeRequest()}
                className="bg-amber-700 text-white hover:bg-amber-800 disabled:opacity-60"
              >
                {submittingGstRequest ? "Submitting..." : "Submit request"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function HistoryCompareBlock({
  title,
  tone,
  rows,
}: {
  title: string;
  tone: "slate" | "teal" | "amber";
  rows: Array<[string, string | null | undefined]>;
}) {
  const tones = {
    slate: "border-slate-200 bg-slate-50/80",
    teal: "border-teal-200 bg-teal-50/50",
    amber: "border-amber-200 bg-amber-50/50",
  } as const;
  const titleTone = {
    slate: "text-slate-600",
    teal: "text-teal-800",
    amber: "text-amber-800",
  } as const;

  return (
    <div className={cn("rounded-lg border px-2.5 py-2", tones[tone])}>
      <p
        className={cn(
          "mb-1.5 text-[10px] font-bold uppercase tracking-wide",
          titleTone[tone],
        )}
      >
        {title}
      </p>
      <dl className="space-y-1.5">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              {label}
            </dt>
            <dd className="break-words text-[12px] font-semibold text-slate-900">
              {value?.trim() ? value : "—"}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
