import type { ReactNode } from "react";
import { format, isSameDay } from "date-fns";
import type { ScopedRestrictionDay } from "../type";
import {
  formatInventoryCutoffDisplay,
  isInventoryCutoffConfigured,
} from "../utils/rateHelpers";

interface ScopedRestrictionRowsProps {
  dates: Date[];
  activeDate: Date;
  title: string;
  subtitle: string;
  badge: "H" | "R" | "P";
  badgeClassName: string;
  getDay: (dateStr: string) => ScopedRestrictionDay | undefined;
  getSelectedColumnBg: (date: Date) => string;
}

const formatCutoffDetail = (day: ScopedRestrictionDay | undefined): string | null => {
  if (!day?.cutoffType) return null;
  const parts: string[] = [];
  switch (day.cutoffType) {
    case "BEFORE_MIDNIGHT":
      parts.push("Before midnight");
      break;
    case "AFTER_MIDNIGHT":
      parts.push("After midnight");
      break;
    case "MIDNIGHT":
      parts.push("At midnight");
      break;
    case "FIXED_TIME":
      parts.push("Fixed time");
      break;
    default:
      parts.push(day.cutoffType);
  }
  if (
    (day.cutoffType === "BEFORE_MIDNIGHT" ||
      day.cutoffType === "AFTER_MIDNIGHT") &&
    day.cutoffHours != null
  ) {
    parts.push(`${day.cutoffHours} hr`);
  }
  if (day.cutoffType === "FIXED_TIME" && day.bookingCutoffTime) {
    parts.push(day.bookingCutoffTime);
  }
  return parts.join(" · ");
};

function StayCell({
  value,
  isSelected,
  selectedBg,
}: {
  value: number | null | undefined;
  isSelected: boolean;
  selectedBg: string;
}) {
  const set = value !== null && value !== undefined;
  return (
    <div
      className={`border-r border-slate-200 last:border-r-0 px-3 py-3 flex flex-col items-center justify-center ${
        isSelected ? selectedBg : ""
      }`}
    >
      <div className="w-20 h-10 border rounded-lg font-semibold text-base text-center flex items-center justify-center tabular-nums bg-slate-50/80 border-slate-200/80 text-slate-600">
        {set ? value : "—"}
      </div>
      <span
        className={`mt-1.5 text-[10px] font-medium uppercase tracking-wide ${
          set ? "text-emerald-600" : "text-slate-400"
        }`}
      >
        {set ? `${value} Set` : "Not set"}
      </span>
    </div>
  );
}

function BooleanCell({
  value,
  isSelected,
  selectedBg,
}: {
  value: boolean | null | undefined;
  isSelected: boolean;
  selectedBg: string;
}) {
  const set = typeof value === "boolean";
  return (
    <div
      className={`border-r border-slate-200 last:border-r-0 px-3 py-3 flex flex-col items-center justify-center ${
        isSelected ? selectedBg : ""
      }`}
    >
      <div className="w-20 h-10 border rounded-lg font-semibold text-sm text-center flex items-center justify-center bg-slate-50/80 border-slate-200/80 text-slate-600">
        {set ? (value ? "Yes" : "No") : "—"}
      </div>
      <span
        className={`mt-1.5 text-[10px] font-medium uppercase tracking-wide ${
          set ? "text-emerald-600" : "text-slate-400"
        }`}
      >
        {set ? "Set" : "Not set"}
      </span>
    </div>
  );
}

