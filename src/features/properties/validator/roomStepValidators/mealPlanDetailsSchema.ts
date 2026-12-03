import { getTodayIsoDate } from "@/lib/date";
import { z } from "zod";

const requiredRate = (message: string, min = 1) =>
  z
    .union([z.literal(""), z.number()])
    .refine((value) => value !== "", { message })
    .refine((value) => value === "" || value >= min, {
      message: min > 0 ? message : "Value cannot be negative",
    });

const mealPlanDetailsSchema = z
  .object({
    mealPlan: z.string().min(1, "Meal plan is required"),
    baseRate: requiredRate("Base rate is required"),
    singleOccupancyRate: requiredRate("Single occupancy rate is required"),
    extraAdultCharge: requiredRate("Extra adult charge is required", 0),
    paidChildCharge: requiredRate("Paid child charge is required", 0),
    startDate: z.string().min(1, "Start date is required"),
    endDate: z.string().min(1, "End date is required"),
  })
  .superRefine((data, ctx) => {
    const today = getTodayIsoDate();
    if (data.startDate && data.startDate < today) {
      ctx.addIssue({
        path: ["startDate"],
        message: "Start date cannot be in the past",
        code: "custom",
      });
    }
    if (data.endDate && data.endDate < today) {
      ctx.addIssue({
        path: ["endDate"],
        message: "End date cannot be in the past",
        code: "custom",
      });
    }
    if (data.startDate && data.endDate) {
      if (data.startDate > data.endDate) {
        ctx.addIssue({
          path: ["endDate"],
          message: "End date must be on or after start date",
          code: "custom",
        });
      }
    }
  });

export default mealPlanDetailsSchema;
