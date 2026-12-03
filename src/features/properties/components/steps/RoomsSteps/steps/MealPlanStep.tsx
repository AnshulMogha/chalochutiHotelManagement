import { Input, IsoDateField, Select } from "@/components/ui";

import { mealPlanOptions } from "../constants";
import { useFormContext } from "@/features/properties/context/useFormContext";
import {
  setBaseRate,
  setEndDate,
  setExtraAdultCharge,
  setMealPlan,
  setPaidChildCharge,
  setSingleOccupancyRate,
  setStartDate,
} from "@/features/properties/state/actionCreators";
import type {
  MealPlanRateInput,
  roomStepErrors,
  roomStepKeys,
} from "@/features/properties/types";
import {
  formatMealPlanRateValue,
  parseMealPlanRateInput,
} from "@/features/properties/utils/mealPlanRateInput";
import { getTodayIsoDate, isIsoDateBefore } from "@/lib/date";

export function MealPlanStep({
  errors,
  resetFieldError,
}: {
  errors: roomStepErrors;
  resetFieldError: (step: roomStepKeys, field: string) => void;
}) {
  const { roomDetailsState, setRoomDetailsState } = useFormContext();
  const { mealPlanDetails } = roomDetailsState;
  const todayIso = getTodayIsoDate();
  const endDateMin =
    mealPlanDetails.startDate && mealPlanDetails.startDate > todayIso
      ? mealPlanDetails.startDate
      : todayIso;

  const handleMealPlanChange = (value: string) => {
    if (errors.mealPlanDetails?.mealPlan) {
      resetFieldError("mealPlanDetails", "mealPlan");
    }
    setRoomDetailsState(setMealPlan(value));
  };
  const handleRateChange = (
    value: string,
    field:
      | "baseRate"
      | "singleOccupancyRate"
      | "extraAdultCharge"
      | "paidChildCharge",
    setter: (rate: MealPlanRateInput) => ReturnType<typeof setBaseRate>,
  ) => {
    if (errors.mealPlanDetails?.[field]) {
      resetFieldError("mealPlanDetails", field);
    }
    setRoomDetailsState(setter(parseMealPlanRateInput(value)));
  };
  const handleStartDateChange = (value: string) => {
    if (value && isIsoDateBefore(value, todayIso)) return;
    if (errors.mealPlanDetails?.startDate) {
      resetFieldError("mealPlanDetails", "startDate");
    }
    setRoomDetailsState(setStartDate(value));
    if (mealPlanDetails.endDate && mealPlanDetails.endDate < value) {
      setRoomDetailsState(setEndDate(""));
    }
  };
  const handleEndDateChange = (value: string) => {
    if (value && isIsoDateBefore(value, todayIso)) return;
    if (mealPlanDetails.startDate && value < mealPlanDetails.startDate) {
      return;
    }
    if (errors.mealPlanDetails?.endDate) {
      resetFieldError("mealPlanDetails", "endDate");
    }
    setRoomDetailsState(setEndDate(value));
  };
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-md p-6 space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          Meal Plan, Rates & Inventory Details
        </h3>
        <p className="text-sm text-gray-600">
          Set up the meal plan, pricing, and inventory to make this room ready
          to sell.
        </p>
      </div>

      {/* Meal Options */}
      <div>
        <h4 className="text-base font-semibold text-gray-900 mb-2">
          Meal Options
        </h4>
        <label className="block text-sm text-gray-600 mb-1">
          Select a meal plan <span className="text-red-500">*</span>
        </label>
        <p className="text-xs text-gray-500 mb-3">
          Choose the meal plan included with this room type, such as Breakfast
          Only, MAP, or All Meals.
        </p>
        <Select
          label=""
          error={errors.mealPlanDetails?.mealPlan}
          value={mealPlanDetails.mealPlan}
          onChange={(e) => handleMealPlanChange(e.target.value)}
          options={mealPlanOptions}
        />
      </div>

      {/* Room Prices */}
      <div className="border-t border-gray-200 pt-6">
        <h4 className="text-base font-semibold text-gray-900 mb-4">
          Room Prices
        </h4>
        <div className="space-y-4">
          {[
            {
              key: "baseRate",
              label: "Base Rate for 2 adults",
              description: "Enter the standard room rate for 2 adults.",
              placeholder: "Enter base rate",
              onChange: (value: string) =>
                handleRateChange(value, "baseRate", setBaseRate),
              error: errors.mealPlanDetails?.baseRate,
            },
            {
              key: "singleOccupancyRate",
              label: "Single Occupancy Rate",
              description: "Rate for single adult occupancy.",
              placeholder: "Enter single occupancy rate",
              onChange: (value: string) =>
                handleRateChange(value, "singleOccupancyRate", setSingleOccupancyRate),
              error: errors.mealPlanDetails?.singleOccupancyRate,
            },
            {
              key: "extraAdultCharge",
              label: "Extra Adult Charge",
              description:
                "Additional charge for each adult guest aged 18 years or older.",
              placeholder: "Enter extra adult charge",
              onChange: (value: string) =>
                handleRateChange(value, "extraAdultCharge", setExtraAdultCharge),
              error: errors.mealPlanDetails?.extraAdultCharge,
            },
            {
              key: "paidChildCharge",
              label: "Paid Child Charge",
              description: "Charge per child aged 7 to 17 years.",
              placeholder: "Enter charge for child",
              onChange: (value: string) =>
                handleRateChange(value, "paidChildCharge", setPaidChildCharge),
              error: errors.mealPlanDetails?.paidChildCharge,
            },
          ].map((item) => (
            <div key={item.key}>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {item.label} <span className="text-red-500">*</span>
              </label>
              <p className="text-xs text-gray-500 mb-2">{item.description}</p>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
                  ₹
                </span>
                <Input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={formatMealPlanRateValue(
                    mealPlanDetails[
                      item.key as keyof typeof mealPlanDetails
                    ] as MealPlanRateInput,
                  )}
                  onChange={(e) => item.onChange(e.target.value)}
                  placeholder={item.placeholder}
                  className="pl-8"
                  error={item.error}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Inventory Calendar */}
      <div className="border-t border-gray-200 pt-6">
        <h4 className="text-base font-semibold text-gray-900 mb-4">
          Inventory Calendar
        </h4>
        <label className="block text-sm text-gray-600 mb-3">
          Select a date range (dd/mm/yyyy). Past dates are not allowed.
        </label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Start Date <span className="text-red-500">*</span>
            </label>

            <IsoDateField
              error={errors.mealPlanDetails?.startDate}
              min={todayIso}
              value={mealPlanDetails.startDate}
              onChange={handleStartDateChange}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              End Date <span className="text-red-500">*</span>
            </label>
            <IsoDateField
              error={errors.mealPlanDetails?.endDate}
              min={endDateMin}
              value={mealPlanDetails.endDate}
              onChange={handleEndDateChange}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
