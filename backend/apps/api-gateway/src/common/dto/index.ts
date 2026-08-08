/**
 * NextRoof Platform DTOs
 * All request/response bodies with full class-validator decorators.
 * Used by NestJS ValidationPipe with { whitelist: true, forbidNonWhitelisted: true }.
 */

import {
  IsString, IsEmail, IsEnum, IsUUID, IsNumber, IsBoolean, IsOptional,
  IsArray, IsInt, IsPositive, Min, Max, MinLength, MaxLength, IsDateString,
  IsUrl, ValidateNested, IsIn, IsNotEmpty, ArrayMinSize, Matches,
  IsNumberString, Length,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { PartialType, OmitType } from '@nestjs/mapped-types';

// ── Shared ────────────────────────────────────────────────────

export class PaginationDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit: number = 20;
}

// ════════════════════════════════════════════════════════════════
// AUTH DTOs
// ════════════════════════════════════════════════════════════════

export class RegisterDto {
  @IsEmail({}, { message: 'Valid email address required' })
  email: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @Matches(/(?=.*[A-Z])(?=.*[0-9])/, {
    message: 'Password must contain at least one uppercase letter and one number',
  })
  password: string;

  @IsEnum(['agent','landlord','tenant','buyer','contractor','investor'], {
    message: 'Role must be one of: agent, landlord, tenant, buyer, contractor, investor',
  })
  role: string;

  @IsString() @IsNotEmpty() @MaxLength(60) firstName: string;
  @IsString() @IsNotEmpty() @MaxLength(60) lastName:  string;

  @IsOptional() @IsUUID() agencyId?: string;
  @IsOptional() @IsString() @Length(2,2) regionCode?: string;
  @IsOptional() @IsString() @Matches(/^\+?[1-9]\d{7,14}$/) phone?: string;
}

export class LoginDto {
  @IsEmail() email: string;
  @IsString() @IsNotEmpty() password: string;
  @IsOptional() @IsString() deviceId?: string;
}

export class RefreshTokenDto {
  @IsString() @IsNotEmpty() refreshToken: string;
}

export class MfaVerifyDto {
  @IsString() @IsNotEmpty() challengeToken: string;
  @IsString() @Matches(/^\d{6}$/, { message: 'TOTP code must be exactly 6 digits' }) totpCode: string;
}

export class MfaEnableDto {
  @IsString() @IsNotEmpty() password: string;
}

export class ChangePasswordDto {
  @IsString() @IsNotEmpty() currentPassword: string;
  @IsString() @MinLength(8)
  @Matches(/(?=.*[A-Z])(?=.*[0-9])/) newPassword: string;
}

export class UpdateProfileDto {
  @IsOptional() @IsString() @MaxLength(60) firstName?: string;
  @IsOptional() @IsString() @MaxLength(60) lastName?: string;
  @IsOptional() @IsString() @Matches(/^\+?[1-9]\d{7,14}$/) phone?: string;
  @IsOptional() @IsUrl() avatarUrl?: string;
  @IsOptional() @IsString() @Length(2,2) regionCode?: string;
}

export class UpdatePreferencesDto {
  @IsOptional() @IsBoolean() emailNotifications?: boolean;
  @IsOptional() @IsBoolean() smsNotifications?: boolean;
  @IsOptional() @IsBoolean() pushNotifications?: boolean;
  @IsOptional() @IsString() theme?: string;
  @IsOptional() @IsString() language?: string;
  @IsOptional() @IsString() currency?: string;
}

// ════════════════════════════════════════════════════════════════
// PROPERTY DTOs
// ════════════════════════════════════════════════════════════════

export class CreatePropertyDto {
  @IsEnum(['sale','rental','commercial']) listingType: string;

  @IsIn(['house','flat','studio','bungalow','maisonette','cottage','penthouse','townhouse','duplex','condo','villa','mansion','office','retail','warehouse','industrial','leisure','mixed_use','medical','education','land_residential','land_commercial','land_agricultural','land_development','land_plots','hmo','new_build','overseas','park_home','serviced_apartment','student','retirement'])
  propertyType: string;

  @IsInt() @Min(0) @Max(30) bedrooms: number;
  @IsNumber() @Min(0) @Max(20) bathrooms: number;

