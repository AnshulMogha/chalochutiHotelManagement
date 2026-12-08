import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Loader2, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  adminService,
  type TravelAgentOnboardingListItem,
} from "@/features/admin/services/adminService";

export type AgencyLookupOption = {
  agencyId: string;
  agencyName: string;
  onboardingId: number;
};

function formatAgencyLabel(agency: AgencyLookupOption): string {
  return agency.agencyName.trim();
}

/** Hotel MIS agencyId is bookedByUserId when available, else onboarding id. */
function toAgencyLookupOption(
  item: TravelAgentOnboardingListItem,
): AgencyLookupOption | null {
  const agencyName = item.agencyName?.trim();
  if (!agencyName) return null;
  const userId =
    item.userId != null && Number.isFinite(Number(item.userId))
      ? Number(item.userId)
      : null;
  const agencyId = String(userId ?? item.id);
  if (!agencyId || agencyId === "0") return null;
  return {
    agencyId,
    agencyName,
    onboardingId: item.id,
  };
}

function matchesAgencyId(option: AgencyLookupOption, value: string): boolean {
  if (!value) return false;
  return (
    option.agencyId === value || String(option.onboardingId) === value
  );
}

type AgencyLookupFilterFieldProps = {
  value: string;
  selectedLabel?: string;
  onChange: (next: {
    agencyId: string;
    agencyLabel: string;
    onboardingId?: number;
  }) => void;
  label?: string;
  allLabel?: string;
  placeholder?: string;
  triggerClassName?: string;
};

export function AgencyLookupFilterField({
  value,
  selectedLabel: selectedLabelProp = "",
  onChange,
  label = "Agency",
  allLabel = "All agencies",
  placeholder = "Search agencies…",
  triggerClassName,
}: AgencyLookupFilterFieldProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [options, setOptions] = useState<AgencyLookupOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState(selectedLabelProp);

  useEffect(() => {
    if (!value) {
      setSelectedLabel("");
      return;
    }
    if (selectedLabelProp) {
      setSelectedLabel(selectedLabelProp);
    }
  }, [value, selectedLabelProp]);

  useEffect(() => {
    if (!value || selectedLabel || selectedLabelProp) return;
    let cancelled = false;
    void adminService
      .getTravelAgentOnboardingList({
        status: "APPROVED",
        page: 0,
        size: 50,
      })
      .then((response) => {
        if (cancelled) return;
        const mapped = (response.content || [])
          .map(toAgencyLookupOption)
          .filter((item): item is AgencyLookupOption => item != null);
        const match = mapped.find((item) => matchesAgencyId(item, value));
        if (match) {
          setSelectedLabel(formatAgencyLabel(match));
          return;
        }
        setSelectedLabel(`Agency #${value}`);
      })
      .catch(() => {
        if (!cancelled) setSelectedLabel(`Agency #${value}`);
      });
    return () => {
      cancelled = true;
    };
  }, [value, selectedLabel, selectedLabelProp]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void adminService
      .getTravelAgentOnboardingList({
        status: "APPROVED",
        agencyName: debouncedQuery || undefined,
        page: 0,
        size: 50,
      })
      .then((response) => {
        if (cancelled) return;
        const mapped = (response.content || [])
          .map(toAgencyLookupOption)
          .filter((item): item is AgencyLookupOption => item != null);
        // Dedupe by agencyId (prefer first)
        const seen = new Set<string>();
        const unique: AgencyLookupOption[] = [];
        for (const item of mapped) {
          if (seen.has(item.agencyId)) continue;
          seen.add(item.agencyId);
          unique.push(item);
        }
        setOptions(unique);
      })
      .catch(() => {
        if (!cancelled) setOptions([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const displayLabel = value
    ? selectedLabel ||
      options.find((agency) => matchesAgencyId(agency, value))?.agencyName ||
      value
    : "";

  const pick = async (agency: AgencyLookupOption | null) => {
    if (!agency) {
      setSelectedLabel("");
      onChange({ agencyId: "", agencyLabel: "", onboardingId: undefined });
      setOpen(false);
      setQuery("");
      return;
    }

    let nextId = agency.agencyId;
    let nextLabel = formatAgencyLabel(agency);
    let onboardingId = agency.onboardingId;

    // Resolve bookedByUserId from detail — Hotel MIS agencyId expects user id.
    try {
      const detail = await adminService.getTravelAgentOnboardingById(
        agency.onboardingId,
      );
      onboardingId = detail.id;
      if (detail.userId) {
        nextId = String(detail.userId);
      }
      nextLabel = formatAgencyLabel({
        agencyId: nextId,
        agencyName: detail.agencyName || agency.agencyName,
        onboardingId: detail.id,
      });
    } catch {
      // Keep list-derived id/label.
    }

    setSelectedLabel(nextLabel);
    onChange({ agencyId: nextId, agencyLabel: nextLabel, onboardingId });
    setOpen(false);
    setQuery("");
  };

  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-600">
        {label}
      </label>
      <div ref={rootRef} className="relative">
        <button
          type="button"
          onClick={() => {
            if (!open) setLoading(true);
            setOpen((prev) => !prev);
          }}
          className={cn(
            "flex w-full items-start justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm shadow-sm outline-none transition hover:border-slate-300 focus:border-blue-400 focus:ring-2 focus:ring-blue-100",
            triggerClassName,
          )}
        >
          <span
            className={cn(
              "min-w-0 flex-1 whitespace-normal break-words leading-snug",
              displayLabel ? "text-slate-800" : "text-slate-400",
            )}
          >
            {displayLabel || allLabel}
          </span>
          <ChevronDown
            className={cn(
              "mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition",
              open && "rotate-180",
            )}
          />
        </button>

        {open ? (
          <div className="absolute z-40 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(event) => {
                  setLoading(true);
                  setQuery(event.target.value);
                }}
                placeholder={placeholder}
                className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
              />
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-slate-400" />
              ) : null}
            </div>
            <ul className="max-h-56 overflow-y-auto py-1">
              <li>
                <button
                  type="button"
                  onClick={() => void pick(null)}
                  className={cn(
                    "flex w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50",
                    !value && "bg-blue-50 text-[#2f3d95]",
                  )}
                >
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                    {!value ? <Check className="h-3.5 w-3.5" /> : null}
                  </span>
                  <span>{allLabel}</span>
                </button>
              </li>
              {options.length === 0 && !loading ? (
                <li className="px-3 py-3 text-xs text-slate-500">
                  {debouncedQuery
                    ? "No agencies found. Try another search."
                    : "No agencies available"}
                </li>
              ) : (
                options.map((agency) => (
                  <li key={`${agency.onboardingId}-${agency.agencyId}`}>
                    <button
                      type="button"
                      onClick={() => void pick(agency)}
                      className={cn(
                        "flex w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50",
                        matchesAgencyId(agency, value) &&
                          "bg-blue-50 text-[#2f3d95]",
                      )}
                    >
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                        {matchesAgencyId(agency, value) ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : null}
                      </span>
                      <span className="min-w-0 truncate font-medium">
                        {agency.agencyName}
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
