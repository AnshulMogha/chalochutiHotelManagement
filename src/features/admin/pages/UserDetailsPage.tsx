import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router";
import { Button, LoadingSpinner } from "@/components/ui";
import { Toast, useToast } from "@/components/ui/Toast";
import { adminService, type User } from "../services/adminService";
import { ROUTES } from "@/constants";
import { isSuperAdminExcludedFromUserEdit } from "@/constants/roles";
import { RoleBadge } from "@/components/ui/badges/RoleBadge";
import { extractErrorMessage } from "@/features/reports/components/ReportJsonPanel";
import {
  ArrowLeft,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
  MapPinned,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Building2,
  Loader2,
  Send,
  KeyRound,
  Clock3,
  CalendarDays,
} from "lucide-react";
import { cn } from "@/lib/utils";

function formatDateTime(value?: string | null): string {
  if (!value) return "Never";
  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function SectionHeading({
  icon: Icon,
  title,
  tone,
  extra,
}: {
  icon: typeof Mail;
  title: string;
  tone: "blue" | "violet" | "emerald";
  extra?: ReactNode;
}) {
  const toneClass = {
    blue: "bg-blue-100 text-blue-700",
    violet: "bg-violet-100 text-violet-700",
    emerald: "bg-emerald-100 text-emerald-700",
  }[tone];

  return (
    <h2 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-600">
      <span
        className={cn(
          "inline-flex h-7 w-7 items-center justify-center rounded-lg",
          toneClass,
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
      <span className="flex items-center gap-1.5">
        {title}
        {extra}
      </span>
    </h2>
  );
}

function DetailField({
  label,
  value,
  mono,
  icon: Icon,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
  icon?: typeof Mail;
}) {
  return (
    <div className="flex gap-2.5 rounded-lg border border-white/80 bg-white/90 px-3 py-2 text-sm shadow-sm">
      {Icon ? (
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
      ) : null}
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
          {label}
        </p>
        <p
          className={cn(
            "mt-0.5 text-slate-800",
            mono && "font-mono text-[13px]",
            value !== "—" && "font-medium",
          )}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status?: User["accountStatus"] }) {
  if (!status) return null;

  const statusConfig = {
    ACTIVE: {
      label: "Active",
      icon: CheckCircle2,
      className: "bg-green-100 text-green-700",
    },
    INACTIVE: {
      label: "Inactive",
      icon: XCircle,
      className: "bg-gray-100 text-gray-700",
    },
    SUSPENDED: {
      label: "Suspended",
      icon: AlertCircle,
      className: "bg-red-100 text-red-700",
    },
  };

  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
        config.className,
      )}
    >
      <Icon className="w-3 h-3" />
      {config.label}
    </span>
  );
}