  @IsNumber() @IsPositive() price: number;
  @IsString() @Length(3,3) currency: string;

  @IsString() @IsNotEmpty() @MaxLength(255) addressLine1: string;
  @IsOptional() @IsString() @MaxLength(255) addressLine2?: string;
  @IsString() @IsNotEmpty() @MaxLength(100) city: string;
  @IsString() @IsNotEmpty() @MaxLength(20)  postcode: string;
  @IsString() @Length(2,2) countryCode: string;
  @IsString() @Length(2,2) regionCode: string;

  @IsOptional() @IsNumber() @Min(-90)  @Max(90)  latitude?: number;
  @IsOptional() @IsNumber() @Min(-180) @Max(180) longitude?: number;

  @IsOptional() @IsNumber() @IsPositive() sqm?: number;
  @IsOptional() @IsInt() @Min(1800) @Max(2030) yearBuilt?: number;

  @IsOptional() @IsEnum(['A','B','C','D','E','F','G']) epcRating?: string;

  @IsOptional() @IsArray() @IsString({ each: true }) features?: string[];
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  @IsOptional() @IsUrl() thumbnailUrl?: string;

  @IsOptional() @IsBoolean() hasGas?: boolean;
  @IsOptional() @IsBoolean() isHmo?: boolean;
  @IsOptional() @IsBoolean() isCoastal?: boolean;
  @IsOptional() @IsBoolean() hasHoa?: boolean;

  @IsOptional()
  @IsEnum(['freehold','leasehold','customary','stool','commonhold'])
  landTenure?: string;

  @IsOptional() @IsUUID() landlordId?: string;
}

export class UpdatePropertyDto extends PartialType(
  OmitType(CreatePropertyDto, ['listingType', 'regionCode', 'countryCode'] as const),
) {}

export class SearchPropertiesDto extends PaginationDto {
  @IsOptional() @IsString() postcode?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsEnum(['sale','rental','commercial']) listingType?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @IsPositive() minPrice?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @IsPositive() maxPrice?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) minBeds?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) maxBeds?: number;
  @IsOptional() @IsString() propertyType?: string;
  @IsOptional() @IsString() @Length(2,2) regionCode?: string;
  @IsOptional() @IsString() keywords?: string;
  @IsOptional() @Type(() => Number) @IsNumber() lat?: number;
  @IsOptional() @Type(() => Number) @IsNumber() lng?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0.1) @Max(100) radiusKm?: number;
  @IsOptional() @IsEnum(['price_asc','price_desc','newest','beds_asc','distance'])
  sortBy?: string;
}

export class PublishPropertyDto {
  @IsOptional() @IsEnum(['sale','rental','commercial']) listingType?: string;
}

export class UnpublishPropertyDto {
  @IsString() @IsNotEmpty() @MaxLength(500) reason: string;
}

export class UploadMediaDto {
  @IsUrl() url: string;
  @IsEnum(['image','video','floorplan','document','virtual_tour']) mediaType: string;
  @IsOptional() @IsString() @MaxLength(255) caption?: string;
  @IsOptional() @IsInt() @Min(0) sortOrder?: number;
  @IsOptional() @IsBoolean() isPrimary?: boolean;
}

// ════════════════════════════════════════════════════════════════
// CRM DTOs
// ════════════════════════════════════════════════════════════════

export class CreateLeadDto {
  @IsString() @IsNotEmpty() source: string;
  @IsOptional() @IsUUID() propertyId?: string;
  @IsOptional() @IsUUID() clientId?: string;
  @IsOptional() @IsUUID() assignedAgent?: string;
  @IsOptional() @IsNumber() @IsPositive() budget?: number;
  @IsOptional() @IsString() @Length(3,3) budgetCurrency?: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) tags?: string[];
}

export class UpdateLeadStageDto {
  @IsEnum(['contacted','qualified','proposal','negotiation','won','lost']) stage: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
  @IsOptional() @IsString() lostReason?: string;
}

export class CreateViewingDto {
  @IsUUID() propertyId: string;
  @IsOptional() @IsUUID() leadId?: string;
  @IsOptional() @IsUUID() clientId?: string;
  @IsDateString() scheduledAt: string;
  @IsOptional() @IsInt() @Min(15) @Max(180) durationMins?: number;
  @IsOptional() @IsEnum(['in_person','virtual','open_house']) viewingType?: string;
  @IsOptional() @IsString() notes?: string;
}

