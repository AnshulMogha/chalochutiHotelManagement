import { useCallback, useEffect, useState } from "react";
import {
  useNavigate,
  useParams,
  useSearchParams,
  useLocation,
} from "react-router";
import {
  adminService,
  type User,
  type UserHotelAssignment,
} from "../services/adminService";
import {
  teamService,
  type Permission,
  type PermissionModule,
} from "@/features/team/services/teamService";
import { propertyService } from "@/features/properties/services/propertyService";
import {
  Button,
  LoadingSpinner,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui";
import { Toast, useToast } from "@/components/ui/Toast";
import { ROUTES } from "@/constants";
import {
  isHotelOwner,
  isSuperAdminExcludedFromUserEdit,
} from "@/constants/roles";
import { useAuth } from "@/hooks";
import { cn } from "@/lib/utils";
import { extractErrorMessage } from "@/features/reports/components/ReportJsonPanel";
import {
  ArrowLeft,
  Building2,
  ChevronDown,
  Check,
  Search,
  X,
  User as UserIcon,
  Trash2,
  Settings,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Loader2,
  Send,
} from "lucide-react";

type HotelOption = {
  hotelId: string;
  hotelName: string;
  hotelCode: string;
  city: string;
};

function mapLookupToHotelOption(hotel: {
  hotelId: string;
  hotelName: string;
  hotelCode?: string;
  city?: string;
}): HotelOption {
  return {
    hotelId: hotel.hotelId,
    hotelName: hotel.hotelName.trim(),
    hotelCode: hotel.hotelCode?.trim() ?? "",
    city: hotel.city?.trim() ?? "",
  };
}

function formatHotelWithCity(
  hotel: Pick<HotelOption, "hotelName" | "city">,
): string {
  return hotel.city ? `${hotel.hotelName} (${hotel.city})` : hotel.hotelName;
}

/** Modules Super Admin can grant for Hotel BD at user level (Finance excluded by product policy). */
const HOTEL_BD_PERMISSION_MODULES: {
  value: PermissionModule;
  label: string;
}[] = [
  { value: "PROPERTY_BASIC_INFO", label: "Property - Basic Information" },
  {
    value: "PROPERTY_ROOMS_RATEPLANS",
    label: "Property - Rooms & Rate Plans",
  },
  { value: "PROPERTY_PHOTOS_VIDEOS", label: "Property - Photos & Videos" },
  {
    value: "PROPERTY_AMENITIES_RESTAURANTS",
    label: "Property - Amenities",
  },
  { value: "PROPERTY_POLICY_RULES", label: "Property - Policy & Rules" },
  { value: "PROPERTY_DOCUMENT", label: "Property - Documents" },
  { value: "RATES_INVENTORY", label: "Rates & Inventory" },
  { value: "OFFERS", label: "Promotions" },
  { value: "BOOKINGS", label: "Bookings" },
];

function HotelBdPermissionsModal({
  isOpen,
  onClose,
  subjectUserId,
  subjectLabel,
  initialPermissions,
  onSaved,
}: {
  isOpen: boolean;
  onClose: () => void;
  subjectUserId: number;
  subjectLabel: string;
  initialPermissions?: Permission[];
  onSaved: () => void | Promise<void>;
}) {
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [isLoadingPerms, setIsLoadingPerms] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [loadWarning, setLoadWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    (async () => {
      setIsLoadingPerms(true);
      setApiError(null);
      setLoadWarning(null);
      const defaults: Permission[] = HOTEL_BD_PERMISSION_MODULES.map((m) => ({
        module: m.value,
        canView: false,
        canEdit: false,
      }));
      const hydratedFromInitial = HOTEL_BD_PERMISSION_MODULES.map((mod) => {
        const ex = (initialPermissions || []).find(
          (p) => p.module === mod.value,
        );
        return ex
          ? { module: mod.value, canView: ex.canView, canEdit: ex.canEdit }
          : { module: mod.value, canView: false, canEdit: false };
      });
      if (!cancelled && initialPermissions?.length) {
        setPermissions(hydratedFromInitial);
      }
      try {
        const profile = await adminService.getUserById(subjectUserId);
        const existing = profile.permissions || [];
        const merged = HOTEL_BD_PERMISSION_MODULES.map((mod) => {
          const ex = existing.find((p) => p.module === mod.value);
          return ex
            ? { module: mod.value, canView: ex.canView, canEdit: ex.canEdit }
            : { module: mod.value, canView: false, canEdit: false };
        });
        if (!cancelled) {
          setPermissions(merged);
        }
      } catch {
        if (!cancelled) {
          setPermissions(
            initialPermissions?.length ? hydratedFromInitial : defaults,
          );
          setLoadWarning(
            "Could not load current permissions (you can still set and save them).",
          );
        }
      } finally {
        if (!cancelled) setIsLoadingPerms(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, subjectUserId, initialPermissions]);

  const handleToggleView = (module: PermissionModule) => {
    setPermissions((prev) =>
      prev.map((p) => {
        if (p.module !== module) return p;
        const newCanView = !p.canView;
        return {
          ...p,
          canView: newCanView,
          canEdit: newCanView ? p.canEdit : false,
        };
      }),
    );
  };

  const handleToggleEdit = (module: PermissionModule) => {
    setPermissions((prev) =>
      prev.map((p) => {
        if (p.module !== module) return p;
        const newCanEdit = !p.canEdit;
        return {
          ...p,
          canEdit: newCanEdit,
          canView: newCanEdit ? true : p.canView,
        };
      }),
    );
  };

  const handleSave = async () => {
    setIsSubmitting(true);
    setApiError(null);
    try {
      await adminService.assignUserPermissions(subjectUserId, permissions);
      await onSaved();
      onClose();
    } catch (e: unknown) {
      const err = e as { message?: string };
      setApiError(err?.message || "Failed to save permissions");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={(e) =>
        e.target === e.currentTarget && !isSubmitting && onClose()
      }
    >
      <div
        className="flex max-h-[min(88vh,36rem)] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-labelledby="hotel-bd-permissions-title"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-indigo-50/90 to-slate-50 px-4 py-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Settings className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="hotel-bd-permissions-title"
                className="text-sm font-semibold text-slate-900"
              >
                Hotel BD permissions
              </h2>
              <p className="truncate text-xs text-slate-600">{subjectLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !isSubmitting && onClose()}
            className="shrink-0 rounded-md p-1.5 text-slate-500 transition-colors hover:bg-white/80 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {loadWarning ? (
            <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {loadWarning}
            </div>
          ) : null}
          {apiError ? (
            <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {apiError}
            </div>
          ) : null}

          {isLoadingPerms ? (
            <div className="flex justify-center py-10">
              <LoadingSpinner />
            </div>
          ) : (
            <ul className="space-y-1.5">
              {HOTEL_BD_PERMISSION_MODULES.map((mod) => {
                const permission = permissions.find(
                  (p) => p.module === mod.value,
                );
                const canView = permission?.canView ?? false;
                const canEdit = permission?.canEdit ?? false;
                const isViewOnlyModule = mod.value === "BOOKINGS";
                return (
                  <li
                    key={mod.value}
                    className="grid grid-cols-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_auto]"
                  >
                    <span className="text-xs font-medium text-slate-800 sm:text-sm">
                      {mod.label}
                      {isViewOnlyModule ? (
                        <span className="ml-1.5 text-[10px] font-normal text-slate-500">
                          (view only)
                        </span>
                      ) : null}
                    </span>
                    <div className="flex items-center gap-1.5 sm:justify-end">
                      <button
                        type="button"
                        aria-pressed={canView}
                        onClick={() => handleToggleView(mod.value)}
                        className={cn(
                          "inline-flex h-8 min-w-[5.25rem] items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors",
                          canView
                            ? "bg-blue-600 text-white shadow-sm hover:bg-blue-700"
                            : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100",
                        )}
                      >
                        {canView ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                        {canView ? "View on" : "View off"}
                      </button>
                      {!isViewOnlyModule ? (
                        <button
                          type="button"
                          aria-pressed={canEdit}
                          onClick={() => handleToggleEdit(mod.value)}
                          disabled={!canView}
                          className={cn(
                            "inline-flex h-8 min-w-[5.25rem] items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors",
                            canEdit
                              ? "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700"
                              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100",
                            !canView && "cursor-not-allowed opacity-45",
                          )}
                        >
                          {canEdit ? (
                            <Unlock className="h-3.5 w-3.5" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" />
                          )}
                          {canEdit ? "Edit on" : "Edit off"}
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => void handleSave()}
            disabled={isSubmitting || isLoadingPerms}
          >
            {isSubmitting ? "Saving..." : "Save permissions"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function AssignHotelModal({
  isOpen,
  onClose,
  onSubmit,
  userLabel,
  loadHotels,
  excludedHotelIds,
  enableHotelSearch = false,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (hotelId: string) => Promise<void>;
  userLabel: string;
  loadHotels: (search: string) => Promise<HotelOption[]>;
  excludedHotelIds: Set<string>;
  enableHotelSearch?: boolean;
}) {
  const [hotels, setHotels] = useState<HotelOption[]>([]);
  const [selectedHotelId, setSelectedHotelId] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLoadingHotels, setIsLoadingHotels] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isHotelDropdownOpen, setIsHotelDropdownOpen] = useState(false);
  const [hotelSearch, setHotelSearch] = useState("");
  const [debouncedHotelSearch, setDebouncedHotelSearch] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setHotelSearch("");
    setDebouncedHotelSearch("");
    setSelectedHotelId("");
    setErrors({});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !enableHotelSearch) return;
    const timeout = window.setTimeout(() => {
      setDebouncedHotelSearch(hotelSearch.trim());
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [hotelSearch, enableHotelSearch, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const fetchHotels = async () => {
      try {
        setIsLoadingHotels(true);
        setApiError(null);
        // Load the full list and filter client-side (so city is searchable too).
        const list = await loadHotels("");
        setHotels(list.filter((hotel) => !excludedHotelIds.has(hotel.hotelId)));
      } catch (error: unknown) {
        const err = error as { message?: string };
        setApiError(err?.message || "Failed to load hotels");
        setHotels([]);
      } finally {
        setIsLoadingHotels(false);
      }
    };
    fetchHotels();
  }, [isOpen, loadHotels, excludedHotelIds]);

  if (!isOpen) return null;

  const searchTerm = debouncedHotelSearch.toLowerCase();
  const visibleHotels = searchTerm
    ? hotels.filter((hotel) =>
        [hotel.hotelName, hotel.hotelCode, hotel.city]
          .filter(Boolean)
          .some((field) => field.toLowerCase().includes(searchTerm)),
      )
    : hotels;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHotelId) {
      setErrors({ hotelId: "Please select a hotel" });
      return;
    }

    setIsSubmitting(true);
    setApiError(null);
    setErrors({});
    try {
      await onSubmit(selectedHotelId);
      onClose();
    } catch (error: unknown) {
      const err = error as { message?: string };
      setApiError(err?.message || "Failed to assign hotel");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg m-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Assign Hotel</h2>
              <p className="text-sm text-gray-600">
                Assign a hotel to {userLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {apiError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
              {apiError}
            </div>
          )}

          <div className={cn("w-full", errors.hotelId ? "mb-2" : "mb-0")}>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Hotel
            </label>
            <DropdownMenu
              open={isHotelDropdownOpen}
              onOpenChange={setIsHotelDropdownOpen}
            >
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className={cn(
                    "w-full justify-between",
                    !selectedHotelId && "text-gray-500",
                    errors.hotelId && "border-red-500",
                  )}
                  disabled={
                    isLoadingHotels || isSubmitting || hotels.length === 0
                  }
                >
                  <span className="truncate">
                    {selectedHotelId
                      ? (() => {
                          const selectedHotel = hotels.find(
                            (hotel) => hotel.hotelId === selectedHotelId,
                          );
                          return selectedHotel
                            ? formatHotelWithCity(selectedHotel)
                            : "Select Hotel";
                        })()
                      : isLoadingHotels
                        ? "Loading hotels..."
                        : hotels.length === 0
                          ? "No hotels available"
                          : "Select Hotel"}
                  </span>
                  <ChevronDown className="w-4 h-4 shrink-0" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                side="bottom"
                sideOffset={6}
                className="w-[420px] max-w-[calc(100vw-48px)] max-h-56 overflow-y-auto z-[2000]"
              >
                {enableHotelSearch ? (
                  <div className="sticky top-0 z-10 border-b border-gray-100 bg-white p-2">
                    <div className="flex items-center gap-2 rounded-md border border-gray-200 px-2 py-1.5">
                      <Search className="h-3.5 w-3.5 text-gray-400" />
                      <input
                        value={hotelSearch}
                        onChange={(e) => setHotelSearch(e.target.value)}
                        onKeyDown={(e) => e.stopPropagation()}
                        placeholder="Search by name or city..."
                        className="w-full bg-transparent text-sm text-gray-700 outline-none placeholder:text-gray-400"
                      />
                    </div>
                  </div>
                ) : null}
                {isLoadingHotels ? (
                  <div className="px-3 py-2 text-sm text-gray-500">
                    Loading hotels...
                  </div>
                ) : hotels.length === 0 ? (
                  <div className="px-3 py-2 text-sm text-gray-500">
                    No hotels available
                  </div>
                ) : visibleHotels.length === 0 ? (
                  <div className="px-3 py-2 text-sm text-gray-500">
                    No hotels found. Try another search.
                  </div>
                ) : (
                  visibleHotels.map((hotel) => {
                    const isSelected = selectedHotelId === hotel.hotelId;
                    return (
                      <DropdownMenuItem
                        key={hotel.hotelId}
                        onClick={() => {
                          setSelectedHotelId(hotel.hotelId);
                          setIsHotelDropdownOpen(false);
                          if (errors.hotelId) {
                            setErrors((prev) => {
                              const next = { ...prev };
                              delete next.hotelId;
                              return next;
                            });
                          }
                        }}
                        className="flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span
                          className="truncate text-sm"
                          title={formatHotelWithCity(hotel)}
                        >
                          {formatHotelWithCity(hotel)}
                        </span>
                        {isSelected && (
                          <Check className="w-4 h-4 text-blue-600 shrink-0" />
                        )}
                      </DropdownMenuItem>
                    );
                  })
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            {errors.hotelId && (
              <p className="mt-2 text-sm text-red-600" role="alert">
                {errors.hotelId}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isLoadingHotels || isSubmitting || hotels.length === 0}
            >
              {isSubmitting ? "Assigning..." : "Assign Hotel"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** API may return `accessId` or `access_id`. */
function extractAccessId(row: UserHotelAssignment): number | undefined {
  if (typeof row.accessId === "number" && !Number.isNaN(row.accessId)) {
    return row.accessId;
  }
  const raw = (row as Record<string, unknown>)["access_id"];
  if (typeof raw === "number" && !Number.isNaN(raw)) return raw;
  if (typeof raw === "string" && /^\d+$/.test(raw)) return Number(raw);
  return undefined;
}

function assignmentKey(row: UserHotelAssignment, index: number): string {
  if (row.hotelId) return String(row.hotelId);
  const aid = extractAccessId(row);
  if (aid != null) return `access-${aid}`;
  return `row-${index}`;
}

function RevokeAccessConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  userLabel,
  hotelLabel,
  isSubmitting,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  userLabel: string;
  hotelLabel: string;
  isSubmitting: boolean;
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) =>
        e.target === e.currentTarget && !isSubmitting && onClose()
      }
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md m-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-red-50 rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-600 flex items-center justify-center">
              <Trash2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Revoke access</h2>
              <p className="text-sm text-gray-600">
                Remove hotel access for {userLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !isSubmitting && onClose()}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-gray-700">
            This will revoke access for{" "}
            <span className="font-semibold">{hotelLabel}</span>. The user will no
            longer appear in this hotel&apos;s assignments until access is
            granted again.
          </p>
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-200">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={isSubmitting}
              onClick={() => void onConfirm()}
            >
              {isSubmitting ? "Revoking…" : "Revoke access"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function UserHotelAssignmentsPage() {
  const { user: authUser } = useAuth();
  const { userId: userIdParam } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const contextHotelId = searchParams.get("hotelId");

  const isAdminContext = location.pathname.startsWith("/admin/");
  const userId = userIdParam ? Number(userIdParam) : NaN;
  const preloadedUser =
    (location.state as { user?: User } | null)?.user ?? null;

  const [user, setUser] = useState<User | null>(preloadedUser);
  const [assignments, setAssignments] = useState<UserHotelAssignment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<UserHotelAssignment | null>(
    null,
  );
  const [isRevoking, setIsRevoking] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [bdPermModalOpen, setBdPermModalOpen] = useState(false);
  const [isResendingCredentials, setIsResendingCredentials] = useState(false);
  const { toast, showToast, hideToast } = useToast();

  const goBack = useCallback(() => {
    if (isAdminContext) {
      navigate(ROUTES.ADMIN.USERS);
    } else {
      const q = contextHotelId
        ? `?hotelId=${encodeURIComponent(contextHotelId)}`
        : "";
      navigate(`${ROUTES.TEAM.LIST}${q}`);
    }
  }, [contextHotelId, isAdminContext, navigate]);

  const loadAssignments = useCallback(async () => {
    if (!Number.isFinite(userId)) return;
    const rows = await adminService.getUserHotelAssignments(userId);
    const hotels: HotelOption[] = isAdminContext
      ? (await adminService.getSuperAdminHotelLookup("")).map(
          mapLookupToHotelOption,
        )
      : (await propertyService.getAllHotelsList())
          .filter((hotel) => hotel.status === "LIVE")
          .map((hotel) => ({
            hotelId: hotel.hotelId,
            hotelName: hotel.hotelName,
            hotelCode: hotel.hotelCode,
            city: "",
          }));

    const byId = new Map(hotels.map((h) => [h.hotelId, h]));
    const byCode = new Map(hotels.map((h) => [h.hotelCode, h]));

    // Only show LIVE hotels in the assignments list.
    const liveRows = rows.filter((row) => {
      const status = (row as Record<string, unknown>)["hotelStatus"];
      return typeof status === "string" && status.toUpperCase() === "LIVE";
    });

    const enriched = liveRows.map((row) => {
      const accessId = extractAccessId(row);
      const normalized: UserHotelAssignment = {
        ...row,
        ...(accessId != null ? { accessId } : {}),
      };
      const match =
        (normalized.hotelId
          ? byId.get(String(normalized.hotelId))
          : undefined) ||
        (normalized.hotelCode
          ? byCode.get(String(normalized.hotelCode))
          : undefined);
      if (!match) return normalized;
      return {
        ...normalized,
        hotelName: normalized.hotelName || match.hotelName,
        hotelCode: normalized.hotelCode || match.hotelCode,
      };
    });

    setAssignments(enriched);
  }, [isAdminContext, userId]);

  useEffect(() => {
    if (!Number.isFinite(userId)) {
      setLoadError("Invalid user");
      setIsLoading(false);
      return;
    }

    const run = async () => {
      try {
        setIsLoading(true);
        setLoadError(null);
        try {
          const profile = await adminService.getUserById(userId);
          setUser(profile);
        } catch {
          setUser(null);
        }
        await loadAssignments();
      } catch (e: unknown) {
        const err = e as { message?: string };
        setLoadError(err?.message || "Failed to load assignments");
      } finally {
        setIsLoading(false);
      }
    };
    run();
  }, [userId, loadAssignments]);

  const loadHotelsAdmin = useCallback(
    async (search: string): Promise<HotelOption[]> => {
      const lookupHotels = await adminService.getSuperAdminHotelLookup(search);
      return lookupHotels.map(mapLookupToHotelOption);
    },
    [],
  );

  const loadHotelsTeam = useCallback(
    async (_search: string): Promise<HotelOption[]> => {
      const allHotels = await propertyService.getAllHotelsList();
      return (allHotels || [])
        .filter((hotel) => hotel.status === "LIVE")
        .map((hotel) => ({
          hotelId: hotel.hotelId,
          hotelName: hotel.hotelName,
          hotelCode: hotel.hotelCode,
          city: "",
        }));
    },
    [],
  );

  const handleAssign = async (hotelId: string) => {
    if (!Number.isFinite(userId)) return;
    if (isAdminContext) {
      await adminService.assignHotelToUser(hotelId, userId);
    } else {
      await teamService.assignHotelToUser(hotelId, userId);
    }
    setSuccessMessage("Hotel assigned successfully.");
    await loadAssignments();
  };

  const revokeTargetLabel = revokeTarget
    ? String(revokeTarget.hotelName ?? revokeTarget.hotelCode ?? "this hotel")
    : "";

  const handleRevokeHotel = async () => {
    if (!revokeTarget) return;
    const accessId = extractAccessId(revokeTarget);
    if (accessId == null) {
      setRevokeError(
        "No access record found for this hotel. Refresh and try again.",
      );
      setRevokeTarget(null);
      return;
    }
    setIsRevoking(true);
    setRevokeError(null);
    try {
      // Hotel-wise revoke: one call per hotel access record.
      await teamService.revokeAccess(accessId);
      setSuccessMessage(`Access revoked for ${revokeTargetLabel}.`);
      setRevokeTarget(null);
      await loadAssignments();
    } catch (e: unknown) {
      const err = e as { message?: string };
      setSuccessMessage(null);
      setRevokeError(err?.message || "Failed to revoke access");
    } finally {
      setIsRevoking(false);
    }
  };

  const userLabel =
    user?.firstName || user?.lastName
      ? [user.firstName, user.lastName].filter(Boolean).join(" ")
      : user?.email || `User #${userId}`;

  const isTargetHotelBd = !!(user?.roles || []).includes("HOTEL_BD");
  const showHotelBdUserPermissions = isAdminContext && isTargetHotelBd;
  const canResendOwnerCredentials =
    isAdminContext &&
    !!(user?.roles || []).includes("HOTEL_OWNER") &&
    !!user?.firstLoginRequired;

  const handleResendOwnerCredentials = async () => {
    if (!user?.firstLoginRequired) {
      showToast(
        "This owner has already signed in and changed the password. Ask them to use Forgot password.",
        "error",
      );
      return;
    }
    setIsResendingCredentials(true);
    try {
      await adminService.resendOwnerCredentials(userId);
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

  if (loadError || !Number.isFinite(userId)) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <p className="text-red-600 mb-4">{loadError || "Invalid user"}</p>
        <Button type="button" variant="outline" onClick={goBack}>
          Go back
        </Button>
      </div>
    );
  }

  const superAdminCannotManageStaff =
    isAdminContext && user && isSuperAdminExcludedFromUserEdit(user.roles);

  if (superAdminCannotManageStaff) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <p className="text-gray-900 font-medium mb-2">
          This user cannot be managed from admin
        </p>
        <p className="text-gray-600 text-sm mb-4">
          Hotel managers, accountants, and front desk staff are created and
          managed under the property account&apos;s My Team. They may appear in
          the global user list for visibility only.
        </p>
        <Button type="button" variant="outline" onClick={goBack}>
          Go back
        </Button>
      </div>
    );
  }

  const hotelOwnerCannotManageTarget =
    !isAdminContext &&
    authUser &&
    isHotelOwner(authUser.roles) &&
    user &&
    (user.userId === authUser.userId ||
      (user.roles || []).includes("HOTEL_OWNER"));

  if (hotelOwnerCannotManageTarget) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <p className="text-gray-900 font-medium mb-2">
          You cannot manage this account from here
        </p>
        <p className="text-gray-600 text-sm mb-4">
          Hotel owners cannot assign or revoke their own hotel access or another
          owner&apos;s access from My Team. Co-owners may still appear on the
          hotel user list for visibility.
        </p>
        <Button type="button" variant="outline" onClick={goBack}>
          Go back
        </Button>
      </div>
    );
  }

  const toolbarBtnClass = "h-8 gap-1.5 px-2.5 text-xs sm:text-sm";

  return (
    <div className="mx-auto max-w-5xl px-4 py-3 sm:px-5">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={toolbarBtnClass}
            onClick={goBack}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Button>
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-800">
            <UserIcon className="h-3.5 w-3.5 text-slate-500" />
            {userLabel}
            <span className="font-normal text-slate-400">·</span>
            <span className="text-xs font-normal text-slate-500">ID {userId}</span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {canResendOwnerCredentials ? (
            <Button
              type="button"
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
          {showHotelBdUserPermissions && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={toolbarBtnClass}
              onClick={() => setBdPermModalOpen(true)}
            >
              <Settings className="h-3.5 w-3.5" />
              User permissions
            </Button>
          )}
          <Button
            type="button"
            variant="primary"
            size="sm"
            className={toolbarBtnClass}
            onClick={() => setAssignModalOpen(true)}
          >
            <Building2 className="h-3.5 w-3.5" />
            Assign hotel
          </Button>
        </div>
      </div>

      {successMessage && (
        <div className="mb-3 flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          <span>{successMessage}</span>
          <button
            type="button"
            className="text-green-700 hover:text-green-900"
            onClick={() => setSuccessMessage(null)}
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {revokeError && (
        <div className="mb-3 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          <span>{revokeError}</span>
          <button
            type="button"
            className="text-red-700 hover:text-red-900"
            onClick={() => setRevokeError(null)}
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {assignments.length === 0 ? (
          <div className="px-4 py-10 text-center text-gray-600">
            <Building2 className="mx-auto mb-2 h-9 w-9 text-gray-300" />
            <p className="text-sm font-medium text-gray-800">
              No hotels assigned yet
            </p>
            <p className="mt-0.5 text-xs text-gray-500">
              Use Assign hotel above to link a property.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-[#2f3d95]">
                <tr>
                  <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-white">
                    Hotel
                  </th>
                  <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-white">
                    Code
                  </th>
                  <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-white">
                    Role
                  </th>
                  <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wide text-white">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {assignments.map((row, index) => (
                  <tr
                    key={assignmentKey(row, index)}
                    className="hover:bg-blue-50/50"
                  >
                    <td className="px-4 py-2.5 text-sm font-medium text-gray-900">
                      {String(row.hotelName ?? "—")}
                    </td>
                    <td className="px-4 py-2.5 text-sm text-gray-600">
                      {String(row.hotelCode ?? "—")}
                    </td>
                    <td className="px-4 py-2.5 text-sm text-gray-600">
                      {row.role != null && String(row.role).length > 0
                        ? String(row.role)
                        : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 border-red-200 text-red-700 hover:bg-red-50"
                        disabled={isRevoking}
                        onClick={() => {
                          setRevokeError(null);
                          setRevokeTarget(row);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Revoke
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AssignHotelModal
        isOpen={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        onSubmit={handleAssign}
        userLabel={userLabel}
        loadHotels={isAdminContext ? loadHotelsAdmin : loadHotelsTeam}
        enableHotelSearch={isAdminContext}
        excludedHotelIds={
          new Set(
            assignments
              .map((row) => (row.hotelId != null ? String(row.hotelId) : ""))
              .filter(Boolean),
          )
        }
      />

      <RevokeAccessConfirmModal
        isOpen={revokeTarget !== null}
        onClose={() => !isRevoking && setRevokeTarget(null)}
        onConfirm={handleRevokeHotel}
        userLabel={userLabel}
        hotelLabel={revokeTargetLabel}
        isSubmitting={isRevoking}
      />

      {showHotelBdUserPermissions && (
        <HotelBdPermissionsModal
          isOpen={bdPermModalOpen}
          onClose={() => setBdPermModalOpen(false)}
          subjectUserId={userId}
          subjectLabel={userLabel}
          initialPermissions={user?.permissions || []}
          onSaved={async () => {
            showToast("User permissions updated.", "success");
            try {
              const profile = await adminService.getUserById(userId);
              setUser(profile);
            } catch {
              /* keep existing user state */
            }
            await loadAssignments();
          }}
        />
      )}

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