export function ScopedRestrictionRows({
  dates,
  activeDate,
  title,
  subtitle,
  badge,
  badgeClassName,
  getDay,
  getSelectedColumnBg,
}: ScopedRestrictionRowsProps) {
  const gridStyle = { gridTemplateColumns: `280px repeat(${dates.length}, 1fr)` };

  const rows: Array<{
    key: string;
    label: string;
    hint: string;
    render: (day: ScopedRestrictionDay | undefined, date: Date) => ReactNode;
  }> = [
    {
      key: "minStay",
      label: "Minimum Length of Stay",
      hint: subtitle,
      render: (day, date) => (
        <StayCell
          value={day?.minStay}
          isSelected={isSameDay(date, activeDate)}
          selectedBg={getSelectedColumnBg(date)}
        />
      ),
    },
    {
      key: "maxStay",
      label: "Maximum Length of Stay",
      hint: subtitle,
      render: (day, date) => (
        <StayCell
          value={day?.maxStay}
          isSelected={isSameDay(date, activeDate)}
          selectedBg={getSelectedColumnBg(date)}
        />
      ),
    },
    {
      key: "cutoff",
      label: "Booking Cutoff",
      hint: subtitle,
      render: (day, date) => {
        const configured = isInventoryCutoffConfigured(day?.cutoffType);
        const label = formatInventoryCutoffDisplay(
          day?.cutoffType,
          day?.cutoffHours,
          day?.bookingCutoffTime,
        );
        const detail = formatCutoffDetail(day);
        const isSelected = isSameDay(date, activeDate);
        return (
          <div
            className={`border-r border-slate-200 last:border-r-0 px-2 py-3 flex flex-col items-center justify-center ${
              isSelected ? getSelectedColumnBg(date) : ""
            }`}
          >
            <div
              className="w-full min-h-[2.5rem] max-w-[8.5rem] border rounded-lg font-medium text-xs text-center flex flex-col items-center justify-center px-2 py-2 tabular-nums bg-slate-50/80 border-slate-200/80 text-slate-600"
              title={detail ?? label}
            >
              <span className="leading-snug">{configured ? label : "—"}</span>
            </div>
            <span
              className={`mt-1.5 text-[10px] font-medium uppercase tracking-wide ${
                configured ? "text-emerald-600" : "text-slate-400"
              }`}
            >
              {configured ? "Set" : "Not set"}
            </span>
          </div>
        );
      },
    },
    {
      key: "cta",
      label: "Closed to Arrival (CTA)",
      hint: subtitle,
      render: (day, date) => (
        <BooleanCell
          value={day?.cta}
          isSelected={isSameDay(date, activeDate)}
          selectedBg={getSelectedColumnBg(date)}
        />
      ),
    },
    {
      key: "ctd",
      label: "Closed to Departure (CTD)",
      hint: subtitle,
      render: (day, date) => (
        <BooleanCell
          value={day?.ctd}
          isSelected={isSameDay(date, activeDate)}
          selectedBg={getSelectedColumnBg(date)}
        />
      ),
    },
  ];

  return (
    <>
      <div className="grid border-t border-slate-200 bg-white" style={gridStyle}>
        <div className="flex items-center gap-2 px-5 py-3 border-r border-slate-200 bg-white">
          <span
            className={`inline-flex h-4 min-w-4 items-center justify-center rounded border text-[9px] font-bold ${badgeClassName}`}
          >
            {badge}
          </span>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-semibold text-slate-800">{title}</span>
            <span className="text-[10px] text-slate-500">{subtitle}</span>
          </div>
        </div>
        {dates.map((date, i) => (
          <div
            key={`scope-head-${i}`}
            className={`border-r border-slate-200 last:border-r-0 ${
              isSameDay(date, activeDate) ? getSelectedColumnBg(date) : ""
            }`}
          />
        ))}
      </div>
      {rows.map((row) => (
        <div
          key={row.key}
          className="grid border-t border-slate-200 bg-white"
          style={gridStyle}
        >
          <div className="flex items-center gap-3 px-6 py-3 border-r border-slate-200 bg-white">
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-slate-900">{row.label}</span>
              <span className="text-[10px] text-slate-500 font-medium">{row.hint}</span>
            </div>
          </div>
          {dates.map((date) => {
            const dateStr = format(date, "yyyy-MM-dd");
            return (
              <div key={`${row.key}-${dateStr}`} className="contents">
                {row.render(getDay(dateStr), date)}
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
}
