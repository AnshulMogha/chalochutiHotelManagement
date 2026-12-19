import type { RestrictionScope } from "../services/inventoryService";

const SCOPE_META: Record<
  RestrictionScope,
  { short: string; label: string; className: string }
> = {
  HOTEL: {
    short: "H",
    label: "Hotel",
    className: "bg-indigo-100 text-indigo-800 border-indigo-200",
  },
  ROOM: {
    short: "R",
    label: "Room",
    className: "bg-amber-100 text-amber-900 border-amber-200",
  },
  ROOM_RATE_PLAN: {
    short: "P",
    label: "Rate plan",
    className: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
};

const ORDER: RestrictionScope[] = ["HOTEL", "ROOM", "ROOM_RATE_PLAN"];

interface RestrictionScopeBadgesProps {
  scopes?: RestrictionScope[] | Set<RestrictionScope> | null;
  /** Compact letter chips under a date cell. */
  compact?: boolean;
}

export function RestrictionScopeBadges({
  scopes,
  compact = true,
}: RestrictionScopeBadgesProps) {
  const list = normalizeScopes(scopes);
  if (list.length === 0) {
    return (
      <span
        className="text-[9px] font-medium uppercase tracking-wide text-slate-400"
        title="No stored restriction row for this date"
      >
        —
      </span>
    );
  }

  return (
    <div
      className={`flex items-center justify-center gap-0.5 ${compact ? "mt-1" : "gap-1"}`}
      title={list.map((s) => SCOPE_META[s].label).join(" + ")}
    >
      {list.map((scope) => {
        const meta = SCOPE_META[scope];
        return (
          <span
            key={scope}
            className={`inline-flex items-center justify-center border font-bold ${
              compact
                ? "h-4 min-w-4 px-0.5 text-[9px] rounded"
                : "px-1.5 py-0.5 text-[10px] rounded-md"
            } ${meta.className}`}
          >
            {compact ? meta.short : meta.label}
          </span>
        );
      })}
    </div>
  );
}

export function RestrictionScopeLegend() {
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-2 text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg mb-3">
      <span className="font-semibold text-slate-800">Restriction scope:</span>
      {ORDER.map((scope) => {
        const meta = SCOPE_META[scope];
        return (
          <span key={scope} className="inline-flex items-center gap-1.5">
            <span
              className={`inline-flex h-4 min-w-4 items-center justify-center rounded border text-[9px] font-bold ${meta.className}`}
            >
              {meta.short}
            </span>
            {meta.label}
          </span>
        );
      })}
      <span className="text-slate-400">
        Hotel rules stay open at top. Expand a room to see room rules, then expand a
        rate plan for its rules. Each row shows only that scope.
      </span>
    </div>
  );
}

function normalizeScopes(
  scopes?: RestrictionScope[] | Set<RestrictionScope> | null,
): RestrictionScope[] {
  if (!scopes) return [];
  const set = scopes instanceof Set ? scopes : new Set(scopes);
  return ORDER.filter((s) => set.has(s));
}
