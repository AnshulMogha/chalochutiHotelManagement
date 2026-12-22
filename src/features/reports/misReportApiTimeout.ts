/** HTTP timeout for MIS and heavy finance report API calls (5 minutes). */
export const MIS_REPORT_API_TIMEOUT_MS = 5 * 60 * 1000;

/**
 * Request paths that should use {@link MIS_REPORT_API_TIMEOUT_MS}.
 * Covers MIS list/detail/export calls across Finance, Reports, Settlement, and Reviews.
 */
const MIS_REPORT_TIMEOUT_PATH_MARKERS = [
  "/mis",
  "-mis",
  "/hotel-payouts",
  "/transport-payouts",
  "/vendor-beneficiaries",
  "/vendor-bank-change",
  "/hotel-gst-change",
  "/transport-gst-change",
  "/hotel-commission",
  "/agent-commission-invoices",
  "/agent-commission-statements",
  "/settlement-mis",
] as const;

export function requestNeedsMisReportTimeout(url: string | undefined): boolean {
  const path = String(url || "").toLowerCase().split("?")[0];
  return MIS_REPORT_TIMEOUT_PATH_MARKERS.some((marker) => path.includes(marker));
}