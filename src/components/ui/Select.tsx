import { forwardRef, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import {
  FormFieldLabel,
  type FieldIconTheme,
} from "./FormFieldLabel";
import type { LucideIcon } from "lucide-react";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  /** First empty option label (defaults to "Select {label}" when label is set). */
  placeholder?: string;
  error?: string;
  options: Array<{ value: string | number; label: string }>;
  icon?: React.ReactNode;
  labelIcon?: LucideIcon;
  labelIconTheme?: FieldIconTheme;
  labelSize?: "default" | "compact";
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      label,
      placeholder,
      error,
      options,
      icon,
      labelIcon,
      labelIconTheme,
      labelSize = "default",
      id,
      required,
      ...props
    },
    ref,
  ) => {
    const emptyLabel = placeholder ?? (label ? `Select ${label}` : "Select…");
    return (
      <div className={cn("w-full relative", error ? "mb-6" : "mb-0")}>
        {label &&
          (labelIcon ? (
            <FormFieldLabel
              icon={labelIcon}
              theme={labelIconTheme}
              htmlFor={id}
              required={required}
              size={labelSize}
            >
              {label}
            </FormFieldLabel>
          ) : (
            <label
              htmlFor={id}
              className={cn(
                "block font-medium text-gray-700",
                labelSize === "compact"
                  ? "mb-0.5 text-[11px] text-slate-600"
                  : "mb-1 text-sm",
              )}
            >
              {label}
              {required && <span className="ml-1 text-red-500">*</span>}
            </label>
          ))}
        <div className="relative">
          {icon && (
            <div className="absolute left-3 top-1/2 transform -translate-y-1/2 z-10 pointer-events-none">
              {icon}
            </div>
          )}
          <select
            ref={ref}
            id={id}
            required={required}
            className={cn(
              "relative w-full appearance-none border bg-white",
              labelSize === "compact"
                ? "h-8 rounded-md border-slate-200 px-2.5 py-1 text-sm text-slate-900 shadow-none focus:border-[#2f3d95]/40 focus:ring-2 focus:ring-[#2f3d95]/15"
                : "rounded-lg border-gray-300 px-3 py-2 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/40",
              icon && "pl-10",
              "focus:outline-none",
              "disabled:cursor-not-allowed disabled:bg-gray-100",
              error && "border-red-500 focus:ring-red-500/40",
              className,
            )}
            {...props}
          >
            <option value="">{emptyLabel}</option>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        {error && (
          <p
            className="mt-2 text-sm text-red-600"
            role="alert"
          >
            {error}
          </p>
        )}
      </div>
    );
  }
);

Select.displayName = "Select";
