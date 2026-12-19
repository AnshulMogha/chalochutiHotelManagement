import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useLocation, useSearchParams, useNavigate } from "react-router";
import { ROUTES } from "@/constants";
import { startOfToday, addDays, format } from "date-fns";
import { AlertTriangle, ChevronDown, Eye, EyeOff } from "lucide-react";
import { DateSelector } from "./inventoryComponents/DateSelector";
import { NavigationTabs } from "./inventoryComponents/NavigationTabs";
import { RoomTypesGrid } from "./inventoryComponents/RoomTypesGrid";
import { RestrictionsSplitView } from "./inventoryComponents/RestrictionsSplitView";
import { SaveCancelButtons } from "./inventoryComponents/SaveCancelButtons";
import { TAB_OPTIONS } from "@/data/dummyData";
import type {
  InventoryDay,
  InventoryRoom,
  RatesRoom,
  ScopedRestrictionDay,
} from "./type";
import {
  inventoryService,
  type RestrictionScope,
  type WalkInHotelRequest,
} from "./services/inventoryService";
import {
  rateService,
  toLinkRatePlanLinkPayload,
  type HotelRatePlanListItem,
  type RatePlanLinkRecord,
} from "./services/rateService";
import { Toast, useToast } from "@/components/ui/Toast";
import {
  RatePlansGrid,
  type OpenLinkRatePlansContext,
} from "./inventoryComponents/RatePlansGrid";
import { LinkRatePlansSheet } from "./inventoryComponents/LinkRatePlansSheet";
import {
  WalkInDialog,
  type WalkInDialogContext,
  type WalkInMode,
} from "./inventoryComponents/WalkInDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui";
import {
  adminService,
  type ChildAgePolicyResponse,
} from "@/features/admin/services/adminService";
import {
  filterLinkableRatePlans,
  findRatePlanByIdAndRoom,
  getLinkedRatePlanKeysFromCalendar,
  ratePlansToSelectOptions,
} from "./utils/filterLinkableRatePlans";
import { resolveRatePlanLinkRecord } from "./utils/resolveRatePlanLinkRecord";
import { formatApiClientError } from "@/services/api/formatApiClientError";
import { useAuth } from "@/hooks";
import { canEditModule } from "@/lib/permissions";
import {
  buildSingleDerivedRateUpdatePayload,
  getOriginalRateDay,
} from "./utils/rateHelpers";
import { getInventoryErrorMessage } from "./utils/getInventoryErrorMessage";

// Track the single active edit
interface ActiveEdit {
  roomId: number;
  date: string;
  value: number;
}

// Track the single active rate plan edit
interface ActiveRateEdit {
  ratePlanId: number;
  roomId: number;
  date: string;
  baseRate: number;
  singleOccupancyRate?: number | null;
  extraAdultCharge?: number;
  paidChildCharge?: number;
  minStay?: number | null;
  maxStay?: number | null;
  cutoffTime?: string | null;
}

interface ActiveRestrictionEdit {
  roomId: number;
  date: string;
  minStay?: number | null;
  maxStay?: number | null;
  cta?: boolean;
  ctd?: boolean;
}

