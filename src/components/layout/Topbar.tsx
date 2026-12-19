import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { useAuth } from "@/hooks";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import logo from "@/assets/brandLogo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LogOut, ChevronDown, UserRound } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import userApi from "@/services/api/user";
import type { User } from "@/types";
import { RiMenuUnfold3Line } from "react-icons/ri";
import { RiMenuFold3Line } from "react-icons/ri";
import { HotelSelector } from "@/components/ui/HotelSelector";
import { ROUTES } from "@/constants";
import {
  canUseCrossHotelReportFilter,
  isAuditorRole,
  isSuperAdmin,
} from "@/constants/roles";
import { RoleBadge } from "@/components/ui/badges";
import {
  getStoredSelectedHotelId,
  setStoredSelectedHotelId,
} from "@/lib/selectedHotelStorage";
import { DateTimeWatch } from "./DateTimeWatch";

interface TopbarProps {
  onSidebarToggle?: () => void;
  isSidebarOpen?: boolean;
}

export function Topbar({ onSidebarToggle, isSidebarOpen = true }: TopbarProps) {
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const { logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const isBasicInfoPage = location.pathname === ROUTES.PROPERTY_INFO.BASIC_INFO;
  const isRoomsRatePlansPage =
    location.pathname === ROUTES.PROPERTY_INFO.ROOMS_RATEPLANS;
  const isPhotosVideosPage =
    location.pathname === ROUTES.PROPERTY_INFO.PHOTOS_VIDEOS;
  const isAmenitiesRestaurantsPage =
    location.pathname === ROUTES.PROPERTY_INFO.AMENITIES_RESTAURANTS;
  const isPolicyRulesPage =
    location.pathname === ROUTES.PROPERTY_INFO.POLICY_RULES;
  const isInclusionsPage =
    location.pathname === ROUTES.PROPERTY_INFO.INCLUSIONS;
  const isFinancePage = location.pathname === ROUTES.PROPERTY_INFO.FINANCE;
  const isDocumentPage = location.pathname === ROUTES.PROPERTY_INFO.DOCUMENT;
  const isDocumentReviewPage =
    location.pathname === ROUTES.ADMIN.DOCUMENT_REVIEW;
  const isPropertyInfoPage =
    isBasicInfoPage ||
    isRoomsRatePlansPage ||
    isPhotosVideosPage ||
    isAmenitiesRestaurantsPage ||
    isPolicyRulesPage ||
    isInclusionsPage ||
    isFinancePage ||
    isDocumentPage;
  const isRoomInventoryPage = location.pathname === ROUTES.ROOM_INVENTORY.LIST;
  const isRatePlanPage = location.pathname === ROUTES.RATE_INVENTORY.LIST;
  const isBulkUpdateInventoryPage =
    location.pathname === ROUTES.ROOM_INVENTORY.BULK_UPDATE;
  const isBulkUpdateRatesPage = location.pathname === "/rates/bulk-update";
  const isBulkUpdateRestrictionsPage =
    location.pathname === "/restrictions/bulk-update";
  const isRestrictionsPage =
    location.pathname === ROUTES.ROOM_INVENTORY.RESTRICTIONS;
  const isInventoryPage =
    isRoomInventoryPage ||
    isRatePlanPage ||
    isBulkUpdateInventoryPage ||
    isBulkUpdateRatesPage ||
    isBulkUpdateRestrictionsPage ||
    isRestrictionsPage;

  // Check promotions pages
  const isPromotionsListPage = location.pathname === ROUTES.PROMOTIONS.LIST;
  const isPromotionsCreatePage = location.pathname.startsWith(
    ROUTES.PROMOTIONS.CREATE,
  );
  const isPromotionsMyPromotionsPage =
    location.pathname === ROUTES.PROMOTIONS.MY_PROMOTIONS;
  const isSpecialAudiencePage = location.pathname.startsWith(
    "/promotions/special-audience",
  );
  const isPromotionsPage =
    isPromotionsListPage ||
    isPromotionsCreatePage ||
    isPromotionsMyPromotionsPage ||
    isSpecialAudiencePage;

  // Check team page
  const isTeamPage = location.pathname === ROUTES.TEAM.LIST;

  // All-hotel booking screens use their own filter. The top-bar hotel
  // dropdown must not select or filter those pages.
  const isBookingsPage =
    location.pathname === ROUTES.BOOKINGS.LIST ||
    location.pathname.startsWith(`${ROUTES.BOOKINGS.LIST}/`);
  const seesAllBookings =
    isSuperAdmin(user?.roles) || isAuditorRole(user?.roles);
  const bookingsUseTopHotel = isBookingsPage && !seesAllBookings;

  const isHotelReviewsPage = location.pathname === ROUTES.HOTEL_REVIEWS.LIST;
  const isReviewMisPage = location.pathname === ROUTES.RATINGS_REVIEWS.MIS;

  // Super Admin selects hotels inside supported report filters; other roles
  // continue to use the hotel-scoped topbar selector.
  const isPromotionReportPage = location.pathname === ROUTES.REPORTS.PROMOTIONS;
  const isAnalyticsPage =
    location.pathname === ROUTES.ANALYTICS.DASHBOARD ||
    location.pathname === ROUTES.REPORTS.PERFORMANCE;
  const isRateHealthReportPage =
    location.pathname === ROUTES.REPORTS.RATE_HEALTH;
  const isInventoryAllocationReportPage =
    location.pathname === ROUTES.REPORTS.INVENTORY_ALLOCATION;
  const isNetEarningsReportPage =
    location.pathname === ROUTES.REPORTS.NET_EARNINGS;
  const isHotelPayoutMisPage =
    location.pathname === ROUTES.REPORTS.HOTEL_PAYOUTS;
  const isHotelCommissionReportPage =
    location.pathname === ROUTES.REPORTS.HOTEL_COMMISSION ||
    location.pathname === ROUTES.REPORTS.HOTEL_FINANCIAL_REPORTS;
  const isHotelTcsTdsReportPage =
    location.pathname === ROUTES.REPORTS.HOTEL_TCS_TDS;
  const usesInReportHotelFilter =
    canUseCrossHotelReportFilter(user?.roles) &&
    (isPromotionReportPage ||
      isRateHealthReportPage ||
      isInventoryAllocationReportPage ||
      isNetEarningsReportPage ||
      isHotelPayoutMisPage);

  // Check My Properties page. Selecting a hotel here jumps to its info.
  const isMyPropertiesPage =
    location.pathname === ROUTES.PROPERTIES.MY_PROPERTY;

  // Show hotel selector on hotel-scoped pages for all roles.
  // Access to pages themselves is still controlled by role/permission checks.
  const bookingsHotelPending = isBookingsPage && !user;
  const shouldShowHotelSelector =
    !bookingsHotelPending &&
    (isPropertyInfoPage ||
      isInventoryPage ||
      isPromotionsPage ||
      isTeamPage ||
      bookingsUseTopHotel ||
      isHotelReviewsPage ||
      isReviewMisPage ||
      (isPromotionReportPage && !usesInReportHotelFilter) ||
      isAnalyticsPage ||
      (isRateHealthReportPage && !usesInReportHotelFilter) ||
      (isInventoryAllocationReportPage && !usesInReportHotelFilter) ||
      (isNetEarningsReportPage && !usesInReportHotelFilter) ||
      (isHotelPayoutMisPage && !usesInReportHotelFilter) ||
      isHotelCommissionReportPage ||
      isHotelTcsTdsReportPage ||
      isDocumentReviewPage ||
      isMyPropertiesPage);
  const hotelIdFromUrl = searchParams.get("hotelId");
  // All-hotel booking views stay unfiltered until the user picks a hotel.
  const bookingsKeepAllHotels = seesAllBookings && isBookingsPage;
  const selectedHotelId = bookingsKeepAllHotels
    ? hotelIdFromUrl
    : (hotelIdFromUrl ?? getStoredSelectedHotelId());

  useEffect(() => {
    async function getUserProfile() {
      const user = await userApi.getUser();
      setUser(user);
    }
    getUserProfile();
  }, []);

  // Keep URL in sync with persisted hotel when navigating to hotel-scoped pages without ?hotelId=
  useEffect(() => {
    // Don't push a ?hotelId param onto the My Properties URL.
    if (!user) return;
    if (!shouldShowHotelSelector || isMyPropertiesPage) return;
    if (bookingsKeepAllHotels) return;
    const fromUrl = searchParams.get("hotelId");
    if (fromUrl) {
      setStoredSelectedHotelId(fromUrl);
      return;
    }
    const stored = getStoredSelectedHotelId();
    if (stored) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (!next.has("hotelId")) {
            next.set("hotelId", stored);
          }
          return next;
        },
        { replace: true },
      );
    }
  }, [
    shouldShowHotelSelector,
    isMyPropertiesPage,
    bookingsKeepAllHotels,
    user,
    location.pathname,
    location.search,
    setSearchParams,
  ]);

  const handleHotelChange = useCallback(
    (hotelId: string) => {
      if (bookingsKeepAllHotels) return;
      setStoredSelectedHotelId(hotelId);
      // From My Properties, selecting a hotel opens its Property Info.
      if (isMyPropertiesPage) {
        navigate(`${ROUTES.PROPERTY_INFO.BASIC_INFO}?hotelId=${hotelId}`);
        return;
      }
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("hotelId", hotelId);
          return next;
        },
        { replace: true },
      );
    },
    [bookingsKeepAllHotels, setSearchParams, isMyPropertiesPage, navigate],
  );

  const getInitials = (email: string) => {
    return email.charAt(0).toUpperCase();
  };

  const getUsername = () => {
    return user?.email.split("@")[0] || "User";
  };

  return (
    <header className="sticky top-0 z-40 w-full shrink-0 border-b border-gray-200 bg-white shadow-sm">
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Left Side - Sidebar Toggle + Logo (mobile only) */}
          <div className="flex items-center gap-3">
            <button
              onClick={onSidebarToggle}
              className="p-2 rounded-lg hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-[#2f3d95] focus:ring-offset-2 focus:ring-offset-white"
              aria-label={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              aria-expanded={isSidebarOpen}
            >
              {isSidebarOpen ? (
                <RiMenuFold3Line className="w-5 h-5 text-gray-700" />
              ) : (
                <RiMenuUnfold3Line className="w-5 h-5 text-gray-700" />
              )}
            </button>

            <Link to="/" className="flex items-center gap-3 group lg:hidden">
              <img
                src={logo}
                alt="Chalochutti"
                className="h-9 w-auto max-w-[180px] object-contain shadow shadow-gray-300 transition-transform duration-300 group-hover:scale-105"
              />
            </Link>

            {/* Hotel Selector - Show on Property Info pages and Inventory pages for HOTEL_OWNER */}
            {shouldShowHotelSelector && (
              <div className="ml-4">
                <HotelSelector
                  selectedHotelId={
                    isMyPropertiesPage ? null : selectedHotelId
                  }
                  onHotelChange={handleHotelChange}
                  autoSelectFirst={
                    !isMyPropertiesPage && !bookingsKeepAllHotels
                  }
                  useStoredFallback={!bookingsKeepAllHotels}
                />
              </div>
            )}
          </div>

          {/* Profile Section - Right Side */}
          <div className="flex items-center gap-4">
            <DateTimeWatch />
            {user?.roles?.length ? (
              <div className="hidden md:flex items-center">
                <RoleBadge roles={user.roles} maxVisible={1} />
              </div>
            ) : null}
            <DropdownMenu
              open={isUserDropdownOpen}
              onOpenChange={setIsUserDropdownOpen}
              modal={false}
            >
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-100 transition-all duration-200 group focus:outline-none">
                  {/* Profile Avatar */}
                  <div className="relative">
                    <Avatar className="h-10 w-10 ring-2 ring-slate-300 group-hover:ring-[#2f3d95]/50 group-hover:shadow-[#2f3d95]/20 transition-all duration-300">
                      <AvatarImage
                        src={user?.avatarUrl || undefined}
                        alt={getUsername()}
                      />
                      <AvatarFallback className="bg-[#2f3d95] text-white font-semibold">
                        {user?.email ? getInitials(user.email) : "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-white shadow-lg">
                      <div className="w-full h-full rounded-full bg-green-400 animate-pulse"></div>
                    </div>
                  </div>

                  {/* User Info */}
                  <div className="hidden sm:flex flex-col text-left min-w-0">
                    <p className="text-gray-500 text-xs font-medium">Hi,</p>
                    <p className="text-gray-900 font-semibold capitalize text-sm truncate max-w-[120px] group-hover:text-[#2f3d95] transition-colors">
                      {getUsername()}
                    </p>
                  </div>

                  {/* Dropdown Icon */}
                  <ChevronDown
                    className={`${
                      isUserDropdownOpen ? "rotate-180" : ""
                    } w-4 h-4 text-gray-400 group-hover:text-[#2f3d95] transition-all duration-200 shrink-0 group-hover:translate-y-0.5`}
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-60   absolute top-3  right-0  "
              >
                {/* Profile Header */}
                <DropdownMenuLabel className="px-4  py-3">
                  <div className="flex items-center gap-3 p-2">
                    <Avatar className="h-11 w-11 ring-2 ring-slate-200">
                      <AvatarImage
                        src={user?.avatarUrl || undefined}
                        alt={getUsername()}
                      />
                      <AvatarFallback className="bg-[#2f3d95] text-white font-semibold">
                        {user?.email ? getInitials(user.email) : "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-gray-900 font-semibold text-sm truncate">
                        {getUsername()}
                      </p>
                      <p className="text-gray-500 text-xs truncate mt-0.5">
                        {user?.email || "user@example.com"}
                      </p>
                      {user?.roles && user.roles.length > 0 && (
                        <div className="mt-2">
                          <RoleBadge roles={user.roles} />
                        </div>
                      )}
                    </div>
                  </div>
                </DropdownMenuLabel>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  className="px-4 py-2"
                  onClick={() => navigate(ROUTES.USER.PROFILE)}
                >
                  <UserRound className="w-4 h-4" />
                  <span className="font-medium">My Profile</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                {/* Logout */}
                <DropdownMenuItem
                  onClick={async () => {
                    await logout();
                    navigate("/auth/login", { replace: true });
                  }}
                  variant="destructive"
                  className="text-red-600 px-4 py-2 focus:text-red-600 focus:bg-red-50"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="font-medium">Logout</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  );
}
