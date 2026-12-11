import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router";
import { Button, DataTable, formatListCount } from "@/components/ui";
import { ExportButton } from "@/components/ui/ExportButton";
import type { GridColDef } from "@mui/x-data-grid";
import { ROUTES } from "@/constants";
import { adminService } from "../services/adminService";
import type { AgencyTier } from "../services/adminService";
import { useAuth } from "@/hooks/useAuth";
import { isSalesManagerRole, isZonalManagerSalesRole } from "@/constants/roles";
import {
  Clock,
  CheckCircle,
  XCircle,
  LayoutGrid,
  Plus,
  Pencil,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Toast, useToast } from "@/components/ui/Toast";
import { ReportCustomDateFields } from "@/features/reports/components/ReportCustomDateFields";
import {
  ReportAppliedFilters,
  ReportAppliedRange,
  ReportFilterButton,
  ReportFilterDrawer,
  ReportRefreshButton,
} from "@/features/reports/components/ReportFilterDrawer";
import {
  exportStatusLabel,
  isoToReportDateText,
  parseOptionalReportDate,
  validateOptionalDateRange,
} from "@/features/reports/components/reportUiHelpers";
import type {
  ExportJobStatus,
  ReportExportFormat,
} from "@/features/reports/services/reportExportService";
import {
  TravelPartnerBadge,
  getAgencyTierTone,
  getTravelPartnerRemarkTone,
  travelPartnerTableGridSx,
} from "../components/travelPartnerTableUi";
import {
  mapListItemToPartner,
  type TravelPartner,
  type TravelPartnerRowStatus,
  type TravelPartnerStatus,
} from "../travelPartnerMapping";

const AGENCY_TIER_OPTIONS: Array<{ value: AgencyTier; label: string }> = [
  { value: "DIAMOND", label: "Diamond" },
  { value: "PLATINUM", label: "Platinum" },
  { value: "GOLD", label: "Gold" },
  { value: "SILVER", label: "Silver" },
  { value: "BRONZE", label: "Bronze" },
];

type AgentListFilters = {
  email: string;
  name: string;
  agencyName: string;
  agencyTier: string;
  createdAt: string;
  createdAtFrom: string;
  createdAtTo: string;
};

const DEFAULT_AGENT_FILTERS: AgentListFilters = {
  email: "",
  name: "",
  agencyName: "",
  agencyTier: "",
  createdAt: "",
  createdAtFrom: "",
  createdAtTo: "",
};

const AGENT_TABS: Array<{
  value: TravelPartnerStatus;
  label: string;
  icon: typeof Clock;
  activeClass: string;
  iconWell: string;
}> = [
  {
    value: "ALL",
    label: "All",
    icon: LayoutGrid,
    activeClass: "bg-[#2f3d95] text-white",
    iconWell: "bg-indigo-100 text-[#2f3d95]",
  },
  {
    value: "PENDING",
    label: "Pending",
    icon: Clock,
    activeClass: "bg-amber-500 text-white",
    iconWell: "bg-amber-100 text-amber-800",
  },
  {
    value: "APPROVED",
    label: "Approved",
    icon: CheckCircle,
    activeClass: "bg-emerald-600 text-white",
    iconWell: "bg-emerald-100 text-emerald-800",
  },
  {
    value: "REJECTED",
    label: "Rejected",
    icon: XCircle,
    activeClass: "bg-rose-600 text-white",
    iconWell: "bg-rose-100 text-rose-800",
  },
];

const AGENT_STATUS_BADGE: Record<TravelPartnerRowStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-rose-100 text-rose-800",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatAgencyTier(tier?: AgencyTier) {
  if (!tier) return "—";
  return (
    AGENCY_TIER_OPTIONS.find((option) => option.value === tier)?.label ?? tier
  );
}

