import type { ReactNode } from "react";
import {
  User,
  Building2,
  Landmark,
  FileText,
  Mail,
  MapPin,
  Hash,
  IdCard,
  Briefcase,
  CheckCircle2,
  Lock,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TravelPartner } from "../pages/TravelPartnersPage";

export type AgentDetailStep = 1 | 2 | 3;

const DETAIL_STEPS: Array<{
  id: AgentDetailStep;
  label: string;
  icon: LucideIcon;
}> = [
  { id: 1, label: "Personal", icon: User },
  { id: 2, label: "Agency & GST", icon: Building2 },
  { id: 3, label: "Bank & review", icon: Landmark },
];

function isPdfDocument(url?: string | null): boolean {
  if (!url) return false;
  const clean = url.split("?")[0]?.toLowerCase() ?? "";
  return clean.endsWith(".pdf");
}

function StepHeader({
  icon: Icon,
  title,
  subtitle,
  stepNum,
  compact,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  stepNum: number;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-start gap-3",
        compact ? "mb-2" : "mb-3",
      )}
    >
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-xl bg-[#2f3d95]/10 text-[#2f3d95]",
          compact ? "h-8 w-8" : "h-10 w-10",
        )}
      >
        <Icon className={compact ? "h-4 w-4" : "h-5 w-5"} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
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
        {!compact ? (
          <p className="text-xs text-slate-500">{subtitle}</p>
        ) : null}
      </div>
    </div>
  );
}

function Panel({
  icon: Icon,
  title,
  description,
  children,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex min-h-0 flex-col rounded-2xl border border-slate-200/80 bg-linear-to-b from-slate-50/90 to-white p-3 shadow-sm",
        className,
      )}
    >
      <div className="mb-2.5 flex items-start gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2f3d95]/10 text-[#2f3d95]">
          <Icon className="h-3.5 w-3.5" strokeWidth={2.25} />
        </div>
        <div className="min-w-0 pt-0.5">
          <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
          {description ? (
            <p className="text-[11px] leading-snug text-slate-500">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2.5">{children}</div>
    </section>
  );
}

function Field({
  label,
  value,
  mono,
  className,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="text-[11px] font-medium text-slate-500">{label}</p>
      <p
        className={cn(
          "mt-0.5 text-sm font-medium text-slate-900 break-words",
          mono && "font-mono",
        )}
      >
        {value?.trim() ? value : "—"}
      </p>
    </div>
  );
}

function DocPreview({
  label,
  url,
  showWhenMissing,
}: {
  label: string;
  url?: string | null;
  showWhenMissing?: boolean;
}) {
  if (!url) {
    if (!showWhenMissing) return null;
    return (
      <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/80 px-2.5 py-2">
        <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
          <FileText className="h-3.5 w-3.5" />
          {label}
        </p>
        <p className="mt-1 text-xs text-slate-400">No file uploaded</p>
      </div>
    );
  }

  const isPdf = isPdfDocument(url);
  return (
    <div className="rounded-lg border border-emerald-100 bg-emerald-50/40 px-2.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-slate-600">
          <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
          <span className="truncate">{label}</span>
        </p>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center rounded-md border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
        >
          View file
        </a>
      </div>
      {!isPdf ? (
        <div className="mt-2 overflow-hidden rounded-md border border-slate-200 bg-white">
          <img
            src={url}
            alt={label}
            className="max-h-36 w-full object-contain"
          />
        </div>
      ) : null}
    </div>
  );
}

function gstTypeLabel(type?: string | null): string {
  if (type === "GST_REGISTERED") return "GST registered";
  if (type === "GST_UNREGISTERED") return "GST unregistered";
  return type?.trim() || "—";
}

type Props = {
  partner: TravelPartner;
  step: AgentDetailStep;
  onStepChange: (step: AgentDetailStep) => void;
  formatAgencyTier?: (tier?: string | null) => string;
};

