import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

type AmenitySelectAllTone = "blue" | "brand" | "emerald";

const toneActive: Record<AmenitySelectAllTone, string> = {
  blue: "border-blue-600 bg-blue-600 text-white shadow-sm focus:ring-blue-500/40",
  brand:
    "border-[#2f3d95] bg-[#2f3d95] text-white shadow-sm focus:ring-[#2f3d95]/40",
  emerald:
    "border-emerald-600 bg-emerald-600 text-white shadow-sm focus:ring-emerald-500/40",
};

const toneCheckboxSelected: Record<AmenitySelectAllTone, string> = {
  blue: "border-white bg-white text-blue-600",
  brand: "border-white bg-white text-[#2f3d95]",
  emerald: "border-white bg-white text-emerald-600",
};

export function AmenityCategorySelectAll({
  itemIds,
  selectedIds,
  onChange,
  disabled,
  tone = "blue",
}: {
  itemIds: string[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
  tone?: AmenitySelectAllTone;
}) {
  if (disabled || itemIds.length === 0) return null;

  const allSelected =
    itemIds.length > 0 && itemIds.every((id) => selectedIds.includes(id));

  return (
    <button
      type="button"
      onClick={() => onChange(allSelected ? [] : [...itemIds])}
      className={cn(
        "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all",
        "focus:outline-none focus:ring-2 focus:ring-offset-1",
        allSelected
          ? toneActive[tone]
          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 focus:ring-slate-300/50",
      )}
    >
      <span
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
          allSelected
            ? toneCheckboxSelected[tone]
            : "border-slate-300 bg-white",
        )}
        aria-hidden
      >
        {allSelected ? <Check className="h-3 w-3 stroke-[3]" /> : null}
      </span>
      {allSelected ? "Clear all" : "Select all"}
    </button>
  );
}