export default function AgentsListPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast, showToast, hideToast } = useToast();
  const canUpdateTier =
    isSalesManagerRole(user?.roles) || isZonalManagerSalesRole(user?.roles);

  const [partners, setPartners] = useState<TravelPartner[]>([]);
  const [activeTab, setActiveTab] = useState<TravelPartnerStatus>("PENDING");
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [showTierModal, setShowTierModal] = useState(false);
  const [tierUpdating, setTierUpdating] = useState(false);
  const [tierTargetPartner, setTierTargetPartner] = useState<TravelPartner | null>(null);
  const [selectedTier, setSelectedTier] = useState<AgencyTier>("GOLD");
  const [currentPage, setCurrentPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [statusTotals, setStatusTotals] = useState<Record<TravelPartnerStatus, number>>({
    ALL: 0,
    PENDING: 0,
    APPROVED: 0,
    REJECTED: 0,
  });
  const [filterOpen, setFilterOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<ExportJobStatus | null>(null);
  const [draftFilters, setDraftFilters] = useState<AgentListFilters>(
    DEFAULT_AGENT_FILTERS,
  );
  const [appliedFilters, setAppliedFilters] = useState<AgentListFilters>(
    DEFAULT_AGENT_FILTERS,
  );

  const activeFilterCount =
    (appliedFilters.email ? 1 : 0) +
    (appliedFilters.name ? 1 : 0) +
    (appliedFilters.agencyName ? 1 : 0) +
    (appliedFilters.agencyTier ? 1 : 0) +
    (appliedFilters.createdAt ? 1 : 0) +
    (appliedFilters.createdAtFrom || appliedFilters.createdAtTo ? 1 : 0);
  const hasActiveFilters = activeFilterCount > 0;

  const appliedFilterItems = [
    {
      label: "Agency tier",
      value: appliedFilters.agencyTier
        ? formatAgencyTier(appliedFilters.agencyTier as AgencyTier)
        : "All",
    },
    appliedFilters.email.trim()
      ? { label: "Email", value: appliedFilters.email.trim() }
      : null,
    appliedFilters.name.trim()
      ? { label: "Name", value: appliedFilters.name.trim() }
      : null,
    appliedFilters.agencyName.trim()
      ? { label: "Agency name", value: appliedFilters.agencyName.trim() }
      : null,
  ];

  const applyFilters = () => {
    const createdAtIso = parseOptionalReportDate(draftFilters.createdAt);
    if (draftFilters.createdAt.trim() && !createdAtIso) {
      showToast("Enter created date as dd/mm/yyyy", "error");
      return;
    }

    let createdAtFrom = "";
    let createdAtTo = "";
    if (!createdAtIso) {
      const range = validateOptionalDateRange(
        draftFilters.createdAtFrom,
        draftFilters.createdAtTo,
      );
      if (!range.ok) {
        showToast(range.message, "error");
        return;
      }
      createdAtFrom = range.fromDate || "";
      createdAtTo = range.toDate || "";
    }

    setAppliedFilters({
      email: draftFilters.email.trim(),
      name: draftFilters.name.trim(),
      agencyName: draftFilters.agencyName.trim(),
      agencyTier: draftFilters.agencyTier.trim(),
      createdAt: createdAtIso || "",
      createdAtFrom,
      createdAtTo,
    });
    setCurrentPage(0);
    setFilterOpen(false);
  };

  const resetFilters = () => {
    setDraftFilters(DEFAULT_AGENT_FILTERS);
    setAppliedFilters(DEFAULT_AGENT_FILTERS);
    setCurrentPage(0);
    setFilterOpen(false);
  };

  const openFilterDrawer = () => {
    setDraftFilters({
      ...appliedFilters,
      createdAt: isoToReportDateText(appliedFilters.createdAt),
      createdAtFrom: isoToReportDateText(appliedFilters.createdAtFrom),
      createdAtTo: isoToReportDateText(appliedFilters.createdAtTo),
    });
    setFilterOpen(true);
  };

  const exportAgents = async (format: ReportExportFormat) => {
    setExporting(true);
    setExportStatus("QUEUED");
    try {
      await adminService.exportTravelAgentOnboarding({
        params: {
          ...(activeTab !== "ALL" ? { status: activeTab } : {}),
          ...(appliedFilters.email ? { email: appliedFilters.email } : {}),
          ...(appliedFilters.name ? { name: appliedFilters.name } : {}),
          ...(appliedFilters.agencyName
            ? { agencyName: appliedFilters.agencyName }
            : {}),
          ...(appliedFilters.agencyTier
            ? { agencyTier: appliedFilters.agencyTier as AgencyTier }
            : {}),
          ...(appliedFilters.createdAt
            ? { createdAt: appliedFilters.createdAt }
            : {
                ...(appliedFilters.createdAtFrom
                  ? {
                      createdAtFrom: `${appliedFilters.createdAtFrom}T00:00:00.000+05:30`,
                    }
                  : {}),
                ...(appliedFilters.createdAtTo
                  ? {
                      createdAtTo: `${appliedFilters.createdAtTo}T23:59:59.999+05:30`,
                    }
                  : {}),
              }),
        },
        format,
        defaultFileName: `agents-${activeTab.toLowerCase()}`,
        onStatus: setExportStatus,
      });
      showToast("Agents downloaded", "success");
    } catch (err) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message?: unknown }).message)
          : "Export failed";
      showToast(message, "error");
    } finally {
      setExporting(false);
      setExportStatus(null);
    }
  };

  const fetchPartners = useCallback(async () => {
    setLoading(true);
    setListError(null);
    try {
      const response = await adminService.getTravelAgentOnboardingList({
        page: currentPage,
        size: pageSize,
        ...(activeTab !== "ALL" ? { status: activeTab } : {}),
        ...(appliedFilters.email ? { email: appliedFilters.email } : {}),
        ...(appliedFilters.name ? { name: appliedFilters.name } : {}),
        ...(appliedFilters.agencyName
          ? { agencyName: appliedFilters.agencyName }
          : {}),
        ...(appliedFilters.agencyTier
          ? { agencyTier: appliedFilters.agencyTier as AgencyTier }
          : {}),
        ...(appliedFilters.createdAt
          ? { createdAt: appliedFilters.createdAt }
          : {
              ...(appliedFilters.createdAtFrom
                ? {
                    createdAtFrom: `${appliedFilters.createdAtFrom}T00:00:00.000+05:30`,
                  }
                : {}),
              ...(appliedFilters.createdAtTo
                ? {
                    createdAtTo: `${appliedFilters.createdAtTo}T23:59:59.999+05:30`,
                  }
                : {}),
            }),
      });
      setPartners(response.content.map(mapListItemToPartner));
      setTotalPages(response.totalPages);
      setTotalElements(response.totalElements);
      const summary = response.statusSummary;
      if (summary) {
        setStatusTotals({
          ALL: summary.total ?? 0,
          PENDING: summary.pending ?? 0,
          APPROVED: summary.approved ?? 0,
          REJECTED: summary.rejected ?? 0,
        });
      } else {
        setStatusTotals((prev) => ({
          ...prev,
          [activeTab]: response.totalElements,
        }));
      }
    } catch (err) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: string }).message)
          : "Failed to load agents";
      setListError(message);
      setPartners([]);
      setTotalPages(0);
      setTotalElements(0);
    } finally {
      setLoading(false);
    }
  }, [activeTab, currentPage, pageSize, appliedFilters]);

  useEffect(() => {
    fetchPartners();
  }, [fetchPartners]);

  const openPartnerDetail = useCallback(
    (partner: TravelPartner) => {
      navigate(ROUTES.ADMIN.TRAVEL_PARTNER_DETAIL(partner.id), {
        state: {
          returnTo: ROUTES.AGENTS.LIST,
          fromTab: activeTab,
          listPartner: partner,
        },
      });
    },
    [activeTab, navigate],
  );

  const openTierModal = useCallback((partner: TravelPartner) => {
    setTierTargetPartner(partner);
    setSelectedTier(partner.agencyTier ?? "GOLD");
    setShowTierModal(true);
  }, []);

  const handleUpdateTier = useCallback(async () => {
    if (!tierTargetPartner) return;
    setTierUpdating(true);
    try {
      await adminService.updateTravelAgentAgencyTier(tierTargetPartner.id, {
        agencyTier: selectedTier,
      });
      await fetchPartners();
      setSelectedPartner((prev) =>
        prev && prev.id === tierTargetPartner.id
          ? { ...prev, agencyTier: selectedTier }
          : prev,
      );
      setShowTierModal(false);
      setTierTargetPartner(null);
    } finally {
      setTierUpdating(false);
    }
  }, [tierTargetPartner, selectedTier, fetchPartners]);

  const columns: GridColDef<TravelPartner>[] = [
    {
      field: "name",
      headerName: "Name",
      flex: 1.1,
      minWidth: 160,
      sortable: false,
      renderCell: (params) => {
        const fullName = `${params.row.title ? `${params.row.title} ` : ""}${params.row.name}`;
        return (
          <span className="truncate text-sm font-semibold leading-tight text-slate-900">
            {fullName}
          </span>
        );
      },
    },
    {
      field: "email",
      headerName: "Email",
      flex: 1.3,
      minWidth: 200,
      sortable: false,
      renderCell: (params) => (
        <span className="truncate text-sm text-slate-700" title={params.row.email}>
          {params.row.email || "—"}
        </span>
      ),
    },
    {
      field: "agencyNumber",
      headerName: "Agency No.",
      flex: 0.9,
      minWidth: 140,
      sortable: false,
      renderCell: (params) => (
        <span className="truncate text-sm text-slate-700">
          {params.row.agencyNumber || "—"}
        </span>
      ),
    },
    {
      field: "agencyTier",
      headerName: "Agency Tier",
      width: 130,
      minWidth: 120,
      sortable: false,
      renderCell: (params) => (
        <TravelPartnerBadge className={getAgencyTierTone(params.row.agencyTier)}>
          {formatAgencyTier(params.row.agencyTier)}
        </TravelPartnerBadge>
      ),
    },
    ...(activeTab === "ALL"
      ? [
          {
            field: "status",
            headerName: "Status",
            width: 120,
            minWidth: 110,
            sortable: false,
            renderCell: (params) => (
              <TravelPartnerBadge
                className={AGENT_STATUS_BADGE[params.row.status]}
              >
                {params.row.status}
              </TravelPartnerBadge>
            ),
          } satisfies GridColDef<TravelPartner>,
        ]
      : []),
    {
      field: "onboardedBy",
      headerName: "Onboarded By",
      flex: 1.2,
      minWidth: 180,
      sortable: false,
      renderCell: (params) =>
        params.row.onboardedBy ? (
          <span
            className="truncate text-sm text-slate-700"
            title={params.row.onboardedBy}
          >
            {params.row.onboardedBy}
          </span>
        ) : (
          <span className="text-sm text-slate-400">—</span>
        ),
    },
    {
      field: "appliedAt",
      headerName: "Applied",
      width: 120,
      minWidth: 110,
      sortable: false,
      renderCell: (params) => (
        <span className="whitespace-nowrap text-sm font-medium text-slate-600">
          {formatDate(params.row.appliedAt)}
        </span>
      ),
    },
    ...(activeTab !== "PENDING"
      ? [
          {
            field: "remarks",
            headerName: "Remarks",
            flex: 1,
            minWidth: 160,
            sortable: false,
            renderCell: (params) => (
              <TravelPartnerBadge
                className={getTravelPartnerRemarkTone(
                  activeTab === "ALL" ? params.row.status : activeTab,
                )}
                title={params.row.remarks || "—"}
              >
                {params.row.remarks || "—"}
              </TravelPartnerBadge>
            ),
          } satisfies GridColDef<TravelPartner>,
        ]
      : []),
    {
      field: "actions",
      headerName: "",
      width: 168,
      minWidth: 88,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      align: "right",
      headerAlign: "right",
      renderCell: (params) => (
        <div className="flex w-full items-center justify-end gap-1.5">
          {params.row.status === "APPROVED" && canUpdateTier ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                openTierModal(params.row);
              }}
              className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
            >
              Tier
            </button>
          ) : null}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              void openPartnerDetail(params.row);
            }}
            className="rounded-lg border border-[#2f3d95]/25 bg-[#eef2ff] px-3 py-1 text-xs font-semibold text-[#2f3d95] transition-colors hover:border-[#2f3d95] hover:bg-[#2f3d95] hover:text-white"
          >
            View
          </button>
          {params.row.status === "REJECTED" ? (
            <Link
              to={ROUTES.AGENTS.EDIT(params.row.id)}
              onClick={(event) => event.stopPropagation()}
              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-100"
            >
              Update
            </Link>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="flex h-[calc(100vh-4rem)] min-h-0 flex-col overflow-hidden bg-slate-50">
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
      <div className="mx-auto flex h-full w-full max-w-350 min-h-0 flex-1 flex-col gap-3 px-3 py-4 sm:px-5">
        <div className="shrink-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1">
              {AGENT_TABS.map((tab) => {
                const isActive = activeTab === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.value);
                      setCurrentPage(0);
                    }}
                    className={cn(
                      "cursor-pointer rounded-full px-2.5 py-1 text-xs font-semibold uppercase tracking-wide transition",
                      isActive
                        ? tab.activeClass
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                    )}
                  >
                    {tab.label}
                    <span
                      className={cn(
                        "ml-1.5 rounded-full px-1.5 py-px text-[10px] font-bold",
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-white text-slate-500",
                      )}
                    >
                      {statusTotals[tab.value]}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ReportAppliedRange
                from={
                  appliedFilters.createdAtFrom ||
                  appliedFilters.createdAt ||
                  null
                }
                to={appliedFilters.createdAtTo || null}
              />
              <ReportFilterButton
                onClick={openFilterDrawer}
                activeCount={activeFilterCount}
                open={filterOpen}
              />
              <ExportButton
                iconOnly
                exporting={exporting}
                exportingLabel={exportStatusLabel(exportStatus) || "Exporting…"}
                onExportExcel={() => void exportAgents("EXCEL")}
                onExportCSV={() => void exportAgents("CSV")}
                onExportPDF={() => void exportAgents("PDF")}
              />
              <ReportRefreshButton
                onClick={() => void fetchPartners()}
                loading={loading}
              />
              <Link
                to={ROUTES.AGENTS.CREATE}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2f3d95] px-3 text-sm font-semibold text-white hover:bg-[#26317a]"
              >
                <Plus className="h-4 w-4" />
                Add agent
              </Link>
            </div>
          </div>
          <div className="border-t border-slate-100 px-4 py-2">
            <ReportAppliedFilters items={appliedFilterItems} />
          </div>
        </div>

        {listError ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 px-4 text-center">
            <AlertCircle className="mb-3 h-10 w-10 text-red-400" />
            <p className="mb-3 text-sm font-medium text-red-600">{listError}</p>
            <Button
              onClick={() => void fetchPartners()}
              variant="primary"
              className="text-sm"
            >
              Retry
            </Button>
          </div>
        ) : (
          <DataTable
            subtitle={
              loading ? (
                "Loading…"
              ) : (
                <>
                  <span className="font-medium text-slate-600">
                    {formatListCount(totalElements, "agent")}
                  </span>
                  <span className="text-slate-400">
                    {hasActiveFilters ? " · filtered" : ""} · Page{" "}
                    {currentPage + 1} of {Math.max(totalPages, 1)}
                  </span>
                </>
              )
            }
            rows={partners}
            columns={columns}
            getRowId={(row) => row.id}
            loading={loading}
            paginationMode="server"
            rowCount={totalElements}
            paginationModel={{ page: currentPage, pageSize }}
            onPaginationModelChange={(model) => {
              if (model.pageSize !== pageSize) {
                setPageSize(model.pageSize);
                setCurrentPage(0);
                return;
              }
              if (model.page !== currentPage) setCurrentPage(model.page);
            }}
            pageSizeOptions={[10, 20, 50, 100]}
            disableRowSelectionOnClick
            disableColumnFilter
            showToolbar
            showExport={false}
            fillContainer
            dense
            rowHeight={52}
            sx={travelPartnerTableGridSx}
            className="min-h-0"
            localeText={{
              noRowsLabel: hasActiveFilters
                ? "No agents match your filters."
                : activeTab === "ALL"
                  ? "No agents yet"
                  : `No ${activeTab.toLowerCase()} agents`,
            }}
          />
        )}
      </div>

      <ReportFilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        onReset={resetFilters}
        onApply={applyFilters}
        title="Filters"
      >
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Email
                </label>
                <input
                  type="search"
                  value={draftFilters.email}
                  onChange={(e) =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      email: e.target.value,
                    }))
                  }
                  placeholder="agent@"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Name
                </label>
                <input
                  type="search"
                  value={draftFilters.name}
                  onChange={(e) =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      name: e.target.value,
                    }))
                  }
                  placeholder="John"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Agency name
                </label>
                <input
                  type="search"
                  value={draftFilters.agencyName}
                  onChange={(e) =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      agencyName: e.target.value,
                    }))
                  }
                  placeholder="Sky"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Agency tier
                </label>
                <select
                  value={draftFilters.agencyTier}
                  onChange={(e) =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      agencyTier: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="">All tiers</option>
                  {AGENCY_TIER_OPTIONS.map((tier) => (
                    <option key={tier.value} value={tier.value}>
                      {tier.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <ReportCustomDateFields
                  singleDate
                  singleLabel="Created date (IST day)"
                  fromText={draftFilters.createdAt}
                  onFromTextChange={(value) =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      createdAt: value,
                      createdAtFrom: "",
                      createdAtTo: "",
                    }))
                  }
                />
              </div>
              <ReportCustomDateFields
                fromLabel="Created from"
                toLabel="Created to"
                fromText={draftFilters.createdAtFrom}
                toText={draftFilters.createdAtTo}
                onFromTextChange={(value) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    createdAtFrom: value,
                    createdAt: "",
                  }))
                }
                onToTextChange={(value) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    createdAtTo: value,
                    createdAt: "",
                  }))
                }
              />
      </ReportFilterDrawer>

      {showTierModal && tierTargetPartner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-emerald-100 p-6">
            <h3 className="text-lg font-semibold text-gray-900">Update Tier</h3>
            <p className="mt-1 text-sm text-gray-600">
              Update agency tier for {tierTargetPartner.name}.
            </p>
            <div className="mt-4">
              <label
                htmlFor="agents-agency-tier"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Agency Tier
              </label>
              <select
                id="agents-agency-tier"
                value={selectedTier}
                onChange={(e) => setSelectedTier(e.target.value as AgencyTier)}
                className="w-full h-10 rounded-md border border-gray-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {AGENCY_TIER_OPTIONS.map((tier) => (
                  <option key={tier.value} value={tier.value}>
                    {tier.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  if (tierUpdating) return;
                  setShowTierModal(false);
                  setTierTargetPartner(null);
                }}
                disabled={tierUpdating}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => void handleUpdateTier()}
                disabled={tierUpdating}
                isLoading={tierUpdating}
                className="bg-emerald-600 hover:bg-emerald-700 border-0 text-white"
              >
                Update Tier
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
