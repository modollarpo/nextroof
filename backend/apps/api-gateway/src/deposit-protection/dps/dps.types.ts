/**
 * Computershare / DPS (The Deposit Protection Service) External API Types
 * Based on DPS External API Specification v4.0 / v2.0 (August 2026)
 */

export interface DpsTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export type DpsPropertyType = 1 | 2 | 3 | 4 | 5 | 6 | 7;
// 1: Terraced, 2: Detached, 3: Semi Detached, 4: Flat/Apartment, 5: Maisonette, 6: Bungalow, 7: Studio/Bedsit

export type DpsFurnishingType = 0 | 1 | 2 | 3 | 4;
// 0: Not Given, 1: Furnished, 2: Unfurnished, 3: Part Furnished, 4: White Goods Only

export type DpsRentFrequency = 0 | 1 | 2 | 3;
// 0: Unknown, 1: Monthly, 2: Four Weekly, 3: Weekly

export interface DpsTenant {
  title: string; // Max 30 (e.g. Mr, Mrs, Ms, Dr)
  firstName: string; // Max 50
  lastName: string; // Max 50
  emailAddress?: string; // Max 99
  MobileNumberCountryCode?: string; // Max 4 (e.g. "+44", "44", "GB")
  mobileNumber?: string; // 11 digits starting with 07 for UK
  otherTelephoneCountryCode?: string; // Max 5
  otherTelephone?: string; // Max 20
  tenantReference?: string; // Max 35
}

export interface DpsRelevantPerson {
  firstName: string; // Max 50
  lastName: string; // Max 50
  CompanyName?: string; // Max 35
  emailAddress: string; // Max 99 (Must not match agent or tenant)
  MobileNumberCountryCode?: string; // Max 5
  mobileNumber?: string; // Max 15
}

export interface DpsTenancyCreateRequest {
  AgentLandlordId: string; // Exactly 7 numeric digits (NNNNNNN)
  AddressLine1: string; // Max 50
  AddressLine2?: string; // Max 50
  AddressLine3?: string; // Max 50
  Town: string; // Max 50
  County?: string; // Max 60
  Postcode: string; // Max 12 (valid England/Wales postcode)
  PropertyType?: DpsPropertyType;
  FurnishingType?: DpsFurnishingType;
  NumberOfBedrooms?: number; // 0-255
  RentAmount: string | number; // 0.01 to 99,999.99 (sterling only)
  RentFrequency: DpsRentFrequency;
  TenancyStartDate: string; // Format: DD/MM/YYYY
  TenancyLength: number; // 1-108 months
  DepositAmount: string | number; // 0.01 to 999,999.99 (sterling only)
  DatePaid: string; // Format: DD/MM/YYYY, must be on or before TenancyStartDate
  TenancyReference?: string; // Max 35
  Tenants: DpsTenant[]; // 1 to 10 tenants
  RelevantPerson?: DpsRelevantPerson | null;
}

export interface DpsTenancyCreateResponse {
  'deposit ID': string; // e.g. "29933400"
}

export interface DpsMarkForBankTransferRequest {
  DepositId: string; // Exactly 8 numeric characters (NNNNNNNN)
  AllocationReference: string; // 1-18 alphanumeric characters
}

export interface DpsMarkForBankTransferResponse {
  requestId: string; // UUID e.g. "8000039a-0000-da00-b63f-84710c7967bb"
  response: {
    paymentReference: string; // e.g. "DP82770-38464"
  };
}

export interface DpsErrorDetail {
  field?: string;
  code?: string;
  message: string;
  errors?: Array<{ code: string; message: string }>;
}

export interface DpsErrorResponse {
  error?: {
    code: string;
    message: string;
    target?: string;
    requestId?: string;
    details?: DpsErrorDetail[];
  };
  Error?: {
    Code: string;
    Message: string;
    Target?: string;
    RequestId?: string;
    Details?: DpsErrorDetail[];
  };
}