export default function Layout() {
  const { user } = useAuth();
  const isReadOnly = !canEditModule(user, "RATES_INVENTORY");
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const hotelId = searchParams.get("hotelId");
  
  const { toast, showToast, hideToast } = useToast();

  // Determine active section based on route - recalculates when pathname changes
  const activeSidebarSection: "room-types" | "rate-plans" = useMemo(() => {
    const path = location.pathname;
    // Explicitly check for room-types route
    if (path.includes("/inventory/room-types") || path.includes("/room-types") || path.includes("/room-type")) {
      return "room-types";
    }
    // Default to rate-plans for any other route (including /inventory/rate-plans)
    return "rate-plans";
  }, [location.pathname]);

  const [activeTab, setActiveTab] = useState(TAB_OPTIONS[0].id);
  const today = startOfToday();
  
  // Default: today to today + 6 days (7 days total)
  const [baseDate, setBaseDate] = useState(today);
  const [activeDate, setActiveDate] = useState(today);
  const [isBulkUpdateDropdownOpen, setIsBulkUpdateDropdownOpen] = useState(false);
  const [showCommonRestrictions, setShowCommonRestrictions] = useState(false);
  /** date → scopes present that night (any room/plan) */
  const [restrictionScopesByDate, setRestrictionScopesByDate] = useState<
    Record<string, RestrictionScope[]>
  >({});
  /** Hotel-scope fields by date (top strip). */
  const [hotelRestrictionByDate, setHotelRestrictionByDate] = useState<
    Record<string, ScopedRestrictionDay>
  >({});
  /** Room-scope fields: roomId → date → values. */
  const [roomRestrictionByRoomDate, setRoomRestrictionByRoomDate] = useState<
    Record<number, Record<string, ScopedRestrictionDay>>
  >({});
  /** Rate-plan-scope fields: roomId → ratePlanId → date → values. */
  const [ratePlanRestrictionByRoomPlanDate, setRatePlanRestrictionByRoomPlanDate] =
    useState<
      Record<number, Record<number, Record<string, ScopedRestrictionDay>>>
    >({});
  const [isLinkRatePlansOpen, setIsLinkRatePlansOpen] = useState(false);
  const [linkSheetApiError, setLinkSheetApiError] = useState<string | null>(
    null,
  );
  const [linkRatePlansTargetLabel, setLinkRatePlansTargetLabel] =
    useState("EP");
  const [linkRatePlansContext, setLinkRatePlansContext] =
    useState<OpenLinkRatePlansContext | null>(null);
  const [linkAllRatePlans, setLinkAllRatePlans] = useState<HotelRatePlanListItem[]>([]);
  const [linkFilteredRatePlans, setLinkFilteredRatePlans] = useState<
    RatePlan[]
  >([]);
  const [linkRpLoading, setLinkRpLoading] = useState(false);
  const [linkRpError, setLinkRpError] = useState(false);
  const [linkExistingRecord, setLinkExistingRecord] =
    useState<RatePlanLinkRecord | null>(null);
  const [linkRecordLoading, setLinkRecordLoading] = useState(false);

  const [rooms, setRooms] = useState<InventoryRoom[]>([]);
  const [rateRooms, setRateRooms] = useState<RatesRoom[]>([]);
  const [ratesCalendarIsLinkEnable, setRatesCalendarIsLinkEnable] = useState<
    boolean | undefined
  >(undefined);
  const [ratePlansFromDate, setRatePlansFromDate] = useState<string>("");
  const [ratePlansToDate, setRatePlansToDate] = useState<string>("");
  const [customerType, setCustomerType] = useState<string>("RETAIL");
  // Expandable rate plans inside Room Types view (per-room)
  const [expandedRoomIds, setExpandedRoomIds] = useState<Set<number>>(new Set());
  const [loadingRatePlansByRoomId, setLoadingRatePlansByRoomId] = useState<
    Record<number, boolean>
  >({});
  const [rateRoomsByRoomId, setRateRoomsByRoomId] = useState<
    Record<number, RatesRoom>
  >({});

  // Map navigation tab ID to customerType
  const getCustomerTypeFromTab = (tabId: string): string => {
    const tabToCustomerType: Record<string, string> = {
      'b2c': 'RETAIL',
      'b2b': 'AGENT',
      'bundle': 'PACKAGE',
    };
    return tabToCustomerType[tabId] || 'RETAIL';
  };

  // Get current customerType from active tab
  const currentCustomerType = useMemo(() => getCustomerTypeFromTab(activeTab), [activeTab]);
  const activeSegmentLabel = useMemo(
    () => TAB_OPTIONS.find((t) => t.id === activeTab)?.label,
    [activeTab],
  );
  const [isLoading, setIsLoading] = useState(false);

  const linkSheetBaseOptions = useMemo(() => {
    const base = ratePlansToSelectOptions(linkFilteredRatePlans);
    const linkMode = linkRatePlansContext?.linkMode ?? "add";
    const masterId = linkExistingRecord?.masterRatePlanId;
    const masterRoomId =
      linkExistingRecord?.masterRoomId ??
      linkExistingRecord?.roomId ??
      linkRatePlansContext?.roomId;
    const masterRoomName = linkRatePlansContext?.roomName;
    if (
      masterId != null &&
      !base.some((o) => o.value === String(masterId))
    ) {
      const rp = findRatePlanByIdAndRoom(
        linkAllRatePlans,
        masterId,
        masterRoomId,
        masterRoomName,
      );
      if (rp && linkMode === "update") {
        const role = (rp.role ?? rp.ratePlanLink?.role)?.toUpperCase();
        if (role === "SLAVE" || role === "BOTH" || rp.isSlave === true) {
          return base;
        }
      }
      const label = rp
        ? `${rp.ratePlanName} (${rp.roomName || "Unknown room"})`
        : `Plan #${masterId}`;
      return [...base, { value: String(masterId), label }];
    }
    return base;
  }, [
    linkFilteredRatePlans,
    linkAllRatePlans,
    linkExistingRecord,
    linkRatePlansContext?.roomId,
    linkRatePlansContext?.roomName,
    linkRatePlansContext?.linkMode,
  ]);

  const openLinkRatePlansFromGrid = (ctx: OpenLinkRatePlansContext) => {
    setLinkSheetApiError(null);
    setLinkRatePlansContext(ctx);
    setLinkAllRatePlans([]);
    setLinkFilteredRatePlans([]);
    setLinkRpLoading(true);
    setLinkRpError(false);
    setLinkRatePlansTargetLabel(
      `${ctx.currentRatePlanName} (${ctx.roomName})`,
    );
    setIsLinkRatePlansOpen(true);
  };

  const handleLinkSheetOpenChange = (open: boolean) => {
    setIsLinkRatePlansOpen(open);
    if (!open) {
      setLinkSheetApiError(null);
      setLinkRatePlansContext(null);
      setLinkAllRatePlans([]);
      setLinkFilteredRatePlans([]);
      setLinkRpLoading(false);
      setLinkRpError(false);
      setLinkExistingRecord(null);
      setLinkRecordLoading(false);
    }
  };

  useEffect(() => {
    if (!isLinkRatePlansOpen || !hotelId || !linkRatePlansContext) return;

    let cancelled = false;
    const shouldFetchExistingLink =
      linkRatePlansContext.linkMode === "update";
    setLinkRpLoading(true);
    setLinkRecordLoading(shouldFetchExistingLink);
    setLinkRpError(false);
    setLinkExistingRecord(null);

    const run = async () => {
      try {
        const clickedRatePlanId = linkRatePlansContext.currentRatePlanId;
        const all = await rateService.getHotelRatePlans(hotelId);
        if (cancelled) return;
        const linkMode = linkRatePlansContext.linkMode;
        const filtered = filterLinkableRatePlans(
          all,
          clickedRatePlanId,
          getLinkedRatePlanKeysFromCalendar(rateRooms, linkMode),
          linkMode,
        );
        setLinkAllRatePlans(all);
        setLinkFilteredRatePlans(filtered);

        if (!shouldFetchExistingLink) {
          setLinkExistingRecord(null);
          return;
        }

        const matchLink = await resolveRatePlanLinkRecord(
          clickedRatePlanId,
          all,
          currentCustomerType,
        );
        if (cancelled) return;
        setLinkExistingRecord(matchLink);
      } catch (err: unknown) {
        if (!cancelled) {
          setLinkAllRatePlans([]);
          setLinkFilteredRatePlans([]);
          setLinkExistingRecord(null);
          setLinkRpError(true);
          const message =
            err instanceof Error ? err.message : "Failed to load rate plans";
          showToast(message, "error");
        }
      } finally {
        if (!cancelled) {
          setLinkRpLoading(false);
          setLinkRecordLoading(false);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [
    isLinkRatePlansOpen,
    hotelId,
    linkRatePlansContext?.roomId,
    linkRatePlansContext?.roomName,
    linkRatePlansContext?.currentRatePlanId,
    linkRatePlansContext?.linkMode,
    currentCustomerType,
    rateRooms,
    // showToast omitted: not referentially stable from useToast
  ]);

  // Child Age Policy State
  const [childPolicy, setChildPolicy] = useState<ChildAgePolicyResponse | null>(null);
  const [childPolicyNotFound, setChildPolicyNotFound] = useState(false);

  // Debug: Log child policy state changes
  useEffect(() => {
    console.log("Layout - childPolicyNotFound:", childPolicyNotFound);
  }, [childPolicyNotFound]);

  // Track only the current active edit
  const [activeEdit, setActiveEdit] = useState<ActiveEdit | null>(null);
  
  // Track only the current active rate plan edit
  const [activeRateEdit, setActiveRateEdit] = useState<ActiveRateEdit | null>(null);
  const [activeRestrictionEdit, setActiveRestrictionEdit] =
    useState<ActiveRestrictionEdit | null>(null);

  // Track updating state per cell: key = `${roomId}-${dateStr}`
  const [updatingCells, setUpdatingCells] = useState<Set<string>>(new Set());
  const [blockingDates, setBlockingDates] = useState<Set<string>>(new Set());
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInContext, setWalkInContext] = useState<WalkInDialogContext | null>(
    null,
  );
  const [walkInSubmitting, setWalkInSubmitting] = useState(false);
  
  // Store previous values for reverting on error: key = `${roomId}-${dateStr}`
  const previousValuesRef = useRef<Map<string, number>>(new Map());
  
  // Store original rooms state for cancel functionality
  const originalRoomsRef = useRef<InventoryRoom[]>([]);
  
  // Store original rate plans state for cancel functionality
  const originalRateRoomsRef = useRef<RatesRoom[]>([]);
  
  // Flag to prevent API calls when canceling
  const isCancelingRef = useRef(false);

  const hasInventoryChanges =
    activeEdit !== null || activeRestrictionEdit !== null;
  const hasRateChanges =
    activeRateEdit !== null || activeRestrictionEdit !== null;
  const hasChanges = hasInventoryChanges || hasRateChanges;
  const isInventoryLocked = isReadOnly || hasInventoryChanges;
  const isRateLocked = isReadOnly || hasInventoryChanges || hasRateChanges;

  // Reset all changes when switching between room-types and rate-plans tabs
  useEffect(() => {
    // Set canceling flag to prevent any pending API calls
    isCancelingRef.current = true;
    
    // Revert room inventory to original state if there were changes
    if (activeEdit && originalRoomsRef.current.length > 0) {
      const originalData = JSON.parse(JSON.stringify(originalRoomsRef.current));
      setRooms(originalData);
    }
    setActiveEdit(null);
    
    // Revert rate rooms to original state if there were changes
    if (activeRateEdit && originalRateRoomsRef.current.length > 0) {
      const originalData = JSON.parse(JSON.stringify(originalRateRoomsRef.current));
      setRateRooms(originalData);
    }
    setActiveRateEdit(null);
    setActiveRestrictionEdit(null);
    
    // Clear any updating cells state
    setUpdatingCells(new Set());
    // Clear previous values ref
    previousValuesRef.current.clear();
    
    // Reset canceling flag after a short delay to allow any pending operations to complete
    setTimeout(() => {
      isCancelingRef.current = false;
    }, 100);
  }, [activeSidebarSection]);

  // Fetch child age policy on mount
  useEffect(() => {
    if (!hotelId) return;

    const fetchChildAgePolicy = async () => {
      try {
        const data = await adminService.getChildAgePolicy(hotelId);
        setChildPolicy(data);
        setChildPolicyNotFound(false);
      } catch (error: any) {
        // Check if error is "child policy not found"
        // API client interceptor transforms error structure:
        // - Before: error.response.data.data.childAgePolicy
        // - After: error.data.childAgePolicy (interceptor extracts data into error.data)
        const errorData = error?.data || error?.response?.data?.data || error?.data?.data;
        const childAgePolicyError = errorData?.childAgePolicy;
        console.log("Child policy error check:", {
          error,
          errorData,
          childAgePolicyError,
          matches: childAgePolicyError === "error.hotel.child.age.policy.not.found"
        });
        
        if (childAgePolicyError === "error.hotel.child.age.policy.not.found") {
          // Policy not found - hide all child-related fields
          console.log("Setting childPolicyNotFound to true");
          setChildPolicy(null);
          setChildPolicyNotFound(true);
        } else {
          // Other errors - treat as no policy but don't hide fields
          console.error("Error fetching child age policy (not 'not found' error):", error);
          setChildPolicy(null);
          setChildPolicyNotFound(false);
        }
      }
    };

    fetchChildAgePolicy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotelId]);

  // Calculate date range: fromDate = baseDate, toDate = baseDate + 6 days
  const fromDate = useMemo(() => format(baseDate, "yyyy-MM-dd"), [baseDate]);
  const toDate = useMemo(() => format(addDays(baseDate, 6), "yyyy-MM-dd"), [baseDate]);
  const restrictionDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(baseDate, i)),
    [baseDate],
  );

  const refreshRestrictionScopes = useCallback(async () => {
    if (!hotelId || !showCommonRestrictions) {
      setRestrictionScopesByDate({});
      setHotelRestrictionByDate({});
      setRoomRestrictionByRoomDate({});
      setRatePlanRestrictionByRoomPlanDate({});
      return;
    }
    try {
      const breakdown = await inventoryService.getRestrictionsBreakdown(
        hotelId,
        fromDate,
        toDate,
      );
      const nextScopes: Record<string, RestrictionScope[]> = {};
      const nextHotel: Record<string, ScopedRestrictionDay> = {};
      const nextRoom: Record<number, Record<string, ScopedRestrictionDay>> = {};
      const nextPlan: Record<
        number,
        Record<number, Record<string, ScopedRestrictionDay>>
      > = {};

      const toScoped = (layer: {
        minStay?: number | null;
        maxStay?: number | null;
        closeToArrival?: boolean | null;
        closeToDeparture?: boolean | null;
        sellStatus?: string | null;
        cutoffType?: ScopedRestrictionDay["cutoffType"];
        cutoffHours?: number | null;
        bookingCutoffTime?: string | null;
      }): ScopedRestrictionDay => ({
        minStay: layer.minStay ?? null,
        maxStay: layer.maxStay ?? null,
        cta:
          typeof layer.closeToArrival === "boolean"
            ? layer.closeToArrival
            : null,
        ctd:
          typeof layer.closeToDeparture === "boolean"
            ? layer.closeToDeparture
            : null,
        sellStatus: layer.sellStatus ?? null,
        cutoffType: layer.cutoffType ?? null,
        cutoffHours: layer.cutoffHours ?? null,
        bookingCutoffTime: layer.bookingCutoffTime ?? null,
      });

      for (const night of breakdown.nights ?? []) {
        nextScopes[night.date] = night.scopesPresent ?? [];
        for (const layer of night.layers ?? []) {
          if (layer.scope === "HOTEL") {
            nextHotel[night.date] = toScoped(layer);
          } else if (layer.scope === "ROOM" && layer.roomId != null) {
            if (!nextRoom[layer.roomId]) nextRoom[layer.roomId] = {};
            nextRoom[layer.roomId][night.date] = toScoped(layer);
          } else if (
            layer.scope === "ROOM_RATE_PLAN" &&
            layer.roomId != null &&
            layer.ratePlanId != null
          ) {
            if (!nextPlan[layer.roomId]) nextPlan[layer.roomId] = {};
            if (!nextPlan[layer.roomId][layer.ratePlanId]) {
              nextPlan[layer.roomId][layer.ratePlanId] = {};
            }
            nextPlan[layer.roomId][layer.ratePlanId][night.date] =
              toScoped(layer);
          }
        }
      }
      setRestrictionScopesByDate(nextScopes);
      setHotelRestrictionByDate(nextHotel);
      setRoomRestrictionByRoomDate(nextRoom);
      setRatePlanRestrictionByRoomPlanDate(nextPlan);
    } catch {
      setRestrictionScopesByDate({});
      setHotelRestrictionByDate({});
      setRoomRestrictionByRoomDate({});
      setRatePlanRestrictionByRoomPlanDate({});
    }
  }, [hotelId, showCommonRestrictions, fromDate, toDate]);

  useEffect(() => {
    void refreshRestrictionScopes();
  }, [refreshRestrictionScopes]);

  // Keep a per-room cache for quick lookups in the expandable view.
  // Derived from `rateRooms` so it stays aligned with existing update logic.
  useEffect(() => {
    const next: Record<number, RatesRoom> = {};
    for (const rr of rateRooms) next[rr.roomId] = rr;
    setRateRoomsByRoomId(next);
  }, [rateRooms]);

  // Reset expandable state when hotel/date range/customer type changes.
  useEffect(() => {
    setExpandedRoomIds(new Set());
    setLoadingRatePlansByRoomId({});
    setRateRoomsByRoomId({});
    setRateRooms([]);
    originalRateRoomsRef.current = [];
    setRatePlansFromDate("");
    setRatePlansToDate("");
    setRatesCalendarIsLinkEnable(undefined);
    setActiveRateEdit(null);
  }, [hotelId, fromDate, toDate, currentCustomerType]);

  // Reset date range to today → today + 6 when hotel changes
  useEffect(() => {
    if (hotelId) {
      setBaseDate(today);
      setActiveDate(today);
    }
  }, [hotelId]);

  
  // Fetch inventory data for room-types section
  useEffect(() => {
    if (!hotelId || activeSidebarSection !== "room-types") return;

    const fetchInventory = async () => {
      setIsLoading(true);
      try {
        const data = await inventoryService.getCalendar(hotelId, fromDate, toDate);
        setRooms(data);
        // Store original state for cancel functionality
        originalRoomsRef.current = JSON.parse(JSON.stringify(data));
        // Clear any active edits when data is refetched
        setActiveEdit(null);
      } catch (error) {
        console.error("Error fetching inventory:", error);
        setRooms([]);
        originalRoomsRef.current = [];
      } finally {
        setIsLoading(false);
      }
    };

    fetchInventory();
  }, [hotelId, fromDate, toDate, activeSidebarSection]);

  // Room inventory: load rates calendar for the selected segment (B2C / B2B / Bundle) so
  // expanded rows and saves use the correct customerType — tab change refetches rates.
  useEffect(() => {
    if (!hotelId || activeSidebarSection !== "room-types") return;

    let cancelled = false;
    const prefetchRatesForSegment = async () => {
      try {
        const data = await rateService.getCalendar(
          hotelId,
          fromDate,
          toDate,
          currentCustomerType,
        );
        if (cancelled) return;
        setRateRooms(data.rooms);
        setRatesCalendarIsLinkEnable(data.isLinkEnable);
        setRatePlansFromDate(data.from);
        setRatePlansToDate(data.to);
        setCustomerType(data.customerType);
        originalRateRoomsRef.current = JSON.parse(JSON.stringify(data.rooms));
      } catch (error) {
        if (cancelled) return;
        console.error("Error loading rates for segment (room inventory):", error);
        setRateRooms([]);
        setRatesCalendarIsLinkEnable(undefined);
        setRatePlansFromDate("");
        setRatePlansToDate("");
      }
    };

    void prefetchRatesForSegment();
    return () => {
      cancelled = true;
    };
  }, [hotelId, fromDate, toDate, activeSidebarSection, currentCustomerType]);

  
  // Fetch rate plans data for rate-plans section
  useEffect(() => {
    if (!hotelId || activeSidebarSection !== "rate-plans") return;

    const fetchRatePlans = async () => {
      setIsLoading(true);
      try {
        // Use customerType from active tab
        const customerTypeToFetch = currentCustomerType;
        const data = await rateService.getCalendar(hotelId, fromDate, toDate, customerTypeToFetch);
        console.log("rate plans data", data);
        setRateRooms(data.rooms);
        setRatesCalendarIsLinkEnable(data.isLinkEnable);
        setRatePlansFromDate(data.from);
        setRatePlansToDate(data.to);
        setCustomerType(data.customerType);
        // Store original state for cancel functionality
        originalRateRoomsRef.current = JSON.parse(JSON.stringify(data.rooms));
        // Clear any active edits when data is refetched
        setActiveRateEdit(null);
      } catch (error) {
        console.error("Error fetching rate plans:", error);
        setRateRooms([]);
        setRatesCalendarIsLinkEnable(undefined);
        setRatePlansFromDate("");
        setRatePlansToDate("");
      } finally {
        setIsLoading(false);
      }
    };

    fetchRatePlans();
  }, [hotelId, fromDate, toDate, activeSidebarSection, currentCustomerType]);

  const ensureRatePlansLoadedForRoom = async (roomId: number) => {
    if (!hotelId) return;
    if (rateRoomsByRoomId[roomId]) return;
    if (loadingRatePlansByRoomId[roomId]) return;

    setLoadingRatePlansByRoomId((prev) => ({ ...prev, [roomId]: true }));
    try {
      const data = await rateService.getCalendar(
        hotelId,
        fromDate,
        toDate,
        currentCustomerType
      );
      setRateRooms(data.rooms);
      setRatesCalendarIsLinkEnable(data.isLinkEnable);
      setRatePlansFromDate(data.from);
      setRatePlansToDate(data.to);
      setCustomerType(data.customerType);
      // Store original state for cancel functionality
      originalRateRoomsRef.current = JSON.parse(JSON.stringify(data.rooms));
    } catch (error: any) {
      console.error("Error fetching rate plans (expand):", error);
      showToast(error?.message || "Failed to load rate plans", "error");
    } finally {
      setLoadingRatePlansByRoomId((prev) => ({ ...prev, [roomId]: false }));
    }
  };

  /** GET /hotel/{id}/rates/calendar — refresh grid after link create/update/remove. */
  const refreshRatesCalendarAfterLinkChange = useCallback(async () => {
    if (!hotelId) return;
    try {
      const data = await rateService.getCalendar(
        hotelId,
        fromDate,
        toDate,
        currentCustomerType,
      );
      setRateRooms(data.rooms);
      setRatesCalendarIsLinkEnable(data.isLinkEnable);
      setRatePlansFromDate(data.from);
      setRatePlansToDate(data.to);
      setCustomerType(data.customerType);
      originalRateRoomsRef.current = JSON.parse(JSON.stringify(data.rooms));
      setActiveRateEdit(null);
    } catch (error) {
      console.error("Error refreshing rates calendar after link change:", error);
      showToast(
        "Link saved, but the calendar could not be refreshed. Try changing the date range or reloading.",
        "error",
      );
    }
  }, [hotelId, fromDate, toDate, currentCustomerType, showToast]);

  // Restriction view starts with rooms collapsed; hotel rules stay visible.
  useEffect(() => {
    if (showCommonRestrictions) setExpandedRoomIds(new Set());
  }, [showCommonRestrictions]);

  const toggleRoomExpand = (roomId: number) => {
    const shouldExpand = !expandedRoomIds.has(roomId);
    setExpandedRoomIds((prev) => {
      const next = new Set(prev);
      if (next.has(roomId)) next.delete(roomId);
      else next.add(roomId);
      return next;
    });
    if (shouldExpand) {
      void ensureRatePlansLoadedForRoom(roomId);
    }
  };

  const handleAvailabilityUpdate = (
    roomId: number,
    dateStr: string,
    value: number,
  ) => {
    if (isReadOnly) return;
    const room = rooms.find((item) => item.roomId === roomId);
    const dayData = room?.days.find((day) => day.date === dateStr);
    if (dayData?.status === "CLOSED") return;
    // Only track the pending edit. Do not recalculate available/sold locally —
    // fresh values come from the calendar API after the update is saved.
    setActiveEdit({ roomId, date: dateStr, value });
  };

  // Handle single cell update via API - ONLY called from Save Changes button
  // NOT called on blur or Enter key - those only update local state
  const handleSingleCellUpdate = async (
    roomId: number,
    dateStr: string,
    totalRooms: number,
  ) => {
    if (!hotelId) return;
    
    // Don't make API call if we're canceling
    if (isCancelingRef.current) return;

    const cellKey = `${roomId}-${dateStr}`;
    
    // Prevent duplicate submissions
    if (updatingCells.has(cellKey)) return;

    // Mark cell as updating
    setUpdatingCells((prev) => new Set(prev).add(cellKey));

    try {
      // Determine status: OPEN if totalRooms > 0, CLOSED if totalRooms === 0
      const status: "OPEN" | "CLOSED" = totalRooms > 0 ? "OPEN" : "CLOSED";

      await inventoryService.updateInventory({
        roomId,
        date: dateStr,
        totalRooms,
        status,
      });

      // Fetch fresh calendar data from the API instead of recalculating locally
      const refreshed = await inventoryService.getCalendar(
        hotelId,
        fromDate,
        toDate,
      );
      setRooms(refreshed);
      originalRoomsRef.current = JSON.parse(JSON.stringify(refreshed));

      // Clear active edit if this was the edited cell
      if (activeEdit?.roomId === roomId && activeEdit?.date === dateStr) {
        setActiveEdit(null);
      }

      // Show success toast
      showToast("Inventory updated successfully", "success");
    } catch (error: any) {
      // Update failed — keep the pending edit so the user can retry.
      // Prefer the field-level detail (e.g. data.totalRooms) over the generic message.
      showToast(getInventoryErrorMessage(error), "error");
    } finally {
      // Remove updating state
      setUpdatingCells((prev) => {
        const next = new Set(prev);
        next.delete(cellKey);
        return next;
      });
    }
  };
  const handleSave = async () => {
    if (isReadOnly) return;
    if (!hotelId) return;
    
    // Handle room inventory save
    if (activeEdit) {
      await handleSingleCellUpdate(
        activeEdit.roomId,
        activeEdit.date,
        activeEdit.value,
      );
    }
    
    // Handle rate plan save
    if (activeRateEdit) {
      await handleSingleRateUpdate(
        activeRateEdit.ratePlanId,
        activeRateEdit.roomId,
        activeRateEdit.date,
        activeRateEdit.baseRate,
        activeRateEdit.singleOccupancyRate,
        activeRateEdit.extraAdultCharge,
        activeRateEdit.paidChildCharge,
        activeRateEdit.minStay,
        activeRateEdit.maxStay,
        activeRateEdit.cutoffTime,
      );
    }

    if (activeRestrictionEdit) {
      await handleSingleRestrictionUpdate(
        activeRestrictionEdit.roomId,
        activeRestrictionEdit.date,
        activeRestrictionEdit.minStay,
        activeRestrictionEdit.maxStay,
        activeRestrictionEdit.cta,
        activeRestrictionEdit.ctd,
      );
    }
  };


  const handleCancel = () => {
    // Set canceling flag to prevent any pending API calls
    isCancelingRef.current = true;
    
    // Revert room inventory to original state
    if (originalRoomsRef.current.length > 0) {
      const originalData = JSON.parse(JSON.stringify(originalRoomsRef.current));
      setRooms(originalData);
    }
    setActiveEdit(null);
    
    // Revert rate rooms to original state
    if (originalRateRoomsRef.current.length > 0) {
      const originalData = JSON.parse(JSON.stringify(originalRateRoomsRef.current));
      setRateRooms(originalData);
    }
    setActiveRateEdit(null);
    setActiveRestrictionEdit(null);
    
    // Clear any updating cells state
    setUpdatingCells(new Set());
    // Clear previous values ref
    previousValuesRef.current.clear();
    
    // Reset canceling flag after a short delay to allow any pending operations to complete
    setTimeout(() => {
      isCancelingRef.current = false;
    }, 100);
  };


  // Handle rate plan update (local state only - NOT API call)
  const handleRatePlanUpdate = (
    ratePlanId: number,
    roomId: number,
    date: string,
    baseRate: number,
    singleOccupancyRate?: number | null | undefined,
    extraAdultCharge?: number | undefined,
    paidChildCharge?: number | undefined,
    minStay?: number | null | undefined,
    maxStay?: number | null | undefined,
    cutoffTime?: string | null | undefined,
  ) => {
    if (isReadOnly) return;
    // Update local state optimistically
    // New structure: rooms → ratePlans → days
    setRateRooms((prev) =>
      prev.map((room) =>
        room.roomId !== roomId
          ? room
          : {
              ...room,
              ratePlans: room.ratePlans.map((ratePlan) =>
                ratePlan.ratePlanId !== ratePlanId
                  ? ratePlan
                  : {
                      ...ratePlan,
                      days: ratePlan.days.map((day) =>
                        day.date === date
                          ? { 
                              ...day, 
                              baseRate,
                              ...(singleOccupancyRate !== undefined && { singleOccupancyRate }),
                              ...(extraAdultCharge !== undefined && { extraAdultCharge }),
                              ...(paidChildCharge !== undefined && { paidChildCharge }),
                              ...(minStay !== undefined && { minStay }),
                              ...(maxStay !== undefined && { maxStay }),
                              ...(cutoffTime !== undefined && { cutoffTime }),
                            }
                          : day,
                      ),
                    },
              ),
            },
      ),
    );
    // Track active edit
    setActiveRateEdit((prev) => ({
      ratePlanId,
      roomId,
      date,
      baseRate,
      ...(singleOccupancyRate !== undefined && { singleOccupancyRate }),
      ...(extraAdultCharge !== undefined && { extraAdultCharge }),
      ...(paidChildCharge !== undefined && { paidChildCharge }),
      ...(minStay !== undefined && { minStay }),
      ...(maxStay !== undefined && { maxStay }),
      ...(cutoffTime !== undefined && { cutoffTime }),
    }));
  };

  const handleCommonRestrictionUpdate = (
    roomId: number,
    date: string,
    patch: {
      minStay?: number | null;
      maxStay?: number | null;
      cta?: boolean;
      ctd?: boolean;
    },
  ) => {
    if (isReadOnly) return;

    setHotelRestrictionByDate((prev) => {
      const current = prev[date] ?? {
        minStay: null,
        maxStay: null,
        cta: null,
        ctd: null,
        sellStatus: null,
        cutoffType: null,
        cutoffHours: null,
        bookingCutoffTime: null,
      };
      return {
        ...prev,
        [date]: {
          ...current,
          minStay:
            patch.minStay !== undefined ? patch.minStay : current.minStay,
          maxStay:
            patch.maxStay !== undefined ? patch.maxStay : current.maxStay,
          cta: patch.cta !== undefined ? patch.cta : current.cta,
          ctd: patch.ctd !== undefined ? patch.ctd : current.ctd,
        },
      };
    });

    setActiveRestrictionEdit((prev) => ({
      roomId,
      date,
      ...(prev?.roomId === roomId && prev?.date === date ? prev : {}),
      ...patch,
    }));
  };

  const handleToggleInventoryBlock = async (
    dateStr: string,
    nextStatus: "OPEN" | "CLOSED",
    dayData: InventoryDay,
  ) => {
    if (!hotelId || isReadOnly) return;
    if (blockingDates.has(dateStr)) return;

    setBlockingDates((prev) => new Set(prev).add(dateStr));
    try {
      await inventoryService.bulkUpdateRestrictions(hotelId, {
        from: dateStr,
        to: dateStr,
        status: nextStatus,
        cta: null,
        ctd: null,
        minStay: dayData.minStay ?? null,
        maxStay: dayData.maxStay ?? null,
      });

      const refreshed = await inventoryService.getCalendar(
        hotelId,
        fromDate,
        toDate,
      );
      setRooms(refreshed);
      originalRoomsRef.current = JSON.parse(JSON.stringify(refreshed));
      setActiveEdit(null);
      await refreshRestrictionScopes();

      showToast(
        nextStatus === "OPEN"
          ? "Inventory unblocked successfully"
          : "Inventory blocked successfully",
        "success",
      );
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to update inventory status";
      showToast(errorMessage, "error");
    } finally {
      setBlockingDates((prev) => {
        const next = new Set(prev);
        next.delete(dateStr);
        return next;
      });
    }
  };

  const refreshInventoryCalendar = useCallback(async () => {
    if (!hotelId) return;
    const refreshed = await inventoryService.getCalendar(hotelId, fromDate, toDate);
    setRooms(refreshed);
    originalRoomsRef.current = JSON.parse(JSON.stringify(refreshed));
    setActiveEdit(null);
  }, [hotelId, fromDate, toDate]);

  const handleOpenWalkIn = (ctx: WalkInDialogContext) => {
    if (isReadOnly) return;
    setWalkInContext(ctx);
    setWalkInOpen(true);
  };

  const handleWalkInSubmit = async (
    mode: WalkInMode,
    payload: WalkInHotelRequest,
  ) => {
    if (!hotelId || isReadOnly) return;

    setWalkInSubmitting(true);
    try {
      if (mode === "add") {
        await inventoryService.addWalkIn(payload);
      } else {
        await inventoryService.cancelWalkIn(payload);
      }

      await refreshInventoryCalendar();
      showToast(
        mode === "add"
          ? "Walk-in added successfully"
          : "Walk-in cancelled successfully",
        "success",
      );
      setWalkInOpen(false);
      setWalkInContext(null);
    } catch (error: unknown) {
      showToast(
        formatApiClientError(error) ||
          (mode === "add"
            ? "Failed to add walk-in."
            : "Failed to cancel walk-in."),
        "error",
      );
    } finally {
      setWalkInSubmitting(false);
    }
  };

  const handleSingleRestrictionUpdate = async (
    roomId: number,
    date: string,
    minStay?: number | null,
    maxStay?: number | null,
    cta?: boolean,
    ctd?: boolean,
  ) => {
    if (!hotelId) return;
    const hotelDay = hotelRestrictionByDate[date] ?? {
      minStay: null,
      maxStay: null,
      cta: null,
      ctd: null,
      sellStatus: null,
      cutoffType: null,
      cutoffHours: null,
      bookingCutoffTime: null,
    };

    try {
      await inventoryService.bulkUpdateRestrictions(
        hotelId,
        {
          from: date,
          to: date,
          cta: cta !== undefined ? cta : hotelDay.cta,
          ctd: ctd !== undefined ? ctd : hotelDay.ctd,
          minStay: minStay !== undefined ? minStay : hotelDay.minStay,
          maxStay: maxStay !== undefined ? maxStay : hotelDay.maxStay,
        },
        { scope: "HOTEL" },
      );

      setActiveRestrictionEdit(null);
      await refreshRestrictionScopes();
      showToast("Hotel restrictions updated successfully", "success");
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to update restrictions";
      showToast(errorMessage, "error");
      await refreshRestrictionScopes();
    }
  };

  // Handle single day rate update via API - ONLY called from Save button
  const handleSingleRateUpdate = async (
    ratePlanId: number,
    roomId: number,
    date: string,
    baseRate: number,
    singleOccupancyRate?: number | null,
    extraAdultCharge?: number,
    paidChildCharge?: number,
    minStay?: number | null,
    maxStay?: number | null,
    cutoffTime?: string | null,
  ) => {
    if (!hotelId) return;
    
    // Don't make API call if we're canceling
    if (isCancelingRef.current) return;

    // Find the day data to get existing values
    // New structure: rooms → ratePlans → days
    const room = rateRooms.find((r) => r.roomId === roomId);
    const ratePlan = room?.ratePlans.find((rp) => rp.ratePlanId === ratePlanId);
    const dayData = ratePlan?.days.find((d) => d.date === date);
    const inventoryRoom = rooms.find((r) => r.roomId === roomId);
    const inventoryDayData = inventoryRoom?.days.find((d) => d.date === date);

    // Store previous values for reverting on error
    const previousBaseRate = dayData?.baseRate ?? 0;
    const previousSingleOccupancyRate = dayData?.singleOccupancyRate ?? null;
    const previousExtraAdultCharge = dayData?.extraAdultCharge ?? 0;
    const previousPaidChildCharge = dayData?.paidChildCharge ?? 0;
    const previousMinStay = inventoryDayData?.minStay ?? null;
    const previousMaxStay = inventoryDayData?.maxStay ?? null;
    const previousCutoffTime = dayData?.cutoffTime ?? null;

    const originalDay = getOriginalRateDay(
      originalRateRoomsRef.current,
      roomId,
      ratePlanId,
      date,
    );
    const rateInput = {
      roomId,
      ratePlanId,
      customerType: currentCustomerType,
      date,
      baseRate,
      singleOccupancyRate,
      extraAdultCharge,
      paidChildCharge,
    };

    let payload = buildSingleDerivedRateUpdatePayload(rateInput, originalDay);

    if (!payload) {
      payload = buildSingleDerivedRateUpdatePayload(rateInput, originalDay, {
        forceSave: true,
      });
    }

    if (!payload) {
      setActiveRateEdit(null);
      return;
    }

    try {
      await rateService.updateSingleRate(payload);
      const refreshed = await rateService.getCalendar(
        hotelId,
        fromDate,
        toDate,
        currentCustomerType,
      );
      setRateRooms(refreshed.rooms);
      setRatesCalendarIsLinkEnable(refreshed.isLinkEnable);
      setRatePlansFromDate(refreshed.from);
      setRatePlansToDate(refreshed.to);
      setCustomerType(refreshed.customerType);
      originalRateRoomsRef.current = JSON.parse(JSON.stringify(refreshed.rooms));
      if (minStay !== undefined || maxStay !== undefined) {
        setRooms((prev) => {
          const next = prev.map((inventoryRoom) =>
            inventoryRoom.roomId !== roomId
              ? inventoryRoom
              : {
                  ...inventoryRoom,
                  days: inventoryRoom.days.map((inventoryDay) =>
                    inventoryDay.date !== date
                      ? inventoryDay
                      : {
                          ...inventoryDay,
                          ...(minStay !== undefined && { minStay }),
                          ...(maxStay !== undefined && { maxStay }),
                        },
                  ),
                },
          );
          originalRoomsRef.current = JSON.parse(JSON.stringify(next));
          return next;
        });
      }
      // On success, clear active edit
      if (activeRateEdit?.ratePlanId === ratePlanId && 
          activeRateEdit?.roomId === roomId && 
          activeRateEdit?.date === date) {
        setActiveRateEdit(null);
      }
      showToast("Rate updated successfully", "success");
    } catch (error: any) {
      // Revert to previous values on error
      handleRatePlanUpdate(
        ratePlanId, 
        roomId, 
        date, 
        previousBaseRate,
        previousSingleOccupancyRate,
        previousExtraAdultCharge,
        previousPaidChildCharge,
        previousMinStay,
        previousMaxStay,
        previousCutoffTime
      );
      const errorMessage = error?.message || "Failed to update rate";
      showToast(errorMessage, "error");
    }
  };

  return (
    <div
      className={`h-full w-full bg-slate-100 ${
        showCommonRestrictions
          ? "flex min-h-0 flex-col overflow-hidden pb-4"
          : "overflow-x-auto pb-24"
      }`}
    >
      {isReadOnly && (
        <div className="max-w-450 mx-auto px-6 pt-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            You have view-only access for Rate & Inventory.
          </div>
        </div>
      )}
      <div
        className={`mx-auto max-w-450 ${
          showCommonRestrictions ? "flex min-h-0 w-full flex-1 flex-col" : ""
        }`}
      >
        <div
          className={`flex px-6 pt-3 ${
            showCommonRestrictions ? "min-h-0 flex-1" : ""
          }`}
        >
          <div
            className={`flex-1 ${
              showCommonRestrictions ? "flex min-h-0 flex-col" : ""
            }`}
          >
            <div className={showCommonRestrictions ? "shrink-0" : undefined}>
            <NavigationTabs
              tabs={TAB_OPTIONS}
              activeTab={activeTab}
              onTabChange={setActiveTab}
            />
            </div>

            <div className={`${showCommonRestrictions ? "mb-0 pt-4 shrink-0" : "mb-4 pt-6"}`}>
              <DateSelector
                compact={showCommonRestrictions}
                baseDate={baseDate}
                onBaseDateChange={setBaseDate}
                onActiveDateChange={setActiveDate}
                channelSegmentLabel={activeSegmentLabel}
                rightAction={
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (!hotelId) return;
                        const segment =
                          TAB_OPTIONS.find((t) => t.id === activeTab)?.label ??
                          activeTab;
                        navigate(
                          `${ROUTES.RATE_INVENTORY.MISSING_RATES}?hotelId=${encodeURIComponent(hotelId)}&startDate=${fromDate}&endDate=${toDate}&rateType=${encodeURIComponent(currentCustomerType)}&segment=${encodeURIComponent(segment)}&returnSection=${encodeURIComponent(activeSidebarSection)}`,
                        );
                      }}
                      disabled={!hotelId}
                      className="px-6 py-2.5 text-sm font-semibold text-amber-800 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors shadow-sm whitespace-nowrap inline-flex items-center gap-2 disabled:opacity-50 disabled:pointer-events-none"
                    >
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      Missing Rates
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setShowCommonRestrictions((prev) => !prev)
                      }
                      className="px-6 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-sm whitespace-nowrap inline-flex items-center gap-2"
                    >
                      {showCommonRestrictions ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                      {showCommonRestrictions
                        ? "Hide Restriction"
                        : "View Restriction"}
                    </button>
                    <DropdownMenu
                      open={isBulkUpdateDropdownOpen}
                      onOpenChange={setIsBulkUpdateDropdownOpen}
                    >
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          disabled={isReadOnly}
                          className="px-6 py-2.5 text-sm font-semibold text-white bg-[#2f3d95] rounded-lg hover:bg-[#263578] transition-colors shadow-sm whitespace-nowrap flex items-center gap-2 disabled:opacity-50 disabled:pointer-events-none"
                        >
                          Bulk Update
                          <ChevronDown className="w-4 h-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuItem
                          onClick={() => {
                            if (hotelId) {
                              navigate(
                                `${ROUTES.ROOM_INVENTORY.BULK_UPDATE}?hotelId=${hotelId}`,
                              );
                            }
                            setIsBulkUpdateDropdownOpen(false);
                          }}
                          className="cursor-pointer"
                          disabled={!hotelId || isReadOnly}
                        >
                          Bulk Update Inventory
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            if (hotelId) {
                              const contractTypeByTab: Record<string, string> = {
                                b2c: "B2C",
                                b2b: "B2B",
                                bundle: "BUNDLE",
                              };
                              const contractType =
                                contractTypeByTab[activeTab] ?? "B2C";
                              navigate(
                                `/rates/bulk-update?hotelId=${hotelId}&contractType=${contractType}`,
                              );
                            }
                            setIsBulkUpdateDropdownOpen(false);
                          }}
                          className="cursor-pointer"
                          disabled={!hotelId || isReadOnly}
                        >
                          Bulk Update Rates
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            if (hotelId) {
                              navigate(`/restrictions/bulk-update?hotelId=${hotelId}`);
                            }
                            setIsBulkUpdateDropdownOpen(false);
                          }}
                          className="cursor-pointer"
                          disabled={!hotelId || isReadOnly}
                        >
                          Bulk Restrictions (hotel / room / rate plan)
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                }
              />
            </div>

            {showCommonRestrictions && hotelId ? (
              <div className="mt-4 min-h-0 flex-1 overflow-hidden">
                <RestrictionsSplitView
                  hotelId={hotelId}
                  fromDate={fromDate}
                  toDate={toDate}
                  dates={restrictionDates}
                  customerType={currentCustomerType}
                  canEdit={!isReadOnly}
                  showToast={showToast}
                />
              </div>
            ) : isLoading ? (
              <div className="flex items-center justify-center py-12">
                <span className="text-gray-500">
                  {activeSidebarSection === "room-types" 
                    ? "Loading inventory..." 
                    : "Loading rate plans..."}
                </span>
              </div>
            ) : activeSidebarSection === "room-types" ? (
              <div className="mt-4" key={`room-types-${activeSidebarSection}`}>
                <RoomTypesGrid
                  rooms={rooms}
                  baseDate={baseDate}
                  activeDate={activeDate}
                  onUpdate={handleAvailabilityUpdate}
                  onActiveDateChange={setActiveDate}
                  isLocked={isInventoryLocked}
                  isRateLocked={isRateLocked}
                  isReadOnly={isReadOnly}
                  activeEdit={activeEdit}
                  updatingCells={updatingCells}
                  blockingDates={blockingDates}
                  onToggleInventoryBlock={handleToggleInventoryBlock}
                  onOpenWalkIn={handleOpenWalkIn}
                  expandedRoomIds={expandedRoomIds}
                  onToggleExpand={toggleRoomExpand}
                  rateRoomsByRoomId={rateRoomsByRoomId}
                  loadingRatePlansByRoomId={loadingRatePlansByRoomId}
                  fromDate={fromDate}
                  toDate={toDate}
                  customerType={currentCustomerType}
                  onRatePlanUpdate={handleRatePlanUpdate}
                  activeRateEdit={activeRateEdit}
                  onCommonRestrictionUpdate={handleCommonRestrictionUpdate}
                  activeRestrictionEdit={activeRestrictionEdit}
                  hidePaidChildCharge={childPolicyNotFound}
                  childPolicy={childPolicy}
                  onOpenLinkRatePlans={openLinkRatePlansFromGrid}
                  calendarIsLinkEnable={ratesCalendarIsLinkEnable}
                  hotelId={hotelId}
                  showCommonRestrictions={false}
                  restrictionScopesByDate={restrictionScopesByDate}
                  hotelRestrictionByDate={hotelRestrictionByDate}
                  roomRestrictionByRoomDate={roomRestrictionByRoomDate}
                  ratePlanRestrictionByRoomPlanDate={
                    ratePlanRestrictionByRoomPlanDate
                  }
                />
              </div>
            ) : (
              ratePlansFromDate && ratePlansToDate ? (
                <div className="mt-4" key={`rate-plans-${activeSidebarSection}`}>
                  <RatePlansGrid
                    rooms={rateRooms}
                    fromDate={ratePlansFromDate}
                    toDate={ratePlansToDate}
                    activeDate={activeDate}
                    customerType={currentCustomerType}
                    onUpdate={handleRatePlanUpdate}
                    onActiveDateChange={setActiveDate}
                    isLocked={isRateLocked}
                    activeEdit={activeRateEdit}
                    hidePaidChildCharge={childPolicyNotFound}
                    childPolicy={childPolicy}
                    onOpenLinkRatePlans={openLinkRatePlansFromGrid}
                    calendarIsLinkEnable={ratesCalendarIsLinkEnable}
                    hotelId={hotelId}
                  />
                </div>
              ) : (
                <div className="flex items-center justify-center py-12">
                  <span className="text-gray-500">No rate plans data available</span>
                </div>
              )
            )}
          </div>
        </div>
      </div>

      <SaveCancelButtons
        hasChanges={hasChanges}
        onSave={handleSave}
        onCancel={handleCancel}
      />

      <LinkRatePlansSheet
        open={isLinkRatePlansOpen}
        onOpenChange={handleLinkSheetOpenChange}
        targetPlanLabel={linkRatePlansTargetLabel}
        baseRateOptions={linkSheetBaseOptions}
        isLoadingOptions={linkRpLoading}
        noLinkablePlans={
          !linkRpLoading &&
          !linkRpError &&
          linkFilteredRatePlans.length === 0
        }
        masterRatePlanId={linkRatePlansContext?.currentRatePlanId ?? 0}
        existingLinkRecord={linkExistingRecord}
        linkConfigLoading={linkRecordLoading}
        isUpdateMode={linkRatePlansContext?.linkMode === "update"}
        onInvalid={() => {
          setLinkSheetApiError("Please choose a base rate plan.");
        }}
        apiError={linkSheetApiError}
        onClearApiError={() => setLinkSheetApiError(null)}
        onRemoveLink={async (linkId) => {
          try {
            await rateService.deleteRatePlanLink(linkId);
            showToast("Rate plan link is removed.", "success");
            await refreshRatesCalendarAfterLinkChange();
          } catch (err: unknown) {
            const message = formatApiClientError(err);
            setLinkSheetApiError(message);
            throw err;
          }
        }}
        onConfirm={async (payload) => {
          const masterRatePlanId = Number.parseInt(payload.baseRateValue, 10);
          if (!Number.isFinite(masterRatePlanId)) {
            setLinkSheetApiError("Invalid base rate plan.");
            throw new Error("Invalid master rate plan id");
          }
          // New mapping: selected base plan is master, clicked row is slave.
          const slaveRatePlanId = payload.masterRatePlanId;
          const body = toLinkRatePlanLinkPayload(
            masterRatePlanId,
            slaveRatePlanId,
            currentCustomerType,
            payload.direction,
            payload.unit,
            payload.adjustmentAmount,
            payload.advanced,
          );
          try {
            if (payload.existingLinkId != null) {
              await rateService.updateRatePlanLink(
                payload.existingLinkId,
                body,
              );
              showToast("Linked rates updated.", "success");
            } else {
              await rateService.linkRatePlans(body);
              showToast("Linked rates saved.", "success");
            }
            await refreshRatesCalendarAfterLinkChange();
          } catch (err: unknown) {
            const message = formatApiClientError(err);
            setLinkSheetApiError(message);
            throw err;
          }
        }}
      />

      <WalkInDialog
        open={walkInOpen}
        onOpenChange={(open) => {
          setWalkInOpen(open);
          if (!open) {
            setWalkInContext(null);
          }
        }}
        context={walkInContext}
        isSubmitting={walkInSubmitting}
        onSubmit={handleWalkInSubmit}
      />

      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
        duration={toast.type === "error" ? 9000 : 3000}
      />
    </div>
  );
}