export function TravelAgentOnboardingDetailView({
  partner,
  step,
  onStepChange,
  formatAgencyTier,
}: Props) {
  const tierDisplay =
    formatAgencyTier?.(partner.agencyTier) ?? partner.agencyTier ?? "—";
  const isRegistered = partner.gstRegistrationType === "GST_REGISTERED";
  const isUnregistered = partner.gstRegistrationType === "GST_UNREGISTERED";

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <nav
        className="flex shrink-0 flex-wrap gap-1 border-b border-slate-200 bg-slate-50/80 px-4 py-2"
        aria-label="Application steps"
      >
        {DETAIL_STEPS.map((s) => {
          const Icon = s.icon;
          const active = step === s.id;
          const done = step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onStepChange(s.id)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                active && "border-[#2f3d95] bg-[#2f3d95] text-white shadow-sm",
                done &&
                  !active &&
                  "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
                !active &&
                  !done &&
                  "border-slate-200 bg-white text-slate-500 hover:bg-slate-50",
              )}
            >
              {done ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : (
                <Icon className="h-3 w-3" />
              )}
              {s.label}
            </button>
          );
        })}
      </nav>

      <div
        className={cn(
          "min-h-0 flex-1 px-4 py-3 sm:px-5",
          step === 2 ? "overflow-hidden" : "overflow-y-auto",
        )}
      >
        {step === 1 && (
          <div className="mx-auto max-w-2xl">
            <StepHeader
              icon={User}
              title="Personal details"
              subtitle="Contact person for this travel agent application."
              stepNum={1}
            />
            <Panel
              icon={User}
              title="Contact"
              description="Name, email, and mobile used for this agent."
            >
              <div className="grid grid-cols-2 gap-3">
                <Field label="Title" value={partner.title} />
                <Field label="Full name" value={partner.name} />
                <Field
                  label="Email"
                  value={partner.email}
                  className="col-span-2"
                />
                <Field
                  label="Mobile"
                  value={partner.mobile ? `+91 ${partner.mobile}` : null}
                />
                <Field label="Onboarded by" value={partner.onboardedBy} />
              </div>
            </Panel>
          </div>
        )}

        {step === 2 && (
          <div className="flex h-full min-h-0 flex-col">
            <StepHeader
              icon={Building2}
              title="Agency & GST"
              subtitle="Legal identity, tax registration, and business addresses."
              stepNum={2}
              compact
            />
            <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto lg:grid-cols-2">
              <Panel
                icon={IdCard}
                title="Identity & tax"
                description="Legal name, trade name, and GST credentials."
              >
                <div className="inline-flex w-fit rounded-lg border border-slate-200 bg-slate-100/80 p-0.5">
                  <span className="rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2f3d95] shadow-sm">
                    {gstTypeLabel(partner.gstRegistrationType)}
                  </span>
                </div>
                <Field label="Legal name" value={partner.legalName} />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Trade name" value={partner.agencyNumber} />
                  <Field label="Tier" value={tierDisplay} />
                </div>
                {isRegistered || (!isUnregistered && partner.gstNumber) ? (
                  <div className="grid grid-cols-2 gap-3">
                    <Field
                      label="GSTIN"
                      value={partner.gstNumber}
                      mono
                    />
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">
                        PAN (from GSTIN)
                      </p>
                      <div className="relative mt-0.5">
                        <p className="pr-6 font-mono text-sm font-medium text-slate-900">
                          {partner.panNumber?.trim() || "—"}
                        </p>
                        <Lock className="pointer-events-none absolute right-0 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                      </div>
                    </div>
                  </div>
                ) : (
                  <Field label="PAN" value={partner.panNumber} mono />
                )}
                {(isRegistered || partner.gstDocumentUrl) && (
                  <DocPreview
                    label="GST documents"
                    url={partner.gstDocumentUrl}
                    showWhenMissing={isRegistered}
                  />
                )}
                {(isUnregistered || partner.panCardFileUrl) && (
                  <DocPreview
                    label="PAN card document"
                    url={partner.panCardFileUrl}
                    showWhenMissing={isUnregistered}
                  />
                )}
              </Panel>

              <Panel
                icon={MapPin}
                title="Addresses"
                description="Registered location used for state scope."
              >
                <Field
                  label="Registered address"
                  value={partner.businessAddress}
                />
                <div className="grid grid-cols-3 gap-2">
                  <Field label="State" value={partner.state} />
                  <Field label="City" value={partner.city} />
                  <Field label="PIN" value={partner.pincode} />
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700">
                  {partner.operationalAddressSameAsRegistered !== false
                    ? "Operational address same as registered"
                    : "Operational address differs from registered"}
                </div>
                {partner.operationalAddressSameAsRegistered === false ? (
                  <Field
                    label="Operational address"
                    value={partner.operationalAddress}
                  />
                ) : (
                  <p className="rounded-lg border border-emerald-100 bg-emerald-50/70 px-2.5 py-2 text-[11px] text-emerald-800">
                    Operational location uses the registered address.
                  </p>
                )}
              </Panel>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mx-auto max-w-3xl space-y-3">
            <StepHeader
              icon={Landmark}
              title="Bank & review"
              subtitle="Settlement account, document proof, and summary."
              stepNum={3}
            />
            <section className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
              <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-800">
                <Landmark className="h-3.5 w-3.5" />
                Bank details
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field
                  label="Account holder"
                  value={partner.accountHolderName || partner.legalName}
                  className="sm:col-span-2"
                />
                <Field
                  label="Account number"
                  value={partner.accountNumber}
                  mono
                />
                <Field label="IFSC" value={partner.ifsc} mono />
                <Field
                  label="Bank name"
                  value={partner.bankName}
                  className="sm:col-span-2"
                />
                <div className="sm:col-span-2">
                  <DocPreview
                    label="Cancelled cheque"
                    url={partner.cancelledChequeDocumentUrl}
                    showWhenMissing
                  />
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <FileText className="h-3.5 w-3.5" />
                Review
              </h3>
              <div className="grid gap-3 text-xs text-slate-600 sm:grid-cols-3">
                <div>
                  <p className="mb-1 flex items-center gap-1 font-semibold text-slate-800">
                    <Mail className="h-3 w-3" />
                    Personal
                  </p>
                  <p>
                    {partner.title ? `${partner.title} ` : ""}
                    {partner.name || "—"}
                  </p>
                  <p>{partner.email || "—"}</p>
                  <p>{partner.mobile ? `+91 ${partner.mobile}` : "—"}</p>
                </div>
                <div>
                  <p className="mb-1 flex items-center gap-1 font-semibold text-slate-800">
                    <Briefcase className="h-3 w-3" />
                    Agency / GST
                  </p>
                  <p>{gstTypeLabel(partner.gstRegistrationType)}</p>
                  <p>Legal: {partner.legalName || "—"}</p>
                  <p>Trade: {partner.agencyNumber || "—"}</p>
                  <p>
                    {isRegistered || partner.gstNumber
                      ? `GSTIN: ${partner.gstNumber || "—"}`
                      : `PAN: ${partner.panNumber || "—"}`}
                  </p>
                  <p>
                    Docs:{" "}
                    {partner.gstDocumentUrl
                      ? "GST uploaded"
                      : partner.panCardFileUrl
                        ? "PAN uploaded"
                        : "—"}
                  </p>
                </div>
                <div>
                  <p className="mb-1 flex items-center gap-1 font-semibold text-slate-800">
                    <Hash className="h-3 w-3" />
                    Bank
                  </p>
                  <p>
                    Holder:{" "}
                    {partner.accountHolderName || partner.legalName || "—"}
                  </p>
                  <p>A/C: {partner.accountNumber || "—"}</p>
                  <p>IFSC: {partner.ifsc || "—"}</p>
                  <p>
                    Cheque:{" "}
                    {partner.cancelledChequeDocumentUrl ? "Uploaded" : "Missing"}
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