export class UpdateViewingDto {
  @IsOptional() @IsDateString() scheduledAt?: string;
  @IsOptional() @IsEnum(['scheduled','confirmed','completed','cancelled','no_show']) status?: string;
  @IsOptional() @IsString() @MaxLength(1000) feedback?: string;
  @IsOptional() @IsInt() @Min(1) @Max(5) rating?: number;
}

export class CreateOfferDto {
  @IsUUID() propertyId: string;
  @IsOptional() @IsUUID() leadId?: string;
  @IsNumber() @IsPositive() amount: number;
  @IsString() @Length(3,3) currency: string;
  @IsOptional() @IsString() @MaxLength(1000) conditions?: string;
  @IsOptional() @IsDateString() expiresAt?: string;
}

export class RespondToOfferDto {
  @IsEnum(['accepted','rejected','countered']) response: string;
  @IsOptional() @IsNumber() @IsPositive() counterAmount?: number;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class CreateClientDto {
  @IsString() @IsNotEmpty() @MaxLength(60) firstName: string;
  @IsString() @IsNotEmpty() @MaxLength(60) lastName: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() phone?: string;
  @IsEnum(['buyer','seller','tenant','landlord']) clientType: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
  @IsOptional() @IsString() source?: string;
  @IsOptional() @IsUUID() assignedAgent?: string;
}

export class LogCommunicationDto {
  @IsOptional() @IsUUID() toUserId?: string;
  @IsOptional() @IsUUID() leadId?: string;
  @IsOptional() @IsUUID() propertyId?: string;
  @IsEnum(['email','sms','call','whatsapp','note','system']) channel: string;
  @IsEnum(['inbound','outbound']) direction: string;
  @IsOptional() @IsString() subject?: string;
  @IsString() @IsNotEmpty() @MaxLength(10000) body: string;
}

// ════════════════════════════════════════════════════════════════
// PAYMENT DTOs
// ════════════════════════════════════════════════════════════════

export class TopupWalletDto {
  @IsNumber() @IsPositive() @Max(1_000_000) amount: number;
  @IsEnum(['stripe','paystack','flutterwave','mpesa','peach_payments','ozow','modulr']) psp: string;
  @IsOptional() @IsString() returnUrl?: string;
  @IsOptional() @IsString() idempotencyKey?: string;
}

export class TransferDto {
  @IsUUID() toUserId: string;
  @IsNumber() @IsPositive() @Max(500_000) amount: number;
  @IsString() @Length(3,3) currency: string;
  @IsOptional() @IsString() @MaxLength(255) description?: string;
  @IsString() @IsNotEmpty() idempotencyKey: string;
}

export class WithdrawDto {
  @IsNumber() @IsPositive() @Max(250_000) amount: number;
  @IsString() @Length(3,3) currency: string;
  @IsString() @IsNotEmpty() bankReference: string;
  @IsString() @IsNotEmpty() idempotencyKey: string;
}

export class PayRentDto {
  @IsUUID() tenancyId: string;
  @IsUUID() scheduleEntryId: string;
  @IsString() @IsNotEmpty() idempotencyKey: string;
}

export class IssueVirtualCardDto {
  @IsString() @IsNotEmpty() @MaxLength(50) purpose: string;
  @IsOptional() @IsNumber() @IsPositive() spendingLimit?: number;
  @IsOptional() @IsString() @Length(3,3) currency?: string;
}

// ════════════════════════════════════════════════════════════════
// CONTRACT DTOs
// ════════════════════════════════════════════════════════════════

export class ContractPartyDto {
  @IsUUID() userId: string;
  @IsString() @IsNotEmpty() role: string;
  @IsBoolean() signatureRequired: boolean;
  @IsOptional() @IsEmail() email?: string;
}

export class CreateContractDto {
  @IsString() @IsNotEmpty() contractType: string;
  @IsString() @Length(2,2) regionCode: string;
  @IsOptional() @IsUUID() propertyId?: string;
  @IsOptional() @IsUUID() tenancyId?: string;

  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true })
  @Type(() => ContractPartyDto) parties: ContractPartyDto[];

  @IsNotEmpty() variables: Record<string, any>;
}

