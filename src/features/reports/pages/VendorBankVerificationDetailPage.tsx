import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  Building2,
  Bus,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileText,
  Hash,
  Landmark,
  Loader2,
  Mail,
  Phone,
  ShieldAlert,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import { Toast, useToast } from "@/components/ui/Toast";
import { ROUTES } from "@/constants";
import {
  canApproveVendorBankChange,
  canViewVendorBankVerificationMis,
} from "@/constants/roles";
import { useAuth } from "@/hooks/useAuth";
import {
  adminService,
  type Document,
  type DocumentType,
} from "@/features/admin/services/adminService";
import {
  getDocumentId,
  getStoredDocumentUrl,
  usesSignedDocumentDownloadUrls,
} from "@/features/admin/services/documentDownloadUrl";
import { extractErrorMessage } from "@/features/reports/components/ReportJsonPanel";
import { formatStatusLabel } from "@/features/reports/components/reportUiHelpers";
import { VendorBeneficiaryStatusPill } from "@/features/reports/components/vendorBeneficiaryUi";
import { vendorBankChangeService } from "@/features/reports/services/vendorBankChangeService";
import type {
  VendorBankChangeRequest,
  VendorBankVerificationDetail,
} from "@/features/reports/services/vendorBankChangeTypes";
import { cn } from "@/lib/utils";

const HOTEL_FINANCE_DOC_TYPES: Array<{ type: DocumentType; label: string }> = [
  { type: "GST_CERTIFICATE", label: "GST Certificate" },
  { type: "CANCELLED_CHEQUE", label: "Cancelled Cheque" },
  { type: "AGREEMENT", label: "Agreement" },
];

const TRANSPORT_FINANCE_DOC_TYPES: Array<{ type: DocumentType; label: string }> =
  [
    { type: "GST_CERTIFICATE", label: "GST Certificate" },
    { type: "AGREEMENT", label: "Agreement" },
    { type: "CANCELLED_CHEQUE", label: "Cancelled Cheque" },
    { type: "ADDRESS_PROOF", label: "Address Proof" },
  ];

const DOC_ACTION_BUTTON_CLASS =
  "inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-[#2f3d95] shadow-sm transition-colors hover:border-[#2f3d95]/30 hover:bg-[#eef2ff] disabled:cursor-wait disabled:opacity-60";

const DOC_ACTION_BUTTON_MUTED_CLASS =
  "inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-700 shadow-sm transition-colors hover:border-slate-300 hover:bg-white disabled:cursor-wait disabled:opacity-60";

const SECONDARY_LINK_BUTTON_CLASS =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-semibold text-[#2f3d95] shadow-sm transition-colors hover:border-[#2f3d95]/25 hover:bg-[#eef2ff]";

function DocumentActionButtons({
  disabled,
  loading,
  onView,
  onDownload,
  layout = "stack",
}: {
  disabled?: boolean;
  loading?: boolean;
  onView: () => void;
  onDownload: () => void;
  /** `stack` avoids overlap in narrow document cards; `row` for wide panels. */
  layout?: "stack" | "row";
}) {
  return (
    <div
      className={cn(
        "mt-2 gap-1.5",
        layout === "row"
          ? "grid grid-cols-2 sm:max-w-sm"
          : "flex flex-col",
      )}
    >
      <button
        type="button"
        className={DOC_ACTION_BUTTON_CLASS}
        disabled={disabled || loading}
        onClick={onView}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
        ) : (
          <Eye className="h-3.5 w-3.5 shrink-0" />
        )}
        View
      </button>
      <button
        type="button"
        className={DOC_ACTION_BUTTON_MUTED_CLASS}
        disabled={disabled || loading}
        onClick={onDownload}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        Download
      </button>
    </div>
  );
}

function StatusPill({ value }: { value?: string | null }) {
  return <VendorBeneficiaryStatusPill value={value} />;
}

function displayOrDash(value?: string | null) {
  return value?.trim() ? value : "—";
}

function formatShortDate(value?: string | null) {
  if (!value) return null;
  try {
    return new Date(value).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return value;
  }
}

function CopyIconButton({
  value,
  label,
  onCopied,
}: {
  value?: string | null;
  label: string;
  onCopied: (label: string) => void;
}) {
  if (!value) return null;
  return (
    <button
      type="button"
      title={`Copy ${label}`}
      aria-label={`Copy ${label}`}
      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:text-slate-800"
      onClick={(e) => {
        e.stopPropagation();
        void navigator.clipboard.writeText(value).then(() => onCopied(label));
      }}
    >
      <Copy className="h-3.5 w-3.5" />
    </button>
  );
}

