import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatFinanceCurrency, formatStatusLabel } from "./reportUiHelpers";
import type {
  HotelCommissionInvoiceStatus,
  HotelCommissionStatement,
} from "../services/hotelCommissionReportTypes";

const STAT_TONE = {
  navy: {
    card: "border-slate-200 bg-gradient-to-br from-slate-50 to-white",
    icon: "bg-slate-800",
    label: "text-slate-600",
  },
  sky: {
    card: "border-sky-100 bg-gradient-to-br from-sky-50 to-white",
    icon: "bg-sky-600",
    label: "text-sky-700",
  },
  emerald: {
    card: "border-emerald-100 bg-gradient-to-br from-emerald-50 to-white",
    icon: "bg-emerald-600",
    label: "text-emerald-700",
  },
  amber: {
    card: "border-amber-100 bg-gradient-to-br from-amber-50 to-white",
    icon: "bg-amber-500",
    label: "text-amber-700",
  },
  rose: {
    card: "border-rose-100 bg-gradient-to-br from-rose-50 to-white",
    icon: "bg-rose-600",
    label: "text-rose-700",
  },
  indigo: {
    card: "border-indigo-100 bg-gradient-to-br from-indigo-50 to-white",
    icon: "bg-indigo-600",
    label: "text-indigo-700",
  },
} as const;

export function CommissionStatCard({
  label,
  value,
  icon: Icon,
  tone = "navy",
  sub,
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone?: keyof typeof STAT_TONE;
  sub?: string;
}) {
  const palette = STAT_TONE[tone];
  return (
    <div className={cn("rounded-lg border p-3 shadow-sm", palette.card)}>
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
            palette.icon,
          )}
        >
          <Icon className="h-4 w-4 text-white" strokeWidth={2.25} aria-hidden />
        </div>
        <p
          className={cn(
            "min-w-0 truncate text-[11px] font-semibold uppercase tracking-wide",
            palette.label,
          )}
        >
          {label}
        </p>
      </div>
      <div className="mt-1 font-sans text-lg font-bold tabular-nums tracking-tight text-slate-900">
        {value}
      </div>
      {sub ? <p className="mt-0.5 text-[11px] text-slate-500">{sub}</p> : null}
    </div>
  );
}

export function formatCommissionMoney(
  amount: number | null | undefined,
  currency = "INR",
): string {
  return formatFinanceCurrency(amount, currency);
}

export function formatReportDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatReportingMonthLabel(yearMonth?: string | null): string {
  if (!yearMonth || !/^\d{4}-\d{2}$/.test(yearMonth)) return yearMonth || "—";
  const [year, month] = yearMonth.split("-").map(Number);
  const date = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  }).format(date);
}

export function resolveInvoiceStatus(
  statement: HotelCommissionStatement | null,
): HotelCommissionInvoiceStatus | "NONE" {
  if (!statement?.invoice?.invoiceStatus) {
    if (!statement) return "NONE";
    if (statement.statementStatus === "ISSUED") return "ISSUED";
    if (statement.statementStatus === "INVOICED") return "DRAFT";
    return "NONE";
  }
  return statement.invoice.invoiceStatus;
}

export function invoiceStatusTone(status: string): string {
  const normalized = String(status || "").toUpperCase();
  if (normalized === "ISSUED") {
    return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }
  if (normalized === "DRAFT" || normalized === "PENDING_REVIEW" || normalized === "APPROVED" || normalized === "INVOICED") {
    return "bg-amber-50 text-amber-800 ring-amber-200";
  }
  if (normalized === "CANCELLED" || normalized === "VOID" || normalized === "NONE") {
    return "bg-slate-100 text-slate-600 ring-slate-200";
  }
  return "bg-sky-50 text-sky-700 ring-sky-200";
}

export function InvoiceStatusPill({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
        invoiceStatusTone(status),
      )}
    >
      {status === "NONE" ? "No invoice" : formatStatusLabel(status)}
    </span>
  );
}

export function currentYearMonth(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${month}`;
}

export function previousYearMonth(): string {
  const now = new Date();
  now.setDate(1);
  now.setMonth(now.getMonth() - 1);
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${month}`;
}
