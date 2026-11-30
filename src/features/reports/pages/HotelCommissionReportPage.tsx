import { Navigate, useSearchParams } from "react-router";
import { ROUTES } from "@/constants";
import { getStoredSelectedHotelId } from "@/lib/selectedHotelStorage";

export default function HotelCommissionReportPage() {
  const [searchParams] = useSearchParams();
  const hotelId =
    searchParams.get("hotelId") || getStoredSelectedHotelId() || "";
  const params = new URLSearchParams();
  if (hotelId) params.set("hotelId", hotelId);
  params.set("tab", "commission");
  return (
    <Navigate
      to={`${ROUTES.REPORTS.HOTEL_FINANCIAL_REPORTS}?${params.toString()}`}
      replace
    />
  );
}