function DetailField({
  label,
  value,
  mono,
  copyable,
  onCopied,
  icon: Icon,
  className,
  valueClassName,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
  copyable?: boolean;
  onCopied?: (label: string) => void;
  icon?: LucideIcon;
  className?: string;
  valueClassName?: string;
}) {
  const display = displayOrDash(value);
  return (
    <div
      className={cn(
        "flex h-full min-w-0 flex-col rounded-lg border border-slate-100 bg-slate-50 px-3 py-2",
        className,
      )}
    >
      <dt className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        {Icon ? <Icon className="h-3 w-3 text-slate-400" /> : null}
        {label}
      </dt>
      <dd className="mt-1 flex min-w-0 flex-1 items-start gap-1.5">
        <span
          className={cn(
            "min-w-0 flex-1 break-words text-[13px] font-semibold leading-snug text-slate-900",
            mono && "font-mono text-[12px] tracking-wide",
            valueClassName,
          )}
          title={value?.trim() ? value : undefined}
        >
          {display}
        </span>
        {copyable && value?.trim() && onCopied ? (
          <CopyIconButton value={value} label={label} onCopied={onCopied} />
        ) : null}
      </dd>
    </div>
  );
}

function DetailSection({
  title,
  icon: Icon,
  children,
  className,
  headerRight,
  footer,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
  className?: string;
  headerRight?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section
      className={cn(
        "flex h-fit flex-col rounded-xl border border-slate-200 bg-white",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3.5 py-2.5">
        <h4 className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-slate-700">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-slate-50 text-[#2f3d95] ring-1 ring-slate-200/80">
            <Icon className="h-3.5 w-3.5" />
          </span>
          {title}
        </h4>
        {headerRight}
      </div>
      <div className="px-3.5 py-3">{children}</div>
      {footer ? (
        <div className="border-t border-slate-100 px-3.5 py-2 text-[11px] text-slate-500">
          {footer}
        </div>
      ) : null}
    </section>
  );
}

function CompareField({
  label,
  value,
  mono,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
}) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 break-words text-[13px] font-semibold text-slate-900",
          mono && "font-mono tracking-wide",
        )}
      >
        {displayOrDash(value)}
      </p>
    </div>
  );
}

