import { useState, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Phone, Smartphone, Mail, Globe, PhoneCall, User } from "lucide-react";
import { Toast, useToast } from "@/components/ui/Toast";
import { adminService } from "@/features/admin/services/adminService";
import { useAuth } from "@/hooks";
import { isSuperAdmin } from "@/constants/roles";
import { FormFieldLabel } from "@/components/ui/FormFieldLabel";
import {
  BasicInfoFormCard,
  BasicInfoFormLoading,
  BasicInfoFormPanel,
} from "./basicInfoFormUi";

interface PropertyContactDetailsTabProps {
  hotelId: string;
}

export function PropertyContactDetailsTab({
  hotelId,
}: PropertyContactDetailsTabProps) {
  const { user } = useAuth();
  const isSuperAdminUser = isSuperAdmin(user?.roles);
  /** Super Admin uses admin contact APIs; hotel roles use /hotel/.../contact. */
  const useAdminContactApi = isSuperAdminUser;
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [contactData, setContactData] = useState<any>(null);
  const [formData, setFormData] = useState({
    hotelPhone: "",
    hotelMobile: "",
    hotelEmail: "",
    phoneList: "",
    websiteList: "",
    emailList: "",
    customerCareNumber: "",
    ownerEmail: "",
    ownerFirstname: "",
    ownerLastname: "",
    ownerPhone: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { toast, showToast, hideToast } = useToast();

  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        const data = useAdminContactApi
          ? await adminService.getHotelContact(hotelId)
          : await adminService.getHotelAdminContact(hotelId);
        if (data) {
          setContactData(data);
          setFormData({
            hotelPhone: data.hotelPhone || "",
            hotelMobile: data.hotelMobile || "",
            hotelEmail: data.hotelEmail || "",
            phoneList: data.phoneList || "",
            websiteList: data.websiteList || "",
            emailList: data.emailList || "",
            customerCareNumber: data.customerCareNumber || "",
            ownerEmail: data.ownerEmail || "",
            ownerFirstname: data.ownerFirstname || "",
            ownerLastname: data.ownerLastname || "",
            ownerPhone: data.ownerPhone || "",
          });
        }
      } catch (error) {
        console.error("Error fetching contact details:", error);
        showToast("Failed to load contact details. Please try again.", "error");
      } finally {
        setIsLoading(false);
      }
    };

    if (hotelId) {
      fetchData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotelId, useAdminContactApi]);

  const validatePhoneNumber = (phone: string): boolean => {
    // Remove spaces and dashes, check if it's exactly 10 digits
    const cleaned = phone.replace(/[\s-]+/g, "");
    return /^\d{10}$/.test(cleaned);
  };

  const validatePhoneWithDashes = (phone: string): boolean => {
    // Allow phone numbers with dashes (e.g., "011-23456789")
    // Remove spaces and dashes, should have at least 10 digits
    const cleaned = phone.replace(/[\s-]+/g, "");
    return /^\d{10,}$/.test(cleaned) && cleaned.length <= 15;
  };

  const validatePhoneList = (phoneList: string): boolean => {
    if (!phoneList.trim()) return true;
    const phones = phoneList.split(",").map((p) => p.trim());
    return phones.every((phone) => validatePhoneWithDashes(phone));
  };

  const validateCustomerCareNumber = (number: string): boolean => {
    // Allow longer numbers like toll-free (1800123456) or numbers with dashes
    // Remove spaces and dashes, should have at least 10 digits
    const cleaned = number.replace(/[\s-]+/g, "");
    return /^\d{10,}$/.test(cleaned) && cleaned.length <= 15;
  };

  const validateCustomerCareList = (numberList: string): boolean => {
    if (!numberList.trim()) return true;
    const numbers = numberList.split(",").map((n) => n.trim());
    return numbers.every((number) => validateCustomerCareNumber(number));
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    // Required field validation
    if (!formData.hotelPhone.trim()) {
      newErrors.hotelPhone = "Hotel phone is required";
    } else if (!validatePhoneWithDashes(formData.hotelPhone)) {
      newErrors.hotelPhone =
        "Phone number must have at least 10 digits (dashes allowed)";
    }

    if (!formData.hotelMobile.trim()) {
      newErrors.hotelMobile = "Hotel mobile is required";
    } else if (!validatePhoneNumber(formData.hotelMobile)) {
      newErrors.hotelMobile = "Mobile number must be exactly 10 digits";
    }

    if (!formData.hotelEmail.trim()) {
      newErrors.hotelEmail = "Hotel email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.hotelEmail)) {
      newErrors.hotelEmail = "Please enter a valid email address";
    }

    if (formData.phoneList.trim() && !validatePhoneList(formData.phoneList)) {
      newErrors.phoneList =
        "All phone numbers must have at least 10 digits (dashes allowed, comma-separated)";
    }

    if (formData.websiteList.trim()) {
      // Validate comma-separated URLs
      const websites = formData.websiteList.split(",").map((w) => w.trim());
      const urlPattern =
        /^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.-]*)*\/?$/i;
      const invalidWebsites = websites.filter(
        (website) => !urlPattern.test(website),
      );
      if (invalidWebsites.length > 0) {
        newErrors.websiteList =
          "Please enter valid website URLs (comma-separated)";
      }
    }

    if (formData.emailList.trim()) {
      // Validate comma-separated emails
      const emails = formData.emailList.split(",").map((e) => e.trim());
      const invalidEmails = emails.filter(
        (email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
      );
      if (invalidEmails.length > 0) {
        newErrors.emailList =
          "Please enter valid email addresses (comma-separated)";
      }
    }

    if (!formData.customerCareNumber.trim()) {
      newErrors.customerCareNumber = "Customer care number is required";
    } else if (!validateCustomerCareList(formData.customerCareNumber)) {
      newErrors.customerCareNumber =
        "All numbers must have at least 10 digits (dashes allowed, comma-separated)";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error for this field when user starts typing
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate form before submitting
    if (!validateForm()) {
      return;
    }

    setIsSaving(true);
    try {
      if (useAdminContactApi) {
        await adminService.updateHotelContact(hotelId, {
          hotelPhone: formData.hotelPhone,
          hotelMobile: formData.hotelMobile,
          hotelEmail: formData.hotelEmail,
          phoneList: formData.phoneList,
          websiteList: formData.websiteList,
          emailList: formData.emailList,
          customerCareNumber: formData.customerCareNumber,
          ownerEmail: formData.ownerEmail || null,
          ownerFirstname: formData.ownerFirstname || null,
          ownerLastname: formData.ownerLastname || null,
          ownerPhone: formData.ownerPhone || null,
        });
        // Refresh data after update
        const data = await adminService.getHotelContact(hotelId);
        if (data) {
          setContactData(data);
        }
      } else {
        await adminService.updateHotelAdminContact(hotelId, {
          hotelPhone: formData.hotelPhone,
          hotelMobile: formData.hotelMobile,
          hotelEmail: formData.hotelEmail,
          phoneList: formData.phoneList,
          websiteList: formData.websiteList,
          emailList: formData.emailList,
          customerCareNumber: formData.customerCareNumber,
        });
        const data = await adminService.getHotelContact(hotelId);
        if (data) {
          setContactData(data);
        }
      }
      setErrors({}); // Clear errors on success
      showToast("Contact details updated successfully!", "success");
    } catch (error) {
      console.error("Error saving contact details:", error);
      showToast("Failed to update contact details. Please try again.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <BasicInfoFormLoading message="Loading contact details..." />;
  }

  return (
    <>
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
      <BasicInfoFormCard className="p-4 sm:p-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:items-start">
            <BasicInfoFormPanel className="border-emerald-100 bg-emerald-50/20 p-3 sm:p-3.5">
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Primary hotel contact
              </p>
              <div className="space-y-3">
                <div>
                  <FormFieldLabel
                    icon={Phone}
                    theme="green"
                    htmlFor="hotelPhone"
                    required
                  >
                    Hotel Phone
                  </FormFieldLabel>
                  <Input
                    id="hotelPhone"
                    type="tel"
                    value={formData.hotelPhone}
                    onChange={(e) =>
                      handleChange(
                        "hotelPhone",
                        e.target.value.replace(/[^\d-]/g, ""),
                      )
                    }
                    error={errors.hotelPhone}
                    required
                  />
                </div>

                <div>
                  <FormFieldLabel
                    icon={Smartphone}
                    theme="emerald"
                    htmlFor="hotelMobile"
                    required
                  >
                    Hotel Mobile
                  </FormFieldLabel>
                  <Input
                    id="hotelMobile"
                    type="tel"
                    value={formData.hotelMobile}
                    onChange={(e) =>
                      handleChange(
                        "hotelMobile",
                        e.target.value.replace(/\D/g, ""),
                      )
                    }
                    error={errors.hotelMobile}
                    maxLength={10}
                    required
                  />
                  {!errors.hotelMobile && (
                    <p className="mt-1 text-[11px] leading-snug text-slate-500">
                      For SMS / WhatsApp communications
                    </p>
                  )}
                </div>

                <div>
                  <FormFieldLabel
                    icon={Mail}
                    theme="blue"
                    htmlFor="hotelEmail"
                    required
                  >
                    Hotel Email
                  </FormFieldLabel>
                  <Input
                    id="hotelEmail"
                    type="email"
                    value={formData.hotelEmail}
                    onChange={(e) =>
                      handleChange("hotelEmail", e.target.value)
                    }
                    error={errors.hotelEmail}
                    required
                  />
                </div>
              </div>
            </BasicInfoFormPanel>

            <BasicInfoFormPanel className="border-cyan-100 bg-cyan-50/20 p-3 sm:p-3.5">
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Additional contacts
              </p>
              <div className="space-y-3">
                <div>
                  <FormFieldLabel icon={Phone} theme="green" htmlFor="phoneList">
                    Phone List
                  </FormFieldLabel>
                  <Input
                    id="phoneList"
                    type="tel"
                    value={formData.phoneList}
                    onChange={(e) =>
                      handleChange(
                        "phoneList",
                        e.target.value.replace(/[^\d,-]/g, ""),
                      )
                    }
                    error={errors.phoneList}
                  />
                  {!errors.phoneList && (
                    <p className="mt-1 text-[11px] leading-snug text-slate-500">
                      Separate numbers with a comma
                    </p>
                  )}
                </div>

                <div>
                  <FormFieldLabel
                    icon={Globe}
                    theme="cyan"
                    htmlFor="websiteList"
                  >
                    Website List
                  </FormFieldLabel>
                  <Input
                    id="websiteList"
                    value={formData.websiteList}
                    onChange={(e) =>
                      handleChange("websiteList", e.target.value)
                    }
                    error={errors.websiteList}
                    placeholder="www.example.com"
                  />
                  {!errors.websiteList && (
                    <p className="mt-1 text-[11px] leading-snug text-slate-500">
                      Separate URLs with a comma
                    </p>
                  )}
                </div>

                <div>
                  <FormFieldLabel icon={Mail} theme="blue" htmlFor="emailList">
                    Email List
                  </FormFieldLabel>
                  <Input
                    id="emailList"
                    type="text"
                    value={formData.emailList}
                    onChange={(e) => handleChange("emailList", e.target.value)}
                    error={errors.emailList}
                    placeholder="email1@example.com, email2@example.com"
                  />
                  {!errors.emailList && (
                    <p className="mt-1 text-[11px] leading-snug text-slate-500">
                      Separate emails with a comma
                    </p>
                  )}
                </div>
              </div>
            </BasicInfoFormPanel>
          </div>

          <BasicInfoFormPanel className="border-violet-100 bg-violet-50/30 p-3 sm:p-3.5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Owner details
              </p>
              {!isSuperAdminUser && (
                <p className="text-[11px] text-slate-500">
                  View only · Super Admin can edit
                </p>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <FormFieldLabel
                  icon={User}
                  theme="violet"
                  htmlFor="ownerFirstname"
                >
                  Owner First Name
                </FormFieldLabel>
                <Input
                  id="ownerFirstname"
                  value={formData.ownerFirstname}
                  onChange={(e) =>
                    handleChange("ownerFirstname", e.target.value)
                  }
                  disabled={!isSuperAdminUser || isSaving}
                />
              </div>
              <div>
                <FormFieldLabel
                  icon={User}
                  theme="violet"
                  htmlFor="ownerLastname"
                >
                  Owner Last Name
                </FormFieldLabel>
                <Input
                  id="ownerLastname"
                  value={formData.ownerLastname}
                  onChange={(e) =>
                    handleChange("ownerLastname", e.target.value)
                  }
                  disabled={!isSuperAdminUser || isSaving}
                />
              </div>
              <div>
                <FormFieldLabel icon={Mail} theme="blue" htmlFor="ownerEmail">
                  Owner Email
                </FormFieldLabel>
                <Input
                  id="ownerEmail"
                  type="email"
                  value={formData.ownerEmail}
                  onChange={(e) => handleChange("ownerEmail", e.target.value)}
                  disabled={!isSuperAdminUser || isSaving}
                />
              </div>
              <div>
                <FormFieldLabel icon={Phone} theme="green" htmlFor="ownerPhone">
                  Owner Phone
                </FormFieldLabel>
                <Input
                  id="ownerPhone"
                  type="tel"
                  value={formData.ownerPhone}
                  onChange={(e) =>
                    handleChange(
                      "ownerPhone",
                      e.target.value.replace(/[^\d-]/g, ""),
                    )
                  }
                  disabled={!isSuperAdminUser || isSaving}
                />
              </div>
            </div>
          </BasicInfoFormPanel>

          <BasicInfoFormPanel className="border-orange-100 bg-orange-50/20 p-3 sm:p-3.5">
            <FormFieldLabel
              icon={PhoneCall}
              theme="orange"
              htmlFor="customerCareNumber"
              required
            >
              Customer Care Number
            </FormFieldLabel>
            <Input
              id="customerCareNumber"
              type="tel"
              value={formData.customerCareNumber}
              onChange={(e) =>
                handleChange(
                  "customerCareNumber",
                  e.target.value.replace(/[^\d,-]/g, ""),
                )
              }
              error={errors.customerCareNumber}
              required
            />
            {!errors.customerCareNumber && (
              <p className="mt-1 text-[11px] leading-snug text-slate-500">
                SMS / WhatsApp number. Separate multiple with a comma.
              </p>
            )}
          </BasicInfoFormPanel>

          <div className="flex justify-end border-t border-slate-100 pt-3">
            <Button
              type="submit"
              disabled={isSaving}
              className="bg-[#2f3d95] hover:bg-[#263578]"
            >
              {isSaving ? "Saving..." : "SAVE"}
            </Button>
          </div>
        </form>
      </BasicInfoFormCard>
    </>
  );
}
