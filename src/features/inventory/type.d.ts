// TypeScript interfaces for Hotel Rates & Inventory Management

export interface DailyData {
  date: Date;
  inventory: number;
  baseRateAdult2: number | null;
  baseRateAdult1: number | null;
}

// Legacy RatePlan interface (for old RoomType structure)
export interface LegacyRatePlan {
  id: string;
  name: string; // e.g., "EP", "MAP", "CP"
  dailyData: DailyData[];
}


export type InventoryStatus = "OPEN" | "CLOSED";

export type InventoryCutoffType =
  | "BEFORE_MIDNIGHT"
  | "MIDNIGHT"
  | "AFTER_MIDNIGHT"
  | "FIXED_TIME";

export interface InventoryDay {
  date: string;          // "yyyy-MM-dd"
  total: number;
  sold: number;
  blocked: number;
  available: number;
  status: InventoryStatus;
  minStay: number | null;
  maxStay: number | null;
  cta: boolean;
  ctd: boolean;
  cutoffType: InventoryCutoffType | null;
  cutoffHours: number | null;
  bookingCutoffTime: string | null;
}

/** One night of stored restriction fields at a single scope (hotel / room / rate plan). */
export interface ScopedRestrictionDay {
  minStay: number | null;
  maxStay: number | null;
  cta: boolean | null;
  ctd: boolean | null;
  sellStatus: string | null;
  cutoffType: InventoryCutoffType | null;
  cutoffHours: number | null;
  bookingCutoffTime: string | null;
}

export interface InventoryRoom {
  roomId: number;
  roomName: string;
  /** Room type code from API (e.g. STANDARD, DELUXE). */
  room_type_code?: string | null;
  days: InventoryDay[];
}

export interface InventoryApiResponse {
  rooms: InventoryRoom[];
}

export interface RoomType {
  id: string;
  name: string; // e.g., "Deluxe Room"
  ratePlans: LegacyRatePlan[];
}


export interface TabOption {
  id: string;
  label: string;
}

export interface DateInfo {
  day: string; // e.g., "FRI"
  date: string; // e.g., "17"
  month: string; // e.g., "NOV"
  fullDate: Date;
}




//Rate
export interface RatesApiResponse {
  data: RatesData;
}

// New API Response Structure: rooms → ratePlans → days
export interface RatesData {
  hotelId: string;
  customerType: 'RETAIL' | 'CORPORATE' | string;
  from: string; // YYYY-MM-DD
  to: string;   // YYYY-MM-DD
  /** When false, linking is disabled for this calendar response. */
  isLinkEnable?: boolean;
  rooms: RatesRoom[];
}

export interface RatesRoom {
  roomId: number;
  roomName: string;
  /** Room type code from API (e.g. STANDARD, DELUXE). */
  room_type_code?: string | null;
  /** When false, hide link actions for all rate plans in this room. */
  isLinkEnable?: boolean;
  ratePlans: RoomRatePlan[];
}

export interface RoomRatePlan {
  ratePlanId: number;
  ratePlanName: string;
  /** Meal plan code from API (e.g. EP, CP, MAP, AP). */
  plan_code?: string | null;
  /** When false, hide this rate plan row from the calendar. */
  ratePlanActive?: boolean;
  /** When true, this rate plan is a linked slave (rates derived from master). */
  isSlave?: boolean;
  /** Link relationship from the rates calendar API. */
  ratePlanLink?: RatePlanLinkInfo | null;
  days: RoomRateDay[];
}

export type RatePlanLinkRole = "MASTER" | "SLAVE" | "BOTH";

export interface RatePlanLinkPeer {
  linkId: number;
  ratePlanId: number;
  ratePlanName: string;
  plan_code?: string | null;
  roomId: number;
  roomName: string;
  adjustmentType: "PERCENTAGE" | "FIXED";
  adjustmentDirection: "LOWER" | "HIGHER";
  adjustmentValue: number;
  linkExtraGuestRates: boolean;
  copyRestrictions: boolean;
  /** RETAIL / AGENT / PACKAGE — this link only applies to that channel. */
  customerType?: string;
}

export interface RatePlanLinkInfo {
  role: RatePlanLinkRole;
  slaves: RatePlanLinkPeer[];
  masters: RatePlanLinkPeer[];
}

export interface RoomRateDay {
  date: string; // YYYY-MM-DD
  baseRate: number; // Can be 0
  singleOccupancyRate?: number | null;
  extraAdultCharge: number;
  paidChildCharge: number;
  minStay: number | null;
  maxStay: number | null;
  cutoffTime: string | null;
  currency: string | null;
}

// Legacy types for backward compatibility (if needed elsewhere)
export interface RatePlan {
  ratePlanId: number;
  ratePlanName: string;
  rooms: RatePlanRoom[];
}

export interface RatePlanRoom {
  roomId: number;
  roomName: string;
  days: RatePlanDay[];
}

export interface RatePlanDay {
  date: string; // YYYY-MM-DD
  baseRate: number; // Can be 0, which should be treated as empty/not set
  singleOccupancyRate?: number | null; // Optional single occupancy rate
  extraAdultCharge: number;
  paidChildCharge: number;
  minStay: number | null;
  maxStay: number | null;
  cutoffTime: string | null;
  currency: string | null;
}