export default function UserDetailsPage() {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();

  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isResendingCredentials, setIsResendingCredentials] = useState(false);
  const { toast, showToast, hideToast } = useToast();

  const numericUserId = Number(userId);
  const isValidUserId = Number.isFinite(numericUserId);

  useEffect(() => {
    const run = async () => {
      if (!isValidUserId) {
        setError("Invalid user id");
        setIsLoading(false);
        return;
      }
      try {
        setIsLoading(true);
        setError(null);
        const data = await adminService.getUserById(numericUserId);
        setUser(data);
      } catch (e) {
        console.error("Failed to fetch user details:", e);
        setError("Failed to load user details");
      } finally {
        setIsLoading(false);
      }
    };
    void run();
  }, [isValidUserId, numericUserId]);

  const fullName = useMemo(() => {
    if (!user) return "";
    return `${user.firstName || ""} ${user.lastName || ""}`.trim() || "N/A";
  }, [user]);

  const staffExcludedFromEdit = isSuperAdminExcludedFromUserEdit(user?.roles);
  const isHotelOwner = (user?.roles || []).includes("HOTEL_OWNER");

  const handleResendOwnerCredentials = async () => {
    if (!user) return;
    if (!user.firstLoginRequired) {
      showToast(
        "This owner has already signed in and changed the password. Ask them to use Forgot password.",
        "error",
      );
      return;
    }
    setIsResendingCredentials(true);
    try {
      await adminService.resendOwnerCredentials(user.userId);
      showToast("Temporary credentials were sent again.", "success");
    } catch (e) {
      showToast(extractErrorMessage(e), "error");
    } finally {
      setIsResendingCredentials(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner />
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-4 sm:px-5">
        <div className="mb-3">
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => navigate(ROUTES.ADMIN.USERS)}
          >
            <ArrowLeft className="w-4 h-4" />
            Back to users
          </Button>
        </div>
        <div className="bg-white rounded-xl border border-red-200 shadow-sm p-6">
          <p className="text-red-700">{error || "User not found"}</p>
        </div>
      </div>
    );
  }

  const toolbarBtnClass = "h-8 gap-1.5 px-2.5 text-xs sm:text-sm";

  return (
    <div className="mx-auto max-w-5xl px-4 py-3 sm:px-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="outline"
          size="sm"
          className={toolbarBtnClass}
          onClick={() => navigate(ROUTES.ADMIN.USERS)}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to users
        </Button>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className={toolbarBtnClass}
            onClick={() => navigate(ROUTES.ADMIN.USER_EDIT(user.userId))}
          >
            {staffExcludedFromEdit ? "Edit status" : "Edit user"}
          </Button>
          {isHotelOwner && user.firstLoginRequired ? (
            <Button
              variant="outline"
              size="sm"
              className={toolbarBtnClass}
              disabled={isResendingCredentials}
              onClick={() => void handleResendOwnerCredentials()}
            >
              {isResendingCredentials ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Resend credentials
            </Button>
          ) : null}
          {(user.roles || []).some(
            (r) => r === "HOTEL_OWNER" || r === "HOTEL_BD",
          ) && (
            <Button
              variant="outline"
              size="sm"
              className={toolbarBtnClass}
              onClick={() =>
                navigate(ROUTES.ADMIN.USER_MANAGE_HOTELS(user.userId), {
                  state: { user },
                })
              }
            >
              <Building2 className="h-3.5 w-3.5" />
              {(user.roles || []).includes("HOTEL_BD")
                ? "Hotels & permissions"
                : "Manage hotel"}
            </Button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100/80 bg-gradient-to-r from-indigo-50/80 via-white to-sky-50/50 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-blue-700 text-white shadow-sm">
              <UserRound className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h1 className="truncate text-sm font-semibold text-slate-900">
                  {fullName}
                </h1>
                <StatusBadge status={user.accountStatus} />
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
                    user.twoFactorEnabled
                      ? "bg-blue-100 text-blue-800"
                      : "bg-slate-100 text-slate-600",
                  )}
                >
                  2FA {user.twoFactorEnabled ? "On" : "Off"}
                </span>
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                <span>User ID {user.userId}</span>
                <span className="text-slate-300">·</span>
                <span className="inline-flex items-center gap-1">
                  <KeyRound className="h-3 w-3 text-indigo-400" />
                  {user.authProvider || "LOCAL"}
                </span>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden text-[11px] font-medium uppercase tracking-wide text-slate-400 sm:inline">
              Role
            </span>
            <RoleBadge
              roles={user.roles || []}
              maxVisible={user.roles?.length || 1}
              variant="soft"
            />
          </div>
        </div>

        <div className="grid gap-4 px-4 py-4 md:grid-cols-2">
          <section className="rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50/80 to-white p-4">
            <SectionHeading icon={Mail} title="Contact" tone="blue" />
            <div className="space-y-2">
              <DetailField
                icon={Mail}
                label="Email"
                value={user.email || "—"}
              />
              <DetailField
                icon={Phone}
                label="Phone"
                value={user.phoneNumber || "—"}
                mono
              />
            </div>
          </section>

          <section className="rounded-xl border border-violet-100 bg-gradient-to-br from-violet-50/70 to-white p-4">
            <SectionHeading icon={ShieldCheck} title="Account" tone="violet" />
            <div className="space-y-2">
              <DetailField
                icon={ShieldCheck}
                label="First login"
                value={user.firstLoginRequired ? "Required" : "Completed"}
              />
              <DetailField
                icon={Clock3}
                label="Last login"
                value={formatDateTime(user.lastLoginTime)}
              />
              <DetailField
                icon={CalendarDays}
                label="Created"
                value={formatDateTime(user.createdAt)}
              />
            </div>
            {isHotelOwner && !user.firstLoginRequired ? (
              <p className="mt-2 rounded-lg border border-amber-100 bg-amber-50/80 px-3 py-2 text-xs leading-relaxed text-amber-900">
                Temporary credentials were already used. Ask the owner to use
                Forgot password if needed.
              </p>
            ) : null}
          </section>
        </div>

        <section className="border-t border-slate-100 bg-gradient-to-r from-emerald-50/40 to-white px-4 py-4">
          <SectionHeading
            icon={MapPinned}
            title="Assigned states"
            tone="emerald"
            extra={
              user.states && user.states.length > 0 ? (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold normal-case text-emerald-800">
                  {user.states.length}
                </span>
              ) : null
            }
          />
          {user.states && user.states.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {user.states.map((state) => (
                <span
                  key={state.id}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900 ring-1 ring-inset ring-emerald-100"
                >
                  <MapPinned className="h-3 w-3 text-emerald-600" />
                  {state.name}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              No state restriction — user can access all states.
            </p>
          )}
        </section>
      </div>
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
        duration={4000}
      />
    </div>
  );
}
