import type {
  AgencyTier,
  TravelAgentOnboardingListItem,
  TravelAgentOnboardingItem,
} from "./services/adminService";

export type TravelPartnerStatus = "ALL" | "PENDING" | "APPROVED" | "REJECTED";
export type TravelPartnerRowStatus = Exclude<TravelPartnerStatus, "ALL">;

export interface TravelPartner {
  id: string;
  status: TravelPartnerRowStatus;
  appliedAt: string;
  title: string;
  name: string;
  email: string;
  agencyNumber: string;
  agencyTier?: AgencyTier;
  onboardedBy?: string | null;
  onboardedByUserId?: number | null;
  panNumber?: string;
  panCardFileUrl?: string;
  mobile?: string;
  legalName?: string;
  gstRegistrationType?: string;
  gstNumber?: string;
  gstDocumentUrl?: string;
  businessAddress?: string;
  city?: string;
  state?: string;
  pincode?: string;
  operationalAddressSameAsRegistered?: boolean;
  operationalAddress?: string;
  accountHolderName?: string;
  accountNumber?: string;
  ifsc?: string;
  bankName?: string;
  cancelledChequeDocumentUrl?: string;
  agreementAccepted?: boolean;
  agreementVersion?: string;
  reviewedAt?: string;
  remarks?: string;
}

export function mapListItemToPartner(
  item: TravelAgentOnboardingListItem,
): TravelPartner {
  return {
    id: String(item.id),
    status: item.status,
    appliedAt: item.createdAt,
    title: "",
    name: item.fullName,
    email: item.email,
    agencyNumber: item.agencyName,
    agencyTier: item.agencyTier,
    onboardedBy: item.onboardedBy ?? null,
    onboardedByUserId: item.onboardedByUserId ?? null,
    reviewedAt: item.reviewedAt ?? undefined,
    remarks: item.rejectionRemarks ?? undefined,
  };
}

export function mapOnboardingToPartner(
  item: TravelAgentOnboardingItem,
): TravelPartner {
  return {
    id: String(item.id),
    status: item.status,
    appliedAt: item.createdAt,
    title: item.title ?? "",
    name: item.fullName,
    email: item.email,
    agencyNumber: item.agencyName,
    agencyTier: item.agencyTier,
    onboardedBy: item.onboardedBy ?? null,
    onboardedByUserId: item.onboardedByUserId ?? null,
    panNumber: item.panNumber,
    panCardFileUrl: item.panCardDocumentUrl,
    mobile: item.mobile ?? undefined,
    legalName: item.legalName ?? undefined,
    gstRegistrationType: item.gstRegistrationType ?? undefined,
    gstNumber: item.gstNumber,
    gstDocumentUrl: item.gstDocumentUrl ?? undefined,
    businessAddress: item.businessAddress,
    city: item.city,
    state: item.state,
    pincode: item.pinCode,
    operationalAddressSameAsRegistered:
      item.operationalAddressSameAsRegistered,
    operationalAddress: item.operationalAddress ?? undefined,
    accountHolderName: item.accountHolderName,
    accountNumber: item.accountNumber,
    ifsc: item.ifscCode,
    bankName: item.bankName,
    cancelledChequeDocumentUrl: item.cancelledChequeDocumentUrl ?? undefined,
    agreementAccepted: item.agreementAccepted,
    agreementVersion: item.agreementVersion ?? undefined,
    reviewedAt: item.reviewedAt ?? undefined,
    remarks: item.rejectionRemarks ?? undefined,
  };
}