export class SignContractDto {
  @IsString() @IsNotEmpty() signatureData: string; // base64 encoded signature
  @IsBoolean() agreed: boolean;
}

// ════════════════════════════════════════════════════════════════
// TENANCY DTOs
// ════════════════════════════════════════════════════════════════

export class CreateTenancyDto {
  @IsUUID() propertyId: string;
  @IsUUID() landlordId: string;
  @IsDateString() startDate: string;
  @IsOptional() @IsDateString() endDate?: string;
  @IsNumber() @IsPositive() monthlyRent: number;
  @IsString() @Length(3,3) currency: string;
  @IsNumber() @Min(0) depositAmount: number;
  @IsOptional() @IsEnum(['DPS','MyDeposits','TDS']) depositScheme?: string;
  @IsOptional() @IsEnum(['weekly','fortnightly','monthly','quarterly']) rentFrequency?: string;
  @IsOptional() @IsInt() @Min(1) @Max(28) rentDueDay?: number;
  @IsArray() @ArrayMinSize(1) @IsUUID(undefined, { each: true }) tenantIds: string[];
}

export class UpdateTenancyDto {
  @IsOptional() @IsDateString() endDate?: string;
  @IsOptional() @IsNumber() @IsPositive() monthlyRent?: number;
  @IsOptional() @IsString() notes?: string;
}