export default function VendorBankVerificationDetailPage() {
  const { beneficiaryId: beneficiaryIdParam } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canView = canViewVendorBankVerificationMis(user?.roles);
  const canApprove = canApproveVendorBankChange(user?.roles);
  const { toast, showToast, hideToast } = useToast();

  const beneficiaryId = Number(beneficiaryIdParam);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<VendorBankVerificationDetail | null>(
    null,
  );
  const [changeRequest, setChangeRequest] =
    useState<VendorBankChangeRequest | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [viewingDocId, setViewingDocId] = useState<number | null>(null);
  const [decision, setDecision] = useState<"approve" | "reject" | null>(null);
  const [remarks, setRemarks] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const notifyCopied = useCallback(
    (label: string) => showToast(`${label} copied`, "success"),
    [showToast],
  );

  const load = useCallback(async () => {
    if (!Number.isFinite(beneficiaryId) || beneficiaryId <= 0) {
      setDetail(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setChangeRequest(null);
    setDocuments([]);
    try {
      const next = await vendorBankChangeService.getVerificationDetail(
        beneficiaryId,
      );
      setDetail(next);
      const requestId =
        next.changeRequestId ?? next.latestChangeRequestId ?? null;
      if (requestId) {
        try {
          setChangeRequest(await vendorBankChangeService.getById(requestId));
        } catch {
          setChangeRequest(null);
        }
      }
      if (next.vendorId) {
        try {
          const docs =
            next.vendorType === "TRANSPORT"
              ? await adminService.getTransportVendorDocuments(next.vendorId)
              : next.vendorType === "HOTEL"
                ? await adminService.getDocuments(next.vendorId)
                : [];
          setDocuments(Array.isArray(docs) ? docs : []);
        } catch {
          setDocuments([]);
        }
      }
    } catch (error) {
      setDetail(null);
      showToast(extractErrorMessage(error), "error");
    } finally {
      setLoading(false);
    }
  }, [beneficiaryId, showToast]);

  useEffect(() => {
    if (!canView) return;
    void load();
  }, [canView, load]);

  const canDecideChangeRequest =
    canApprove && changeRequest?.status === "PENDING_APPROVAL";
  const canDecideInternalPending =
    canApprove &&
    !detail?.hasPendingChangeRequest &&
    detail?.allowsInternalVerification === true &&
    (detail?.internalBankVerificationStatus === "PENDING" ||
      detail?.internalBankVerificationStatus === "REJECTED");
  const canShowDecisionActions =
    (canDecideChangeRequest || canDecideInternalPending) && !decision;

  const confirmDecision = async () => {
    if (!decision || !detail) return;
    if (decision === "reject" && !remarks.trim()) {
      showToast("Rejection remarks are required", "error");
      return;
    }
    setActionLoading(true);
    try {
      if (changeRequest?.status === "PENDING_APPROVAL") {
        const updated =
          decision === "approve"
            ? await vendorBankChangeService.approve(
                changeRequest.id,
                remarks.trim() || undefined,
              )
            : await vendorBankChangeService.reject(
                changeRequest.id,
                remarks.trim(),
              );
        setChangeRequest(updated);
        showToast(
          decision === "approve"
            ? "Bank change approved"
            : "Bank change rejected",
          "success",
        );
      } else {
        decision === "approve"
          ? await vendorBankChangeService.approveInternalVerification(
              detail.vendorType,
              detail.vendorId,
              remarks.trim() || undefined,
            )
          : await vendorBankChangeService.rejectInternalVerification(
              detail.vendorType,
              detail.vendorId,
              remarks.trim(),
            );
        showToast(
          decision === "approve"
            ? "Bank account verified"
            : "Bank account rejected",
          "success",
        );
      }
      setDecision(null);
      setRemarks("");
      await load();
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setActionLoading(false);
    }
  };

  const resolveDocumentUrl = useCallback(
    async (doc: Document): Promise<string | null> => {
      const docId = getDocumentId(doc);
      let url = "";
      const isTransport = detail?.vendorType === "TRANSPORT";
      if (!isTransport && usesSignedDocumentDownloadUrls()) {
        if (docId == null || !detail?.vendorId) {
          return null;
        }
        const data = await adminService.getHotelDocumentDownloadUrl(
          detail.vendorId,
          docId,
        );
        url = String(data.downloadUrl || "").trim();
      }
      if (!url) {
        url = getStoredDocumentUrl(doc);
      }
      return url || null;
    },
    [detail?.vendorId, detail?.vendorType],
  );

  const runDocumentAction = async (
    doc: Document,
    mode: "view" | "download",
  ) => {
    const docId = getDocumentId(doc);
    setViewingDocId(docId);
    try {
      const url = await resolveDocumentUrl(doc);
      if (!url) {
        showToast("Document URL not available", "error");
        return;
      }
      if (mode === "view") {
        window.open(url, "_blank", "noopener,noreferrer");
        return;
      }
      const link = window.document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.download = doc.fileName?.trim() || "document";
      link.click();
    } catch (error) {
      showToast(extractErrorMessage(error), "error");
    } finally {
      setViewingDocId(null);
    }
  };

  const handleViewDocument = (doc: Document) =>
    void runDocumentAction(doc, "view");

  const handleDownloadDocument = (doc: Document) =>
    void runDocumentAction(doc, "download");

  if (!canView) {
    return (
      <div className="p-6 text-sm text-slate-600">
        You do not have access to Vendor Bank Verification MIS.
      </div>
    );
  }

  const financeDocTypes =
    detail?.vendorType === "TRANSPORT"
      ? TRANSPORT_FINANCE_DOC_TYPES
      : HOTEL_FINANCE_DOC_TYPES;

  return (
    <>
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
      <div className="mx-auto max-w-6xl space-y-3 p-3 sm:p-4">
        <div className="min-w-0">
          <Link
            to={ROUTES.REPORTS.VENDOR_BANK_VERIFICATION}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2f3d95] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to bank verification
          </Link>
          <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            <h1
              className="max-w-full break-words text-xl font-bold tracking-tight text-slate-900 sm:truncate sm:text-2xl"
              title={detail?.vendorName || undefined}
            >
              {detail?.vendorName || "Bank verification details"}
            </h1>
            {detail ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-200">
                  {detail.vendorType === "TRANSPORT" ? (
                    <Bus className="h-3 w-3 text-sky-600" />
                  ) : (
                    <Building2 className="h-3 w-3 text-indigo-600" />
                  )}
                  {formatStatusLabel(detail.vendorType)}
                </span>
                <StatusPill value={detail.internalBankVerificationStatus} />
              </div>
            ) : null}
          </div>
          {detail?.vendorId ? (
            <div className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[11px] text-slate-500">
              <span className="shrink-0">Vendor ID</span>
              <span className="min-w-0 truncate font-mono text-slate-600">
                {detail.vendorId}
              </span>
              <CopyIconButton
                value={detail.vendorId}
                label="Vendor ID"
                onCopied={notifyCopied}
              />
            </div>
          ) : null}
        </div>

        {loading || !detail ? (
          <div className="flex min-h-56 flex-col items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-slate-500">
            <Loader2 className="h-7 w-7 animate-spin text-[#2f3d95]" />
            <p className="text-[12px] font-medium">Loading details…</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {detail.vendorType === "HOTEL" ||
            detail.vendorType === "TRANSPORT" ? (
              <DetailSection title="GST / legal business details" icon={Building2}>
                <dl className="grid gap-2 sm:grid-cols-2">
                  <DetailField
                    label="Trade name"
                    value={detail.vendorName}
                    icon={Building2}
                    copyable
                    onCopied={notifyCopied}
                  />
                  <DetailField
                    label="Legal / business name"
                    value={detail.businessName}
                    icon={Users}
                    copyable
                    onCopied={notifyCopied}
                  />
                  <DetailField
                    label="GSTIN"
                    value={detail.gstin}
                    icon={Hash}
                    mono
                    copyable
                    onCopied={notifyCopied}
                  />
                  <DetailField
                    label="PAN"
                    value={detail.pan}
                    icon={Hash}
                    mono
                    copyable
                    onCopied={notifyCopied}
                  />
                  <DetailField
                    label="Business address"
                    value={detail.businessAddress}
                    icon={Building2}
                    className="sm:col-span-2"
                  />
                </dl>
                <div
                  className={cn(
                    "mt-2.5 grid grid-cols-1 gap-2",
                    financeDocTypes.length > 3
                      ? "sm:grid-cols-2 xl:grid-cols-4"
                      : "sm:grid-cols-2 lg:grid-cols-3",
                  )}
                >
                  {financeDocTypes.map(({ type, label }) => {
                    const doc =
                      documents.find((item) => item.docType === type) ?? null;
                    const docId = doc ? getDocumentId(doc) : null;
                    const isOpening = docId != null && viewingDocId === docId;
                    return (
                      <div
                        key={type}
                        className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5"
                      >
                        <p className="text-[12px] font-semibold text-slate-800">
                          {label}
                        </p>
                        <p
                          className={cn(
                            "mt-0.5 text-[11px] font-medium",
                            doc ? "text-emerald-700" : "text-slate-500",
                          )}
                        >
                          {doc ? "Uploaded" : "Not uploaded"}
                        </p>
                        {doc ? (
                          <>
                            <p
                              className="mt-1.5 truncate text-[11px] text-slate-600"
                              title={doc.fileName || "Uploaded document"}
                            >
                              {doc.fileName || "Uploaded document"}
                            </p>
                            <DocumentActionButtons
                              loading={isOpening}
                              onView={() => handleViewDocument(doc)}
                              onDownload={() => handleDownloadDocument(doc)}
                            />
                          </>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </DetailSection>
            ) : null}

            <div className="flex flex-col gap-3">
              <DetailSection title="Contact" icon={Phone}>
                <dl className="grid items-stretch gap-2 sm:grid-cols-2">
                  <DetailField
                    label="Mobile"
                    value={detail.contactMobile}
                    icon={Phone}
                    copyable
                    onCopied={notifyCopied}
                  />
                  <DetailField
                    label="Email"
                    value={detail.contactEmail}
                    icon={Mail}
                    copyable
                    onCopied={notifyCopied}
                    valueClassName="break-all"
                  />
                </dl>
              </DetailSection>

              <DetailSection
                title="Verification status"
                icon={ShieldAlert}
                footer={
                  detail.lastUpdated ? (
                    <span className="text-[10px] text-slate-500">
                      Last updated{" "}
                      {new Date(detail.lastUpdated).toLocaleString("en-IN")}
                    </span>
                  ) : undefined
                }
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
                    <p className="text-[12px] font-medium text-slate-700">
                      Internal bank verification
                    </p>
                    <StatusPill value={detail.internalBankVerificationStatus} />
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
                    <p className="text-[12px] font-medium text-slate-700">
                      Beneficiary status
                    </p>
                    <StatusPill value={detail.beneficiaryStatus} />
                  </div>
                </div>
              </DetailSection>
            </div>

            <DetailSection title="Current bank details" icon={Landmark}>
              <dl className="grid gap-2 sm:grid-cols-2">
                <DetailField
                  label="Bank"
                  value={detail.bankName}
                  icon={Landmark}
                />
                <DetailField
                  label="Branch"
                  value={detail.bankBranch}
                  icon={Building2}
                />
                <DetailField
                  label="IFSC"
                  value={detail.ifscCode}
                  icon={Hash}
                  mono
                  copyable
                  onCopied={notifyCopied}
                />
                <DetailField
                  label="Account holder"
                  value={detail.accountHolderName}
                  icon={Users}
                  copyable
                  onCopied={notifyCopied}
                  valueClassName="text-[12px] leading-snug"
                />
                <DetailField
                  label="Account number"
                  value={detail.accountNumber || detail.maskedAccountNumber}
                  icon={Wallet}
                  mono
                  copyable
                  onCopied={notifyCopied}
                  className="sm:col-span-2"
                />
              </dl>
            </DetailSection>

            {changeRequest ? (
              <section className="rounded-xl border border-amber-200 bg-amber-50/40 lg:col-span-2">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-amber-100 px-3.5 py-2.5">
                  <div>
                    <h4 className="inline-flex items-center gap-1.5 text-[13px] font-bold text-amber-950">
                      <FileText className="h-4 w-4 text-amber-700" />
                      Bank Change Request #{changeRequest.id}
                    </h4>
                    <p className="mt-0.5 text-[11px] text-amber-800/80">
                      Requested by{" "}
                      <span className="font-semibold">
                        {displayOrDash(changeRequest.requestedByName)}
                      </span>
                      {changeRequest.requestedAt
                        ? ` · ${formatShortDate(changeRequest.requestedAt)}`
                        : ""}
                    </p>
                  </div>
                  <StatusPill value={changeRequest.status} />
                </div>

                {changeRequest.status === "REJECTED" ? (
                  <div className="mx-3.5 mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] text-rose-900">
                    <p className="font-semibold">Rejection reason</p>
                    <p className="mt-0.5">
                      {changeRequest.rejectionRemarks || "No remarks provided."}
                    </p>
                  </div>
                ) : null}

                <div className="grid gap-3 p-3.5 md:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-slate-50/90 p-3">
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      Current bank
                    </p>
                    <div className="space-y-2.5">
                      {/* Always mirror "Current bank details" above (beneficiary / MIS).
                          Do not use changeRequest.old* here — transport GST / stale
                          snapshots can leave old* equal to proposed while MIS current differs. */}
                      <CompareField label="Bank" value={detail.bankName} />
                      <CompareField
                        label="Account holder"
                        value={detail.accountHolderName}
                      />
                      <CompareField
                        label="Account number"
                        value={
                          detail.accountNumber || detail.maskedAccountNumber
                        }
                        mono
                      />
                      <CompareField
                        label="IFSC"
                        value={detail.ifscCode}
                        mono
                      />
                    </div>
                  </div>
                  <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3">
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-amber-800">
                      Proposed bank
                    </p>
                    <div className="space-y-2.5">
                      <CompareField
                        label="Bank"
                        value={changeRequest.proposedBankName}
                      />
                      <CompareField
                        label="Account holder"
                        value={changeRequest.proposedAccountHolderName}
                      />
                      <CompareField
                        label="Account number"
                        value={changeRequest.proposedAccountNumber}
                        mono
                      />
                      <CompareField
                        label="IFSC"
                        value={changeRequest.proposedIfsc}
                        mono
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-amber-100 px-3.5 py-2.5">
                  {changeRequest.bankProofDocumentUrl ? (
                    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 ring-1 ring-amber-200/80">
                          <FileText className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[12px] font-semibold text-slate-800">
                            Bank proof
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            Supporting document for bank change
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-col gap-1.5 sm:grid sm:max-w-md sm:grid-cols-2">
                        <a
                          href={changeRequest.bankProofDocumentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className={DOC_ACTION_BUTTON_CLASS}
                        >
                          <Eye className="h-3.5 w-3.5 shrink-0" />
                          View
                        </a>
                        <a
                          href={changeRequest.bankProofDocumentUrl}
                          target="_blank"
                          rel="noreferrer"
                          download
                          className={DOC_ACTION_BUTTON_MUTED_CLASS}
                        >
                          <Download className="h-3.5 w-3.5 shrink-0" />
                          Download
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-slate-200 bg-white px-3 py-2.5 text-[12px] text-slate-500">
                      No bank proof document attached
                    </div>
                  )}
                </div>

                {canDecideChangeRequest && !decision ? (
                  <div className="flex flex-wrap gap-2 border-t border-amber-100 px-3.5 py-3">
                    <button
                      type="button"
                      onClick={() => {
                        setDecision("approve");
                        setRemarks("");
                      }}
                      className="inline-flex h-9 items-center justify-center rounded-lg bg-emerald-600 px-4 text-[13px] font-semibold text-white hover:bg-emerald-700"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDecision("reject");
                        setRemarks("");
                      }}
                      className="inline-flex h-9 items-center justify-center rounded-lg bg-rose-600 px-4 text-[13px] font-semibold text-white hover:bg-rose-700"
                    >
                      Reject
                    </button>
                  </div>
                ) : null}

                {decision && canDecideChangeRequest ? (
                  <div className="space-y-2 border-t border-amber-100 px-3.5 py-3">
                    <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-800">
                      {decision === "approve" ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-600" />
                      )}
                      Confirm {decision === "approve" ? "approval" : "rejection"}
                    </p>
                    <textarea
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      rows={3}
                      placeholder={
                        decision === "reject"
                          ? "Rejection remarks (required)"
                          : "Optional remarks"
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px]"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void confirmDecision()}
                        className={cn(
                          "inline-flex h-9 items-center justify-center rounded-lg px-4 text-[13px] font-semibold text-white disabled:opacity-60",
                          decision === "approve"
                            ? "bg-emerald-600 hover:bg-emerald-700"
                            : "bg-rose-600 hover:bg-rose-700",
                        )}
                      >
                        {actionLoading ? "Saving…" : "Confirm"}
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => {
                          setDecision(null);
                          setRemarks("");
                        }}
                        className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}
              </section>
            ) : (
              <DetailSection title="Bank change request" icon={FileText}>
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/80 px-4 py-6 text-center">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-400 ring-1 ring-slate-200">
                    <FileText className="h-5 w-5" />
                  </span>
                  <p className="mt-2.5 text-[13px] font-semibold text-slate-800">
                    No Bank Change Requests
                  </p>
                  <p className="mt-1 max-w-sm text-[12px] leading-relaxed text-slate-500">
                    There are currently no bank change requests for this vendor.
                  </p>
                </div>
              </DetailSection>
            )}

            {canDecideInternalPending && !canDecideChangeRequest ? (
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 lg:col-span-2">
                {canShowDecisionActions ? (
                  <div className="space-y-2">
                    <p className="text-[12px] font-medium text-slate-600">
                      First-time / failed bank verification (not a change
                      request).
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDecision("approve");
                          setRemarks("");
                        }}
                        className="inline-flex h-9 items-center justify-center rounded-lg bg-emerald-600 px-4 text-[13px] font-semibold text-white hover:bg-emerald-700"
                      >
                        Approve verification
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDecision("reject");
                          setRemarks("");
                        }}
                        className="inline-flex h-9 items-center justify-center rounded-lg bg-rose-600 px-4 text-[13px] font-semibold text-white hover:bg-rose-700"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ) : null}

                {decision ? (
                  <div className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-800">
                      {decision === "approve" ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-600" />
                      )}
                      Confirm{" "}
                      {decision === "approve" ? "approval" : "rejection"}
                    </p>
                    <textarea
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      rows={3}
                      placeholder={
                        decision === "reject"
                          ? "Rejection remarks (required)"
                          : "Optional remarks"
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-[13px]"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void confirmDecision()}
                        className={cn(
                          "inline-flex h-9 items-center justify-center rounded-lg px-4 text-[13px] font-semibold text-white disabled:opacity-60",
                          decision === "approve"
                            ? "bg-emerald-600 hover:bg-emerald-700"
                            : "bg-rose-600 hover:bg-rose-700",
                        )}
                      >
                        {actionLoading ? "Saving…" : "Confirm"}
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => {
                          setDecision(null);
                          setRemarks("");
                        }}
                        className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {!canShowDecisionActions && !decision ? (
              <div className="lg:col-span-2">
                <button
                  type="button"
                  onClick={() =>
                    navigate(ROUTES.REPORTS.VENDOR_BANK_VERIFICATION)
                  }
                  className={SECONDARY_LINK_BUTTON_CLASS}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Return to list
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </>
  );
}
