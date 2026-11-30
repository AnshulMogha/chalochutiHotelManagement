export type GenerateDraftHotelResponse = {
  hotelId: string;
  hotelCode: string;
};

export interface SubmitBasicInfoRequest {
  propertyName: string;
  starRating: number;
  yearBuilt: number;
  contactEmail: string;
  mobileNumber: string;
  landlineNumber: string;
  ownerEmail: string;
  ownerFirstName: string;
  ownerLastName: string;
  ownerPhone: string;
  draft: boolean;
}

export interface SubmitLocationInfoRequest {
  latitude: number;
  longitude: number;
  houseBuildingApartmentNo: string;
  localityAreaStreetSector: string;
  locality: string;
  pincode: string;
  city: string;
  state: string;
  country: string;
  draft: boolean;
}

export interface SubmitAmenitiesInfoRequest {
  amenities: Record<string, string[]>;
  draft: boolean;
}
export type AmenityPayload = {
  amenityCode: string;
  categoryCode: string;
};

export interface SubmitRoomDetailsRequest {
  roomKey?: string;
  draft: boolean;

  roomDetails?: {
    roomName: string;
    roomType: string;
    roomView: string;
    roomSize: number;
    roomSizeUnit: "SQFT" | "SQM";
    totalRooms: number;
    description: string;
  };
  occupancy?: {
    baseAdults: number;
    maxAdults: number;
    baseChildren: number;
    maxChildren: number;
    maxOccupancy: number;
    extraBedAllowed: boolean;
    numberOfExtraBeds?: number;
    alternateArrangement: boolean;
  };
  beds?: {
    bedType: string;
    numberOfBeds: number;
    standard: boolean;
  }[];
  bathroom?: {
    numberOfBathrooms: number;
  };
  pricing?: {
    mealPlan: string;
    baseRate: number;
    singleOccupancyRate?: number;
    extraAdultCharge: number;
    paidChildCharge: number;
    refundable: boolean;
  };

  inventory?: {
    startDate: string;
    endDate: string;
    availableRooms: number;
  };
  amenities?: AmenityPayload[];
}

export interface PolicyRule {
  category: string;
  ruleCode: string;
  value: string | number | boolean | string[];
  active: boolean;
}

export interface SubmitPoliciesRequest {
  draft: boolean;
  rules: PolicyRule[];
}

export interface GetPoliciesResponse {
  draft?: boolean;
  rules?: PolicyRule[];
}

export interface SubmitFinanceAndLegalRequest {
  gstin: string;
  pan: string;
  businessName: string;
  businessAddress: string;
  draft: boolean;
}

export interface GetFinanceAndLegalResponse {
  gstin: string;
  pan?: string;
  businessName?: string;
  businessAddress?: string;
  draft: boolean;
}

export interface GetAllBasicInfoResponse {
  propertyName: string;
  starRating: number;
  yearBuilt: number;
  contactEmail: string;
  mobileNumber: string;
  landlineNumber: string;
  ownerEmail?: string;
  ownerFirstName?: string;
  ownerLastName?: string;
  // Some backends may still return `ownerPhoneNumber`; others may return `ownerPhone`.
  ownerPhoneNumber?: string;
  ownerPhone?: string;
  draft: boolean;
}

export interface GetOnboardingStatusResponse {
  hotelId: string;
  hotelName: string;
  status: string;
  currentStep: string;
  locked: boolean;
  submittedAt: string;
  requestedByEmail: string;
}

export interface RoomListResponse {
  roomOnboardingId: number;
  hotelId: string;
  draft: boolean;
  status: string;
  data: {
    roomKey: string;
    draft: boolean;
    roomDetails: {
      roomName: string;
      roomType: string;
      roomView: string;
      roomSize: number;
      roomSizeUnit: "SQFT" | "SQM";
      totalRooms: number;
      description: string;
    };
    // "occupancy": null,
    // "beds": null,
    // "bathroom": null,
    // "pricing": null,
    // "inventory": null,
    // "amenities": null
  };
}