export class EndTenancyDto {
  @IsEnum(['mutual_agreement','landlord_notice','tenant_notice','breach','eviction','other'])
  reason: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class CreateMaintenanceRequestDto {
  @IsString() @IsNotEmpty() @MaxLength(255) title: string;
  @IsString() @IsNotEmpty() @MaxLength(5000) description: string;
  @IsString() @IsNotEmpty() category: string;
  @IsEnum(['emergency','urgent','normal','low']) urgency: string;
  @IsOptional() @IsArray() @IsUrl({}, { each: true }) photos?: string[];
}

// ════════════════════════════════════════════════════════════════
// CONTRACTOR DTOs
// ════════════════════════════════════════════════════════════════

export class CreateContractorProfileDto {
  @IsString() @IsNotEmpty() @MaxLength(255) businessName: string;
  @IsArray() @ArrayMinSize(1) @IsString({ each: true }) trades: string[];
  @IsArray() @ArrayMinSize(1) @Length(2,2, { each: true }) regionCodes: string[];
  @IsString() @Matches(/^\+?[1-9]\d{7,14}$/) phone: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() addressLine1?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() postcode?: string;
  @IsOptional() @IsString() @Length(2,2) countryCode?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(1000) hourlyRate?: number;
  @IsOptional() @IsString() @Length(3,3) currency?: string;
  @IsOptional() @IsString() @MaxLength(2000) bio?: string;
  @IsOptional() @IsString() insuranceRef?: string;
  @IsOptional() @IsDateString() insuranceExpiry?: string;
}

export class CreateJobDto {
  @IsUUID() propertyId: string;
  @IsOptional() @IsUUID() tenancyId?: string;
  @IsOptional() @IsUUID() maintenanceRequestId?: string;
  @IsString() @IsNotEmpty() @MaxLength(255) title: string;
  @IsString() @IsNotEmpty() @MaxLength(5000) description: string;
  @IsString() @IsNotEmpty() category: string;
  @IsEnum(['emergency','urgent','normal','low']) urgency: string;
  @IsOptional() @IsNumber() @IsPositive() budgetMax?: number;
  @IsString() @Length(3,3) currency: string;
  @IsOptional() @IsDateString() preferredDate?: string;
}

export class AssignJobDto {
  @IsUUID() contractorId: string;
  @IsOptional() @IsNumber() @IsPositive() agreedCost?: number;
}

export class CompleteJobDto {
  @IsNumber() @IsPositive() actualCost: number;
  @IsOptional() @IsUrl() invoiceUrl?: string;
  @IsOptional() @IsString() notes?: string;
}

export class RateJobDto {
  @IsNumber() @Min(1) @Max(5) rating: number;
  @IsOptional() @IsString() @MaxLength(1000) review?: string;
}

// ════════════════════════════════════════════════════════════════
// COMPLIANCE DTOs
// ════════════════════════════════════════════════════════════════

export class UploadDocumentDto {
  @IsString() @IsNotEmpty() documentKey: string;
  @IsUrl({ require_protocol: true }) fileUrl: string;
  @IsOptional() @IsString() fileName?: string;
  @IsOptional() @IsInt() @IsPositive() fileSizeBytes?: number;
  @IsOptional() @IsDateString() issuedDate?: string;
  @IsOptional() @IsDateString() expiryDate?: string;
  @IsOptional() metadata?: Record<string, any>;
}

export class VerifyDocumentDto {
  @IsBoolean() approved: boolean;
  @IsOptional() @IsString() @MaxLength(1000) rejectionReason?: string;
}

export class CalculateTaxDto {
  @IsNumber() @IsPositive() value: number;
  @IsString() @Length(3,3) currency: string;
  @IsOptional() @IsBoolean() nonResident?: boolean;
  @IsOptional() @IsUUID() propertyId?: string;
}

// ════════════════════════════════════════════════════════════════
// NOTIFICATION DTOs
// ════════════════════════════════════════════════════════════════

export class SendNotificationDto {
  @IsUUID() userId: string;
  @IsString() @IsNotEmpty() type: string;
  @IsString() @IsNotEmpty() @MaxLength(255) title: string;
  @IsString() @IsNotEmpty() @MaxLength(2000) body: string;
  @IsOptional() channels?: string[];
  @IsOptional() data?: Record<string, any>;
}

export class UpdateNotificationPreferencesDto {
  @IsOptional() @IsBoolean() email?: boolean;
  @IsOptional() @IsBoolean() sms?: boolean;
  @IsOptional() @IsBoolean() push?: boolean;
  @IsOptional() @IsBoolean() whatsapp?: boolean;
}

export class RegisterFcmTokenDto {
  @IsString() @IsNotEmpty() token: string;
  @IsOptional() @IsString() deviceId?: string;
}

// ════════════════════════════════════════════════════════════════
// ADMIN DTOs
// ════════════════════════════════════════════════════════════════

export class CreateAgencyDto {
  @IsString() @IsNotEmpty() @MaxLength(255) name: string;
  @IsString() @IsNotEmpty() @Matches(/^[a-z0-9-]+$/) @MaxLength(80) slug: string;
  @IsOptional() @IsUrl() logoUrl?: string;
  @IsOptional() @IsUrl() website?: string;
  @IsOptional() @IsString() @Matches(/^\+?[1-9]\d{7,14}$/) phone?: string;
  @IsOptional() @IsEnum(['starter','growth','enterprise']) plan?: string;
}

export class SuspendAgencyDto {
  @IsString() @IsNotEmpty() @MaxLength(500) reason: string;
}

export class SuspendUserDto {
  @IsString() @IsNotEmpty() @MaxLength(500) reason: string;
}

export class UpdateUserRoleDto {
  @IsEnum(['admin','agent','landlord','tenant','buyer','contractor','compliance_officer'])
  role: string;
}

// ════════════════════════════════════════════════════════════════
// MARKETPLACE DTOs
// ════════════════════════════════════════════════════════════════

export class ConnectIntegrationDto {
  @IsString() @IsNotEmpty() integrationSlug: string;
  @IsOptional() config?: Record<string, any>;
}

export class OAuthCallbackDto {
  @IsString() @IsNotEmpty() code: string;
  @IsString() @IsNotEmpty() state: string;
}

export class UpdateIntegrationConfigDto {
  @IsNotEmpty() config: Record<string, any>;
}

// ════════════════════════════════════════════════════════════════
// KIKI AI DTOs
// ════════════════════════════════════════════════════════════════

export class ValuationRequestDto {
  @IsUUID() propertyId: string;
  @IsOptional() @IsBoolean() forceRefresh?: boolean;
}

export class LeadScoreRequestDto {
  @IsUUID() leadId: string;
  @IsOptional() @IsBoolean() forceRefresh?: boolean;
}

export class FraudAlertActionDto {
  @IsEnum(['confirm','dismiss','auto_block']) action: string;
  @IsOptional() @IsString() @MaxLength(1000) resolution?: string;
}
