import { useEffect } from "react";
import { useSearchParams, useOutletContext } from "react-router";
import { useFormContext } from "../../context/useFormContext";
import {
  setFinanceAndLegalInfo,
  updateGstin,
} from "../../state/actionCreators";
import { Input } from "@/components/ui";
import type { Errors, FinanceAndLegalInfo } from "../../types";
import { propertyService } from "../../services/propertyService";

export function FinanceAndLegalStep() {
  const { errors: errorsFromContext, resetFieldError, readOnly } = useOutletContext<{
    errors: Errors;
    resetFieldError: (
      step: keyof Errors,
      field: keyof FinanceAndLegalInfo
    ) => void;
    readOnly?: boolean;
  }>();
  const errors = errorsFromContext.financeAndLegalInfo as
    | Partial<Record<keyof FinanceAndLegalInfo, string>>
    | undefined;

  const { formDataState, setFormDataState } = useFormContext();
  const [searchParams] = useSearchParams();
  const draftId = searchParams.get("draftId");

  const financeAndLegalData = formDataState.financeAndLegalInfo || {
    gstin: "",
    businessName: "",
    businessAddress: "",
  };

  useEffect(() => {
    async function fetchFinanceDetails() {
      if (!draftId) return;

      try {
        const response = await propertyService.getFinanceAndLegal(draftId);
        setFormDataState(
          setFinanceAndLegalInfo({
            gstin: response.gstin || "",
            businessName: response.businessName || "",
            businessAddress: response.businessAddress || "",
          }),
        );
      } catch (error) {
        // If finance data doesn't exist yet, that's okay - just don't update
        console.log("Finance data not available yet:", error);
      }
    }

    fetchFinanceDetails();
  }, [draftId, setFormDataState]);

  const handleGstinChange = (value: string) => {
    if (readOnly) return;
    setFormDataState(updateGstin(value));
    if (resetFieldError && errors?.gstin) {
      resetFieldError("financeAndLegalInfo", "gstin");
    }
  };

  const handleFieldChange = (
    field: keyof FinanceAndLegalInfo,
    value: string,
  ) => {
    if (readOnly) return;
    setFormDataState(
      setFinanceAndLegalInfo({
        ...financeAndLegalData,
        [field]: value,
      }),
    );
    if (resetFieldError && errors?.[field]) {
      resetFieldError("financeAndLegalInfo", field);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <div className="mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            Finance and Legal
          </h2>
          <p className="text-sm text-gray-600">
            Provide financial and legal information for your property
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="gstin"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              GSTIN (GST Identification Number)
              <span className="text-red-500 ml-1">*</span>
            </label>
            <Input
              id="gstin"
              type="text"
              placeholder="Enter 15-character GSTIN (e.g., 09ABCDE1234F1Z5)"
              value={financeAndLegalData.gstin || ""}
              onChange={(e) => {
                const value = e.target.value
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, "");
                if (value.length <= 15) {
                  handleGstinChange(value);
                }
              }}
              maxLength={15}
              className={errors?.gstin ? "border-red-500" : ""}
              disabled={!!readOnly}
            />
            {errors?.gstin && (
              <p className="mt-1 text-sm text-red-600">{errors.gstin}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="businessName"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Business Name
              <span className="text-red-500 ml-1">*</span>
            </label>
            <Input
              id="businessName"
              type="text"
              placeholder="Enter legal business name"
              value={financeAndLegalData.businessName || ""}
              onChange={(e) =>
                handleFieldChange("businessName", e.target.value)
              }
              maxLength={200}
              className={errors?.businessName ? "border-red-500" : ""}
              disabled={!!readOnly}
            />
            {errors?.businessName && (
              <p className="mt-1 text-sm text-red-600">{errors.businessName}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="businessAddress"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Business Address
              <span className="text-red-500 ml-1">*</span>
            </label>
            <textarea
              id="businessAddress"
              rows={3}
              placeholder="Enter complete business address"
              value={financeAndLegalData.businessAddress || ""}
              onChange={(e) =>
                handleFieldChange("businessAddress", e.target.value)
              }
              maxLength={500}
              disabled={!!readOnly}
              className={`w-full rounded-md border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-500 ${
                errors?.businessAddress ? "border-red-500" : "border-gray-300"
              }`}
            />
            {errors?.businessAddress && (
              <p className="mt-1 text-sm text-red-600">
                {errors.businessAddress}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