export interface GetSelectedHotelAmenitiesResponse {
  amenities: Record<string, string[]>;
}

export interface LocationInfoResponse {
  latitude: number;
  longitude: number;
  city: string;
  country: string;
  draft: boolean;
  houseBuildingApartmentNo: string;
  localityAreaStreetSector: string;
  locality: string;
  pincode: string;
  state: string;
}

export interface HotelListResponse {
  hotelId: string;
  hotelCode: string;
  hotelName: string;
  city?: string;
  status: string;
  currentStep: string;
  locked: boolean;
  submittedAt?: string;
  requestedByEmail?: string;
  rejectionReason?: string | null;
}

export interface HotelListPageParams {
  page?: number;
  size?: number;
  hotelName?: string;
  hotelCode?: string;
  city?: string;
  status?: string;
  requestedBy?: string;
  /** yyyy-MM-dd — full IST calendar day (overrides from/to) */
  submittedAt?: string;
  submittedAtFrom?: string;
  submittedAtTo?: string;
}

export interface HotelListPageResponse {
  content: HotelListResponse[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  numberOfElements: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export interface GetRoomDetailsResponse {
  roomOnboardingId: number;
  hotelId: string;
  draft: boolean;
  status: string;
  data: {
    roomKey: string;
    draft: boolean;
    roomDetails: null | {
      roomName: string;
      roomType: string;
      roomView: string;
      roomSize: number;
      roomSizeUnit: "SQFT" | "SQM";
      totalRooms: number;
      description: string;
    };
    occupancy: null | {
      baseAdults: number;
      maxAdults: number;
      baseChildren: number;
      maxChildren: number;
      maxOccupancy: number;
      extraBedAllowed: boolean;
      numberOfExtraBeds?: number;
      alternateArrangement: boolean;
    };
    beds:
      | null
      | {
          bedType: string;
          numberOfBeds: number;
          standard: boolean;
        }[];
    bathroom: null | {
      numberOfBathrooms: number;
    };
    pricing: null | {
      mealPlan: string;
      baseRate: number;
      singleOccupancyRate?: number;
      extraAdultCharge: number;
      paidChildCharge: number;
      refundable: boolean;
    };
    inventory: null | {
      startDate: string;
      endDate: string;
      availableRooms: number;
    };
    amenities: AmenityPayload[];
  };
}

export interface UploadMediaRequest {
  media: File;
 
}

export interface UploadMediaResponse {
  mediaId: number;
  fileUrl: string;
  fileType: "IMAGE" | "VIDEO";
  duplicate?: boolean;
}
export interface AssignMediaRequest {
  entityType: string;
  entityId: string;
  cover: boolean;
  sortOrder: number;
}
export interface MediaResponse  {
  mediaId: number;
  fileUrl: string;
  fileType: "IMAGE" | "VIDEO";
  cover: boolean;
  sortOrder: number;
  tags: string[];
  rooms?: {
    roomId: string;
    roomName: string;
  }[];
  hotel?: {
    hotelId: string;
    hotelName: string;
  };
}

export type OnboardingDocumentType =
  | "GST_CERTIFICATE"
  | "PAN_CARD"
  | "CANCELLED_CHEQUE"
  | "HOTEL_REGISTRATION"
  | "BANK_STATEMENT"
  | "AGREEMENT"
  | "OTHER";

export interface OnboardingDocument {
  id?: number;
  documentId?: number;
  docId?: number;
  hotelId?: string;
  docType: OnboardingDocumentType;
  fileUrl?: string;
  documentUrl?: string;
  fileName?: string;
  fileSize?: number;
  contentType?: string;
  status?: "PENDING" | "APPROVED" | "REJECTED" | string;
  remarks?: string | null;
  uploadedAt?: string;
  verifiedAt?: string | null;
  draft?: boolean;
}

export interface UploadOnboardingDocumentRequest {
  file: File;
  docType: OnboardingDocumentType;
  draft: boolean;
}
  