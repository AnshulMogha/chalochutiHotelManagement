import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { useFormContext } from "@/features/properties/context/useFormContext";
import {
  setRoomDetails,
  setSelectedRoomAmenity,
} from "@/features/properties/state/actionCreators";
import { AmenityCategorySelectAll } from "@/features/properties/components/AmenityCategorySelectAll";
import type { roomStepErrors, roomStepKeys } from "@/features/properties/types";
export function RoomAmenitiesStep({
  errors,
  resetFieldError,
  readOnly = false,
}: {
  errors: roomStepErrors;
  resetFieldError: (step: roomStepKeys, field: string) => void;
  readOnly?: boolean;
}) {
  const { roomDetailsState, setRoomDetailsState } = useFormContext();
  const { availableAmenities, selectedAmenities } =
    roomDetailsState.roomAmenities;
  const [activeCategory, setActiveCategory] = useState<string>("mandatory");
  const roomAmenitiesErrors = errors.roomAmenities;

  const toggleAmenity = (amenityId: string) => {
    if (readOnly) return;
    setRoomDetailsState(setSelectedRoomAmenity(activeCategory, amenityId));
    resetFieldError("roomAmenities", activeCategory);
  };

  const getCategoryCount = (categoryCode: string) => {
    const category = availableAmenities.find(
      (category) => category.categoryCode === categoryCode
    );
    const selected = category?.items.filter((item) =>
      selectedAmenities[categoryCode]?.includes(item.id)
    ).length;
    return { selected, total: category?.items.length };
  };

  const currentCategory = availableAmenities.find(
    (category) => category.categoryCode === activeCategory
  );

  // Show a lightweight loading state while amenities are being fetched
  if (!availableAmenities || availableAmenities.length === 0) {
    return <div>Loading...</div>;
  }
  return (
    <div className="flex h-[600px] min-h-0 gap-4">
      {/* Category Sidebar */}
      <div className="w-64 shrink-0 border-r border-gray-200 overflow-y-auto">
        <div className="space-y-1 p-2">
          {availableAmenities.map((category) => {
            const count = getCategoryCount(category.categoryCode);
            const isActive = activeCategory === category.categoryCode; // You can add active category state if needed
            return (
              <button
                key={category.categoryCode}
                type="button"
                onClick={() => setActiveCategory(category.categoryCode)}
                className={cn(
                  "w-full text-left px-4 py-3 rounded-lg transition-all",
                  "hover:bg-gray-50",
                  isActive
                    ? "bg-blue-50 text-blue-900 border-l-4 border-blue-600 font-medium"
                    : "text-gray-700"
                    ,
                    roomAmenitiesErrors?.[category.categoryCode]
                      ? "border-red-500 border-2"
                      : ""
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm">{category.categoryName}</span>
                  <span className="text-xs text-gray-500">
                    {count.selected} of {count.total}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Amenities Grid */}
      <div className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
        <div className="p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold text-gray-900">
              {currentCategory?.categoryName ?? "Room amenities"}
            </h3>
            <AmenityCategorySelectAll
              itemIds={currentCategory?.items.map((item) => item.id) ?? []}
              selectedIds={selectedAmenities[activeCategory] ?? []}
              disabled={readOnly}
              onChange={(ids) => {
                setRoomDetailsState(
                  setRoomDetails({
                    ...roomDetailsState,
                    roomAmenities: {
                      ...roomDetailsState.roomAmenities,
                      selectedAmenities: {
                        ...selectedAmenities,
                        [activeCategory]: ids,
                      },
                    },
                  }),
                );
                resetFieldError("roomAmenities", activeCategory);
              }}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {currentCategory?.items.map((amenity) => {
              const isSelected = selectedAmenities[activeCategory]?.includes(
                amenity.id
              );
              return (
                <button
                  key={amenity.id}
                  type="button"
                  onClick={() => toggleAmenity(amenity.id)}
                  disabled={readOnly}
                  className={cn(
                    "relative flex min-h-[5.75rem] w-full min-w-0 flex-col items-center gap-2 overflow-hidden rounded-xl border-2 p-3 transition-all",
                    "hover:border-blue-400 hover:bg-blue-50",
                    "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2",
                    isSelected
                      ? "border-blue-600 bg-blue-50 text-blue-900 shadow-sm"
                      : "border-gray-200 bg-white text-gray-700"
                  )}
                >
                  <span className="text-2xl leading-none">{amenity.icon}</span>
                  <span className="line-clamp-3 w-full break-words text-center text-[11px] font-medium leading-tight">
                    {amenity.label}
                  </span>
                  {isSelected && (
                    <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
