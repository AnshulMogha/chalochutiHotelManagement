import { inventoryService } from "@/features/inventory/services/inventoryService";
import {
  rateService,
  type HotelRatePlanListItem,
} from "@/features/inventory/services/rateService";
import {
  mergeIdOptions,
  type ReportIdOption,
} from "../components/ReportIdMultiSelect";

export function buildRatePlanFilterOptions(
  plans: HotelRatePlanListItem[],
): ReportIdOption[] {
  const nameCounts = new Map<string, number>();
  for (const plan of plans) {
    const name = plan.ratePlanName || "Rate plan";
    nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  }
  return plans.map((plan) => ({
    id: plan.ratePlanId,
    name:
      (nameCounts.get(plan.ratePlanName || "Rate plan") ?? 0) > 1 &&
      plan.roomName
        ? `${plan.ratePlanName} · ${plan.roomName}`
        : plan.ratePlanName || `Rate plan ${plan.ratePlanId}`,
  }));
}

function buildRoomFilterOptions(
  calendarRooms: { roomId: number; roomName: string }[],
  plans: HotelRatePlanListItem[],
): ReportIdOption[] {
  const fromCalendar = calendarRooms.map((room) => ({
    id: room.roomId,
    name: room.roomName,
  }));
  const fromPlans = plans.flatMap((plan) => {
    const id =
      plan.roomId != null && plan.roomId !== ""
        ? Number(plan.roomId)
        : Number.NaN;
    if (!Number.isFinite(id) || !plan.roomName?.trim()) return [];
    return [{ id, name: plan.roomName.trim() }];
  });
  return mergeIdOptions([], [...fromCalendar, ...fromPlans]);
}

export async function fetchReportRoomAndRatePlanFilterOptions(
  hotelId: string,
  calendarFrom: string,
  calendarTo: string,
): Promise<{
  roomOptions: ReportIdOption[];
  ratePlanOptions: ReportIdOption[];
}> {
  const [rooms, plans] = await Promise.all([
    inventoryService
      .getCalendar(hotelId, calendarFrom, calendarTo)
      .catch(() => []),
    rateService.getHotelRatePlans(hotelId).catch(() => []),
  ]);
  return {
    roomOptions: buildRoomFilterOptions(rooms, plans),
    ratePlanOptions: mergeIdOptions([], buildRatePlanFilterOptions(plans)),
  };
}