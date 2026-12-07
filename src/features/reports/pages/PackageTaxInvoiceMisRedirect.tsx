import { useEffect } from "react";
import { ROUTES } from "@/constants";

/** Sends Package Invoice MIS to the package portal report. */
export default function PackageTaxInvoiceMisRedirect() {
  useEffect(() => {
    window.location.replace(ROUTES.ADMIN.PACKAGE_TAX_INVOICE_MIS);
  }, []);

  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-600">
      Opening Package Invoice MIS…
    </div>
  );
}
